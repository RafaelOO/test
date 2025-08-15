import { DataSource } from 'typeorm';
import { ModeAnalytics, AnalyticsTimeframe, AnalyticsMetric } from '../database/entities/ModeAnalytics';
import { StampMode } from '../database/entities/User';
export interface AnalyticsFilters {
    modeType?: StampMode;
    metric?: AnalyticsMetric;
    timeframe?: AnalyticsTimeframe;
    network?: string;
    dateFrom?: Date;
    dateTo?: Date;
}
export interface PerformanceComparison {
    modeType: StampMode;
    executionTime: number;
    successRate: number;
    costEfficiency: number;
    score: number;
}
export interface TrendData {
    timestamp: Date;
    value: number;
    sampleCount: number;
}
export interface ModeAnalyticsRepository {
    create(analyticsData: Partial<ModeAnalytics>): Promise<ModeAnalytics>;
    findById(id: string): Promise<ModeAnalytics | null>;
    update(id: string, data: Partial<ModeAnalytics>): Promise<ModeAnalytics>;
    delete(id: string): Promise<boolean>;
    search(filters: AnalyticsFilters): Promise<ModeAnalytics[]>;
    searchWithPagination(filters: AnalyticsFilters, page: number, limit: number): Promise<{
        analytics: ModeAnalytics[];
        total: number;
        page: number;
        limit: number;
    }>;
    getLatestMetrics(modeType: StampMode, metric: AnalyticsMetric): Promise<ModeAnalytics[]>;
    getAverageMetric(modeType: StampMode, metric: AnalyticsMetric, timeframe: AnalyticsTimeframe, days: number): Promise<number>;
    compareModesPerformance(metric: AnalyticsMetric, days: number): Promise<PerformanceComparison[]>;
    getOptimalMode(userPreferences: {
        costSensitivity: number;
        speedPreference: number;
        reliabilityWeight: number;
    }): Promise<StampMode>;
    getTrendData(modeType: StampMode, metric: AnalyticsMetric, timeframe: AnalyticsTimeframe, periods: number): Promise<TrendData[]>;
    recordMetric(modeType: StampMode, metric: AnalyticsMetric, value: number, additionalData?: Partial<ModeAnalytics>): Promise<ModeAnalytics>;
    createBatch(analytics: Partial<ModeAnalytics>[]): Promise<ModeAnalytics[]>;
    aggregateHourlyMetrics(): Promise<number>;
    aggregateDailyMetrics(): Promise<number>;
    getNetworkConditionImpact(modeType: StampMode, networkConditions: {
        feeRateMin: number;
        feeRateMax: number;
        mempoolSizeMin: number;
        mempoolSizeMax: number;
    }): Promise<{
        averageExecutionTime: number;
        successRate: number;
        costEfficiency: number;
    }>;
    getModeUsageTrends(days: number): Promise<{
        [key in StampMode]: {
            usage: number;
            trend: 'increasing' | 'decreasing' | 'stable';
            changePercent: number;
        };
    }>;
    cleanupOldMetrics(olderThanDays: number): Promise<number>;
    validateAnalyticsData(analyticsData: Partial<ModeAnalytics>): Promise<string[]>;
}
export declare class TypeORMModeAnalyticsRepository implements ModeAnalyticsRepository {
    private dataSource;
    private repository;
    constructor(dataSource: DataSource);
    create(analyticsData: Partial<ModeAnalytics>): Promise<ModeAnalytics>;
    findById(id: string): Promise<ModeAnalytics | null>;
    update(id: string, data: Partial<ModeAnalytics>): Promise<ModeAnalytics>;
    delete(id: string): Promise<boolean>;
    search(filters: AnalyticsFilters): Promise<ModeAnalytics[]>;
    searchWithPagination(filters: AnalyticsFilters, page?: number, limit?: number): Promise<{
        analytics: ModeAnalytics[];
        total: number;
        page: number;
        limit: number;
    }>;
    getLatestMetrics(modeType: StampMode, metric: AnalyticsMetric): Promise<ModeAnalytics[]>;
    getAverageMetric(modeType: StampMode, metric: AnalyticsMetric, timeframe: AnalyticsTimeframe, days: number): Promise<number>;
    compareModesPerformance(metric: AnalyticsMetric, days: number): Promise<PerformanceComparison[]>;
    getOptimalMode(userPreferences: {
        costSensitivity: number;
        speedPreference: number;
        reliabilityWeight: number;
    }): Promise<StampMode>;
    getTrendData(modeType: StampMode, metric: AnalyticsMetric, timeframe: AnalyticsTimeframe, periods: number): Promise<TrendData[]>;
    recordMetric(modeType: StampMode, metric: AnalyticsMetric, value: number, additionalData?: Partial<ModeAnalytics>): Promise<ModeAnalytics>;
    createBatch(analytics: Partial<ModeAnalytics>[]): Promise<ModeAnalytics[]>;
    aggregateHourlyMetrics(): Promise<number>;
    aggregateDailyMetrics(): Promise<number>;
    getNetworkConditionImpact(modeType: StampMode, networkConditions: {
        feeRateMin: number;
        feeRateMax: number;
        mempoolSizeMin: number;
        mempoolSizeMax: number;
    }): Promise<{
        averageExecutionTime: number;
        successRate: number;
        costEfficiency: number;
    }>;
    getModeUsageTrends(days: number): Promise<{
        [key in StampMode]: {
            usage: number;
            trend: 'increasing' | 'decreasing' | 'stable';
            changePercent: number;
        };
    }>;
    cleanupOldMetrics(olderThanDays: number): Promise<number>;
    validateAnalyticsData(analyticsData: Partial<ModeAnalytics>): Promise<string[]>;
    private applyFilters;
}
//# sourceMappingURL=mode-analytics.repository.d.ts.map