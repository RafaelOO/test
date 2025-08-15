import { DataSource } from 'typeorm';
import { Logger } from '../../types/logger';
export interface HealthStatus {
    isHealthy: boolean;
    status: 'healthy' | 'degraded' | 'unhealthy';
    responseTime: number;
    lastCheck: Date;
    details: {
        connectionStatus: 'connected' | 'disconnected' | 'error';
        databaseVersion: string;
        uptime: string;
        activeConnections: number;
        errors: string[];
    };
}
export interface ReplicationStatus {
    isReplicated: boolean;
    replicationLag: number;
    primaryServer: string;
    replicaServers: string[];
    lastSyncTime: Date;
    status: 'healthy' | 'lagging' | 'broken';
}
export interface SizeStats {
    totalSize: string;
    totalSizeBytes: number;
    tablesSizes: Array<{
        tableName: string;
        size: string;
        sizeBytes: number;
        rowCount: number;
    }>;
    indexesSizes: Array<{
        indexName: string;
        tableName: string;
        size: string;
        sizeBytes: number;
    }>;
    largestTables: Array<{
        tableName: string;
        size: string;
        sizeBytes: number;
    }>;
}
export interface TableStats {
    tableName: string;
    rowCount: number;
    size: string;
    sizeBytes: number;
    sequentialScans: number;
    sequentialTuplesRead: number;
    indexScans: number;
    indexTuplesRead: number;
    inserts: number;
    updates: number;
    deletes: number;
    lastVacuum: Date | null;
    lastAnalyze: Date | null;
    isHealthy: boolean;
    recommendations: string[];
}
export interface DatabaseMetrics {
    connections: {
        active: number;
        idle: number;
        total: number;
        maxConnections: number;
    };
    queries: {
        queriesPerSecond: number;
        slowQueries: number;
        avgQueryTime: number;
    };
    locks: {
        totalLocks: number;
        waitingLocks: number;
        blockedQueries: number;
    };
    replication: ReplicationStatus | null;
}
/**
 * Database Health Check Service
 * Monitors database health, performance, and maintenance needs
 */
export declare class DatabaseHealthCheck {
    private dataSource;
    private logger;
    constructor(dataSource: DataSource, logger?: Logger);
    /**
     * Check database connection health
     */
    checkConnection(): Promise<HealthStatus>;
    /**
     * Check replication status (if applicable)
     */
    checkReplication(): Promise<ReplicationStatus>;
    /**
     * Get connection pool statistics
     */
    getConnectionPoolStats(): Promise<DatabaseMetrics['connections']>;
    /**
     * Get database size statistics
     */
    getDatabaseSize(): Promise<SizeStats>;
    /**
     * Get detailed table statistics
     */
    getTableStats(): Promise<TableStats[]>;
    /**
     * Run VACUUM on all tables
     */
    vacuum(tableName?: string): Promise<void>;
    /**
     * Run ANALYZE on all tables
     */
    analyze(tableName?: string): Promise<void>;
    /**
     * Reindex tables
     */
    reindex(tableName?: string): Promise<void>;
    /**
     * Clean up old data based on retention policies
     */
    cleanupOldData(retentionDays?: number): Promise<{
        auditLogsDeleted: number;
        sessionsDeleted: number;
        totalCleaned: number;
    }>;
    /**
     * Get comprehensive database metrics
     */
    getDatabaseMetrics(): Promise<DatabaseMetrics>;
    /**
     * Check for potential issues and generate alerts
     */
    checkForIssues(): Promise<Array<{
        severity: 'low' | 'medium' | 'high' | 'critical';
        type: string;
        message: string;
        recommendation: string;
        metric?: number;
    }>>;
    /**
     * Get basic database information
     */
    private getDatabaseInfo;
    /**
     * Get connection information
     */
    private getConnectionInfo;
}
//# sourceMappingURL=health-check.d.ts.map