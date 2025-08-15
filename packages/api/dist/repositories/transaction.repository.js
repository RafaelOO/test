"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TypeORMTransactionRepository = void 0;
const Transaction_1 = require("../database/entities/Transaction");
class TypeORMTransactionRepository {
    constructor(dataSource) {
        this.dataSource = dataSource;
        this.repository = dataSource.getRepository(Transaction_1.Transaction);
    }
    async create(transactionData) {
        const transaction = this.repository.create(transactionData);
        // Set timestamps
        if (!transaction.firstSeenAt) {
            transaction.firstSeenAt = new Date();
        }
        // Validate before saving
        transaction.validate();
        return this.repository.save(transaction);
    }
    async findById(id) {
        return this.repository.findOne({
            where: { id },
            relations: ['stamp', 'stamp.user'],
        });
    }
    async findByTxHash(txHash) {
        return this.repository.findOne({
            where: { txHash },
            relations: ['stamp', 'stamp.user'],
        });
    }
    async findByStampId(stampId) {
        return this.repository.find({
            where: { stampId },
            relations: ['stamp'],
            order: { createdAt: 'ASC' },
        });
    }
    async update(id, data) {
        const transaction = await this.findById(id);
        if (!transaction) {
            throw new Error('Transaction not found');
        }
        Object.assign(transaction, data);
        transaction.validate();
        return this.repository.save(transaction);
    }
    async delete(id) {
        const result = await this.repository.delete(id);
        return result.affected ? result.affected > 0 : false;
    }
    async search(filters) {
        const queryBuilder = this.repository.createQueryBuilder('transaction')
            .leftJoinAndSelect('transaction.stamp', 'stamp')
            .leftJoinAndSelect('stamp.user', 'user');
        this.applyFilters(queryBuilder, filters);
        return queryBuilder
            .orderBy('transaction.createdAt', 'DESC')
            .getMany();
    }
    async searchWithPagination(filters, page = 1, limit = 20) {
        const queryBuilder = this.repository.createQueryBuilder('transaction')
            .leftJoinAndSelect('transaction.stamp', 'stamp')
            .leftJoinAndSelect('stamp.user', 'user');
        this.applyFilters(queryBuilder, filters);
        const [transactions, total] = await queryBuilder
            .orderBy('transaction.createdAt', 'DESC')
            .skip((page - 1) * limit)
            .take(limit)
            .getManyAndCount();
        return {
            transactions,
            total,
            page,
            limit,
        };
    }
    async updateStatus(id, status, errorMessage) {
        const transaction = await this.findById(id);
        if (!transaction) {
            throw new Error('Transaction not found');
        }
        transaction.status = status;
        if (errorMessage) {
            transaction.errorMessage = errorMessage;
            transaction.retryCount += 1;
        }
        // Set confirmed timestamp
        if (status === Transaction_1.TransactionStatus.CONFIRMED && !transaction.confirmedAt) {
            transaction.confirmedAt = new Date();
        }
        return this.repository.save(transaction);
    }
    async updateConfirmation(txHash, blockHeight, blockHash, confirmations) {
        const transaction = await this.findByTxHash(txHash);
        if (!transaction) {
            throw new Error('Transaction not found');
        }
        transaction.blockHeight = blockHeight;
        transaction.blockHash = blockHash;
        transaction.confirmations = confirmations;
        if (confirmations > 0 && transaction.status !== Transaction_1.TransactionStatus.CONFIRMED) {
            transaction.status = Transaction_1.TransactionStatus.CONFIRMED;
            if (!transaction.confirmedAt) {
                transaction.confirmedAt = new Date();
            }
        }
        return this.repository.save(transaction);
    }
    async findPendingTransactions(limit = 100) {
        return this.repository.find({
            where: [
                { status: Transaction_1.TransactionStatus.PENDING },
                { status: Transaction_1.TransactionStatus.BROADCAST }
            ],
            order: { createdAt: 'ASC' },
            take: limit,
        });
    }
    async findUnconfirmedTransactions(limit = 100) {
        return this.repository.find({
            where: [
                { status: Transaction_1.TransactionStatus.BROADCAST },
                { status: Transaction_1.TransactionStatus.MEMPOOL }
            ],
            order: { firstSeenAt: 'ASC' },
            take: limit,
        });
    }
    async findTransactionsByBlockHeight(blockHeight) {
        return this.repository.find({
            where: { blockHeight },
            relations: ['stamp'],
            order: { transactionIndex: 'ASC' },
        });
    }
    async findTransactionsByNetwork(network) {
        return this.repository.find({
            where: { network },
            relations: ['stamp'],
            order: { createdAt: 'DESC' },
        });
    }
    async findRecentTransactions(hours) {
        const cutoffDate = new Date();
        cutoffDate.setHours(cutoffDate.getHours() - hours);
        return this.repository.find({
            where: {
                createdAt: cutoffDate, // TypeORM will handle greater than
            },
            relations: ['stamp'],
            order: { createdAt: 'DESC' },
        });
    }
    async getFeeRateDistribution() {
        const result = await this.repository
            .createQueryBuilder('transaction')
            .select('transaction.feeRateSatsPerVbyte', 'feeRate')
            .addSelect('COUNT(*)', 'count')
            .groupBy('transaction.feeRateSatsPerVbyte')
            .orderBy('transaction.feeRateSatsPerVbyte', 'ASC')
            .getRawMany();
        return result.map(row => ({
            feeRate: row.feeRate,
            count: parseInt(row.count),
        }));
    }
    async getAverageFeeRates(timeframe) {
        let hoursBack;
        switch (timeframe) {
            case 'hour':
                hoursBack = 1;
                break;
            case 'day':
                hoursBack = 24;
                break;
            case 'week':
                hoursBack = 24 * 7;
                break;
        }
        const cutoffDate = new Date();
        cutoffDate.setHours(cutoffDate.getHours() - hoursBack);
        const result = await this.repository
            .createQueryBuilder('transaction')
            .select('AVG(CAST(transaction.feeRateSatsPerVbyte AS NUMERIC))', 'avgFeeRate')
            .where('transaction.createdAt >= :cutoffDate', { cutoffDate })
            .getRawOne();
        return result?.avgFeeRate ? parseFloat(result.avgFeeRate) : 0;
    }
    async findExpensiveTransactions(minFeeRate) {
        return this.repository.find({
            where: {
                feeRateSatsPerVbyte: minFeeRate.toString(), // TypeORM will handle greater than
            },
            relations: ['stamp'],
            order: { feeRateSatsPerVbyte: 'DESC' },
        });
    }
    async getConfirmationStats() {
        const confirmedTransactions = await this.repository.find({
            where: { status: Transaction_1.TransactionStatus.CONFIRMED },
            select: ['firstSeenAt', 'confirmedAt'],
        });
        if (confirmedTransactions.length === 0) {
            return { averageTime: 0, medianTime: 0, fastestTime: 0, slowestTime: 0 };
        }
        const confirmationTimes = confirmedTransactions
            .filter(tx => tx.firstSeenAt && tx.confirmedAt)
            .map(tx => tx.confirmedAt.getTime() - tx.firstSeenAt.getTime())
            .sort((a, b) => a - b);
        if (confirmationTimes.length === 0) {
            return { averageTime: 0, medianTime: 0, fastestTime: 0, slowestTime: 0 };
        }
        const average = confirmationTimes.reduce((sum, time) => sum + time, 0) / confirmationTimes.length;
        const median = confirmationTimes[Math.floor(confirmationTimes.length / 2)];
        const fastest = confirmationTimes[0];
        const slowest = confirmationTimes[confirmationTimes.length - 1];
        return {
            averageTime: Math.round(average / 1000 / 60), // minutes
            medianTime: Math.round(median / 1000 / 60), // minutes
            fastestTime: Math.round(fastest / 1000 / 60), // minutes
            slowestTime: Math.round(slowest / 1000 / 60), // minutes
        };
    }
    async getTransactionStats(timeframe) {
        let queryBuilder = this.repository.createQueryBuilder('transaction');
        if (timeframe) {
            queryBuilder = queryBuilder.where('transaction.createdAt BETWEEN :from AND :to', { from: timeframe.from, to: timeframe.to });
        }
        const transactions = await queryBuilder.getMany();
        const stats = {
            total: transactions.length,
            byStatus: {
                [Transaction_1.TransactionStatus.PENDING]: 0,
                [Transaction_1.TransactionStatus.BROADCAST]: 0,
                [Transaction_1.TransactionStatus.MEMPOOL]: 0,
                [Transaction_1.TransactionStatus.CONFIRMED]: 0,
                [Transaction_1.TransactionStatus.FAILED]: 0,
            },
            byType: {
                [Transaction_1.TransactionType.STAMP_CREATION]: 0,
                [Transaction_1.TransactionType.STAMP_TRANSFER]: 0,
                [Transaction_1.TransactionType.BATCH_STAMP]: 0,
            },
            totalFeesSpent: '0',
            averageConfirmationTime: 0,
            averageFeeRate: 0,
        };
        let totalFees = 0;
        let totalFeeRate = 0;
        let totalConfirmationTime = 0;
        let confirmedCount = 0;
        transactions.forEach(tx => {
            stats.byStatus[tx.status]++;
            stats.byType[tx.transactionType]++;
            totalFees += parseInt(tx.feePaidSats);
            totalFeeRate += parseFloat(tx.feeRateSatsPerVbyte);
            if (tx.status === Transaction_1.TransactionStatus.CONFIRMED && tx.firstSeenAt && tx.confirmedAt) {
                totalConfirmationTime += tx.confirmedAt.getTime() - tx.firstSeenAt.getTime();
                confirmedCount++;
            }
        });
        stats.totalFeesSpent = totalFees.toString();
        stats.averageFeeRate = transactions.length > 0 ? totalFeeRate / transactions.length : 0;
        stats.averageConfirmationTime = confirmedCount > 0 ? Math.round(totalConfirmationTime / confirmedCount / 1000 / 60) : 0;
        return stats;
    }
    async getBatchProcessingStats() {
        const batchTransactions = await this.repository.find({
            where: { transactionType: Transaction_1.TransactionType.BATCH_STAMP },
        });
        if (batchTransactions.length === 0) {
            return { totalBatches: 0, averageBatchSize: 0, batchSuccessRate: 0 };
        }
        const totalBatches = batchTransactions.length;
        const averageBatchSize = batchTransactions.reduce((sum, tx) => sum + tx.outputCount, 0) / totalBatches;
        const successfulBatches = batchTransactions.filter(tx => tx.status === Transaction_1.TransactionStatus.CONFIRMED).length;
        const batchSuccessRate = successfulBatches / totalBatches;
        return {
            totalBatches,
            averageBatchSize: Math.round(averageBatchSize),
            batchSuccessRate: Math.round(batchSuccessRate * 100) / 100,
        };
    }
    async createBatch(transactions) {
        const entities = transactions.map(txData => {
            const transaction = this.repository.create(txData);
            if (!transaction.firstSeenAt) {
                transaction.firstSeenAt = new Date();
            }
            transaction.validate();
            return transaction;
        });
        return this.repository.save(entities);
    }
    async updateBatch(ids, data) {
        const result = await this.repository.update(ids, data);
        return result.affected || 0;
    }
    async findFailedTransactions(limit = 100) {
        return this.repository.find({
            where: { status: Transaction_1.TransactionStatus.FAILED },
            order: { updatedAt: 'DESC' },
            take: limit,
            relations: ['stamp'],
        });
    }
    async incrementRetryCount(id) {
        const transaction = await this.findById(id);
        if (!transaction) {
            throw new Error('Transaction not found');
        }
        transaction.retryCount += 1;
        transaction.broadcastAttempts += 1;
        transaction.lastBroadcastAt = new Date();
        return this.repository.save(transaction);
    }
    async resetTransaction(id) {
        const transaction = await this.findById(id);
        if (!transaction) {
            throw new Error('Transaction not found');
        }
        transaction.status = Transaction_1.TransactionStatus.PENDING;
        transaction.errorMessage = undefined;
        transaction.retryCount = 0;
        transaction.broadcastAttempts = 0;
        transaction.lastBroadcastAt = undefined;
        return this.repository.save(transaction);
    }
    async validateTransactionData(transactionData) {
        const errors = [];
        // Required fields
        if (!transactionData.stampId)
            errors.push('Stamp ID is required');
        if (!transactionData.txHash)
            errors.push('Transaction hash is required');
        if (!transactionData.feePaidSats)
            errors.push('Fee amount is required');
        if (!transactionData.feeRateSatsPerVbyte)
            errors.push('Fee rate is required');
        if (!transactionData.virtualSize)
            errors.push('Virtual size is required');
        if (!transactionData.rawSize)
            errors.push('Raw size is required');
        // Format validation
        if (transactionData.txHash && transactionData.txHash.length !== 64) {
            errors.push('Transaction hash must be 64 characters');
        }
        // Check for duplicates
        if (transactionData.txHash) {
            const existing = await this.findByTxHash(transactionData.txHash);
            if (existing) {
                errors.push('Transaction with this hash already exists');
            }
        }
        return errors;
    }
    async cleanupOldTransactions(olderThanDays) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
        const result = await this.repository.delete({
            status: Transaction_1.TransactionStatus.FAILED,
            createdAt: cutoffDate, // TypeORM will handle less than
        });
        return result.affected || 0;
    }
    async findWithStamp(id) {
        return this.repository.findOne({
            where: { id },
            relations: ['stamp', 'stamp.user'],
        });
    }
    async findTransactionsForUser(userId) {
        return this.repository
            .createQueryBuilder('transaction')
            .leftJoinAndSelect('transaction.stamp', 'stamp')
            .leftJoinAndSelect('stamp.user', 'user')
            .where('stamp.userId = :userId', { userId })
            .orderBy('transaction.createdAt', 'DESC')
            .getMany();
    }
    applyFilters(queryBuilder, filters) {
        if (filters.stampId) {
            queryBuilder.andWhere('transaction.stampId = :stampId', { stampId: filters.stampId });
        }
        if (filters.status) {
            queryBuilder.andWhere('transaction.status = :status', { status: filters.status });
        }
        if (filters.type) {
            queryBuilder.andWhere('transaction.transactionType = :type', { type: filters.type });
        }
        if (filters.network) {
            queryBuilder.andWhere('transaction.network = :network', { network: filters.network });
        }
        if (filters.blockHeightFrom) {
            queryBuilder.andWhere('transaction.blockHeight >= :blockHeightFrom', { blockHeightFrom: filters.blockHeightFrom });
        }
        if (filters.blockHeightTo) {
            queryBuilder.andWhere('transaction.blockHeight <= :blockHeightTo', { blockHeightTo: filters.blockHeightTo });
        }
        if (filters.dateFrom) {
            queryBuilder.andWhere('transaction.createdAt >= :dateFrom', { dateFrom: filters.dateFrom });
        }
        if (filters.dateTo) {
            queryBuilder.andWhere('transaction.createdAt <= :dateTo', { dateTo: filters.dateTo });
        }
        if (filters.minConfirmations) {
            queryBuilder.andWhere('transaction.confirmations >= :minConfirmations', { minConfirmations: filters.minConfirmations });
        }
    }
}
exports.TypeORMTransactionRepository = TypeORMTransactionRepository;
//# sourceMappingURL=transaction.repository.js.map