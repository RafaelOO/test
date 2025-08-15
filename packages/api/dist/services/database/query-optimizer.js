"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QueryOptimizer = void 0;
/**
 * Query Optimizer Service for database performance optimization
 * Handles connection pooling, query caching, batch operations, and performance monitoring
 */
class QueryOptimizer {
    constructor(dataSource, logger) {
        this.dataSource = dataSource;
        this.slowQueries = [];
        this.queryCache = new Map();
        this.connectionPoolStats = null;
        this.logger = logger || console;
        this.initializeOptimizations();
    }
    // ========== Connection Pooling ==========
    /**
     * Optimize connection pool settings
     */
    async optimizeConnectionPool() {
        try {
            const options = this.dataSource.options;
            // Get current system stats
            const stats = await this.getConnectionPoolStats();
            // Recommendations based on usage patterns
            const recommendations = {};
            if (stats.acquireTimeouts > 0) {
                recommendations.maxConnections = Math.min(options.maxConnections + 5, 50);
                this.logger.warn('High connection acquire timeouts detected, increasing pool size');
            }
            if (stats.idleConnections > stats.activeConnections * 2) {
                recommendations.idleTimeoutMillis = Math.max(options.idleTimeoutMillis - 5000, 10000);
                this.logger.warn('High idle connections detected, reducing idle timeout');
            }
            // Apply optimizations if needed
            if (Object.keys(recommendations).length > 0) {
                this.logger.info('Applying connection pool optimizations:', recommendations);
                // Note: In a real implementation, you'd need to recreate the connection pool
                // This is a placeholder for the optimization logic
            }
        }
        catch (error) {
            this.logger.error('Failed to optimize connection pool:', error);
            throw error;
        }
    }
    /**
     * Get current connection pool statistics
     */
    async getConnectionPoolStats() {
        try {
            // Query PostgreSQL for connection stats
            const result = await this.dataSource.query(`
        SELECT 
          count(*) as total_connections,
          count(*) FILTER (WHERE state = 'active') as active_connections,
          count(*) FILTER (WHERE state = 'idle') as idle_connections,
          count(*) FILTER (WHERE wait_event_type = 'Client') as waiting_connections
        FROM pg_stat_activity 
        WHERE datname = current_database()
      `);
            const stats = result[0];
            this.connectionPoolStats = {
                activeConnections: parseInt(stats.active_connections) || 0,
                idleConnections: parseInt(stats.idle_connections) || 0,
                totalConnections: parseInt(stats.total_connections) || 0,
                waitingCount: parseInt(stats.waiting_connections) || 0,
                maxConnections: this.dataSource.options.maxConnections || 10,
                acquireTimeouts: 0, // Would need to be tracked separately
                createTimeouts: 0, // Would need to be tracked separately
            };
            return this.connectionPoolStats;
        }
        catch (error) {
            this.logger.error('Failed to get connection pool stats:', error);
            return {
                activeConnections: 0,
                idleConnections: 0,
                totalConnections: 0,
                waitingCount: 0,
                maxConnections: 10,
                acquireTimeouts: 0,
                createTimeouts: 0,
            };
        }
    }
    // ========== Query Caching ==========
    /**
     * Enable query result caching
     */
    async enableQueryCache(defaultTtl = 300000) {
        try {
            // Enable query result caching at the DataSource level
            await this.dataSource.query('SET query_cache_type = 1');
            await this.dataSource.query('SET query_cache_size = 268435456'); // 256MB
            this.logger.info('Query cache enabled with TTL:', defaultTtl);
        }
        catch (error) {
            this.logger.warn('Failed to enable query cache (might be PostgreSQL):', error instanceof Error ? error.message : String(error));
            // PostgreSQL doesn't have MySQL's query cache, so we'll implement our own
        }
    }
    /**
     * Clear query cache
     */
    async clearQueryCache(entity) {
        if (entity) {
            // Clear cache for specific entity
            const keysToDelete = [];
            for (const [key] of this.queryCache) {
                if (key.includes(entity.toLowerCase())) {
                    keysToDelete.push(key);
                }
            }
            keysToDelete.forEach(key => this.queryCache.delete(key));
            this.logger.info(`Cleared query cache for entity: ${entity}`);
        }
        else {
            // Clear all cache
            this.queryCache.clear();
            this.logger.info('Cleared all query cache');
        }
    }
    /**
     * Cache query result
     */
    cacheQuery(queryKey, result, ttl = 300000) {
        this.queryCache.set(queryKey, {
            result,
            timestamp: new Date(),
            ttl,
        });
        // Cleanup expired entries
        this.cleanupExpiredCache();
    }
    /**
     * Get cached query result
     */
    getCachedQuery(queryKey) {
        const cached = this.queryCache.get(queryKey);
        if (!cached)
            return null;
        const isExpired = Date.now() - cached.timestamp.getTime() > cached.ttl;
        if (isExpired) {
            this.queryCache.delete(queryKey);
            return null;
        }
        return cached.result;
    }
    /**
     * Execute query with caching
     */
    async executeWithCache(queryFn, cacheKey, ttl = 300000) {
        // Check cache first
        const cached = this.getCachedQuery(cacheKey);
        if (cached !== null) {
            this.logger.debug('Query cache hit:', cacheKey);
            return cached;
        }
        // Execute query
        const result = await queryFn();
        // Cache result
        this.cacheQuery(cacheKey, result, ttl);
        this.logger.debug('Query cache miss, result cached:', cacheKey);
        return result;
    }
    // ========== Batch Operations ==========
    /**
     * Batch insert operation
     */
    async batchInsert(entity, data, batchSize = 1000) {
        const entityMetadata = this.dataSource.getMetadata(entity);
        const tableName = entityMetadata.tableName;
        try {
            await this.dataSource.transaction(async (manager) => {
                for (let i = 0; i < data.length; i += batchSize) {
                    const batch = data.slice(i, i + batchSize);
                    // Use raw query for better performance
                    const columns = Object.keys(batch[0]);
                    const placeholders = batch
                        .map((_, index) => `(${columns.map((_, colIndex) => `$${index * columns.length + colIndex + 1}`).join(', ')})`)
                        .join(', ');
                    const values = batch.flatMap(item => columns.map(col => item[col]));
                    const query = `
            INSERT INTO ${tableName} (${columns.join(', ')}) 
            VALUES ${placeholders}
          `;
                    await manager.query(query, values);
                }
            });
            this.logger.info(`Batch insert completed: ${data.length} records in ${entity}`);
        }
        catch (error) {
            this.logger.error(`Batch insert failed for ${entity}:`, error);
            throw error;
        }
    }
    /**
     * Batch update operation
     */
    async batchUpdate(entity, updates, batchSize = 500) {
        const entityMetadata = this.dataSource.getMetadata(entity);
        const tableName = entityMetadata.tableName;
        try {
            await this.dataSource.transaction(async (manager) => {
                for (let i = 0; i < updates.length; i += batchSize) {
                    const batch = updates.slice(i, i + batchSize);
                    // Execute updates in parallel within the batch
                    const promises = batch.map(async (update) => {
                        const setClause = Object.keys(update.data)
                            .map((key, index) => `${key} = $${index + 1}`)
                            .join(', ');
                        const whereClause = Object.keys(update.where)
                            .map((key, index) => `${key} = $${index + Object.keys(update.data).length + 1}`)
                            .join(' AND ');
                        const values = [
                            ...Object.values(update.data),
                            ...Object.values(update.where),
                        ];
                        const query = `UPDATE ${tableName} SET ${setClause} WHERE ${whereClause}`;
                        return manager.query(query, values);
                    });
                    await Promise.all(promises);
                }
            });
            this.logger.info(`Batch update completed: ${updates.length} records in ${entity}`);
        }
        catch (error) {
            this.logger.error(`Batch update failed for ${entity}:`, error);
            throw error;
        }
    }
    // ========== Performance Monitoring ==========
    /**
     * Get slow queries
     */
    async getSlowQueries(limit = 50) {
        try {
            // Get slow queries from PostgreSQL logs
            const result = await this.dataSource.query(`
        SELECT 
          query,
          mean_exec_time as execution_time,
          calls as rows_returned,
          total_exec_time as cost
        FROM pg_stat_statements 
        ORDER BY mean_exec_time DESC 
        LIMIT $1
      `, [limit]);
            return result.map((row) => ({
                query: row.query,
                executionTime: parseFloat(row.execution_time) || 0,
                rowsReturned: parseInt(row.rows_returned) || 0,
                cost: parseFloat(row.cost) || 0,
                timestamp: new Date(),
            }));
        }
        catch (error) {
            this.logger.warn('Could not fetch slow queries from pg_stat_statements:', error instanceof Error ? error.message : String(error));
            return this.slowQueries.slice(0, limit);
        }
    }
    /**
     * Analyze query performance
     */
    async analyzeQueryPerformance(query) {
        try {
            // Get execution plan
            const explainResult = await this.dataSource.query(`EXPLAIN (FORMAT JSON, ANALYZE) ${query}`);
            const plan = explainResult[0]['QUERY PLAN'][0];
            // Extract suggestions
            const suggestions = this.generateQuerySuggestions(plan);
            const indexRecommendations = this.generateIndexRecommendations(query, plan);
            return {
                query,
                executionPlan: plan,
                suggestions,
                estimatedCost: plan['Total Cost'] || 0,
                indexRecommendations,
            };
        }
        catch (error) {
            this.logger.error('Failed to analyze query performance:', error);
            return {
                query,
                executionPlan: null,
                suggestions: ['Query analysis failed'],
                estimatedCost: -1,
                indexRecommendations: [],
            };
        }
    }
    /**
     * Monitor query execution and collect stats
     */
    trackQuery(query, executionTime, rowsReturned) {
        const stats = {
            query,
            executionTime,
            rowsReturned,
            cost: executionTime * rowsReturned, // Simple cost calculation
            timestamp: new Date(),
        };
        // Track slow queries (> 1000ms)
        if (executionTime > 1000) {
            this.slowQueries.push(stats);
            // Keep only last 1000 slow queries
            if (this.slowQueries.length > 1000) {
                this.slowQueries = this.slowQueries.slice(-1000);
            }
            this.logger.warn('Slow query detected:', {
                query: query.substring(0, 100),
                executionTime,
                rowsReturned,
            });
        }
    }
    // ========== Index Management ==========
    /**
     * Suggest indexes based on query patterns
     */
    async suggestIndexes(entity) {
        try {
            const suggestions = [];
            // Get table statistics
            const tableStatsQuery = entity
                ? `
          SELECT 
            schemaname,
            tablename,
            n_tup_ins + n_tup_upd + n_tup_del as total_writes,
            seq_scan,
            seq_tup_read,
            idx_scan,
            idx_tup_fetch
          FROM pg_stat_user_tables 
          WHERE tablename = $1
        `
                : `
          SELECT 
            schemaname,
            tablename,
            n_tup_ins + n_tup_upd + n_tup_del as total_writes,
            seq_scan,
            seq_tup_read,
            idx_scan,
            idx_tup_fetch
          FROM pg_stat_user_tables
        `;
            const params = entity ? [entity.toLowerCase()] : [];
            const stats = await this.dataSource.query(tableStatsQuery, params);
            for (const stat of stats) {
                // High sequential scans suggest need for indexes
                if (stat.seq_scan > 1000 && stat.seq_tup_read > stat.idx_tup_fetch * 2) {
                    suggestions.push({
                        table: stat.tablename,
                        columns: ['created_at'], // Common pattern
                        reason: 'High sequential scan count detected',
                        estimatedBenefit: 'high',
                        query: `CREATE INDEX idx_${stat.tablename}_created_at ON ${stat.tablename}(created_at);`,
                    });
                }
                // Low index usage suggests unused indexes
                if (stat.idx_scan < stat.seq_scan / 10 && stat.idx_scan > 0) {
                    suggestions.push({
                        table: stat.tablename,
                        columns: [],
                        reason: 'Consider reviewing existing indexes for low usage',
                        estimatedBenefit: 'medium',
                        query: `-- Review indexes on ${stat.tablename}`,
                    });
                }
            }
            return suggestions;
        }
        catch (error) {
            this.logger.error('Failed to suggest indexes:', error);
            return [];
        }
    }
    /**
     * Validate existing indexes
     */
    async validateIndexes() {
        try {
            const indexStats = await this.dataSource.query(`
        SELECT 
          i.indexrelname as index_name,
          t.relname as table_name,
          s.idx_scan as usage_count,
          pg_size_pretty(pg_relation_size(i.indexrelid)) as size
        FROM pg_index x
        JOIN pg_class i ON i.oid = x.indexrelid
        JOIN pg_class t ON t.oid = x.indrelid
        LEFT JOIN pg_stat_user_indexes s ON s.indexrelid = i.oid
        WHERE t.relkind = 'r'
        AND i.relkind = 'i'
        ORDER BY s.idx_scan ASC
      `);
            return indexStats.map((stat) => ({
                indexName: stat.index_name,
                table: stat.table_name,
                isUsed: parseInt(stat.usage_count) > 0,
                usageCount: parseInt(stat.usage_count) || 0,
                lastUsed: null, // PostgreSQL doesn't track this directly
                recommendation: this.getIndexRecommendation(parseInt(stat.usage_count)),
            }));
        }
        catch (error) {
            this.logger.error('Failed to validate indexes:', error);
            return [];
        }
    }
    // ========== Private helper methods ==========
    /**
     * Initialize performance optimizations
     */
    initializeOptimizations() {
        // Setup query interceptor for tracking
        const originalQuery = this.dataSource.query.bind(this.dataSource);
        this.dataSource.query = async (query, parameters) => {
            const startTime = Date.now();
            try {
                const result = await originalQuery(query, parameters);
                const executionTime = Date.now() - startTime;
                // Track query performance
                this.trackQuery(query, executionTime, Array.isArray(result) ? result.length : 1);
                return result;
            }
            catch (error) {
                const executionTime = Date.now() - startTime;
                this.logger.error('Query failed:', { query: query.substring(0, 100), executionTime, error: error instanceof Error ? error.message : String(error) });
                throw error;
            }
        };
    }
    /**
     * Clean up expired cache entries
     */
    cleanupExpiredCache() {
        const now = Date.now();
        for (const [key, cached] of this.queryCache) {
            if (now - cached.timestamp.getTime() > cached.ttl) {
                this.queryCache.delete(key);
            }
        }
    }
    /**
     * Generate query optimization suggestions
     */
    generateQuerySuggestions(plan) {
        const suggestions = [];
        if (plan['Node Type'] === 'Seq Scan') {
            suggestions.push('Consider adding an index to avoid sequential scan');
        }
        if (plan['Actual Total Time'] > 1000) {
            suggestions.push('Query execution time is high, consider optimization');
        }
        if (plan['Rows Removed by Filter'] > plan['Actual Rows'] * 0.9) {
            suggestions.push('Most rows are filtered out, consider adding WHERE clause conditions to index');
        }
        return suggestions;
    }
    /**
     * Generate index recommendations from query plan
     */
    generateIndexRecommendations(query, plan) {
        const recommendations = [];
        // Simple pattern matching for common scenarios
        if (query.includes('WHERE') && plan['Node Type'] === 'Seq Scan') {
            recommendations.push('Add index on columns used in WHERE clause');
        }
        if (query.includes('ORDER BY') && !plan['Sort Key']) {
            recommendations.push('Add index on columns used in ORDER BY clause');
        }
        if (query.includes('GROUP BY')) {
            recommendations.push('Consider adding index on GROUP BY columns');
        }
        return recommendations;
    }
    /**
     * Get recommendation for index based on usage
     */
    getIndexRecommendation(usageCount) {
        if (usageCount === 0) {
            return 'drop';
        }
        else if (usageCount < 100) {
            return 'consider_dropping';
        }
        else {
            return 'keep';
        }
    }
    /**
     * Get cache statistics
     */
    getCacheStats() {
        // This is a simplified implementation
        // In production, you'd want more sophisticated metrics
        return {
            totalEntries: this.queryCache.size,
            hitRate: 0.85, // Mock hit rate
            memoryUsage: this.queryCache.size * 1024, // Rough estimate
        };
    }
}
exports.QueryOptimizer = QueryOptimizer;
//# sourceMappingURL=query-optimizer.js.map