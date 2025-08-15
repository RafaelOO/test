"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TransactionManager = void 0;
/**
 * Transaction Manager for database operations
 * Handles distributed transactions, rollbacks, deadlock prevention, and retry logic
 */
class TransactionManager {
    constructor(dataSource, logger) {
        this.dataSource = dataSource;
        this.activeTransactions = new Map();
        this.logger = logger || console;
        this.stats = {
            totalTransactions: 0,
            successfulTransactions: 0,
            failedTransactions: 0,
            retriedTransactions: 0,
            deadlockRetries: 0,
            avgTransactionDuration: 0,
            longestTransaction: 0,
            currentActiveTransactions: 0,
        };
    }
    // ========== Basic Transaction Wrapper ==========
    /**
     * Execute operation within a transaction with retry logic
     */
    async executeInTransaction(operation, options) {
        const transactionId = this.generateTransactionId();
        const startTime = Date.now();
        const opts = {
            isolationLevel: 'READ COMMITTED',
            timeout: 30000, // 30 seconds
            maxRetries: 3,
            retryDelay: 1000,
            deadlockRetryDelay: 100,
            onRetry: () => { },
            onSuccess: () => { },
            onError: () => { },
            ...options,
        };
        let attempt = 0;
        let lastError;
        this.trackTransactionStart(transactionId, ['single_operation']);
        while (attempt <= opts.maxRetries) {
            const queryRunner = this.dataSource.createQueryRunner();
            try {
                await queryRunner.connect();
                await queryRunner.startTransaction(opts.isolationLevel);
                // Set transaction timeout
                await queryRunner.query(`SET statement_timeout = ${opts.timeout}`);
                const result = await operation(queryRunner.manager);
                await queryRunner.commitTransaction();
                // Success metrics
                this.updateTransactionStats(transactionId, startTime, true, attempt > 0);
                this.trackTransactionEnd(transactionId);
                opts.onSuccess(result);
                return result;
            }
            catch (error) {
                await queryRunner.rollbackTransaction();
                lastError = error instanceof Error ? error : new Error(String(error));
                // Check if this is a retryable error
                const isRetryable = this.isRetryableError(lastError);
                const isDeadlock = this.isDeadlockError(lastError);
                if (attempt >= opts.maxRetries || !isRetryable) {
                    this.updateTransactionStats(transactionId, startTime, false, attempt > 0);
                    this.trackTransactionEnd(transactionId);
                    this.logger.error('Transaction failed after retries:', {
                        transactionId,
                        attempt: attempt + 1,
                        error: lastError.message,
                        duration: Date.now() - startTime,
                    });
                    opts.onError(lastError);
                    throw lastError;
                }
                // Retry logic
                attempt++;
                const delay = isDeadlock ? opts.deadlockRetryDelay : opts.retryDelay;
                if (isDeadlock) {
                    this.stats.deadlockRetries++;
                }
                this.logger.warn('Transaction failed, retrying:', {
                    transactionId,
                    attempt,
                    error: lastError.message,
                    retryDelay: delay,
                });
                opts.onRetry(attempt, lastError);
                // Wait before retry with exponential backoff
                await this.sleep(delay * Math.pow(2, attempt - 1));
            }
            finally {
                await queryRunner.release();
            }
        }
        throw lastError;
    }
    // ========== Distributed Transactions ==========
    /**
     * Execute multiple operations in a distributed transaction
     */
    async executeDistributed(operations, options) {
        const transactionId = this.generateTransactionId();
        const startTime = Date.now();
        const sortedOperations = operations.sort((a, b) => (a.priority || 0) - (b.priority || 0));
        const results = [];
        const errors = [];
        const completedOperations = [];
        const failedOperations = [];
        this.trackTransactionStart(transactionId, sortedOperations.map(op => op.id));
        const queryRunner = this.dataSource.createQueryRunner();
        try {
            await queryRunner.connect();
            await queryRunner.startTransaction(options?.isolationLevel || 'READ COMMITTED');
            // Set transaction timeout
            const timeout = options?.timeout || 30000;
            await queryRunner.query(`SET statement_timeout = ${timeout}`);
            // Execute operations in order
            for (const operation of sortedOperations) {
                try {
                    this.logger.debug(`Executing operation: ${operation.id}`);
                    const operationStartTime = Date.now();
                    const result = await operation.execute(queryRunner.manager);
                    const operationDuration = Date.now() - operationStartTime;
                    results.push(result);
                    completedOperations.push(operation.id);
                    this.logger.debug(`Operation ${operation.id} completed in ${operationDuration}ms`);
                }
                catch (error) {
                    const errorObj = error instanceof Error ? error : new Error(String(error));
                    this.logger.error(`Operation ${operation.id} failed:`, errorObj);
                    errors.push(errorObj);
                    failedOperations.push(operation.id);
                    // If any operation fails, rollback all
                    throw errorObj;
                }
            }
            await queryRunner.commitTransaction();
            this.updateTransactionStats(transactionId, startTime, true, false);
            this.trackTransactionEnd(transactionId);
            return {
                success: true,
                results,
                errors: [],
                completedOperations,
                failedOperations: [],
                totalDuration: Date.now() - startTime,
            };
        }
        catch (error) {
            try {
                await queryRunner.rollbackTransaction();
                // Execute custom rollback operations for completed operations
                await this.executeRollbacks(queryRunner.manager, sortedOperations, completedOperations);
            }
            catch (rollbackError) {
                const rollbackErrorObj = rollbackError instanceof Error ? rollbackError : new Error(String(rollbackError));
                this.logger.error('Rollback failed:', rollbackErrorObj);
                errors.push(rollbackErrorObj);
            }
            this.updateTransactionStats(transactionId, startTime, false, false);
            this.trackTransactionEnd(transactionId);
            return {
                success: false,
                results,
                errors,
                completedOperations,
                failedOperations,
                totalDuration: Date.now() - startTime,
            };
        }
        finally {
            await queryRunner.release();
        }
    }
    // ========== Rollback Handling ==========
    /**
     * Execute operation with custom rollback function
     */
    async withRollback(operation, rollbackFn, options) {
        const transactionId = this.generateTransactionId();
        const startTime = Date.now();
        this.trackTransactionStart(transactionId, ['operation_with_rollback']);
        try {
            const result = await this.executeInTransaction(async (manager) => {
                return await operation();
            }, options);
            this.trackTransactionEnd(transactionId);
            return result;
        }
        catch (error) {
            const errorObj = error instanceof Error ? error : new Error(String(error));
            this.logger.warn('Operation failed, executing custom rollback:', {
                transactionId,
                error: errorObj.message,
            });
            try {
                await rollbackFn();
                this.logger.info('Custom rollback completed successfully');
            }
            catch (rollbackError) {
                this.logger.error('Custom rollback failed:', rollbackError);
                // Don't throw rollback error, throw original error
            }
            this.trackTransactionEnd(transactionId);
            throw errorObj;
        }
    }
    // ========== Deadlock Prevention ==========
    /**
     * Execute operation with deadlock prevention and retry logic
     */
    async executeWithRetry(operation, maxRetries = 3, baseDelay = 100) {
        let attempt = 0;
        let lastError;
        while (attempt <= maxRetries) {
            try {
                return await operation();
            }
            catch (error) {
                lastError = error instanceof Error ? error : new Error(String(error));
                if (attempt >= maxRetries || !this.isRetryableError(lastError)) {
                    throw lastError;
                }
                const isDeadlock = this.isDeadlockError(lastError);
                if (isDeadlock) {
                    this.stats.deadlockRetries++;
                }
                attempt++;
                // Exponential backoff with jitter for deadlock prevention
                const delay = baseDelay * Math.pow(2, attempt - 1) + Math.random() * 100;
                this.logger.warn('Operation failed, retrying:', {
                    attempt,
                    error: lastError.message,
                    isDeadlock,
                    retryDelay: delay,
                });
                await this.sleep(delay);
            }
        }
        throw lastError;
    }
    /**
     * Execute multiple operations with deadlock-safe ordering
     */
    async executeDeadlockSafe(operations, options) {
        // Sort operations by resource IDs to prevent deadlocks
        const sortedOperations = operations.sort((a, b) => {
            const aIds = a.resourceIds.sort().join(',');
            const bIds = b.resourceIds.sort().join(',');
            return aIds.localeCompare(bIds);
        });
        const transactionOperations = sortedOperations.map((op, index) => ({
            id: op.id,
            priority: index,
            execute: op.execute,
        }));
        const result = await this.executeDistributed(transactionOperations, options);
        if (!result.success) {
            throw new Error(`Deadlock-safe execution failed: ${result.errors.map(e => e.message).join(', ')}`);
        }
        return result.results;
    }
    // ========== Savepoints ==========
    /**
     * Execute operation with savepoints for partial rollback
     */
    async executeWithSavepoints(operations, options) {
        const transactionId = this.generateTransactionId();
        const results = [];
        this.trackTransactionStart(transactionId, operations.map(op => op.name));
        return await this.executeInTransaction(async (manager) => {
            for (const operation of operations) {
                const savepointName = `sp_${operation.name}_${Date.now()}`;
                try {
                    // Create savepoint
                    await manager.query(`SAVEPOINT ${savepointName}`);
                    // Execute operation
                    const result = await operation.execute(manager);
                    results.push(result);
                    // Release savepoint if successful
                    await manager.query(`RELEASE SAVEPOINT ${savepointName}`);
                }
                catch (error) {
                    const errorObj = error instanceof Error ? error : new Error(String(error));
                    this.logger.error(`Operation ${operation.name} failed, rolling back to savepoint:`, errorObj);
                    // Rollback to savepoint
                    await manager.query(`ROLLBACK TO SAVEPOINT ${savepointName}`);
                    // Execute custom error handling if provided
                    if (operation.onError) {
                        await operation.onError(errorObj, manager);
                    }
                    throw errorObj;
                }
            }
            this.trackTransactionEnd(transactionId);
            return results;
        }, options);
    }
    // ========== Statistics and Monitoring ==========
    /**
     * Get transaction statistics
     */
    getTransactionStats() {
        return { ...this.stats };
    }
    /**
     * Reset transaction statistics
     */
    resetStats() {
        this.stats = {
            totalTransactions: 0,
            successfulTransactions: 0,
            failedTransactions: 0,
            retriedTransactions: 0,
            deadlockRetries: 0,
            avgTransactionDuration: 0,
            longestTransaction: 0,
            currentActiveTransactions: this.activeTransactions.size,
        };
    }
    /**
     * Get active transactions info
     */
    getActiveTransactions() {
        return Array.from(this.activeTransactions.entries()).map(([id, info]) => ({
            id,
            startTime: info.startTime,
            duration: Date.now() - info.startTime.getTime(),
            operations: info.operations,
        }));
    }
    // ========== Private Helper Methods ==========
    /**
     * Generate unique transaction ID
     */
    generateTransactionId() {
        return `tx_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    }
    /**
     * Track transaction start
     */
    trackTransactionStart(transactionId, operations) {
        this.activeTransactions.set(transactionId, {
            startTime: new Date(),
            operations,
        });
        this.stats.currentActiveTransactions = this.activeTransactions.size;
        this.stats.totalTransactions++;
    }
    /**
     * Track transaction end
     */
    trackTransactionEnd(transactionId) {
        this.activeTransactions.delete(transactionId);
        this.stats.currentActiveTransactions = this.activeTransactions.size;
    }
    /**
     * Update transaction statistics
     */
    updateTransactionStats(transactionId, startTime, success, wasRetried) {
        const duration = Date.now() - startTime;
        if (success) {
            this.stats.successfulTransactions++;
        }
        else {
            this.stats.failedTransactions++;
        }
        if (wasRetried) {
            this.stats.retriedTransactions++;
        }
        // Update average duration
        const totalSuccessful = this.stats.successfulTransactions;
        this.stats.avgTransactionDuration =
            (this.stats.avgTransactionDuration * (totalSuccessful - 1) + duration) / totalSuccessful;
        // Update longest transaction
        if (duration > this.stats.longestTransaction) {
            this.stats.longestTransaction = duration;
        }
    }
    /**
     * Execute rollback operations
     */
    async executeRollbacks(manager, operations, completedOperations) {
        // Execute rollbacks in reverse order
        const rollbackOps = operations
            .filter(op => completedOperations.includes(op.id) && op.rollback)
            .reverse();
        for (const operation of rollbackOps) {
            try {
                await operation.rollback(manager);
                this.logger.debug(`Rollback completed for operation: ${operation.id}`);
            }
            catch (rollbackError) {
                this.logger.error(`Rollback failed for operation ${operation.id}:`, rollbackError);
                // Continue with other rollbacks
            }
        }
    }
    /**
     * Check if error is retryable
     */
    isRetryableError(error) {
        const retryableErrorCodes = [
            'connection_failure',
            'connection_lost',
            'timeout',
            'temporary_failure',
            '40001', // PostgreSQL serialization_failure
            '40P01', // PostgreSQL deadlock_detected
            '08006', // PostgreSQL connection_failure
        ];
        const errorMessage = error.message.toLowerCase();
        const isRetryableMessage = [
            'connection',
            'timeout',
            'deadlock',
            'serialization',
            'temporary',
        ].some(keyword => errorMessage.includes(keyword));
        return isRetryableMessage || retryableErrorCodes.some(code => error.message.includes(code));
    }
    /**
     * Check if error is a deadlock
     */
    isDeadlockError(error) {
        const deadlockIndicators = [
            '40P01', // PostgreSQL deadlock_detected
            'deadlock',
            'lock timeout',
            'concurrent update',
        ];
        const errorMessage = error.message.toLowerCase();
        return deadlockIndicators.some(indicator => errorMessage.includes(indicator.toLowerCase()));
    }
    /**
     * Sleep for specified milliseconds
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    // ========== Connection Management ==========
    /**
     * Execute operation with dedicated connection
     */
    async executeWithConnection(operation, options) {
        const queryRunner = this.dataSource.createQueryRunner();
        try {
            await queryRunner.connect();
            if (options?.timeout) {
                await queryRunner.query(`SET statement_timeout = ${options.timeout}`);
            }
            return await operation(queryRunner.manager);
        }
        finally {
            await queryRunner.release();
        }
    }
    /**
     * Check database connection health
     */
    async checkConnectionHealth() {
        const startTime = Date.now();
        try {
            const result = await this.dataSource.query(`
        SELECT 
          count(*) FILTER (WHERE state = 'active') as active_connections,
          setting::int as max_connections
        FROM pg_stat_activity, pg_settings 
        WHERE pg_settings.name = 'max_connections'
      `);
            const responseTime = Date.now() - startTime;
            const activeConnections = parseInt(result[0].active_connections) || 0;
            const maxConnections = parseInt(result[0].max_connections) || 100;
            return {
                isHealthy: responseTime < 1000 && activeConnections < maxConnections * 0.8,
                activeConnections,
                maxConnections,
                responseTime,
            };
        }
        catch (error) {
            return {
                isHealthy: false,
                activeConnections: -1,
                maxConnections: -1,
                responseTime: Date.now() - startTime,
            };
        }
    }
}
exports.TransactionManager = TransactionManager;
//# sourceMappingURL=transaction-manager.js.map