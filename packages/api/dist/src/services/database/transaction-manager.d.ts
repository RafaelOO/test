import { DataSource, EntityManager } from 'typeorm';
import { Logger } from '../../types/logger';
export interface TransactionOperation {
    id: string;
    execute: (manager: EntityManager) => Promise<any>;
    rollback?: (manager: EntityManager) => Promise<void>;
    priority?: number;
    timeout?: number;
    retryable?: boolean;
}
export interface TransactionOptions {
    isolationLevel?: 'READ UNCOMMITTED' | 'READ COMMITTED' | 'REPEATABLE READ' | 'SERIALIZABLE';
    timeout?: number;
    maxRetries?: number;
    retryDelay?: number;
    deadlockRetryDelay?: number;
    onRetry?: (attempt: number, error: Error) => void;
    onSuccess?: (result: any) => void;
    onError?: (error: Error) => void;
}
export interface DistributedTransactionResult<T> {
    success: boolean;
    results: T[];
    errors: Error[];
    completedOperations: string[];
    failedOperations: string[];
    totalDuration: number;
}
export interface TransactionStats {
    totalTransactions: number;
    successfulTransactions: number;
    failedTransactions: number;
    retriedTransactions: number;
    deadlockRetries: number;
    avgTransactionDuration: number;
    longestTransaction: number;
    currentActiveTransactions: number;
}
/**
 * Transaction Manager for database operations
 * Handles distributed transactions, rollbacks, deadlock prevention, and retry logic
 */
export declare class TransactionManager {
    private dataSource;
    private logger;
    private stats;
    private activeTransactions;
    constructor(dataSource: DataSource, logger?: Logger);
    /**
     * Execute operation within a transaction with retry logic
     */
    executeInTransaction<T>(operation: (manager: EntityManager) => Promise<T>, options?: TransactionOptions): Promise<T>;
    /**
     * Execute multiple operations in a distributed transaction
     */
    executeDistributed<T>(operations: TransactionOperation[], options?: TransactionOptions): Promise<DistributedTransactionResult<T>>;
    /**
     * Execute operation with custom rollback function
     */
    withRollback<T>(operation: () => Promise<T>, rollbackFn: () => Promise<void>, options?: TransactionOptions): Promise<T>;
    /**
     * Execute operation with deadlock prevention and retry logic
     */
    executeWithRetry<T>(operation: () => Promise<T>, maxRetries?: number, baseDelay?: number): Promise<T>;
    /**
     * Execute multiple operations with deadlock-safe ordering
     */
    executeDeadlockSafe<T>(operations: Array<{
        id: string;
        resourceIds: string[];
        execute: (manager: EntityManager) => Promise<T>;
    }>, options?: TransactionOptions): Promise<T[]>;
    /**
     * Execute operation with savepoints for partial rollback
     */
    executeWithSavepoints<T>(operations: Array<{
        name: string;
        execute: (manager: EntityManager) => Promise<T>;
        onError?: (error: Error, manager: EntityManager) => Promise<void>;
    }>, options?: TransactionOptions): Promise<T[]>;
    /**
     * Get transaction statistics
     */
    getTransactionStats(): TransactionStats;
    /**
     * Reset transaction statistics
     */
    resetStats(): void;
    /**
     * Get active transactions info
     */
    getActiveTransactions(): Array<{
        id: string;
        startTime: Date;
        duration: number;
        operations: string[];
    }>;
    /**
     * Generate unique transaction ID
     */
    private generateTransactionId;
    /**
     * Track transaction start
     */
    private trackTransactionStart;
    /**
     * Track transaction end
     */
    private trackTransactionEnd;
    /**
     * Update transaction statistics
     */
    private updateTransactionStats;
    /**
     * Execute rollback operations
     */
    private executeRollbacks;
    /**
     * Check if error is retryable
     */
    private isRetryableError;
    /**
     * Check if error is a deadlock
     */
    private isDeadlockError;
    /**
     * Sleep for specified milliseconds
     */
    private sleep;
    /**
     * Execute operation with dedicated connection
     */
    executeWithConnection<T>(operation: (manager: EntityManager) => Promise<T>, options?: TransactionOptions): Promise<T>;
    /**
     * Check database connection health
     */
    checkConnectionHealth(): Promise<{
        isHealthy: boolean;
        activeConnections: number;
        maxConnections: number;
        responseTime: number;
    }>;
}
//# sourceMappingURL=transaction-manager.d.ts.map