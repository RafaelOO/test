"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ModeAnalytics = exports.AnalyticsMetric = exports.AnalyticsTimeframe = void 0;
const typeorm_1 = require("typeorm");
const User_1 = require("./User");
var AnalyticsTimeframe;
(function (AnalyticsTimeframe) {
    AnalyticsTimeframe["HOURLY"] = "HOURLY";
    AnalyticsTimeframe["DAILY"] = "DAILY";
    AnalyticsTimeframe["WEEKLY"] = "WEEKLY";
    AnalyticsTimeframe["MONTHLY"] = "MONTHLY";
})(AnalyticsTimeframe || (exports.AnalyticsTimeframe = AnalyticsTimeframe = {}));
var AnalyticsMetric;
(function (AnalyticsMetric) {
    AnalyticsMetric["EXECUTION_TIME"] = "EXECUTION_TIME";
    AnalyticsMetric["SUCCESS_RATE"] = "SUCCESS_RATE";
    AnalyticsMetric["COST_EFFICIENCY"] = "COST_EFFICIENCY";
    AnalyticsMetric["THROUGHPUT"] = "THROUGHPUT";
    AnalyticsMetric["ERROR_RATE"] = "ERROR_RATE";
})(AnalyticsMetric || (exports.AnalyticsMetric = AnalyticsMetric = {}));
let ModeAnalytics = class ModeAnalytics {
    // Validation methods
    validate() {
        if (!Object.values(User_1.StampMode).includes(this.modeType)) {
            throw new Error('Invalid mode type');
        }
        if (!Object.values(AnalyticsMetric).includes(this.metric)) {
            throw new Error('Invalid metric type');
        }
        if (!Object.values(AnalyticsTimeframe).includes(this.timeframe)) {
            throw new Error('Invalid timeframe');
        }
        if (parseFloat(this.value) < 0) {
            throw new Error('Value cannot be negative');
        }
        if (this.sampleCount < 0) {
            throw new Error('Sample count cannot be negative');
        }
        if (this.totalAttempts < 0) {
            throw new Error('Total attempts cannot be negative');
        }
        if (this.successCount < 0 || this.failureCount < 0) {
            throw new Error('Success/failure counts cannot be negative');
        }
        if (this.successCount + this.failureCount > this.totalAttempts) {
            throw new Error('Success + failure counts cannot exceed total attempts');
        }
        if (!this.timestamp || !this.periodStart || !this.periodEnd) {
            throw new Error('Timestamp and period dates are required');
        }
        if (this.periodStart >= this.periodEnd) {
            throw new Error('Period start must be before period end');
        }
    }
    // Calculated properties
    getSuccessRate() {
        if (this.totalAttempts === 0)
            return 0;
        return this.successCount / this.totalAttempts;
    }
    getFailureRate() {
        if (this.totalAttempts === 0)
            return 0;
        return this.failureCount / this.totalAttempts;
    }
    getCostEfficiency() {
        if (!this.averageCostSats || !this.executionTimeMs)
            return null;
        return parseFloat(this.averageCostSats) / this.executionTimeMs;
    }
    getDataThroughput() {
        if (!this.dataVolumeBytes || !this.executionTimeMs)
            return null;
        return parseInt(this.dataVolumeBytes) / (this.executionTimeMs / 1000); // bytes per second
    }
    // Comparison methods
    isPerformanceBetter(other) {
        switch (this.metric) {
            case AnalyticsMetric.EXECUTION_TIME:
                return parseFloat(this.value) < parseFloat(other.value); // lower is better
            case AnalyticsMetric.SUCCESS_RATE:
            case AnalyticsMetric.COST_EFFICIENCY:
            case AnalyticsMetric.THROUGHPUT:
                return parseFloat(this.value) > parseFloat(other.value); // higher is better
            case AnalyticsMetric.ERROR_RATE:
                return parseFloat(this.value) < parseFloat(other.value); // lower is better
            default:
                return false;
        }
    }
    // Helper methods
    toJSON() {
        return {
            id: this.id,
            modeType: this.modeType,
            metric: this.metric,
            timeframe: this.timeframe,
            value: this.value,
            sampleCount: this.sampleCount,
            minValue: this.minValue,
            maxValue: this.maxValue,
            stdDeviation: this.stdDeviation,
            executionTimeMs: this.executionTimeMs,
            successCount: this.successCount,
            failureCount: this.failureCount,
            totalAttempts: this.totalAttempts,
            totalCostSats: this.totalCostSats,
            averageCostSats: this.averageCostSats,
            costPerKb: this.costPerKb,
            stampsProcessed: this.stampsProcessed,
            dataVolumeBytes: this.dataVolumeBytes,
            processingRate: this.processingRate,
            networkFeeRate: this.networkFeeRate,
            mempoolSize: this.mempoolSize,
            confirmationTimeAvg: this.confirmationTimeAvg,
            reliabilityScore: this.reliabilityScore,
            userSatisfaction: this.userSatisfaction,
            network: this.network,
            contextMetadata: this.contextMetadata,
            timestamp: this.timestamp,
            periodStart: this.periodStart,
            periodEnd: this.periodEnd,
            createdAt: this.createdAt,
            // Calculated fields
            successRate: this.getSuccessRate(),
            failureRate: this.getFailureRate(),
            costEfficiency: this.getCostEfficiency(),
            dataThroughput: this.getDataThroughput(),
        };
    }
};
exports.ModeAnalytics = ModeAnalytics;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], ModeAnalytics.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({
        name: 'mode_type',
        type: 'enum',
        enum: User_1.StampMode,
    }),
    __metadata("design:type", String)
], ModeAnalytics.prototype, "modeType", void 0);
__decorate([
    (0, typeorm_1.Column)({
        name: 'metric',
        type: 'enum',
        enum: AnalyticsMetric,
    }),
    __metadata("design:type", String)
], ModeAnalytics.prototype, "metric", void 0);
__decorate([
    (0, typeorm_1.Column)({
        name: 'timeframe',
        type: 'enum',
        enum: AnalyticsTimeframe,
    }),
    __metadata("design:type", String)
], ModeAnalytics.prototype, "timeframe", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'value', type: 'decimal', precision: 15, scale: 4 }),
    __metadata("design:type", String)
], ModeAnalytics.prototype, "value", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'sample_count', type: 'integer' }),
    __metadata("design:type", Number)
], ModeAnalytics.prototype, "sampleCount", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'min_value', type: 'decimal', precision: 15, scale: 4, nullable: true }),
    __metadata("design:type", String)
], ModeAnalytics.prototype, "minValue", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'max_value', type: 'decimal', precision: 15, scale: 4, nullable: true }),
    __metadata("design:type", String)
], ModeAnalytics.prototype, "maxValue", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'std_deviation', type: 'decimal', precision: 15, scale: 4, nullable: true }),
    __metadata("design:type", String)
], ModeAnalytics.prototype, "stdDeviation", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'execution_time_ms', type: 'integer', nullable: true }),
    __metadata("design:type", Number)
], ModeAnalytics.prototype, "executionTimeMs", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'success_count', type: 'integer', default: 0 }),
    __metadata("design:type", Number)
], ModeAnalytics.prototype, "successCount", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'failure_count', type: 'integer', default: 0 }),
    __metadata("design:type", Number)
], ModeAnalytics.prototype, "failureCount", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'total_attempts', type: 'integer', default: 0 }),
    __metadata("design:type", Number)
], ModeAnalytics.prototype, "totalAttempts", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'total_cost_sats', type: 'bigint', nullable: true }),
    __metadata("design:type", String)
], ModeAnalytics.prototype, "totalCostSats", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'average_cost_sats', type: 'decimal', precision: 15, scale: 2, nullable: true }),
    __metadata("design:type", String)
], ModeAnalytics.prototype, "averageCostSats", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'cost_per_kb', type: 'decimal', precision: 15, scale: 2, nullable: true }),
    __metadata("design:type", String)
], ModeAnalytics.prototype, "costPerKb", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'stamps_processed', type: 'integer', default: 0 }),
    __metadata("design:type", Number)
], ModeAnalytics.prototype, "stampsProcessed", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'data_volume_bytes', type: 'bigint', nullable: true }),
    __metadata("design:type", String)
], ModeAnalytics.prototype, "dataVolumeBytes", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'processing_rate', type: 'decimal', precision: 10, scale: 4, nullable: true }),
    __metadata("design:type", String)
], ModeAnalytics.prototype, "processingRate", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'network_fee_rate', type: 'decimal', precision: 10, scale: 2, nullable: true }),
    __metadata("design:type", String)
], ModeAnalytics.prototype, "networkFeeRate", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'mempool_size', type: 'integer', nullable: true }),
    __metadata("design:type", Number)
], ModeAnalytics.prototype, "mempoolSize", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'confirmation_time_avg', type: 'integer', nullable: true }),
    __metadata("design:type", Number)
], ModeAnalytics.prototype, "confirmationTimeAvg", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'reliability_score', type: 'decimal', precision: 5, scale: 4, nullable: true }),
    __metadata("design:type", String)
], ModeAnalytics.prototype, "reliabilityScore", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'user_satisfaction', type: 'decimal', precision: 3, scale: 2, nullable: true }),
    __metadata("design:type", String)
], ModeAnalytics.prototype, "userSatisfaction", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'network', type: 'varchar', length: 10, default: 'bitcoin' }),
    __metadata("design:type", String)
], ModeAnalytics.prototype, "network", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'context_metadata', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], ModeAnalytics.prototype, "contextMetadata", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'timestamp', type: 'timestamp' }),
    (0, typeorm_1.Index)('idx_timestamp_desc'),
    __metadata("design:type", Date)
], ModeAnalytics.prototype, "timestamp", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'period_start', type: 'timestamp' }),
    __metadata("design:type", Date)
], ModeAnalytics.prototype, "periodStart", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'period_end', type: 'timestamp' }),
    __metadata("design:type", Date)
], ModeAnalytics.prototype, "periodEnd", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'created_at' }),
    __metadata("design:type", Date)
], ModeAnalytics.prototype, "createdAt", void 0);
exports.ModeAnalytics = ModeAnalytics = __decorate([
    (0, typeorm_1.Entity)('mode_analytics'),
    (0, typeorm_1.Index)('idx_mode_analytics_mode_timeframe', ['modeType', 'timeframe', 'timestamp']),
    (0, typeorm_1.Index)('idx_mode_analytics_timestamp', ['timestamp']),
    (0, typeorm_1.Index)('idx_mode_analytics_metric', ['metric'])
], ModeAnalytics);
//# sourceMappingURL=ModeAnalytics.js.map