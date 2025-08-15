import authenticatedApiClient from './client';
import {
  AnalyticsTimeframe,
  StampAnalytics,
  UserAnalytics,
  NetworkAnalytics,
  AnalyticsExportRequest,
  AnalyticsExportResponse,
  StampMode,
  ContentType,
  ApiResponse,
} from './types';

/**
 * Analytics API Service
 * 
 * Handles all analytics and reporting operations including user metrics,
 * network statistics, performance analytics, and data exports.
 */
export class AnalyticsAPIService {
  private static readonly BASE_PATH = '/analytics';

  /**
   * Get general stamp analytics for the network
   */
  static async getStampAnalytics(
    timeframe: AnalyticsTimeframe
  ): Promise<ApiResponse<StampAnalytics>> {
    try {
      this.validateTimeframe(timeframe);

      const params = new URLSearchParams();
      params.append('start', timeframe.start);
      params.append('end', timeframe.end);

      const response = await authenticatedApiClient.get<StampAnalytics>(
        `${this.BASE_PATH}/stamps?${params.toString()}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error('Failed to get stamp analytics:', error);
      throw error;
    }
  }

  /**
   * Get user-specific analytics
   */
  static async getUserAnalytics(
    walletAddress: string,
    timeframe: AnalyticsTimeframe
  ): Promise<ApiResponse<UserAnalytics>> {
    try {
      if (!walletAddress || walletAddress.trim().length === 0) {
        throw new Error('Wallet address is required');
      }
      this.validateTimeframe(timeframe);

      const params = new URLSearchParams();
      params.append('start', timeframe.start);
      params.append('end', timeframe.end);

      const response = await authenticatedApiClient.get<UserAnalytics>(
        `${this.BASE_PATH}/users/${walletAddress}?${params.toString()}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error(`Failed to get user analytics for ${walletAddress}:`, error);
      throw error;
    }
  }

  /**
   * Get network-wide analytics
   */
  static async getNetworkAnalytics(
    timeframe: AnalyticsTimeframe
  ): Promise<ApiResponse<NetworkAnalytics>> {
    try {
      this.validateTimeframe(timeframe);

      const params = new URLSearchParams();
      params.append('start', timeframe.start);
      params.append('end', timeframe.end);

      const response = await authenticatedApiClient.get<NetworkAnalytics>(
        `${this.BASE_PATH}/network?${params.toString()}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error('Failed to get network analytics:', error);
      throw error;
    }
  }

  /**
   * Get real-time dashboard metrics
   */
  static async getDashboardMetrics(): Promise<ApiResponse<{
    stamps: {
      today: number;
      thisWeek: number;
      thisMonth: number;
      total: number;
    };
    users: {
      active: number;
      new: number;
      total: number;
    };
    volume: {
      today: { btc: number; usd: number };
      thisWeek: { btc: number; usd: number };
      thisMonth: { btc: number; usd: number };
      total: { btc: number; usd: number };
    };
    network: {
      blockHeight: number;
      mempool: number;
      feeRate: number;
      avgConfirmationTime: number;
    };
    performance: {
      avgProcessingTime: number;
      successRate: number;
      systemLoad: number;
    };
  }>> {
    try {
      const response = await authenticatedApiClient.get(
        `${this.BASE_PATH}/dashboard`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error('Failed to get dashboard metrics:', error);
      throw error;
    }
  }

  /**
   * Get mode popularity analytics
   */
  static async getModeAnalytics(
    timeframe: AnalyticsTimeframe,
    walletAddress?: string
  ): Promise<ApiResponse<{
    modeDistribution: Record<StampMode, {
      count: number;
      percentage: number;
      totalCost: { btc: number; usd: number; satoshis: number };
      avgCost: { btc: number; usd: number; satoshis: number };
      avgProcessingTime: number;
      successRate: number;
    }>;
    trends: Array<{
      date: string;
      instant: number;
      efficient: number;
      balanced: number;
    }>;
    recommendations: {
      mostPopular: StampMode;
      mostCostEffective: StampMode;
      fastest: StampMode;
      trends: string;
    };
  }>> {
    try {
      this.validateTimeframe(timeframe);

      const params = new URLSearchParams();
      params.append('start', timeframe.start);
      params.append('end', timeframe.end);
      if (walletAddress) {
        params.append('walletAddress', walletAddress);
      }

      const response = await authenticatedApiClient.get(
        `${this.BASE_PATH}/modes?${params.toString()}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error('Failed to get mode analytics:', error);
      throw error;
    }
  }

  /**
   * Get content type analytics
   */
  static async getContentTypeAnalytics(
    timeframe: AnalyticsTimeframe,
    walletAddress?: string
  ): Promise<ApiResponse<{
    typeDistribution: Record<ContentType, {
      count: number;
      percentage: number;
      avgSize: number;
      totalSize: number;
      avgCost: { btc: number; usd: number; satoshis: number };
    }>;
    sizeTrends: Array<{
      date: string;
      avgSize: number;
      totalStamps: number;
    }>;
    recommendations: {
      mostPopular: ContentType;
      mostEfficient: ContentType;
      trends: string;
    };
  }>> {
    try {
      this.validateTimeframe(timeframe);

      const params = new URLSearchParams();
      params.append('start', timeframe.start);
      params.append('end', timeframe.end);
      if (walletAddress) {
        params.append('walletAddress', walletAddress);
      }

      const response = await authenticatedApiClient.get(
        `${this.BASE_PATH}/content-types?${params.toString()}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error('Failed to get content type analytics:', error);
      throw error;
    }
  }

  /**
   * Get cost analytics and trends
   */
  static async getCostAnalytics(
    timeframe: AnalyticsTimeframe,
    walletAddress?: string
  ): Promise<ApiResponse<{
    costTrends: Array<{
      date: string;
      avgCostBtc: number;
      avgCostUsd: number;
      minCost: number;
      maxCost: number;
      stamps: number;
    }>;
    feeAnalysis: {
      avgFeeRate: number;
      medianFeeRate: number;
      minFeeRate: number;
      maxFeeRate: number;
      feeEfficiency: number; // 0-1 score
    };
    predictions: {
      nextWeek: {
        estimatedAvgCost: { btc: number; usd: number };
        confidence: number;
        factors: string[];
      };
      recommendations: string[];
    };
    comparison: {
      vsLastPeriod: {
        costChange: number; // percentage
        volumeChange: number;
        efficiencyChange: number;
      };
    };
  }>> {
    try {
      this.validateTimeframe(timeframe);

      const params = new URLSearchParams();
      params.append('start', timeframe.start);
      params.append('end', timeframe.end);
      if (walletAddress) {
        params.append('walletAddress', walletAddress);
      }

      const response = await authenticatedApiClient.get(
        `${this.BASE_PATH}/costs?${params.toString()}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error('Failed to get cost analytics:', error);
      throw error;
    }
  }

  /**
   * Get performance metrics
   */
  static async getPerformanceAnalytics(
    timeframe: AnalyticsTimeframe
  ): Promise<ApiResponse<{
    processing: {
      avgStampCreationTime: number;
      avgTransactionBroadcastTime: number;
      avgConfirmationTime: number;
      p95ProcessingTime: number;
      p99ProcessingTime: number;
    };
    success: {
      stampSuccessRate: number;
      transactionSuccessRate: number;
      overallSuccessRate: number;
      commonFailures: Array<{
        reason: string;
        count: number;
        percentage: number;
      }>;
    };
    throughput: {
      peakStampsPerHour: number;
      avgStampsPerHour: number;
      peakTransactionsPerSecond: number;
      avgTransactionsPerSecond: number;
    };
    system: {
      avgResponseTime: number;
      p95ResponseTime: number;
      uptime: number;
      errors: Array<{
        type: string;
        count: number;
        lastOccurrence: string;
      }>;
    };
  }>> {
    try {
      this.validateTimeframe(timeframe);

      const params = new URLSearchParams();
      params.append('start', timeframe.start);
      params.append('end', timeframe.end);

      const response = await authenticatedApiClient.get(
        `${this.BASE_PATH}/performance?${params.toString()}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error('Failed to get performance analytics:', error);
      throw error;
    }
  }

  /**
   * Get comparative analytics (compare two time periods)
   */
  static async getComparativeAnalytics(
    currentPeriod: AnalyticsTimeframe,
    previousPeriod: AnalyticsTimeframe,
    metrics: Array<'stamps' | 'users' | 'costs' | 'performance'> = ['stamps', 'users', 'costs', 'performance']
  ): Promise<ApiResponse<{
    comparison: {
      stamps: {
        current: number;
        previous: number;
        change: number; // percentage
        trend: 'up' | 'down' | 'stable';
      };
      users: {
        current: number;
        previous: number;
        change: number;
        trend: 'up' | 'down' | 'stable';
      };
      costs: {
        current: { btc: number; usd: number };
        previous: { btc: number; usd: number };
        change: number;
        trend: 'up' | 'down' | 'stable';
      };
      performance: {
        current: number;
        previous: number;
        change: number;
        trend: 'up' | 'down' | 'stable';
      };
    };
    insights: string[];
    recommendations: string[];
  }>> {
    try {
      this.validateTimeframe(currentPeriod);
      this.validateTimeframe(previousPeriod);

      const response = await authenticatedApiClient.post(
        `${this.BASE_PATH}/compare`,
        {
          currentPeriod,
          previousPeriod,
          metrics,
        },
        undefined,
        { retries: 2, retryDelay: 2000 }
      );

      return response;
    } catch (error) {
      console.error('Failed to get comparative analytics:', error);
      throw error;
    }
  }

  /**
   * Export analytics data
   */
  static async exportAnalytics(
    request: AnalyticsExportRequest
  ): Promise<ApiResponse<AnalyticsExportResponse>> {
    try {
      this.validateExportRequest(request);

      const response = await authenticatedApiClient.post<AnalyticsExportResponse>(
        `${this.BASE_PATH}/export`,
        request,
        undefined,
        { retries: 1, retryDelay: 3000 }
      );

      return response;
    } catch (error) {
      console.error('Failed to export analytics:', error);
      throw error;
    }
  }

  /**
   * Check export status and get download link
   */
  static async getExportStatus(
    exportId: string
  ): Promise<ApiResponse<AnalyticsExportResponse>> {
    try {
      if (!exportId || exportId.trim().length === 0) {
        throw new Error('Export ID is required');
      }

      const response = await authenticatedApiClient.get<AnalyticsExportResponse>(
        `${this.BASE_PATH}/export/${exportId}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error(`Failed to get export status for ${exportId}:`, error);
      throw error;
    }
  }

  /**
   * Get analytics for specific time periods (predefined)
   */
  static async getQuickAnalytics(
    period: 'today' | 'yesterday' | 'last7days' | 'last30days' | 'last90days' | 'thisMonth' | 'lastMonth' | 'thisYear' | 'lastYear',
    walletAddress?: string
  ): Promise<ApiResponse<{
    period: string;
    timeframe: AnalyticsTimeframe;
    stamps: StampAnalytics;
    user?: UserAnalytics;
    summary: {
      totalStamps: number;
      totalValue: { btc: number; usd: number };
      avgCost: { btc: number; usd: number };
      mostPopularMode: StampMode;
      mostPopularContentType: ContentType;
      successRate: number;
    };
  }>> {
    try {
      const params = new URLSearchParams();
      params.append('period', period);
      if (walletAddress) {
        params.append('walletAddress', walletAddress);
      }

      const response = await authenticatedApiClient.get(
        `${this.BASE_PATH}/quick?${params.toString()}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error(`Failed to get quick analytics for period ${period}:`, error);
      throw error;
    }
  }

  /**
   * Get top performers (users, artists, etc.)
   */
  static async getTopPerformers(
    timeframe: AnalyticsTimeframe,
    category: 'users' | 'artists' | 'content-types' | 'modes',
    limit = 10
  ): Promise<ApiResponse<Array<{
    rank: number;
    name: string;
    value: number;
    metric: string;
    change?: number; // vs previous period
    walletAddress?: string;
  }>>> {
    try {
      this.validateTimeframe(timeframe);

      const params = new URLSearchParams();
      params.append('start', timeframe.start);
      params.append('end', timeframe.end);
      params.append('category', category);
      params.append('limit', limit.toString());

      const response = await authenticatedApiClient.get(
        `${this.BASE_PATH}/top-performers?${params.toString()}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error(`Failed to get top performers for ${category}:`, error);
      throw error;
    }
  }

  /**
   * Get analytics alerts and notifications
   */
  static async getAnalyticsAlerts(
    walletAddress?: string
  ): Promise<ApiResponse<Array<{
    id: string;
    type: 'cost' | 'performance' | 'volume' | 'error';
    severity: 'low' | 'medium' | 'high' | 'critical';
    title: string;
    message: string;
    timestamp: string;
    data?: any;
    read: boolean;
  }>>> {
    try {
      const params = new URLSearchParams();
      if (walletAddress) {
        params.append('walletAddress', walletAddress);
      }

      const response = await authenticatedApiClient.get(
        `${this.BASE_PATH}/alerts?${params.toString()}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error('Failed to get analytics alerts:', error);
      throw error;
    }
  }

  /**
   * Private helper methods
   */

  private static validateTimeframe(timeframe: AnalyticsTimeframe): void {
    const errors: string[] = [];

    if (!timeframe.start || !timeframe.end) {
      errors.push('Both start and end dates are required');
    }

    const start = new Date(timeframe.start);
    const end = new Date(timeframe.end);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      errors.push('Invalid date format. Use ISO date strings');
    }

    if (start >= end) {
      errors.push('Start date must be before end date');
    }

    const daysDiff = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
    if (daysDiff > 365) {
      errors.push('Time range cannot exceed 365 days');
    }

    if (errors.length > 0) {
      throw new Error(`Timeframe validation failed: ${errors.join(', ')}`);
    }
  }

  private static validateExportRequest(request: AnalyticsExportRequest): void {
    const errors: string[] = [];

    if (!request.format || !['json', 'csv', 'xlsx'].includes(request.format)) {
      errors.push('Valid format is required (json, csv, or xlsx)');
    }

    if (!request.metrics || request.metrics.length === 0) {
      errors.push('At least one metric is required');
    }

    const validMetrics = ['stamps', 'transactions', 'costs', 'users', 'performance'];
    const invalidMetrics = request.metrics.filter(m => !validMetrics.includes(m));
    if (invalidMetrics.length > 0) {
      errors.push(`Invalid metrics: ${invalidMetrics.join(', ')}`);
    }

    this.validateTimeframe(request.timeframe);

    if (errors.length > 0) {
      throw new Error(`Export request validation failed: ${errors.join(', ')}`);
    }
  }

  /**
   * Utility methods for common analytics operations
   */

  /**
   * Generate timeframe for common periods
   */
  static getTimeframeForPeriod(period: 'today' | 'yesterday' | 'last7days' | 'last30days' | 'thisMonth' | 'lastMonth'): AnalyticsTimeframe {
    const now = new Date();
    let start: Date;
    let end: Date;

    switch (period) {
      case 'today':
        start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
        break;
      case 'yesterday':
        start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
        end = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59);
        break;
      case 'last7days':
        start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        end = now;
        break;
      case 'last30days':
        start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        end = now;
        break;
      case 'thisMonth':
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        end = now;
        break;
      case 'lastMonth':
        start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
        break;
      default:
        throw new Error(`Unsupported period: ${period}`);
    }

    return {
      start: start.toISOString(),
      end: end.toISOString(),
    };
  }

  /**
   * Calculate percentage change
   */
  static calculatePercentageChange(current: number, previous: number): number {
    if (previous === 0) return current > 0 ? 100 : 0;
    return ((current - previous) / previous) * 100;
  }

  /**
   * Determine trend direction
   */
  static getTrend(change: number, threshold = 5): 'up' | 'down' | 'stable' {
    if (Math.abs(change) < threshold) return 'stable';
    return change > 0 ? 'up' : 'down';
  }
}

export default AnalyticsAPIService;