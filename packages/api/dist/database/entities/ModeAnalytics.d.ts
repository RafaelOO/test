import { StampMode } from './User';
export declare enum AnalyticsTimeframe {
    HOURLY = "HOURLY",
    DAILY = "DAILY",
    WEEKLY = "WEEKLY",
    MONTHLY = "MONTHLY"
}
export declare enum AnalyticsMetric {
    EXECUTION_TIME = "EXECUTION_TIME",
    SUCCESS_RATE = "SUCCESS_RATE",
    COST_EFFICIENCY = "COST_EFFICIENCY",
    THROUGHPUT = "THROUGHPUT",
    ERROR_RATE = "ERROR_RATE"
}
export declare class ModeAnalytics {
    id: string;
    modeType: StampMode;
    metric: AnalyticsMetric;
    timeframe: AnalyticsTimeframe;
    value: string;
    sampleCount: number;
    minValue?: string;
    maxValue?: string;
    stdDeviation?: string;
    executionTimeMs?: number;
    successCount: number;
    failureCount: number;
    totalAttempts: number;
    totalCostSats?: string;
    averageCostSats?: string;
    costPerKb?: string;
    stampsProcessed: number;
    dataVolumeBytes?: string;
    processingRate?: string;
    networkFeeRate?: string;
    mempoolSize?: number;
    confirmationTimeAvg?: number;
    reliabilityScore?: string;
    userSatisfaction?: string;
    network: string;
    contextMetadata?: Record<string, any>;
    timestamp: Date;
    periodStart: Date;
    periodEnd: Date;
    createdAt: Date;
    validate(): void;
    getSuccessRate(): number;
    getFailureRate(): number;
    getCostEfficiency(): number | null;
    getDataThroughput(): number | null;
    isPerformanceBetter(other: ModeAnalytics): boolean;
    toJSON(): Record<string, any>;
}
//# sourceMappingURL=ModeAnalytics.d.ts.map