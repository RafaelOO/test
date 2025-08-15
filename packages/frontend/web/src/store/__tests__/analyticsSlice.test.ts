/**
 * Unit tests for analytics slice
 */

import { configureStore } from '@reduxjs/toolkit';
import analyticsReducer, {
  clearError,
  incrementModeUsage,
  updatePerformanceMetric,
  addDailyUsage,
  updateModeUsage,
  updateUsageStatistics,
  recordSessionEvent,
  fetchModeUsage,
  fetchPerformanceMetrics,
  fetchUsageStatistics,
  fetchAllAnalytics,
  recordModeUsage,
  recordTransaction,
  selectModeUsage,
  selectPerformanceMetrics,
  selectUsageStatistics,
  selectTotalModeUsage,
  selectModeUsagePercentages,
  selectMostUsedMode,
  selectAnalyticsSummary,
  selectIsAnalyticsStale
} from '../analytics/analyticsSlice';
import type { AnalyticsState, ModeUsage, PerformanceMetrics, UsageStatistics, RootState } from '../types';

// Mock store for testing
const createMockStore = (initialState?: Partial<AnalyticsState>) => {
  return configureStore({
    reducer: {
      analytics: analyticsReducer
    },
    preloadedState: {
      analytics: {
        modeUsage: { instant: 0, efficient: 0, balanced: 0 },
        performanceMetrics: {
          averageUploadTime: 0,
          averageConfirmationTime: 0,
          successRate: 0,
          failureRate: 0,
          totalStamps: 0,
          totalTransactions: 0
        },
        usageStatistics: { daily: {}, weekly: {}, monthly: {} },
        lastUpdated: null,
        loading: false,
        error: null,
        ...initialState
      }
    }
  });
};

const mockModeUsage: ModeUsage = {
  instant: 50,
  efficient: 100,
  balanced: 75
};

const mockPerformanceMetrics: PerformanceMetrics = {
  averageUploadTime: 3.5,
  averageConfirmationTime: 15.2,
  successRate: 0.97,
  failureRate: 0.03,
  totalStamps: 250,
  totalTransactions: 275
};

const mockUsageStatistics: UsageStatistics = {
  daily: { '2023-01-01': 10, '2023-01-02': 15 },
  weekly: { 'Week 1': 50, 'Week 2': 75 },
  monthly: { 'Jan': 200, 'Feb': 180 }
};

describe('analyticsSlice', () => {
  describe('reducers', () => {
    it('should handle clearError', () => {
      const store = createMockStore({ error: 'Test error' });
      
      store.dispatch(clearError());
      
      const state = store.getState().analytics;
      expect(state.error).toBeNull();
    });

    it('should handle incrementModeUsage', () => {
      const store = createMockStore({ modeUsage: mockModeUsage });
      
      store.dispatch(incrementModeUsage('instant'));
      
      const state = store.getState().analytics;
      expect(state.modeUsage.instant).toBe(51);
      expect(state.lastUpdated).toBeTruthy();
    });

    it('should handle updatePerformanceMetric', () => {
      const store = createMockStore({ performanceMetrics: mockPerformanceMetrics });
      
      store.dispatch(updatePerformanceMetric({
        metric: 'averageUploadTime',
        value: 4.0
      }));
      
      const state = store.getState().analytics;
      expect(state.performanceMetrics.averageUploadTime).toBe(4.0);
      expect(state.lastUpdated).toBeTruthy();
    });

    it('should handle addDailyUsage', () => {
      const store = createMockStore({
        usageStatistics: { ...mockUsageStatistics, daily: { '2023-01-01': 5 } }
      });
      
      store.dispatch(addDailyUsage({ date: '2023-01-01', count: 3 }));
      
      const state = store.getState().analytics;
      expect(state.usageStatistics.daily['2023-01-01']).toBe(8);
      expect(state.lastUpdated).toBeTruthy();
    });

    it('should handle addDailyUsage for new date', () => {
      const store = createMockStore({ usageStatistics: mockUsageStatistics });
      
      store.dispatch(addDailyUsage({ date: '2023-01-03', count: 5 }));
      
      const state = store.getState().analytics;
      expect(state.usageStatistics.daily['2023-01-03']).toBe(5);
    });

    it('should handle updateModeUsage', () => {
      const store = createMockStore({ modeUsage: { instant: 10, efficient: 20, balanced: 30 } });
      
      store.dispatch(updateModeUsage({ instant: 15, balanced: 35 }));
      
      const state = store.getState().analytics;
      expect(state.modeUsage.instant).toBe(15);
      expect(state.modeUsage.efficient).toBe(20); // unchanged
      expect(state.modeUsage.balanced).toBe(35);
      expect(state.lastUpdated).toBeTruthy();
    });

    it('should handle updateUsageStatistics', () => {
      const store = createMockStore({ usageStatistics: mockUsageStatistics });
      const updates = {
        daily: { '2023-01-03': 20 },
        weekly: { 'Week 3': 90 }
      };
      
      store.dispatch(updateUsageStatistics(updates));
      
      const state = store.getState().analytics;
      expect(state.usageStatistics.daily['2023-01-01']).toBe(10); // original preserved
      expect(state.usageStatistics.daily['2023-01-03']).toBe(20); // new added
      expect(state.usageStatistics.weekly['Week 1']).toBe(50); // original preserved
      expect(state.usageStatistics.weekly['Week 3']).toBe(90); // new added
      expect(state.lastUpdated).toBeTruthy();
    });

    it('should handle recordSessionEvent - upload', () => {
      const store = createMockStore({
        usageStatistics: { daily: {}, weekly: {}, monthly: {} },
        performanceMetrics: mockPerformanceMetrics
      });
      
      store.dispatch(recordSessionEvent({ event: 'upload' }));
      
      const state = store.getState().analytics;
      const today = new Date().toISOString().split('T')[0];
      expect(state.usageStatistics.daily[today]).toBe(1);
      expect(state.performanceMetrics.totalStamps).toBe(251);
      expect(state.lastUpdated).toBeTruthy();
    });

    it('should handle recordSessionEvent - transaction', () => {
      const store = createMockStore({
        usageStatistics: { daily: {}, weekly: {}, monthly: {} },
        performanceMetrics: mockPerformanceMetrics
      });
      
      store.dispatch(recordSessionEvent({ event: 'transaction' }));
      
      const state = store.getState().analytics;
      expect(state.performanceMetrics.totalTransactions).toBe(276);
    });
  });

  describe('async thunks', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('should handle fetchModeUsage fulfilled', () => {
      const store = createMockStore();
      
      store.dispatch(fetchModeUsage.fulfilled(mockModeUsage, ''));
      
      const state = store.getState().analytics;
      expect(state.loading).toBe(false);
      expect(state.modeUsage).toEqual(mockModeUsage);
      expect(state.lastUpdated).toBeTruthy();
    });

    it('should handle fetchModeUsage rejected', () => {
      const store = createMockStore();
      const error = new Error('Failed to fetch mode usage');
      
      store.dispatch(fetchModeUsage.rejected(error, ''));
      
      const state = store.getState().analytics;
      expect(state.loading).toBe(false);
      expect(state.error).toBe('Failed to fetch mode usage');
    });

    it('should handle fetchPerformanceMetrics fulfilled', () => {
      const store = createMockStore();
      
      store.dispatch(fetchPerformanceMetrics.fulfilled(mockPerformanceMetrics, ''));
      
      const state = store.getState().analytics;
      expect(state.performanceMetrics).toEqual(mockPerformanceMetrics);
      expect(state.lastUpdated).toBeTruthy();
    });

    it('should handle fetchUsageStatistics fulfilled', () => {
      const store = createMockStore();
      
      store.dispatch(fetchUsageStatistics.fulfilled(mockUsageStatistics, ''));
      
      const state = store.getState().analytics;
      expect(state.usageStatistics).toEqual(mockUsageStatistics);
      expect(state.lastUpdated).toBeTruthy();
    });

    it('should handle fetchAllAnalytics fulfilled', () => {
      const store = createMockStore();
      const timestamp = '2023-01-01T12:00:00Z';
      const payload = {
        modeUsage: mockModeUsage,
        performanceMetrics: mockPerformanceMetrics,
        usageStatistics: mockUsageStatistics,
        timestamp
      };
      
      store.dispatch(fetchAllAnalytics.fulfilled(payload, ''));
      
      const state = store.getState().analytics;
      expect(state.loading).toBe(false);
      expect(state.modeUsage).toEqual(mockModeUsage);
      expect(state.performanceMetrics).toEqual(mockPerformanceMetrics);
      expect(state.usageStatistics).toEqual(mockUsageStatistics);
      expect(state.lastUpdated).toBe(timestamp);
    });

    it('should handle recordModeUsage fulfilled', () => {
      const store = createMockStore({ modeUsage: mockModeUsage });
      
      store.dispatch(recordModeUsage.fulfilled('instant', '', 'instant'));
      
      const state = store.getState().analytics;
      expect(state.modeUsage.instant).toBe(51);
      expect(state.lastUpdated).toBeTruthy();
    });

    it('should handle recordTransaction fulfilled - success', () => {
      const store = createMockStore({
        modeUsage: { instant: 10, efficient: 20, balanced: 30 },
        performanceMetrics: {
          ...mockPerformanceMetrics,
          totalTransactions: 100,
          successRate: 0.9,
          totalStamps: 50,
          averageUploadTime: 3.0
        }
      });
      
      const payload = {
        type: 'stamp' as const,
        mode: 'efficient' as const,
        uploadTime: 4.0,
        success: true
      };
      
      store.dispatch(recordTransaction.fulfilled(payload, '', payload));
      
      const state = store.getState().analytics;
      expect(state.modeUsage.efficient).toBe(21);
      expect(state.performanceMetrics.totalTransactions).toBe(101);
      
      // Success rate calculation: (0.9 * 100 + 1) / 101 = 0.9
      expect(state.performanceMetrics.successRate).toBeCloseTo(0.901, 3);
      
      // Average upload time calculation: (3.0 * 50 + 4.0) / 51 = 3.02
      expect(state.performanceMetrics.averageUploadTime).toBeCloseTo(3.02, 2);
      
      expect(state.lastUpdated).toBeTruthy();
    });

    it('should handle recordTransaction fulfilled - failure', () => {
      const store = createMockStore({
        modeUsage: mockModeUsage,
        performanceMetrics: {
          ...mockPerformanceMetrics,
          totalTransactions: 100,
          failureRate: 0.1
        }
      });
      
      const payload = {
        type: 'transfer' as const,
        mode: 'instant' as const,
        success: false
      };
      
      store.dispatch(recordTransaction.fulfilled(payload, '', payload));
      
      const state = store.getState().analytics;
      expect(state.modeUsage.instant).toBe(51);
      expect(state.performanceMetrics.totalTransactions).toBe(101);
      
      // Failure rate calculation: (0.1 * 100 + 1) / 101 = 0.109
      expect(state.performanceMetrics.failureRate).toBeCloseTo(0.109, 3);
    });
  });

  describe('selectors', () => {
    const mockState: RootState = {
      analytics: {
        modeUsage: mockModeUsage,
        performanceMetrics: mockPerformanceMetrics,
        usageStatistics: mockUsageStatistics,
        lastUpdated: '2023-01-01T12:00:00Z',
        loading: false,
        error: null
      },
      stamps: {} as any,
      wallet: {} as any,
      transaction: {} as any
    };

    it('should select mode usage', () => {
      expect(selectModeUsage(mockState)).toEqual(mockModeUsage);
    });

    it('should select performance metrics', () => {
      expect(selectPerformanceMetrics(mockState)).toEqual(mockPerformanceMetrics);
    });

    it('should select usage statistics', () => {
      expect(selectUsageStatistics(mockState)).toEqual(mockUsageStatistics);
    });

    it('should select total mode usage', () => {
      expect(selectTotalModeUsage(mockState)).toBe(225); // 50 + 100 + 75
    });

    it('should select mode usage percentages', () => {
      const percentages = selectModeUsagePercentages(mockState);
      expect(percentages).toEqual({
        instant: 22,    // 50/225 * 100 = 22.22 -> 22
        efficient: 44,  // 100/225 * 100 = 44.44 -> 44
        balanced: 33    // 75/225 * 100 = 33.33 -> 33
      });
    });

    it('should select mode usage percentages with zero total', () => {
      const zeroUsageState = {
        ...mockState,
        analytics: {
          ...mockState.analytics,
          modeUsage: { instant: 0, efficient: 0, balanced: 0 }
        }
      };
      
      const percentages = selectModeUsagePercentages(zeroUsageState);
      expect(percentages).toEqual({
        instant: 0,
        efficient: 0,
        balanced: 0
      });
    });

    it('should select most used mode', () => {
      expect(selectMostUsedMode(mockState)).toBe('efficient');
    });

    it('should select analytics summary', () => {
      const summary = selectAnalyticsSummary(mockState);
      expect(summary).toEqual({
        totalUsage: 225,
        totalStamps: 250,
        totalTransactions: 275,
        successRate: 97, // 0.97 * 100
        averageUploadTime: 3.5,
        averageConfirmationTime: 15,
        mostUsedMode: 'efficient'
      });
    });

    it('should select analytics is stale - fresh data', () => {
      const recentState = {
        ...mockState,
        analytics: {
          ...mockState.analytics,
          lastUpdated: new Date().toISOString() // current time
        }
      };
      
      expect(selectIsAnalyticsStale(recentState)).toBe(false);
    });

    it('should select analytics is stale - old data', () => {
      const oldState = {
        ...mockState,
        analytics: {
          ...mockState.analytics,
          lastUpdated: new Date(Date.now() - 10 * 60 * 1000).toISOString() // 10 minutes ago
        }
      };
      
      expect(selectIsAnalyticsStale(oldState)).toBe(true);
    });

    it('should select analytics is stale - no data', () => {
      const noDataState = {
        ...mockState,
        analytics: {
          ...mockState.analytics,
          lastUpdated: null
        }
      };
      
      expect(selectIsAnalyticsStale(noDataState)).toBe(true);
    });
  });
});