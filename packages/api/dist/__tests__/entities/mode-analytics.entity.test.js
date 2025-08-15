"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const ModeAnalytics_1 = require("../../database/entities/ModeAnalytics");
const User_1 = require("../../database/entities/User");
describe('ModeAnalytics Entity', () => {
    let analytics;
    beforeEach(() => {
        analytics = new ModeAnalytics_1.ModeAnalytics();
        analytics.modeType = User_1.StampMode.BALANCED;
        analytics.metric = ModeAnalytics_1.AnalyticsMetric.EXECUTION_TIME;
        analytics.timeframe = ModeAnalytics_1.AnalyticsTimeframe.HOURLY;
        analytics.value = '5000.50';
        analytics.sampleCount = 100;
        analytics.executionTimeMs = 5000;
        analytics.successCount = 95;
        analytics.failureCount = 5;
        analytics.totalAttempts = 100;
        analytics.totalCostSats = '10000';
        analytics.averageCostSats = '100.00';
        analytics.stampsProcessed = 100;
        analytics.dataVolumeBytes = '1048576'; // 1MB
        analytics.processingRate = '2.5'; // 2.5 stamps per minute
        analytics.network = 'bitcoin';
        analytics.timestamp = new Date();
        analytics.periodStart = new Date(Date.now() - 60 * 60 * 1000); // 1 hour ago
        analytics.periodEnd = new Date();
        analytics.createdAt = new Date();
    });
    describe('validation', () => {
        it('should pass validation with valid data', () => {
            expect(() => analytics.validate()).not.toThrow();
        });
        it('should fail validation with invalid mode type', () => {
            analytics.modeType = 'INVALID_MODE';
            expect(() => analytics.validate()).toThrow('Invalid mode type');
        });
        it('should fail validation with invalid metric type', () => {
            analytics.metric = 'INVALID_METRIC';
            expect(() => analytics.validate()).toThrow('Invalid metric type');
        });
        it('should fail validation with invalid timeframe', () => {
            analytics.timeframe = 'INVALID_TIMEFRAME';
            expect(() => analytics.validate()).toThrow('Invalid timeframe');
        });
        it('should fail validation with negative value', () => {
            analytics.value = '-100';
            expect(() => analytics.validate()).toThrow('Value cannot be negative');
        });
        it('should fail validation with negative sample count', () => {
            analytics.sampleCount = -1;
            expect(() => analytics.validate()).toThrow('Sample count cannot be negative');
        });
        it('should fail validation with negative total attempts', () => {
            analytics.totalAttempts = -1;
            expect(() => analytics.validate()).toThrow('Total attempts cannot be negative');
        });
        it('should fail validation with negative success/failure counts', () => {
            analytics.successCount = -1;
            expect(() => analytics.validate()).toThrow('Success/failure counts cannot be negative');
            analytics.successCount = 0;
            analytics.failureCount = -1;
            expect(() => analytics.validate()).toThrow('Success/failure counts cannot be negative');
        });
        it('should fail validation when success + failure > total attempts', () => {
            analytics.successCount = 60;
            analytics.failureCount = 50;
            analytics.totalAttempts = 100;
            expect(() => analytics.validate()).toThrow('Success + failure counts cannot exceed total attempts');
        });
        it('should fail validation with invalid period dates', () => {
            analytics.periodStart = new Date();
            analytics.periodEnd = new Date(Date.now() - 60 * 60 * 1000); // End before start
            expect(() => analytics.validate()).toThrow('Period start must be before period end');
        });
        it('should fail validation with missing required dates', () => {
            analytics.timestamp = null;
            expect(() => analytics.validate()).toThrow('Timestamp and period dates are required');
            analytics.timestamp = new Date();
            analytics.periodStart = null;
            expect(() => analytics.validate()).toThrow('Timestamp and period dates are required');
            analytics.periodStart = new Date();
            analytics.periodEnd = null;
            expect(() => analytics.validate()).toThrow('Timestamp and period dates are required');
        });
    });
    describe('calculated properties', () => {
        describe('getSuccessRate', () => {
            it('should return correct success rate', () => {
                analytics.successCount = 90;
                analytics.totalAttempts = 100;
                expect(analytics.getSuccessRate()).toBe(0.9);
            });
            it('should return 0 for zero total attempts', () => {
                analytics.successCount = 0;
                analytics.totalAttempts = 0;
                expect(analytics.getSuccessRate()).toBe(0);
            });
        });
        describe('getFailureRate', () => {
            it('should return correct failure rate', () => {
                analytics.failureCount = 10;
                analytics.totalAttempts = 100;
                expect(analytics.getFailureRate()).toBe(0.1);
            });
            it('should return 0 for zero total attempts', () => {
                analytics.failureCount = 0;
                analytics.totalAttempts = 0;
                expect(analytics.getFailureRate()).toBe(0);
            });
        });
        describe('getCostEfficiency', () => {
            it('should return cost efficiency ratio', () => {
                analytics.averageCostSats = '100.00';
                analytics.executionTimeMs = 5000;
                expect(analytics.getCostEfficiency()).toBe(0.02); // 100/5000 = 0.02
            });
            it('should return null for missing data', () => {
                analytics.averageCostSats = null;
                expect(analytics.getCostEfficiency()).toBeNull();
                analytics.averageCostSats = '100.00';
                analytics.executionTimeMs = null;
                expect(analytics.getCostEfficiency()).toBeNull();
            });
        });
        describe('getDataThroughput', () => {
            it('should return bytes per second', () => {
                analytics.dataVolumeBytes = '10000'; // 10KB
                analytics.executionTimeMs = 5000; // 5 seconds
                expect(analytics.getDataThroughput()).toBe(2000); // 2KB/s
            });
            it('should return null for missing data', () => {
                analytics.dataVolumeBytes = null;
                expect(analytics.getDataThroughput()).toBeNull();
                analytics.dataVolumeBytes = '10000';
                analytics.executionTimeMs = null;
                expect(analytics.getDataThroughput()).toBeNull();
            });
        });
    });
    describe('comparison methods', () => {
        let otherAnalytics;
        beforeEach(() => {
            otherAnalytics = new ModeAnalytics_1.ModeAnalytics();
            otherAnalytics.modeType = User_1.StampMode.INSTANT;
            otherAnalytics.metric = ModeAnalytics_1.AnalyticsMetric.EXECUTION_TIME;
            otherAnalytics.timeframe = ModeAnalytics_1.AnalyticsTimeframe.HOURLY;
            otherAnalytics.value = '3000.00';
            otherAnalytics.sampleCount = 50;
        });
        describe('isPerformanceBetter', () => {
            it('should compare execution time correctly (lower is better)', () => {
                analytics.metric = ModeAnalytics_1.AnalyticsMetric.EXECUTION_TIME;
                analytics.value = '5000';
                otherAnalytics.metric = ModeAnalytics_1.AnalyticsMetric.EXECUTION_TIME;
                otherAnalytics.value = '3000';
                expect(analytics.isPerformanceBetter(otherAnalytics)).toBe(false);
                expect(otherAnalytics.isPerformanceBetter(analytics)).toBe(true);
            });
            it('should compare success rate correctly (higher is better)', () => {
                analytics.metric = ModeAnalytics_1.AnalyticsMetric.SUCCESS_RATE;
                analytics.value = '0.95';
                otherAnalytics.metric = ModeAnalytics_1.AnalyticsMetric.SUCCESS_RATE;
                otherAnalytics.value = '0.90';
                expect(analytics.isPerformanceBetter(otherAnalytics)).toBe(true);
                expect(otherAnalytics.isPerformanceBetter(analytics)).toBe(false);
            });
            it('should compare error rate correctly (lower is better)', () => {
                analytics.metric = ModeAnalytics_1.AnalyticsMetric.ERROR_RATE;
                analytics.value = '0.05';
                otherAnalytics.metric = ModeAnalytics_1.AnalyticsMetric.ERROR_RATE;
                otherAnalytics.value = '0.10';
                expect(analytics.isPerformanceBetter(otherAnalytics)).toBe(true);
                expect(otherAnalytics.isPerformanceBetter(analytics)).toBe(false);
            });
        });
    });
    describe('toJSON', () => {
        it('should return all analytics properties including calculated fields', () => {
            analytics.id = 'test-id';
            analytics.minValue = '1000.00';
            analytics.maxValue = '8000.00';
            analytics.stdDeviation = '500.00';
            analytics.costPerKb = '50.00';
            analytics.networkFeeRate = '15.5';
            analytics.mempoolSize = 50;
            analytics.confirmationTimeAvg = 10;
            analytics.reliabilityScore = '0.9500';
            analytics.userSatisfaction = '4.50';
            analytics.contextMetadata = { test: 'metadata' };
            const json = analytics.toJSON();
            expect(json).toEqual({
                id: 'test-id',
                modeType: User_1.StampMode.BALANCED,
                metric: ModeAnalytics_1.AnalyticsMetric.EXECUTION_TIME,
                timeframe: ModeAnalytics_1.AnalyticsTimeframe.HOURLY,
                value: '5000.50',
                sampleCount: 100,
                minValue: '1000.00',
                maxValue: '8000.00',
                stdDeviation: '500.00',
                executionTimeMs: 5000,
                successCount: 95,
                failureCount: 5,
                totalAttempts: 100,
                totalCostSats: '10000',
                averageCostSats: '100.00',
                costPerKb: '50.00',
                stampsProcessed: 100,
                dataVolumeBytes: '1048576',
                processingRate: '2.5',
                networkFeeRate: '15.5',
                mempoolSize: 50,
                confirmationTimeAvg: 10,
                reliabilityScore: '0.9500',
                userSatisfaction: '4.50',
                network: 'bitcoin',
                contextMetadata: { test: 'metadata' },
                timestamp: analytics.timestamp,
                periodStart: analytics.periodStart,
                periodEnd: analytics.periodEnd,
                createdAt: analytics.createdAt,
                // Calculated fields
                successRate: 0.95,
                failureRate: 0.05,
                costEfficiency: 0.02,
                dataThroughput: 209715.2, // 1MB / 5 seconds
            });
        });
    });
    describe('enums', () => {
        it('should have correct AnalyticsTimeframe values', () => {
            expect(ModeAnalytics_1.AnalyticsTimeframe.HOURLY).toBe('HOURLY');
            expect(ModeAnalytics_1.AnalyticsTimeframe.DAILY).toBe('DAILY');
            expect(ModeAnalytics_1.AnalyticsTimeframe.WEEKLY).toBe('WEEKLY');
            expect(ModeAnalytics_1.AnalyticsTimeframe.MONTHLY).toBe('MONTHLY');
        });
        it('should have correct AnalyticsMetric values', () => {
            expect(ModeAnalytics_1.AnalyticsMetric.EXECUTION_TIME).toBe('EXECUTION_TIME');
            expect(ModeAnalytics_1.AnalyticsMetric.SUCCESS_RATE).toBe('SUCCESS_RATE');
            expect(ModeAnalytics_1.AnalyticsMetric.COST_EFFICIENCY).toBe('COST_EFFICIENCY');
            expect(ModeAnalytics_1.AnalyticsMetric.THROUGHPUT).toBe('THROUGHPUT');
            expect(ModeAnalytics_1.AnalyticsMetric.ERROR_RATE).toBe('ERROR_RATE');
        });
    });
});
//# sourceMappingURL=mode-analytics.entity.test.js.map