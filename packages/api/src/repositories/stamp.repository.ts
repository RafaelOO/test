import { Repository, DataSource, SelectQueryBuilder } from 'typeorm';
import { Stamp, StampStatus } from '../database/entities/Stamp';
import { StampMode } from '../database/entities/User';
import { Transaction } from '../database/entities/Transaction';

export interface StampSearchFilters {
  userId?: string;
  status?: StampStatus;
  mode?: StampMode;
  artist?: string;
  title?: string;
  dateFrom?: Date;
  dateTo?: Date;
  hasTransaction?: boolean;
}

export interface StampStats {
  total: number;
  byStatus: Record<StampStatus, number>;
  byMode: Record<StampMode, number>;
  totalFeesSpent: string;
  averageProcessingTime: number;
}

export interface StampRepository {
  // Basic CRUD operations
  create(stampData: Partial<Stamp>): Promise<Stamp>;
  findById(id: string): Promise<Stamp | null>;
  findByArtworkHash(artworkHash: string): Promise<Stamp | null>;
  findByUserId(userId: string, filters?: StampSearchFilters): Promise<Stamp[]>;
  update(id: string, data: Partial<Stamp>): Promise<Stamp>;
  delete(id: string): Promise<boolean>;

  // Search and filtering
  search(filters: StampSearchFilters): Promise<Stamp[]>;
  searchWithPagination(
    filters: StampSearchFilters,
    page: number,
    limit: number
  ): Promise<{ stamps: Stamp[]; total: number; page: number; limit: number }>;

  // Status management
  updateStatus(id: string, status: StampStatus, errorMessage?: string): Promise<Stamp>;
  findPendingStamps(limit?: number): Promise<Stamp[]>;
  findFailedStamps(limit?: number): Promise<Stamp[]>;

  // Analytics and statistics
  getUserStats(userId: string): Promise<StampStats>;
  getGlobalStats(): Promise<StampStats>;
  getModeUsageStats(timeframe: 'day' | 'week' | 'month'): Promise<Record<StampMode, number>>;

  // Batch operations
  createBatch(stamps: Partial<Stamp>[]): Promise<Stamp[]>;
  updateBatch(ids: string[], data: Partial<Stamp>): Promise<number>;

  // Transaction relationships
  findWithTransactions(id: string): Promise<Stamp | null>;
  findStampsWithPendingTransactions(): Promise<Stamp[]>;

  // Validation and cleanup
  validateStampData(stampData: Partial<Stamp>): Promise<string[]>;
  cleanupOldFailedStamps(olderThanDays: number): Promise<number>;
}

export class TypeORMStampRepository implements StampRepository {
  private repository: Repository<Stamp>;

  constructor(private dataSource: DataSource) {
    this.repository = dataSource.getRepository(Stamp);
  }

  async create(stampData: Partial<Stamp>): Promise<Stamp> {
    const stamp = this.repository.create(stampData);
    
    // Validate before saving
    stamp.validate();
    
    return this.repository.save(stamp);
  }

  async findById(id: string): Promise<Stamp | null> {
    return this.repository.findOne({
      where: { id },
      relations: ['user', 'transactions'],
    });
  }

  async findByArtworkHash(artworkHash: string): Promise<Stamp | null> {
    return this.repository.findOne({
      where: { artworkHash },
      relations: ['user', 'transactions'],
    });
  }

  async findByUserId(userId: string, filters: StampSearchFilters = {}): Promise<Stamp[]> {
    const queryBuilder = this.repository.createQueryBuilder('stamp')
      .leftJoinAndSelect('stamp.user', 'user')
      .leftJoinAndSelect('stamp.transactions', 'transactions')
      .where('stamp.userId = :userId', { userId });

    this.applyFilters(queryBuilder, filters);

    return queryBuilder
      .orderBy('stamp.createdAt', 'DESC')
      .getMany();
  }

  async update(id: string, data: Partial<Stamp>): Promise<Stamp> {
    const stamp = await this.findById(id);
    if (!stamp) {
      throw new Error('Stamp not found');
    }

    Object.assign(stamp, data);
    stamp.validate();

    return this.repository.save(stamp);
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.repository.delete(id);
    return result.affected ? result.affected > 0 : false;
  }

  async search(filters: StampSearchFilters): Promise<Stamp[]> {
    const queryBuilder = this.repository.createQueryBuilder('stamp')
      .leftJoinAndSelect('stamp.user', 'user')
      .leftJoinAndSelect('stamp.transactions', 'transactions');

    this.applyFilters(queryBuilder, filters);

    return queryBuilder
      .orderBy('stamp.createdAt', 'DESC')
      .getMany();
  }

  async searchWithPagination(
    filters: StampSearchFilters,
    page: number = 1,
    limit: number = 20
  ): Promise<{ stamps: Stamp[]; total: number; page: number; limit: number }> {
    const queryBuilder = this.repository.createQueryBuilder('stamp')
      .leftJoinAndSelect('stamp.user', 'user')
      .leftJoinAndSelect('stamp.transactions', 'transactions');

    this.applyFilters(queryBuilder, filters);

    const [stamps, total] = await queryBuilder
      .orderBy('stamp.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      stamps,
      total,
      page,
      limit,
    };
  }

  async updateStatus(id: string, status: StampStatus, errorMessage?: string): Promise<Stamp> {
    const stamp = await this.findById(id);
    if (!stamp) {
      throw new Error('Stamp not found');
    }

    stamp.status = status;
    if (errorMessage) {
      stamp.errorMessage = errorMessage;
      stamp.retryCount += 1;
    }

    return this.repository.save(stamp);
  }

  async findPendingStamps(limit: number = 100): Promise<Stamp[]> {
    return this.repository.find({
      where: [
        { status: StampStatus.PENDING },
        { status: StampStatus.PROCESSING }
      ],
      order: { createdAt: 'ASC' },
      take: limit,
    });
  }

  async findFailedStamps(limit: number = 100): Promise<Stamp[]> {
    return this.repository.find({
      where: { status: StampStatus.FAILED },
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }

  async getUserStats(userId: string): Promise<StampStats> {
    const queryBuilder = this.repository.createQueryBuilder('stamp')
      .where('stamp.userId = :userId', { userId });

    const stamps = await queryBuilder.getMany();

    const stats: StampStats = {
      total: stamps.length,
      byStatus: {
        [StampStatus.PENDING]: 0,
        [StampStatus.PROCESSING]: 0,
        [StampStatus.CONFIRMED]: 0,
        [StampStatus.FAILED]: 0,
      },
      byMode: {
        [StampMode.INSTANT]: 0,
        [StampMode.EFFICIENT]: 0,
        [StampMode.BALANCED]: 0,
      },
      totalFeesSpent: '0',
      averageProcessingTime: 0,
    };

    let totalFees = 0;
    let totalProcessingTime = 0;
    let processedCount = 0;

    stamps.forEach(stamp => {
      stats.byStatus[stamp.status]++;
      stats.byMode[stamp.modeUsed]++;

      if (stamp.feePaidSats) {
        totalFees += parseInt(stamp.feePaidSats);
      }

      if (stamp.processingTimeMs) {
        totalProcessingTime += stamp.processingTimeMs;
        processedCount++;
      }
    });

    stats.totalFeesSpent = totalFees.toString();
    stats.averageProcessingTime = processedCount > 0 ? Math.round(totalProcessingTime / processedCount) : 0;

    return stats;
  }

  async getGlobalStats(): Promise<StampStats> {
    const stamps = await this.repository.find();
    
    const stats: StampStats = {
      total: stamps.length,
      byStatus: {
        [StampStatus.PENDING]: 0,
        [StampStatus.PROCESSING]: 0,
        [StampStatus.CONFIRMED]: 0,
        [StampStatus.FAILED]: 0,
      },
      byMode: {
        [StampMode.INSTANT]: 0,
        [StampMode.EFFICIENT]: 0,
        [StampMode.BALANCED]: 0,
      },
      totalFeesSpent: '0',
      averageProcessingTime: 0,
    };

    let totalFees = 0;
    let totalProcessingTime = 0;
    let processedCount = 0;

    stamps.forEach(stamp => {
      stats.byStatus[stamp.status]++;
      stats.byMode[stamp.modeUsed]++;

      if (stamp.feePaidSats) {
        totalFees += parseInt(stamp.feePaidSats);
      }

      if (stamp.processingTimeMs) {
        totalProcessingTime += stamp.processingTimeMs;
        processedCount++;
      }
    });

    stats.totalFeesSpent = totalFees.toString();
    stats.averageProcessingTime = processedCount > 0 ? Math.round(totalProcessingTime / processedCount) : 0;

    return stats;
  }

  async getModeUsageStats(timeframe: 'day' | 'week' | 'month'): Promise<Record<StampMode, number>> {
    let daysBack: number;
    switch (timeframe) {
      case 'day':
        daysBack = 1;
        break;
      case 'week':
        daysBack = 7;
        break;
      case 'month':
        daysBack = 30;
        break;
    }

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysBack);

    const stamps = await this.repository.find({
      where: {
        createdAt: cutoffDate as any, // TypeORM will handle the greater than
      },
      order: { createdAt: 'DESC' }
    });

    const stats: Record<StampMode, number> = {
      [StampMode.INSTANT]: 0,
      [StampMode.EFFICIENT]: 0,
      [StampMode.BALANCED]: 0,
    };

    stamps.forEach(stamp => {
      stats[stamp.modeUsed]++;
    });

    return stats;
  }

  async createBatch(stamps: Partial<Stamp>[]): Promise<Stamp[]> {
    const entities = stamps.map(stampData => {
      const stamp = this.repository.create(stampData);
      stamp.validate();
      return stamp;
    });

    return this.repository.save(entities);
  }

  async updateBatch(ids: string[], data: Partial<Stamp>): Promise<number> {
    const result = await this.repository.update(ids, data);
    return result.affected || 0;
  }

  async findWithTransactions(id: string): Promise<Stamp | null> {
    return this.repository.findOne({
      where: { id },
      relations: ['user', 'transactions'],
    });
  }

  async findStampsWithPendingTransactions(): Promise<Stamp[]> {
    return this.repository.createQueryBuilder('stamp')
      .leftJoinAndSelect('stamp.transactions', 'transaction')
      .where('transaction.status IN (:...statuses)', { statuses: ['PENDING', 'BROADCAST', 'MEMPOOL'] })
      .getMany();
  }

  async validateStampData(stampData: Partial<Stamp>): Promise<string[]> {
    const errors: string[] = [];

    // Required fields
    if (!stampData.artworkHash) errors.push('Artwork hash is required');
    if (!stampData.title) errors.push('Title is required');
    if (!stampData.artist) errors.push('Artist is required');
    if (!stampData.contentType) errors.push('Content type is required');
    if (!stampData.fileSize) errors.push('File size is required');
    if (!stampData.fileHash) errors.push('File hash is required');
    if (!stampData.userId) errors.push('User ID is required');

    // Format validation
    if (stampData.artworkHash && stampData.artworkHash.length !== 64) {
      errors.push('Artwork hash must be 64 characters');
    }

    if (stampData.fileHash && stampData.fileHash.length !== 64) {
      errors.push('File hash must be 64 characters');
    }

    // Check for duplicates
    if (stampData.artworkHash) {
      const existing = await this.findByArtworkHash(stampData.artworkHash);
      if (existing) {
        errors.push('Stamp with this artwork hash already exists');
      }
    }

    return errors;
  }

  async cleanupOldFailedStamps(olderThanDays: number): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    const result = await this.repository.delete({
      status: StampStatus.FAILED,
      createdAt: cutoffDate as any, // TypeORM will handle the less than
    });

    return result.affected || 0;
  }

  private applyFilters(queryBuilder: SelectQueryBuilder<Stamp>, filters: StampSearchFilters): void {
    if (filters.status) {
      queryBuilder.andWhere('stamp.status = :status', { status: filters.status });
    }

    if (filters.mode) {
      queryBuilder.andWhere('stamp.modeUsed = :mode', { mode: filters.mode });
    }

    if (filters.artist) {
      queryBuilder.andWhere('stamp.artist ILIKE :artist', { artist: `%${filters.artist}%` });
    }

    if (filters.title) {
      queryBuilder.andWhere('stamp.title ILIKE :title', { title: `%${filters.title}%` });
    }

    if (filters.dateFrom) {
      queryBuilder.andWhere('stamp.createdAt >= :dateFrom', { dateFrom: filters.dateFrom });
    }

    if (filters.dateTo) {
      queryBuilder.andWhere('stamp.createdAt <= :dateTo', { dateTo: filters.dateTo });
    }

    if (filters.hasTransaction !== undefined) {
      if (filters.hasTransaction) {
        queryBuilder.andWhere('transactions.id IS NOT NULL');
      } else {
        queryBuilder.andWhere('transactions.id IS NULL');
      }
    }
  }
}