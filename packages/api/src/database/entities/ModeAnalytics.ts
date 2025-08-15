import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { StampMode } from './User';

export enum AnalyticsTimeframe {
  HOURLY = 'HOURLY',
  DAILY = 'DAILY',
  WEEKLY = 'WEEKLY',
  MONTHLY = 'MONTHLY',
}

export enum AnalyticsMetric {
  EXECUTION_TIME = 'EXECUTION_TIME',
  SUCCESS_RATE = 'SUCCESS_RATE',
  COST_EFFICIENCY = 'COST_EFFICIENCY',
  THROUGHPUT = 'THROUGHPUT',
  ERROR_RATE = 'ERROR_RATE',
}

@Entity('mode_analytics')
@Index('idx_mode_analytics_mode_timeframe', ['modeType', 'timeframe', 'timestamp'])
@Index('idx_mode_analytics_timestamp', ['timestamp'])
@Index('idx_mode_analytics_metric', ['metric'])
export class ModeAnalytics {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  // Mode and metric identification
  @Column({
    name: 'mode_type',
    type: 'enum',
    enum: StampMode,
  })
  modeType!: StampMode;

  @Column({
    name: 'metric',
    type: 'enum',
    enum: AnalyticsMetric,
  })
  metric!: AnalyticsMetric;

  @Column({
    name: 'timeframe',
    type: 'enum',
    enum: AnalyticsTimeframe,
  })
  timeframe!: AnalyticsTimeframe;

  // Numeric metrics
  @Column({ name: 'value', type: 'decimal', precision: 15, scale: 4 })
  value!: string;

  @Column({ name: 'sample_count', type: 'integer' })
  sampleCount!: number;

  @Column({ name: 'min_value', type: 'decimal', precision: 15, scale: 4, nullable: true })
  minValue?: string;

  @Column({ name: 'max_value', type: 'decimal', precision: 15, scale: 4, nullable: true })
  maxValue?: string;

  @Column({ name: 'std_deviation', type: 'decimal', precision: 15, scale: 4, nullable: true })
  stdDeviation?: string;

  // Performance specific metrics
  @Column({ name: 'execution_time_ms', type: 'integer', nullable: true })
  executionTimeMs?: number;

  @Column({ name: 'success_count', type: 'integer', default: 0 })
  successCount!: number;

  @Column({ name: 'failure_count', type: 'integer', default: 0 })
  failureCount!: number;

  @Column({ name: 'total_attempts', type: 'integer', default: 0 })
  totalAttempts!: number;

  // Cost metrics
  @Column({ name: 'total_cost_sats', type: 'bigint', nullable: true })
  totalCostSats?: string;

  @Column({ name: 'average_cost_sats', type: 'decimal', precision: 15, scale: 2, nullable: true })
  averageCostSats?: string;

  @Column({ name: 'cost_per_kb', type: 'decimal', precision: 15, scale: 2, nullable: true })
  costPerKb?: string;

  // Throughput metrics
  @Column({ name: 'stamps_processed', type: 'integer', default: 0 })
  stampsProcessed!: number;

  @Column({ name: 'data_volume_bytes', type: 'bigint', nullable: true })
  dataVolumeBytes?: string;

  @Column({ name: 'processing_rate', type: 'decimal', precision: 10, scale: 4, nullable: true })
  processingRate?: string; // stamps per minute

  // Network conditions
  @Column({ name: 'network_fee_rate', type: 'decimal', precision: 10, scale: 2, nullable: true })
  networkFeeRate?: string; // sats/vB

  @Column({ name: 'mempool_size', type: 'integer', nullable: true })
  mempoolSize?: number; // MB

  @Column({ name: 'confirmation_time_avg', type: 'integer', nullable: true })
  confirmationTimeAvg?: number; // minutes

  // Quality metrics
  @Column({ name: 'reliability_score', type: 'decimal', precision: 5, scale: 4, nullable: true })
  reliabilityScore?: string; // 0.0000 to 1.0000

  @Column({ name: 'user_satisfaction', type: 'decimal', precision: 3, scale: 2, nullable: true })
  userSatisfaction?: string; // 0.00 to 5.00

  // Metadata and context
  @Column({ name: 'network', type: 'varchar', length: 10, default: 'bitcoin' })
  network!: string;

  @Column({ name: 'context_metadata', type: 'jsonb', nullable: true })
  contextMetadata?: Record<string, any>;

  // Time tracking
  @Column({ name: 'timestamp', type: 'timestamp' })
  @Index('idx_timestamp_desc')
  timestamp!: Date;

  @Column({ name: 'period_start', type: 'timestamp' })
  periodStart!: Date;

  @Column({ name: 'period_end', type: 'timestamp' })
  periodEnd!: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  // Validation methods
  validate(): void {
    if (!Object.values(StampMode).includes(this.modeType)) {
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
  getSuccessRate(): number {
    if (this.totalAttempts === 0) return 0;
    return this.successCount / this.totalAttempts;
  }

  getFailureRate(): number {
    if (this.totalAttempts === 0) return 0;
    return this.failureCount / this.totalAttempts;
  }

  getCostEfficiency(): number | null {
    if (!this.averageCostSats || !this.executionTimeMs) return null;
    return parseFloat(this.averageCostSats) / this.executionTimeMs;
  }

  getDataThroughput(): number | null {
    if (!this.dataVolumeBytes || !this.executionTimeMs) return null;
    return parseInt(this.dataVolumeBytes) / (this.executionTimeMs / 1000); // bytes per second
  }

  // Comparison methods
  isPerformanceBetter(other: ModeAnalytics): boolean {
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
  toJSON(): Record<string, any> {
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
}