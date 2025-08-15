"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DatabaseHealthCheck = void 0;
/**
 * Database Health Check Service
 * Monitors database health, performance, and maintenance needs
 */
class DatabaseHealthCheck {
    constructor(dataSource, logger) {
        this.dataSource = dataSource;
        this.logger = logger || console;
    }
    // ========== Connection Health ==========
    /**
     * Check database connection health
     */
    async checkConnection() {
        const startTime = Date.now();
        try {
            // Test basic connection
            await this.dataSource.query('SELECT 1 as health_check');
            // Get database info
            const dbInfo = await this.getDatabaseInfo();
            const connectionInfo = await this.getConnectionInfo();
            const responseTime = Date.now() - startTime;
            // Determine health status
            const isHealthy = responseTime < 1000 && connectionInfo.activeConnections < connectionInfo.maxConnections * 0.8;
            const status = isHealthy ? 'healthy' : responseTime > 5000 ? 'unhealthy' : 'degraded';
            return {
                isHealthy,
                status,
                responseTime,
                lastCheck: new Date(),
                details: {
                    connectionStatus: 'connected',
                    databaseVersion: dbInfo.version,
                    uptime: dbInfo.uptime,
                    activeConnections: connectionInfo.activeConnections,
                    errors: [],
                },
            };
        }
        catch (error) {
            const responseTime = Date.now() - startTime;
            return {
                isHealthy: false,
                status: 'unhealthy',
                responseTime,
                lastCheck: new Date(),
                details: {
                    connectionStatus: 'error',
                    databaseVersion: 'unknown',
                    uptime: 'unknown',
                    activeConnections: 0,
                    errors: [error instanceof Error ? error.message : String(error)],
                },
            };
        }
    }
    /**
     * Check replication status (if applicable)
     */
    async checkReplication() {
        try {
            // Check if this is a primary or replica
            const replicationResult = await this.dataSource.query(`
        SELECT 
          pg_is_in_recovery() as is_replica,
          CASE 
            WHEN pg_is_in_recovery() THEN 
              EXTRACT(EPOCH FROM (now() - pg_last_xact_replay_timestamp()))
            ELSE 0
          END as replication_lag
      `);
            const isReplica = replicationResult[0].is_replica;
            const lagSeconds = parseFloat(replicationResult[0].replication_lag) || 0;
            if (!isReplica) {
                // Primary server - check for connected replicas
                const replicas = await this.dataSource.query(`
          SELECT 
            client_addr,
            state,
            sync_state,
            sent_lsn,
            write_lsn,
            flush_lsn,
            replay_lsn,
            sync_priority
          FROM pg_stat_replication
        `);
                return {
                    isReplicated: replicas.length > 0,
                    replicationLag: 0,
                    primaryServer: 'this_server',
                    replicaServers: replicas.map((r) => r.client_addr).filter(Boolean),
                    lastSyncTime: new Date(),
                    status: 'healthy',
                };
            }
            else {
                // Replica server
                const status = lagSeconds < 5 ? 'healthy' : lagSeconds < 30 ? 'lagging' : 'broken';
                return {
                    isReplicated: true,
                    replicationLag: lagSeconds,
                    primaryServer: 'unknown', // Would need additional query to determine
                    replicaServers: [],
                    lastSyncTime: new Date(),
                    status,
                };
            }
        }
        catch (error) {
            this.logger.error('Failed to check replication status:', error);
            return {
                isReplicated: false,
                replicationLag: -1,
                primaryServer: 'unknown',
                replicaServers: [],
                lastSyncTime: new Date(),
                status: 'broken',
            };
        }
    }
    // ========== Performance Metrics ==========
    /**
     * Get connection pool statistics
     */
    async getConnectionPoolStats() {
        try {
            const result = await this.dataSource.query(`
        SELECT 
          count(*) as total_connections,
          count(*) FILTER (WHERE state = 'active') as active_connections,
          count(*) FILTER (WHERE state = 'idle') as idle_connections,
          setting::int as max_connections
        FROM pg_stat_activity, pg_settings 
        WHERE pg_settings.name = 'max_connections'
        AND datname = current_database()
      `);
            const stats = result[0];
            return {
                active: parseInt(stats.active_connections) || 0,
                idle: parseInt(stats.idle_connections) || 0,
                total: parseInt(stats.total_connections) || 0,
                maxConnections: parseInt(stats.max_connections) || 100,
            };
        }
        catch (error) {
            this.logger.error('Failed to get connection pool stats:', error);
            return {
                active: 0,
                idle: 0,
                total: 0,
                maxConnections: 100,
            };
        }
    }
    /**
     * Get database size statistics
     */
    async getDatabaseSize() {
        try {
            // Get total database size
            const dbSizeResult = await this.dataSource.query(`
        SELECT 
          pg_size_pretty(pg_database_size(current_database())) as total_size,
          pg_database_size(current_database()) as total_size_bytes
      `);
            // Get table sizes
            const tableSizesResult = await this.dataSource.query(`
        SELECT 
          schemaname,
          tablename,
          pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size,
          pg_total_relation_size(schemaname||'.'||tablename) as size_bytes,
          n_tup_ins + n_tup_upd + n_tup_del as total_writes,
          n_tup_ins as inserts,
          n_tup_upd as updates,
          n_tup_del as deletes,
          n_live_tup as row_count
        FROM pg_stat_user_tables 
        ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
      `);
            // Get index sizes
            const indexSizesResult = await this.dataSource.query(`
        SELECT 
          schemaname,
          tablename,
          indexname,
          pg_size_pretty(pg_relation_size(indexrelid)) as size,
          pg_relation_size(indexrelid) as size_bytes
        FROM pg_stat_user_indexes 
        ORDER BY pg_relation_size(indexrelid) DESC
      `);
            const tablesSizes = tableSizesResult.map((row) => ({
                tableName: row.tablename,
                size: row.size,
                sizeBytes: parseInt(row.size_bytes),
                rowCount: parseInt(row.row_count) || 0,
            }));
            const indexesSizes = indexSizesResult.map((row) => ({
                indexName: row.indexname,
                tableName: row.tablename,
                size: row.size,
                sizeBytes: parseInt(row.size_bytes),
            }));
            return {
                totalSize: dbSizeResult[0].total_size,
                totalSizeBytes: parseInt(dbSizeResult[0].total_size_bytes),
                tablesSizes,
                indexesSizes,
                largestTables: tablesSizes.slice(0, 10),
            };
        }
        catch (error) {
            this.logger.error('Failed to get database size:', error);
            return {
                totalSize: 'unknown',
                totalSizeBytes: 0,
                tablesSizes: [],
                indexesSizes: [],
                largestTables: [],
            };
        }
    }
    /**
     * Get detailed table statistics
     */
    async getTableStats() {
        try {
            const result = await this.dataSource.query(`
        SELECT 
          schemaname,
          tablename,
          n_live_tup as row_count,
          pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size,
          pg_total_relation_size(schemaname||'.'||tablename) as size_bytes,
          seq_scan as sequential_scans,
          seq_tup_read as sequential_tuples_read,
          idx_scan as index_scans,
          idx_tup_fetch as index_tuples_read,
          n_tup_ins as inserts,
          n_tup_upd as updates,
          n_tup_del as deletes,
          last_vacuum,
          last_analyze,
          vacuum_count,
          analyze_count
        FROM pg_stat_user_tables 
        ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
      `);
            return result.map((row) => {
                const recommendations = [];
                // Generate recommendations
                if (row.sequential_scans > row.index_scans * 2) {
                    recommendations.push('High sequential scan ratio - consider adding indexes');
                }
                if (!row.last_vacuum || Date.now() - new Date(row.last_vacuum).getTime() > 7 * 24 * 60 * 60 * 1000) {
                    recommendations.push('Table needs vacuuming');
                }
                if (!row.last_analyze || Date.now() - new Date(row.last_analyze).getTime() > 7 * 24 * 60 * 60 * 1000) {
                    recommendations.push('Table needs analyzing for query optimizer');
                }
                if (parseInt(row.size_bytes) > 1024 * 1024 * 100) { // > 100MB
                    recommendations.push('Large table - monitor growth and consider partitioning');
                }
                return {
                    tableName: row.tablename,
                    rowCount: parseInt(row.row_count) || 0,
                    size: row.size,
                    sizeBytes: parseInt(row.size_bytes),
                    sequentialScans: parseInt(row.sequential_scans) || 0,
                    sequentialTuplesRead: parseInt(row.sequential_tuples_read) || 0,
                    indexScans: parseInt(row.index_scans) || 0,
                    indexTuplesRead: parseInt(row.index_tuples_read) || 0,
                    inserts: parseInt(row.inserts) || 0,
                    updates: parseInt(row.updates) || 0,
                    deletes: parseInt(row.deletes) || 0,
                    lastVacuum: row.last_vacuum ? new Date(row.last_vacuum) : null,
                    lastAnalyze: row.last_analyze ? new Date(row.last_analyze) : null,
                    isHealthy: recommendations.length === 0,
                    recommendations,
                };
            });
        }
        catch (error) {
            this.logger.error('Failed to get table stats:', error);
            return [];
        }
    }
    // ========== Maintenance Operations ==========
    /**
     * Run VACUUM on all tables
     */
    async vacuum(tableName) {
        try {
            if (tableName) {
                this.logger.info(`Running VACUUM on table: ${tableName}`);
                await this.dataSource.query(`VACUUM ${tableName}`);
            }
            else {
                this.logger.info('Running VACUUM on all tables');
                await this.dataSource.query('VACUUM');
            }
            this.logger.info('VACUUM completed successfully');
        }
        catch (error) {
            this.logger.error('VACUUM failed:', error);
            throw error;
        }
    }
    /**
     * Run ANALYZE on all tables
     */
    async analyze(tableName) {
        try {
            if (tableName) {
                this.logger.info(`Running ANALYZE on table: ${tableName}`);
                await this.dataSource.query(`ANALYZE ${tableName}`);
            }
            else {
                this.logger.info('Running ANALYZE on all tables');
                await this.dataSource.query('ANALYZE');
            }
            this.logger.info('ANALYZE completed successfully');
        }
        catch (error) {
            this.logger.error('ANALYZE failed:', error);
            throw error;
        }
    }
    /**
     * Reindex tables
     */
    async reindex(tableName) {
        try {
            if (tableName) {
                this.logger.info(`Running REINDEX on table: ${tableName}`);
                await this.dataSource.query(`REINDEX TABLE ${tableName}`);
            }
            else {
                this.logger.info('Running REINDEX on database');
                await this.dataSource.query('REINDEX DATABASE current_database()');
            }
            this.logger.info('REINDEX completed successfully');
        }
        catch (error) {
            this.logger.error('REINDEX failed:', error);
            throw error;
        }
    }
    /**
     * Clean up old data based on retention policies
     */
    async cleanupOldData(retentionDays = 90) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - retentionDays);
        try {
            let auditLogsDeleted = 0;
            let sessionsDeleted = 0;
            await this.dataSource.transaction(async (manager) => {
                // Clean up old audit logs
                const auditResult = await manager.query('DELETE FROM audit_log WHERE created_at < $1', [cutoffDate]);
                auditLogsDeleted = auditResult[1] || 0;
                // Clean up old expired sessions
                const sessionResult = await manager.query('DELETE FROM user_sessions WHERE expires_at < $1 AND created_at < $2', [new Date(), cutoffDate]);
                sessionsDeleted = sessionResult[1] || 0;
            });
            const totalCleaned = auditLogsDeleted + sessionsDeleted;
            this.logger.info('Data cleanup completed:', {
                auditLogsDeleted,
                sessionsDeleted,
                totalCleaned,
                cutoffDate,
            });
            return {
                auditLogsDeleted,
                sessionsDeleted,
                totalCleaned,
            };
        }
        catch (error) {
            this.logger.error('Data cleanup failed:', error);
            throw error;
        }
    }
    // ========== Monitoring and Alerts ==========
    /**
     * Get comprehensive database metrics
     */
    async getDatabaseMetrics() {
        try {
            const connections = await this.getConnectionPoolStats();
            const replication = await this.checkReplication();
            // Get query statistics
            const queryStats = await this.dataSource.query(`
        SELECT 
          sum(calls) / GREATEST(EXTRACT(EPOCH FROM (now() - stats_reset)), 1) as queries_per_second,
          sum(calls) FILTER (WHERE mean_exec_time > 1000) as slow_queries,
          avg(mean_exec_time) as avg_query_time
        FROM pg_stat_statements 
        WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
      `);
            // Get lock statistics
            const lockStats = await this.dataSource.query(`
        SELECT 
          count(*) as total_locks,
          count(*) FILTER (WHERE NOT granted) as waiting_locks,
          count(DISTINCT blocked_locks.pid) as blocked_queries
        FROM pg_locks granted_locks
        LEFT JOIN pg_locks blocked_locks ON (
          granted_locks.locktype = blocked_locks.locktype AND
          granted_locks.database IS NOT DISTINCT FROM blocked_locks.database AND
          granted_locks.relation IS NOT DISTINCT FROM blocked_locks.relation AND
          granted_locks.page IS NOT DISTINCT FROM blocked_locks.page AND
          granted_locks.tuple IS NOT DISTINCT FROM blocked_locks.tuple AND
          granted_locks.virtualxid IS NOT DISTINCT FROM blocked_locks.virtualxid AND
          granted_locks.transactionid IS NOT DISTINCT FROM blocked_locks.transactionid AND
          granted_locks.classid IS NOT DISTINCT FROM blocked_locks.classid AND
          granted_locks.objid IS NOT DISTINCT FROM blocked_locks.objid AND
          granted_locks.objsubid IS NOT DISTINCT FROM blocked_locks.objsubid AND
          granted_locks.pid != blocked_locks.pid
        )
      `);
            const queries = queryStats[0] || {};
            const locks = lockStats[0] || {};
            return {
                connections,
                queries: {
                    queriesPerSecond: parseFloat(queries.queries_per_second) || 0,
                    slowQueries: parseInt(queries.slow_queries) || 0,
                    avgQueryTime: parseFloat(queries.avg_query_time) || 0,
                },
                locks: {
                    totalLocks: parseInt(locks.total_locks) || 0,
                    waitingLocks: parseInt(locks.waiting_locks) || 0,
                    blockedQueries: parseInt(locks.blocked_queries) || 0,
                },
                replication,
            };
        }
        catch (error) {
            this.logger.error('Failed to get database metrics:', error);
            return {
                connections: { active: 0, idle: 0, total: 0, maxConnections: 100 },
                queries: { queriesPerSecond: 0, slowQueries: 0, avgQueryTime: 0 },
                locks: { totalLocks: 0, waitingLocks: 0, blockedQueries: 0 },
                replication: null,
            };
        }
    }
    /**
     * Check for potential issues and generate alerts
     */
    async checkForIssues() {
        const issues = [];
        try {
            const metrics = await this.getDatabaseMetrics();
            const health = await this.checkConnection();
            // Connection issues
            if (metrics.connections.active / metrics.connections.maxConnections > 0.8) {
                issues.push({
                    severity: 'high',
                    type: 'connection_limit',
                    message: 'Database connection pool is near capacity',
                    recommendation: 'Consider increasing max_connections or optimizing connection usage',
                    metric: metrics.connections.active / metrics.connections.maxConnections,
                });
            }
            // Performance issues
            if (metrics.queries.avgQueryTime > 1000) {
                issues.push({
                    severity: 'medium',
                    type: 'slow_queries',
                    message: 'Average query execution time is high',
                    recommendation: 'Analyze slow queries and add appropriate indexes',
                    metric: metrics.queries.avgQueryTime,
                });
            }
            // Lock contention
            if (metrics.locks.blockedQueries > 5) {
                issues.push({
                    severity: 'medium',
                    type: 'lock_contention',
                    message: 'High number of blocked queries detected',
                    recommendation: 'Review long-running transactions and optimize query patterns',
                    metric: metrics.locks.blockedQueries,
                });
            }
            // Health issues
            if (!health.isHealthy) {
                issues.push({
                    severity: health.status === 'unhealthy' ? 'critical' : 'high',
                    type: 'database_health',
                    message: `Database health status: ${health.status}`,
                    recommendation: 'Check database logs and connection settings',
                    metric: health.responseTime,
                });
            }
            // Replication issues
            if (metrics.replication && metrics.replication.status !== 'healthy') {
                issues.push({
                    severity: metrics.replication.status === 'broken' ? 'critical' : 'high',
                    type: 'replication_lag',
                    message: `Replication status: ${metrics.replication.status}`,
                    recommendation: 'Check replication configuration and network connectivity',
                    metric: metrics.replication.replicationLag,
                });
            }
            return issues;
        }
        catch (error) {
            this.logger.error('Failed to check for issues:', error);
            return [{
                    severity: 'critical',
                    type: 'monitoring_error',
                    message: 'Health check monitoring failed',
                    recommendation: 'Check database connectivity and monitoring configuration',
                }];
        }
    }
    // ========== Private helper methods ==========
    /**
     * Get basic database information
     */
    async getDatabaseInfo() {
        try {
            const versionResult = await this.dataSource.query('SELECT version() as version');
            const uptimeResult = await this.dataSource.query(`
        SELECT 
          EXTRACT(EPOCH FROM (now() - pg_postmaster_start_time())) as uptime_seconds
      `);
            const uptimeSeconds = parseInt(uptimeResult[0].uptime_seconds);
            const uptimeHours = Math.floor(uptimeSeconds / 3600);
            const uptimeDays = Math.floor(uptimeHours / 24);
            return {
                version: versionResult[0].version.split(' ')[0] + ' ' + versionResult[0].version.split(' ')[1],
                uptime: `${uptimeDays}d ${uptimeHours % 24}h`,
            };
        }
        catch (error) {
            return {
                version: 'unknown',
                uptime: 'unknown',
            };
        }
    }
    /**
     * Get connection information
     */
    async getConnectionInfo() {
        try {
            const result = await this.dataSource.query(`
        SELECT 
          count(*) FILTER (WHERE state = 'active') as active_connections,
          setting::int as max_connections
        FROM pg_stat_activity, pg_settings 
        WHERE pg_settings.name = 'max_connections'
        AND datname = current_database()
      `);
            return {
                activeConnections: parseInt(result[0].active_connections) || 0,
                maxConnections: parseInt(result[0].max_connections) || 100,
            };
        }
        catch (error) {
            return {
                activeConnections: 0,
                maxConnections: 100,
            };
        }
    }
}
exports.DatabaseHealthCheck = DatabaseHealthCheck;
//# sourceMappingURL=health-check.js.map