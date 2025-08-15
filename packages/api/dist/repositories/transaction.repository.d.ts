import { DataSource } from 'typeorm';
import { Transaction, TransactionStatus, TransactionType } from '../database/entities/Transaction';
export interface TransactionSearchFilters {
    stampId?: string;
    status?: TransactionStatus;
    type?: TransactionType;
    network?: string;
    blockHeightFrom?: number;
    blockHeightTo?: number;
    dateFrom?: Date;
    dateTo?: Date;
    minConfirmations?: number;
}
export interface TransactionStats {
    total: number;
    byStatus: Record<TransactionStatus, number>;
    byType: Record<TransactionType, number>;
    totalFeesSpent: string;
    averageConfirmationTime: number;
    averageFeeRate: number;
}
export interface TransactionRepository {
    create(transactionData: Partial<Transaction>): Promise<Transaction>;
    findById(id: string): Promise<Transaction | null>;
    findByTxHash(txHash: string): Promise<Transaction | null>;
    findByStampId(stampId: string): Promise<Transaction[]>;
    update(id: string, data: Partial<Transaction>): Promise<Transaction>;
    delete(id: string): Promise<boolean>;
    search(filters: TransactionSearchFilters): Promise<Transaction[]>;
    searchWithPagination(filters: TransactionSearchFilters, page: number, limit: number): Promise<{
        transactions: Transaction[];
        total: number;
        page: number;
        limit: number;
    }>;
    updateStatus(id: string, status: TransactionStatus, errorMessage?: string): Promise<Transaction>;
    updateConfirmation(txHash: string, blockHeight: number, blockHash: string, confirmations: number): Promise<Transaction>;
    findPendingTransactions(limit?: number): Promise<Transaction[]>;
    findUnconfirmedTransactions(limit?: number): Promise<Transaction[]>;
    findTransactionsByBlockHeight(blockHeight: number): Promise<Transaction[]>;
    findTransactionsByNetwork(network: string): Promise<Transaction[]>;
    findRecentTransactions(hours: number): Promise<Transaction[]>;
    getFeeRateDistribution(): Promise<{
        feeRate: string;
        count: number;
    }[]>;
    getAverageFeeRates(timeframe: 'hour' | 'day' | 'week'): Promise<number>;
    findExpensiveTransactions(minFeeRate: number): Promise<Transaction[]>;
    getConfirmationStats(): Promise<{
        averageTime: number;
        medianTime: number;
        fastestTime: number;
        slowestTime: number;
    }>;
    getTransactionStats(timeframe?: {
        from: Date;
        to: Date;
    }): Promise<TransactionStats>;
    getBatchProcessingStats(): Promise<{
        totalBatches: number;
        averageBatchSize: number;
        batchSuccessRate: number;
    }>;
    createBatch(transactions: Partial<Transaction>[]): Promise<Transaction[]>;
    updateBatch(ids: string[], data: Partial<Transaction>): Promise<number>;
    findFailedTransactions(limit?: number): Promise<Transaction[]>;
    incrementRetryCount(id: string): Promise<Transaction>;
    resetTransaction(id: string): Promise<Transaction>;
    validateTransactionData(transactionData: Partial<Transaction>): Promise<string[]>;
    cleanupOldTransactions(olderThanDays: number): Promise<number>;
    findWithStamp(id: string): Promise<Transaction | null>;
    findTransactionsForUser(userId: string): Promise<Transaction[]>;
}
export declare class TypeORMTransactionRepository implements TransactionRepository {
    private dataSource;
    private repository;
    constructor(dataSource: DataSource);
    create(transactionData: Partial<Transaction>): Promise<Transaction>;
    findById(id: string): Promise<Transaction | null>;
    findByTxHash(txHash: string): Promise<Transaction | null>;
    findByStampId(stampId: string): Promise<Transaction[]>;
    update(id: string, data: Partial<Transaction>): Promise<Transaction>;
    delete(id: string): Promise<boolean>;
    search(filters: TransactionSearchFilters): Promise<Transaction[]>;
    searchWithPagination(filters: TransactionSearchFilters, page?: number, limit?: number): Promise<{
        transactions: Transaction[];
        total: number;
        page: number;
        limit: number;
    }>;
    updateStatus(id: string, status: TransactionStatus, errorMessage?: string): Promise<Transaction>;
    updateConfirmation(txHash: string, blockHeight: number, blockHash: string, confirmations: number): Promise<Transaction>;
    findPendingTransactions(limit?: number): Promise<Transaction[]>;
    findUnconfirmedTransactions(limit?: number): Promise<Transaction[]>;
    findTransactionsByBlockHeight(blockHeight: number): Promise<Transaction[]>;
    findTransactionsByNetwork(network: string): Promise<Transaction[]>;
    findRecentTransactions(hours: number): Promise<Transaction[]>;
    getFeeRateDistribution(): Promise<{
        feeRate: string;
        count: number;
    }[]>;
    getAverageFeeRates(timeframe: 'hour' | 'day' | 'week'): Promise<number>;
    findExpensiveTransactions(minFeeRate: number): Promise<Transaction[]>;
    getConfirmationStats(): Promise<{
        averageTime: number;
        medianTime: number;
        fastestTime: number;
        slowestTime: number;
    }>;
    getTransactionStats(timeframe?: {
        from: Date;
        to: Date;
    }): Promise<TransactionStats>;
    getBatchProcessingStats(): Promise<{
        totalBatches: number;
        averageBatchSize: number;
        batchSuccessRate: number;
    }>;
    createBatch(transactions: Partial<Transaction>[]): Promise<Transaction[]>;
    updateBatch(ids: string[], data: Partial<Transaction>): Promise<number>;
    findFailedTransactions(limit?: number): Promise<Transaction[]>;
    incrementRetryCount(id: string): Promise<Transaction>;
    resetTransaction(id: string): Promise<Transaction>;
    validateTransactionData(transactionData: Partial<Transaction>): Promise<string[]>;
    cleanupOldTransactions(olderThanDays: number): Promise<number>;
    findWithStamp(id: string): Promise<Transaction | null>;
    findTransactionsForUser(userId: string): Promise<Transaction[]>;
    private applyFilters;
}
//# sourceMappingURL=transaction.repository.d.ts.map