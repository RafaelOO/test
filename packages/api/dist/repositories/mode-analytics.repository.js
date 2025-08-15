"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TypeORMModeAnalyticsRepository = void 0;
const ModeAnalytics_1 = require("../database/entities/ModeAnalytics");
const User_1 = require("../database/entities/User");
class TypeORMModeAnalyticsRepository {
    constructor(dataSource) {
        this.dataSource = dataSource;
        this.repository = dataSource.getRepository(ModeAnalytics_1.ModeAnalytics);
    }
    async create(analyticsData) {
        const analytics = this.repository.create(analyticsData);
        // Set default timestamp if not provided
        if (!analytics.timestamp) {
            analytics.timestamp = new Date();
        }
        // Validate before saving
        analytics.validate();
        return this.repository.save(analytics);
    }
    async findById(id) {
        return this.repository.findOne({
            where: { id },
        });
    }
    async update(id, data) {
        const analytics = await this.findById(id);
        if (!analytics) {
            throw new Error('Analytics record not found');
        }
        Object.assign(analytics, data);
        analytics.validate();
        return this.repository.save(analytics);
    }
    async delete(id) {
        const result = await this.repository.delete(id);
        return result.affected ? result.affected > 0 : false;
    }
    async search(filters) {
        const queryBuilder = this.repository.createQueryBuilder('analytics');
        this.applyFilters(queryBuilder, filters);
        return queryBuilder
            .orderBy('analytics.timestamp', 'DESC')
            .getMany();
    }
    async searchWithPagination(filters, page = 1, limit = 20) {
        const queryBuilder = this.repository.createQueryBuilder('analytics');
        this.applyFilters(queryBuilder, filters);
        const [analytics, total] = await queryBuilder
            .orderBy('analytics.timestamp', 'DESC')
            .skip((page - 1) * limit)
            .take(limit)
            .getManyAndCount();
        return {
            analytics,
            total,
            page,
            limit,
        };
    }
    async getLatestMetrics(modeType, metric) {
        return this.repository.find({
            where: {
                modeType,
                metric,
            },
            order: { timestamp: 'DESC' },
            take: 10,
        });
    }
    async getAverageMetric(modeType, metric, timeframe, days) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);
        const result = await this.repository
            .createQueryBuilder('analytics')
            .select('AVG(CAST(analytics.value AS NUMERIC))', 'avgValue')
            .where('analytics.modeType = :modeType', { modeType })
            .andWhere('analytics.metric = :metric', { metric })
            .andWhere('analytics.timeframe = :timeframe', { timeframe })
            .andWhere('analytics.timestamp >= :cutoffDate', { cutoffDate })
            .getRawOne();
        return result?.avgValue ? parseFloat(result.avgValue) : 0;
    }
    async compareModesPerformance(metric, days) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);
        const results = await this.repository
            .createQueryBuilder('analytics')
            .select('analytics.modeType', 'modeType')
            .addSelect('AVG(CAST(analytics.value AS NUMERIC))', 'avgValue')
            .addSelect('AVG(analytics.successCount * 100.0 / NULLIF(analytics.totalAttempts, 0))', 'avgSuccessRate')
            .addSelect('AVG(CAST(analytics.averageCostSats AS NUMERIC) / NULLIF(analytics.executionTimeMs, 0))', 'avgCostEfficiency')
            .where('analytics.metric = :metric', { metric })
            .andWhere('analytics.timestamp >= :cutoffDate', { cutoffDate })
            .groupBy('analytics.modeType')
            .getRawMany();
        return results.map(result => {
            const executionTime = parseFloat(result.avgValue) || 0;
            const successRate = parseFloat(result.avgSuccessRate) || 0;
            const costEfficiency = parseFloat(result.avgCostEfficiency) || 0;
            // Calculate weighted score (lower execution time is better, higher success rate and cost efficiency are better)
            const score = (successRate * 0.4) + (costEfficiency * 0.3) + ((10000 - executionTime) / 100 * 0.3);
            return {
                modeType: result.modeType,
                executionTime: Math.round(executionTime),
                successRate: Math.round(successRate * 100) / 100,
                costEfficiency: Math.round(costEfficiency * 100) / 100,
                score: Math.round(score * 100) / 100,
            };
        }).sort((a, b) => b.score - a.score);
    }
    async getOptimalMode(userPreferences) {
        const performanceComparison = await this.compareModesPerformance(ModeAnalytics_1.AnalyticsMetric.EXECUTION_TIME, 30);
        if (performanceComparison.length === 0) {
            return User_1.StampMode.BALANCED; // Default fallback
        }
        // Calculate custom scores based on user preferences
        const scoredModes = performanceComparison.map(mode => {
            const speedScore = (10000 - mode.executionTime) / 100; // Higher is better
            const costScore = mode.costEfficiency; // Higher is better
            const reliabilityScore = mode.successRate; // Higher is better
            const customScore = (speedScore * userPreferences.speedPreference) +
                (costScore * userPreferences.costSensitivity) +
                (reliabilityScore * userPreferences.reliabilityWeight);
            return {
                mode: mode.modeType,
                score: customScore,
            };
        });
        // Sort by custom score and return the best mode
        scoredModes.sort((a, b) => b.score - a.score);
        return scoredModes[0].mode;
    }
    async getTrendData(modeType, metric, timeframe, periods) {
        const result = await this.repository.find({
            where: {
                modeType,
                metric,
                timeframe,
            },
            order: { timestamp: 'DESC' },
            take: periods,
        });
        return result.reverse().map(analytics => ({
            timestamp: analytics.timestamp,
            value: parseFloat(analytics.value),
            sampleCount: analytics.sampleCount,
        }));
    }
    async recordMetric(modeType, metric, value, additionalData) {
        const now = new Date();
        const analyticsData = {
            modeType,
            metric,
            timeframe: ModeAnalytics_1.AnalyticsTimeframe.HOURLY,
            value: value.toString(),
            sampleCount: 1,
            timestamp: now,
            periodStart: new Date(now.getTime() - 60 * 60 * 1000), // 1 hour ago
            periodEnd: now,
            ...additionalData,
        };
        return this.create(analyticsData);
    }
    async createBatch(analytics) {
        const entities = analytics.map(data => {
            const analytic = this.repository.create(data);
            if (!analytic.timestamp) {
                analytic.timestamp = new Date();
            }
            analytic.validate();
            return analytic;
        });
        return this.repository.save(entities);
    }
    async aggregateHourlyMetrics() {
        // This would implement logic to aggregate raw metrics into hourly summaries
        // For now, return 0 as placeholder
        return 0;
    }
    async aggregateDailyMetrics() {
        // This would implement logic to aggregate hourly metrics into daily summaries
        // For now, return 0 as placeholder
        return 0;
    }
    async getNetworkConditionImpact(modeType, networkConditions) {
        const result = await this.repository
            .createQueryBuilder('analytics')
            .select('AVG(analytics.executionTimeMs)', 'avgExecutionTime')
            .addSelect('AVG(analytics.successCount * 100.0 / NULLIF(analytics.totalAttempts, 0))', 'avgSuccessRate')
            .addSelect('AVG(CAST(analytics.averageCostSats AS NUMERIC) / NULLIF(analytics.executionTimeMs, 0))', 'avgCostEfficiency')
            .where('analytics.modeType = :modeType', { modeType })
            .andWhere('CAST(analytics.networkFeeRate AS NUMERIC) BETWEEN :feeRateMin AND :feeRateMax', {
            feeRateMin: networkConditions.feeRateMin,
            feeRateMax: networkConditions.feeRateMax,
        })
            .andWhere('analytics.mempoolSize BETWEEN :mempoolSizeMin AND :mempoolSizeMax', {
            mempoolSizeMin: networkConditions.mempoolSizeMin,
            mempoolSizeMax: networkConditions.mempoolSizeMax,
        })
            .getRawOne();
        return {
            averageExecutionTime: Math.round(parseFloat(result?.avgExecutionTime) || 0),
            successRate: Math.round((parseFloat(result?.avgSuccessRate) || 0) * 100) / 100,
            costEfficiency: Math.round((parseFloat(result?.avgCostEfficiency) || 0) * 100) / 100,
        };
    }
    async getModeUsageTrends(days) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);
        const midpoint = new Date();
        midpoint.setDate(midpoint.getDate() - Math.floor(days / 2));
        // Get recent usage
        const recentUsage = await this.repository
            .createQueryBuilder('analytics')
            .select('analytics.modeType', 'modeType')
            .addSelect('SUM(analytics.stampsProcessed)', 'totalStamps')
            .where('analytics.timestamp >= :midpoint', { midpoint })
            .groupBy('analytics.modeType')
            .getRawMany();
        // Get older usage
        const olderUsage = await this.repository
            .createQueryBuilder('analytics')
            .select('analytics.modeType', 'modeType')
            .addSelect('SUM(analytics.stampsProcessed)', 'totalStamps')
            .where('analytics.timestamp BETWEEN :cutoffDate AND :midpoint', { cutoffDate, midpoint })
            .groupBy('analytics.modeType')
            .getRawMany();
        const result = {};
        for (const mode of Object.values(User_1.StampMode)) {
            const recent = recentUsage.find(u => u.modeType === mode);
            const older = olderUsage.find(u => u.modeType === mode);
            const recentCount = parseInt(recent?.totalStamps) || 0;
            const olderCount = parseInt(older?.totalStamps) || 0;
            let trend = 'stable';
            let changePercent = 0;
            if (olderCount > 0) {
                changePercent = ((recentCount - olderCount) / olderCount) * 100;
                if (changePercent > 5)
                    trend = 'increasing';
                else if (changePercent < -5)
                    trend = 'decreasing';
            }
            else if (recentCount > 0) {
                trend = 'increasing';
                changePercent = 100;
            }
            result[mode] = {
                usage: recentCount + olderCount,
                trend,
                changePercent: Math.round(changePercent * 100) / 100,
            };
        }
        return result;
    }
    async cleanupOldMetrics(olderThanDays) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
        const result = await this.repository.delete({
            timestamp: cutoffDate, // TypeORM will handle less than
        });
        return result.affected || 0;
    }
    async validateAnalyticsData(analyticsData) {
        const errors = [];
        // Required fields
        if (!analyticsData.modeType)
            errors.push('Mode type is required');
        if (!analyticsData.metric)
            errors.push('Metric is required');
        if (!analyticsData.timeframe)
            errors.push('Timeframe is required');
        if (!analyticsData.value)
            errors.push('Value is required');
        if (analyticsData.sampleCount === undefined)
            errors.push('Sample count is required');
        // Validate enums
        if (analyticsData.modeType && !Object.values(User_1.StampMode).includes(analyticsData.modeType)) {
            errors.push('Invalid mode type');
        }
        if (analyticsData.metric && !Object.values(ModeAnalytics_1.AnalyticsMetric).includes(analyticsData.metric)) {
            errors.push('Invalid metric type');
        }
        if (analyticsData.timeframe && !Object.values(ModeAnalytics_1.AnalyticsTimeframe).includes(analyticsData.timeframe)) {
            errors.push('Invalid timeframe');
        }
        // Validate numeric values
        if (analyticsData.value && parseFloat(analyticsData.value) < 0) {
            errors.push('Value cannot be negative');
        }
        if (analyticsData.sampleCount !== undefined && analyticsData.sampleCount < 0) {
            errors.push('Sample count cannot be negative');
        }
        return errors;
    }
    applyFilters(queryBuilder, filters) {
        if (filters.modeType) {
            queryBuilder.andWhere('analytics.modeType = :modeType', { modeType: filters.modeType });
        }
        if (filters.metric) {
            queryBuilder.andWhere('analytics.metric = :metric', { metric: filters.metric });
        }
        if (filters.timeframe) {
            queryBuilder.andWhere('analytics.timeframe = :timeframe', { timeframe: filters.timeframe });
        }
        if (filters.network) {
            queryBuilder.andWhere('analytics.network = :network', { network: filters.network });
        }
        if (filters.dateFrom) {
            queryBuilder.andWhere('analytics.timestamp >= :dateFrom', { dateFrom: filters.dateFrom });
        }
        if (filters.dateTo) {
            queryBuilder.andWhere('analytics.timestamp <= :dateTo', { dateTo: filters.dateTo });
        }
    }
}
exports.TypeORMModeAnalyticsRepository = TypeORMModeAnalyticsRepository;
//# sourceMappingURL=mode-analytics.repository.js.map