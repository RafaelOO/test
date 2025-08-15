import { DataSource } from 'typeorm';
import { Logger } from '../../types/logger';
export interface QueryStats {
    query: string;
    executionTime: number;
    rowsReturned: number;
    cost: number;
    timestamp: Date;
}
export interface QueryAnalysis {
    query: string;
    executionPlan: any;
    suggestions: string[];
    estimatedCost: number;
    indexRecommendations: string[];
}
export interface IndexSuggestion {
    table: string;
    columns: string[];
    reason: string;
    estimatedBenefit: 'high' | 'medium' | 'low';
    query: string;
}
export interface IndexValidation {
    indexName: string;
    table: string;
    isUsed: boolean;
    usageCount: number;
    lastUsed: Date | null;
    recommendation: 'keep' | 'consider_dropping' | 'drop';
}
export interface PoolStats {
    activeConnections: number;
    idleConnections: number;
    totalConnections: number;
    waitingCount: number;
    maxConnections: number;
    acquireTimeouts: number;
    createTimeouts: number;
}
export interface UpdateData<T> {
    where: Partial<T>;
    data: Partial<T>;
}
/**
 * Query Optimizer Service for database performance optimization
 * Handles connection pooling, query caching, batch operations, and performance monitoring
 */
export declare class QueryOptimizer {
    private dataSource;
    private slowQueries;
    private queryCache;
    private connectionPoolStats;
    private logger;
    constructor(dataSource: DataSource, logger?: Logger);
    /**
     * Optimize connection pool settings
     */
    optimizeConnectionPool(): Promise<void>;
    /**
     * Get current connection pool statistics
     */
    getConnectionPoolStats(): Promise<PoolStats>;
    /**
     * Enable query result caching
     */
    enableQueryCache(defaultTtl?: number): Promise<void>;
    /**
     * Clear query cache
     */
    clearQueryCache(entity?: string): Promise<void>;
    /**
     * Cache query result
     */
    private cacheQuery;
    /**
     * Get cached query result
     */
    private getCachedQuery;
    /**
     * Execute query with caching
     */
    executeWithCache<T>(queryFn: () => Promise<T>, cacheKey: string, ttl?: number): Promise<T>;
    /**
     * Batch insert operation
     */
    batchInsert<T>(entity: string, data: T[], batchSize?: number): Promise<void>;
    /**
     * Batch update operation
     */
    batchUpdate<T>(entity: string, updates: UpdateData<T>[], batchSize?: number): Promise<void>;
    /**
     * Get slow queries
     */
    getSlowQueries(limit?: number): Promise<QueryStats[]>;
    /**
     * Analyze query performance
     */
    analyzeQueryPerformance(query: string): Promise<QueryAnalysis>;
    /**
     * Monitor query execution and collect stats
     */
    trackQuery(query: string, executionTime: number, rowsReturned: number): void;
    /**
     * Suggest indexes based on query patterns
     */
    suggestIndexes(entity?: string): Promise<IndexSuggestion[]>;
    /**
     * Validate existing indexes
     */
    validateIndexes(): Promise<IndexValidation[]>;
    /**
     * Initialize performance optimizations
     */
    private initializeOptimizations;
    /**
     * Clean up expired cache entries
     */
    private cleanupExpiredCache;
    /**
     * Generate query optimization suggestions
     */
    private generateQuerySuggestions;
    /**
     * Generate index recommendations from query plan
     */
    private generateIndexRecommendations;
    /**
     * Get recommendation for index based on usage
     */
    private getIndexRecommendation;
    /**
     * Get cache statistics
     */
    getCacheStats(): {
        totalEntries: number;
        hitRate: number;
        memoryUsage: number;
    };
}
//# sourceMappingURL=query-optimizer.d.ts.map