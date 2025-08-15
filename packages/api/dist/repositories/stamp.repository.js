"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TypeORMStampRepository = void 0;
const Stamp_1 = require("../database/entities/Stamp");
const User_1 = require("../database/entities/User");
class TypeORMStampRepository {
    constructor(dataSource) {
        this.dataSource = dataSource;
        this.repository = dataSource.getRepository(Stamp_1.Stamp);
    }
    async create(stampData) {
        const stamp = this.repository.create(stampData);
        // Validate before saving
        stamp.validate();
        return this.repository.save(stamp);
    }
    async findById(id) {
        return this.repository.findOne({
            where: { id },
            relations: ['user', 'transactions'],
        });
    }
    async findByArtworkHash(artworkHash) {
        return this.repository.findOne({
            where: { artworkHash },
            relations: ['user', 'transactions'],
        });
    }
    async findByUserId(userId, filters = {}) {
        const queryBuilder = this.repository.createQueryBuilder('stamp')
            .leftJoinAndSelect('stamp.user', 'user')
            .leftJoinAndSelect('stamp.transactions', 'transactions')
            .where('stamp.userId = :userId', { userId });
        this.applyFilters(queryBuilder, filters);
        return queryBuilder
            .orderBy('stamp.createdAt', 'DESC')
            .getMany();
    }
    async update(id, data) {
        const stamp = await this.findById(id);
        if (!stamp) {
            throw new Error('Stamp not found');
        }
        Object.assign(stamp, data);
        stamp.validate();
        return this.repository.save(stamp);
    }
    async delete(id) {
        const result = await this.repository.delete(id);
        return result.affected ? result.affected > 0 : false;
    }
    async search(filters) {
        const queryBuilder = this.repository.createQueryBuilder('stamp')
            .leftJoinAndSelect('stamp.user', 'user')
            .leftJoinAndSelect('stamp.transactions', 'transactions');
        this.applyFilters(queryBuilder, filters);
        return queryBuilder
            .orderBy('stamp.createdAt', 'DESC')
            .getMany();
    }
    async searchWithPagination(filters, page = 1, limit = 20) {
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
    async updateStatus(id, status, errorMessage) {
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
    async findPendingStamps(limit = 100) {
        return this.repository.find({
            where: [
                { status: Stamp_1.StampStatus.PENDING },
                { status: Stamp_1.StampStatus.PROCESSING }
            ],
            order: { createdAt: 'ASC' },
            take: limit,
        });
    }
    async findFailedStamps(limit = 100) {
        return this.repository.find({
            where: { status: Stamp_1.StampStatus.FAILED },
            order: { createdAt: 'DESC' },
            take: limit,
        });
    }
    async getUserStats(userId) {
        const queryBuilder = this.repository.createQueryBuilder('stamp')
            .where('stamp.userId = :userId', { userId });
        const stamps = await queryBuilder.getMany();
        const stats = {
            total: stamps.length,
            byStatus: {
                [Stamp_1.StampStatus.PENDING]: 0,
                [Stamp_1.StampStatus.PROCESSING]: 0,
                [Stamp_1.StampStatus.CONFIRMED]: 0,
                [Stamp_1.StampStatus.FAILED]: 0,
            },
            byMode: {
                [User_1.StampMode.INSTANT]: 0,
                [User_1.StampMode.EFFICIENT]: 0,
                [User_1.StampMode.BALANCED]: 0,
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
    async getGlobalStats() {
        const stamps = await this.repository.find();
        const stats = {
            total: stamps.length,
            byStatus: {
                [Stamp_1.StampStatus.PENDING]: 0,
                [Stamp_1.StampStatus.PROCESSING]: 0,
                [Stamp_1.StampStatus.CONFIRMED]: 0,
                [Stamp_1.StampStatus.FAILED]: 0,
            },
            byMode: {
                [User_1.StampMode.INSTANT]: 0,
                [User_1.StampMode.EFFICIENT]: 0,
                [User_1.StampMode.BALANCED]: 0,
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
    async getModeUsageStats(timeframe) {
        let daysBack;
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
                createdAt: cutoffDate, // TypeORM will handle the greater than
            },
            order: { createdAt: 'DESC' }
        });
        const stats = {
            [User_1.StampMode.INSTANT]: 0,
            [User_1.StampMode.EFFICIENT]: 0,
            [User_1.StampMode.BALANCED]: 0,
        };
        stamps.forEach(stamp => {
            stats[stamp.modeUsed]++;
        });
        return stats;
    }
    async createBatch(stamps) {
        const entities = stamps.map(stampData => {
            const stamp = this.repository.create(stampData);
            stamp.validate();
            return stamp;
        });
        return this.repository.save(entities);
    }
    async updateBatch(ids, data) {
        const result = await this.repository.update(ids, data);
        return result.affected || 0;
    }
    async findWithTransactions(id) {
        return this.repository.findOne({
            where: { id },
            relations: ['user', 'transactions'],
        });
    }
    async findStampsWithPendingTransactions() {
        return this.repository.createQueryBuilder('stamp')
            .leftJoinAndSelect('stamp.transactions', 'transaction')
            .where('transaction.status IN (:...statuses)', { statuses: ['PENDING', 'BROADCAST', 'MEMPOOL'] })
            .getMany();
    }
    async validateStampData(stampData) {
        const errors = [];
        // Required fields
        if (!stampData.artworkHash)
            errors.push('Artwork hash is required');
        if (!stampData.title)
            errors.push('Title is required');
        if (!stampData.artist)
            errors.push('Artist is required');
        if (!stampData.contentType)
            errors.push('Content type is required');
        if (!stampData.fileSize)
            errors.push('File size is required');
        if (!stampData.fileHash)
            errors.push('File hash is required');
        if (!stampData.userId)
            errors.push('User ID is required');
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
    async cleanupOldFailedStamps(olderThanDays) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
        const result = await this.repository.delete({
            status: Stamp_1.StampStatus.FAILED,
            createdAt: cutoffDate, // TypeORM will handle the less than
        });
        return result.affected || 0;
    }
    applyFilters(queryBuilder, filters) {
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
            }
            else {
                queryBuilder.andWhere('transactions.id IS NULL');
            }
        }
    }
}
exports.TypeORMStampRepository = TypeORMStampRepository;
//# sourceMappingURL=stamp.repository.js.map