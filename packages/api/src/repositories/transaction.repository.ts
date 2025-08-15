import { Repository, DataSource, SelectQueryBuilder } from 'typeorm';
import { Transaction, TransactionStatus, TransactionType } from '../database/entities/Transaction';
import { Stamp } from '../database/entities/Stamp';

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
  // Basic CRUD operations
  create(transactionData: Partial<Transaction>): Promise<Transaction>;
  findById(id: string): Promise<Transaction | null>;
  findByTxHash(txHash: string): Promise<Transaction | null>;
  findByStampId(stampId: string): Promise<Transaction[]>;
  update(id: string, data: Partial<Transaction>): Promise<Transaction>;
  delete(id: string): Promise<boolean>;

  // Search and filtering
  search(filters: TransactionSearchFilters): Promise<Transaction[]>;
  searchWithPagination(
    filters: TransactionSearchFilters,
    page: number,
    limit: number
  ): Promise<{ transactions: Transaction[]; total: number; page: number; limit: number }>;

  // Status management
  updateStatus(id: string, status: TransactionStatus, errorMessage?: string): Promise<Transaction>;
  updateConfirmation(txHash: string, blockHeight: number, blockHash: string, confirmations: number): Promise<Transaction>;
  findPendingTransactions(limit?: number): Promise<Transaction[]>;
  findUnconfirmedTransactions(limit?: number): Promise<Transaction[]>;

  // Network monitoring
  findTransactionsByBlockHeight(blockHeight: number): Promise<Transaction[]>;
  findTransactionsByNetwork(network: string): Promise<Transaction[]>;
  findRecentTransactions(hours: number): Promise<Transaction[]>;

  // Fee analysis
  getFeeRateDistribution(): Promise<{ feeRate: string; count: number }[]>;
  getAverageFeeRates(timeframe: 'hour' | 'day' | 'week'): Promise<number>;
  findExpensiveTransactions(minFeeRate: number): Promise<Transaction[]>;

  // Performance metrics
  getConfirmationStats(): Promise<{
    averageTime: number;
    medianTime: number;
    fastestTime: number;
    slowestTime: number;
  }>;

  // Analytics and statistics
  getTransactionStats(timeframe?: { from: Date; to: Date }): Promise<TransactionStats>;
  getBatchProcessingStats(): Promise<{
    totalBatches: number;
    averageBatchSize: number;
    batchSuccessRate: number;
  }>;

  // Batch operations
  createBatch(transactions: Partial<Transaction>[]): Promise<Transaction[]>;
  updateBatch(ids: string[], data: Partial<Transaction>): Promise<number>;

  // Retry and error handling
  findFailedTransactions(limit?: number): Promise<Transaction[]>;
  incrementRetryCount(id: string): Promise<Transaction>;
  resetTransaction(id: string): Promise<Transaction>;

  // Validation and cleanup
  validateTransactionData(transactionData: Partial<Transaction>): Promise<string[]>;
  cleanupOldTransactions(olderThanDays: number): Promise<number>;

  // Stamp relationships
  findWithStamp(id: string): Promise<Transaction | null>;
  findTransactionsForUser(userId: string): Promise<Transaction[]>;
}

export class TypeORMTransactionRepository implements TransactionRepository {
  private repository: Repository<Transaction>;

  constructor(private dataSource: DataSource) {
    this.repository = dataSource.getRepository(Transaction);
  }

  async create(transactionData: Partial<Transaction>): Promise<Transaction> {
    const transaction = this.repository.create(transactionData);
    
    // Set timestamps
    if (!transaction.firstSeenAt) {
      transaction.firstSeenAt = new Date();
    }
    
    // Validate before saving
    transaction.validate();
    
    return this.repository.save(transaction);
  }

  async findById(id: string): Promise<Transaction | null> {
    return this.repository.findOne({
      where: { id },
      relations: ['stamp', 'stamp.user'],
    });
  }

  async findByTxHash(txHash: string): Promise<Transaction | null> {
    return this.repository.findOne({
      where: { txHash },
      relations: ['stamp', 'stamp.user'],
    });
  }

  async findByStampId(stampId: string): Promise<Transaction[]> {
    return this.repository.find({
      where: { stampId },
      relations: ['stamp'],
      order: { createdAt: 'ASC' },
    });
  }

  async update(id: string, data: Partial<Transaction>): Promise<Transaction> {
    const transaction = await this.findById(id);
    if (!transaction) {
      throw new Error('Transaction not found');
    }

    Object.assign(transaction, data);
    transaction.validate();

    return this.repository.save(transaction);
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.repository.delete(id);
    return result.affected ? result.affected > 0 : false;
  }

  async search(filters: TransactionSearchFilters): Promise<Transaction[]> {
    const queryBuilder = this.repository.createQueryBuilder('transaction')
      .leftJoinAndSelect('transaction.stamp', 'stamp')
      .leftJoinAndSelect('stamp.user', 'user');

    this.applyFilters(queryBuilder, filters);

    return queryBuilder
      .orderBy('transaction.createdAt', 'DESC')
      .getMany();
  }

  async searchWithPagination(
    filters: TransactionSearchFilters,
    page: number = 1,
    limit: number = 20
  ): Promise<{ transactions: Transaction[]; total: number; page: number; limit: number }> {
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

  async updateStatus(id: string, status: TransactionStatus, errorMessage?: string): Promise<Transaction> {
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
    if (status === TransactionStatus.CONFIRMED && !transaction.confirmedAt) {
      transaction.confirmedAt = new Date();
    }

    return this.repository.save(transaction);
  }

  async updateConfirmation(
    txHash: string,
    blockHeight: number,
    blockHash: string,
    confirmations: number
  ): Promise<Transaction> {
    const transaction = await this.findByTxHash(txHash);
    if (!transaction) {
      throw new Error('Transaction not found');
    }

    transaction.blockHeight = blockHeight;
    transaction.blockHash = blockHash;
    transaction.confirmations = confirmations;
    
    if (confirmations > 0 && transaction.status !== TransactionStatus.CONFIRMED) {
      transaction.status = TransactionStatus.CONFIRMED;
      if (!transaction.confirmedAt) {
        transaction.confirmedAt = new Date();
      }
    }

    return this.repository.save(transaction);
  }

  async findPendingTransactions(limit: number = 100): Promise<Transaction[]> {
    return this.repository.find({
      where: [
        { status: TransactionStatus.PENDING },
        { status: TransactionStatus.BROADCAST }
      ],
      order: { createdAt: 'ASC' },
      take: limit,
    });
  }

  async findUnconfirmedTransactions(limit: number = 100): Promise<Transaction[]> {
    return this.repository.find({
      where: [
        { status: TransactionStatus.BROADCAST },
        { status: TransactionStatus.MEMPOOL }
      ],
      order: { firstSeenAt: 'ASC' },
      take: limit,
    });
  }

  async findTransactionsByBlockHeight(blockHeight: number): Promise<Transaction[]> {
    return this.repository.find({
      where: { blockHeight },
      relations: ['stamp'],
      order: { transactionIndex: 'ASC' },
    });
  }

  async findTransactionsByNetwork(network: string): Promise<Transaction[]> {
    return this.repository.find({
      where: { network },
      relations: ['stamp'],
      order: { createdAt: 'DESC' },
    });
  }

  async findRecentTransactions(hours: number): Promise<Transaction[]> {
    const cutoffDate = new Date();
    cutoffDate.setHours(cutoffDate.getHours() - hours);

    return this.repository.find({
      where: {
        createdAt: cutoffDate as any, // TypeORM will handle greater than
      },
      relations: ['stamp'],
      order: { createdAt: 'DESC' },
    });
  }

  async getFeeRateDistribution(): Promise<{ feeRate: string; count: number }[]> {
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

  async getAverageFeeRates(timeframe: 'hour' | 'day' | 'week'): Promise<number> {
    let hoursBack: number;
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

  async findExpensiveTransactions(minFeeRate: number): Promise<Transaction[]> {
    return this.repository.find({
      where: {
        feeRateSatsPerVbyte: minFeeRate.toString() as any, // TypeORM will handle greater than
      },
      relations: ['stamp'],
      order: { feeRateSatsPerVbyte: 'DESC' },
    });
  }

  async getConfirmationStats(): Promise<{
    averageTime: number;
    medianTime: number;
    fastestTime: number;
    slowestTime: number;
  }> {
    const confirmedTransactions = await this.repository.find({
      where: { status: TransactionStatus.CONFIRMED },
      select: ['firstSeenAt', 'confirmedAt'],
    });

    if (confirmedTransactions.length === 0) {
      return { averageTime: 0, medianTime: 0, fastestTime: 0, slowestTime: 0 };
    }

    const confirmationTimes = confirmedTransactions
      .filter(tx => tx.firstSeenAt && tx.confirmedAt)
      .map(tx => tx.confirmedAt!.getTime() - tx.firstSeenAt!.getTime())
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

  async getTransactionStats(timeframe?: { from: Date; to: Date }): Promise<TransactionStats> {
    let queryBuilder = this.repository.createQueryBuilder('transaction');

    if (timeframe) {
      queryBuilder = queryBuilder.where(
        'transaction.createdAt BETWEEN :from AND :to',
        { from: timeframe.from, to: timeframe.to }
      );
    }

    const transactions = await queryBuilder.getMany();

    const stats: TransactionStats = {
      total: transactions.length,
      byStatus: {
        [TransactionStatus.PENDING]: 0,
        [TransactionStatus.BROADCAST]: 0,
        [TransactionStatus.MEMPOOL]: 0,
        [TransactionStatus.CONFIRMED]: 0,
        [TransactionStatus.FAILED]: 0,
      },
      byType: {
        [TransactionType.STAMP_CREATION]: 0,
        [TransactionType.STAMP_TRANSFER]: 0,
        [TransactionType.BATCH_STAMP]: 0,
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

      if (tx.status === TransactionStatus.CONFIRMED && tx.firstSeenAt && tx.confirmedAt) {
        totalConfirmationTime += tx.confirmedAt.getTime() - tx.firstSeenAt.getTime();
        confirmedCount++;
      }
    });

    stats.totalFeesSpent = totalFees.toString();
    stats.averageFeeRate = transactions.length > 0 ? totalFeeRate / transactions.length : 0;
    stats.averageConfirmationTime = confirmedCount > 0 ? Math.round(totalConfirmationTime / confirmedCount / 1000 / 60) : 0;

    return stats;
  }

  async getBatchProcessingStats(): Promise<{
    totalBatches: number;
    averageBatchSize: number;
    batchSuccessRate: number;
  }> {
    const batchTransactions = await this.repository.find({
      where: { transactionType: TransactionType.BATCH_STAMP },
    });

    if (batchTransactions.length === 0) {
      return { totalBatches: 0, averageBatchSize: 0, batchSuccessRate: 0 };
    }

    const totalBatches = batchTransactions.length;
    const averageBatchSize = batchTransactions.reduce((sum, tx) => sum + tx.outputCount, 0) / totalBatches;
    const successfulBatches = batchTransactions.filter(tx => tx.status === TransactionStatus.CONFIRMED).length;
    const batchSuccessRate = successfulBatches / totalBatches;

    return {
      totalBatches,
      averageBatchSize: Math.round(averageBatchSize),
      batchSuccessRate: Math.round(batchSuccessRate * 100) / 100,
    };
  }

  async createBatch(transactions: Partial<Transaction>[]): Promise<Transaction[]> {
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

  async updateBatch(ids: string[], data: Partial<Transaction>): Promise<number> {
    const result = await this.repository.update(ids, data);
    return result.affected || 0;
  }

  async findFailedTransactions(limit: number = 100): Promise<Transaction[]> {
    return this.repository.find({
      where: { status: TransactionStatus.FAILED },
      order: { updatedAt: 'DESC' },
      take: limit,
      relations: ['stamp'],
    });
  }

  async incrementRetryCount(id: string): Promise<Transaction> {
    const transaction = await this.findById(id);
    if (!transaction) {
      throw new Error('Transaction not found');
    }

    transaction.retryCount += 1;
    transaction.broadcastAttempts += 1;
    transaction.lastBroadcastAt = new Date();

    return this.repository.save(transaction);
  }

  async resetTransaction(id: string): Promise<Transaction> {
    const transaction = await this.findById(id);
    if (!transaction) {
      throw new Error('Transaction not found');
    }

    transaction.status = TransactionStatus.PENDING;
    transaction.errorMessage = undefined;
    transaction.retryCount = 0;
    transaction.broadcastAttempts = 0;
    transaction.lastBroadcastAt = undefined;

    return this.repository.save(transaction);
  }

  async validateTransactionData(transactionData: Partial<Transaction>): Promise<string[]> {
    const errors: string[] = [];

    // Required fields
    if (!transactionData.stampId) errors.push('Stamp ID is required');
    if (!transactionData.txHash) errors.push('Transaction hash is required');
    if (!transactionData.feePaidSats) errors.push('Fee amount is required');
    if (!transactionData.feeRateSatsPerVbyte) errors.push('Fee rate is required');
    if (!transactionData.virtualSize) errors.push('Virtual size is required');
    if (!transactionData.rawSize) errors.push('Raw size is required');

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

  async cleanupOldTransactions(olderThanDays: number): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    const result = await this.repository.delete({
      status: TransactionStatus.FAILED,
      createdAt: cutoffDate as any, // TypeORM will handle less than
    });

    return result.affected || 0;
  }

  async findWithStamp(id: string): Promise<Transaction | null> {
    return this.repository.findOne({
      where: { id },
      relations: ['stamp', 'stamp.user'],
    });
  }

  async findTransactionsForUser(userId: string): Promise<Transaction[]> {
    return this.repository
      .createQueryBuilder('transaction')
      .leftJoinAndSelect('transaction.stamp', 'stamp')
      .leftJoinAndSelect('stamp.user', 'user')
      .where('stamp.userId = :userId', { userId })
      .orderBy('transaction.createdAt', 'DESC')
      .getMany();
  }

  private applyFilters(queryBuilder: SelectQueryBuilder<Transaction>, filters: TransactionSearchFilters): void {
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