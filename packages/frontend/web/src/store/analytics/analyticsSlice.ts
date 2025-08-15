/**
 * Analytics Redux Slice
 * Manages performance metrics and mode usage statistics
 */

import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import type { 
  AnalyticsState, 
  ModeUsage, 
  PerformanceMetrics,
  UsageStatistics,
  RootState 
} from '../types';

// Mock analytics API service (replace with actual analytics backend)
const analyticsAPI = {
  getModeUsage: async (): Promise<ModeUsage> => {
    await new Promise(resolve => setTimeout(resolve, 300));
    
    // Mock mode usage data
    return {
      instant: Math.floor(Math.random() * 100),
      efficient: Math.floor(Math.random() * 150),
      balanced: Math.floor(Math.random() * 200)
    };
  },

  getPerformanceMetrics: async (): Promise<PerformanceMetrics> => {
    await new Promise(resolve => setTimeout(resolve, 400));
    
    // Mock performance metrics
    return {
      averageUploadTime: Math.random() * 5 + 2, // 2-7 seconds
      averageConfirmationTime: Math.random() * 20 + 10, // 10-30 minutes
      successRate: 0.95 + Math.random() * 0.04, // 95-99%
      failureRate: Math.random() * 0.05, // 0-5%
      totalStamps: Math.floor(Math.random() * 1000) + 100,
      totalTransactions: Math.floor(Math.random() * 1200) + 150
    };
  },

  getUsageStatistics: async (): Promise<UsageStatistics> => {
    await new Promise(resolve => setTimeout(resolve, 350));
    
    // Generate mock daily usage for last 7 days
    const daily: Record<string, number> = {};
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      daily[dateStr] = Math.floor(Math.random() * 50);
    }

    // Generate mock weekly usage for last 4 weeks
    const weekly: Record<string, number> = {};
    for (let i = 3; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - (i * 7));
      const weekStr = `Week ${4 - i}`;
      weekly[weekStr] = Math.floor(Math.random() * 200) + 50;
    }

    // Generate mock monthly usage for last 6 months
    const monthly: Record<string, number> = {};
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    for (let i = 5; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const monthStr = months[date.getMonth()];
      monthly[monthStr] = Math.floor(Math.random() * 500) + 100;
    }

    return { daily, weekly, monthly };
  },

  recordModeUsage: async (mode: keyof ModeUsage): Promise<void> => {
    await new Promise(resolve => setTimeout(resolve, 100));
    // In real implementation, this would send analytics to backend
  },

  recordTransaction: async (transactionData: {
    type: 'stamp' | 'transfer';
    mode: keyof ModeUsage;
    uploadTime?: number;
    success: boolean;
  }): Promise<void> => {
    await new Promise(resolve => setTimeout(resolve, 100));
    // In real implementation, this would record transaction metrics
  }
};

// Initial state
const initialState: AnalyticsState = {
  modeUsage: {
    instant: 0,
    efficient: 0,
    balanced: 0
  },
  performanceMetrics: {
    averageUploadTime: 0,
    averageConfirmationTime: 0,
    successRate: 0,
    failureRate: 0,
    totalStamps: 0,
    totalTransactions: 0
  },
  usageStatistics: {
    daily: {},
    weekly: {},
    monthly: {}
  },
  lastUpdated: null,
  loading: false,
  error: null
};

// Async thunks
export const fetchModeUsage = createAsyncThunk(
  'analytics/fetchModeUsage',
  async () => {
    const modeUsage = await analyticsAPI.getModeUsage();
    return modeUsage;
  }
);

export const fetchPerformanceMetrics = createAsyncThunk(
  'analytics/fetchPerformanceMetrics',
  async () => {
    const metrics = await analyticsAPI.getPerformanceMetrics();
    return metrics;
  }
);

export const fetchUsageStatistics = createAsyncThunk(
  'analytics/fetchUsageStatistics',
  async () => {
    const statistics = await analyticsAPI.getUsageStatistics();
    return statistics;
  }
);

export const fetchAllAnalytics = createAsyncThunk(
  'analytics/fetchAllAnalytics',
  async (_, { dispatch }) => {
    // Fetch all analytics data in parallel
    const [modeUsage, performanceMetrics, usageStatistics] = await Promise.all([
      dispatch(fetchModeUsage()).unwrap(),
      dispatch(fetchPerformanceMetrics()).unwrap(),
      dispatch(fetchUsageStatistics()).unwrap()
    ]);

    return {
      modeUsage,
      performanceMetrics,
      usageStatistics,
      timestamp: new Date().toISOString()
    };
  }
);

export const recordModeUsage = createAsyncThunk(
  'analytics/recordModeUsage',
  async (mode: keyof ModeUsage) => {
    await analyticsAPI.recordModeUsage(mode);
    return mode;
  }
);

export const recordTransaction = createAsyncThunk(
  'analytics/recordTransaction',
  async (data: {
    type: 'stamp' | 'transfer';
    mode: keyof ModeUsage;
    uploadTime?: number;
    success: boolean;
  }) => {
    await analyticsAPI.recordTransaction(data);
    return data;
  }
);

// Create slice
const analyticsSlice = createSlice({
  name: 'analytics',
  initialState,
  reducers: {
    // Synchronous actions
    clearError: (state) => {
      state.error = null;
    },

    // Real-time updates
    incrementModeUsage: (state, action: PayloadAction<keyof ModeUsage>) => {
      state.modeUsage[action.payload] += 1;
      state.lastUpdated = new Date().toISOString();
    },

    updatePerformanceMetric: (state, action: PayloadAction<{
      metric: keyof PerformanceMetrics;
      value: number;
    }>) => {
      const { metric, value } = action.payload;
      (state.performanceMetrics as any)[metric] = value;
      state.lastUpdated = new Date().toISOString();
    },

    addDailyUsage: (state, action: PayloadAction<{ date: string; count: number }>) => {
      const { date, count } = action.payload;
      state.usageStatistics.daily[date] = (state.usageStatistics.daily[date] || 0) + count;
      state.lastUpdated = new Date().toISOString();
    },

    // Bulk updates for real-time data
    updateModeUsage: (state, action: PayloadAction<Partial<ModeUsage>>) => {
      Object.entries(action.payload).forEach(([mode, count]) => {
        if (count !== undefined) {
          (state.modeUsage as any)[mode] = count;
        }
      });
      state.lastUpdated = new Date().toISOString();
    },

    updateUsageStatistics: (state, action: PayloadAction<Partial<UsageStatistics>>) => {
      if (action.payload.daily) {
        state.usageStatistics.daily = { ...state.usageStatistics.daily, ...action.payload.daily };
      }
      if (action.payload.weekly) {
        state.usageStatistics.weekly = { ...state.usageStatistics.weekly, ...action.payload.weekly };
      }
      if (action.payload.monthly) {
        state.usageStatistics.monthly = { ...state.usageStatistics.monthly, ...action.payload.monthly };
      }
      state.lastUpdated = new Date().toISOString();
    },

    // Session tracking
    recordSessionEvent: (state, action: PayloadAction<{
      event: 'upload' | 'transaction' | 'connection' | 'error';
      metadata?: Record<string, any>;
    }>) => {
      // Add to today's usage
      const today = new Date().toISOString().split('T')[0];
      state.usageStatistics.daily[today] = (state.usageStatistics.daily[today] || 0) + 1;
      
      // Update metrics based on event
      switch (action.payload.event) {
        case 'transaction':
          state.performanceMetrics.totalTransactions += 1;
          break;
        case 'upload':
          state.performanceMetrics.totalStamps += 1;
          break;
      }
      
      state.lastUpdated = new Date().toISOString();
    }
  },
  extraReducers: (builder) => {
    // Fetch mode usage
    builder
      .addCase(fetchModeUsage.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchModeUsage.fulfilled, (state, action) => {
        state.loading = false;
        state.modeUsage = action.payload;
        state.lastUpdated = new Date().toISOString();
      })
      .addCase(fetchModeUsage.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to fetch mode usage';
      });

    // Fetch performance metrics
    builder
      .addCase(fetchPerformanceMetrics.fulfilled, (state, action) => {
        state.performanceMetrics = action.payload;
        state.lastUpdated = new Date().toISOString();
      })
      .addCase(fetchPerformanceMetrics.rejected, (state, action) => {
        state.error = action.error.message || 'Failed to fetch performance metrics';
      });

    // Fetch usage statistics
    builder
      .addCase(fetchUsageStatistics.fulfilled, (state, action) => {
        state.usageStatistics = action.payload;
        state.lastUpdated = new Date().toISOString();
      })
      .addCase(fetchUsageStatistics.rejected, (state, action) => {
        state.error = action.error.message || 'Failed to fetch usage statistics';
      });

    // Fetch all analytics
    builder
      .addCase(fetchAllAnalytics.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAllAnalytics.fulfilled, (state, action) => {
        state.loading = false;
        state.modeUsage = action.payload.modeUsage;
        state.performanceMetrics = action.payload.performanceMetrics;
        state.usageStatistics = action.payload.usageStatistics;
        state.lastUpdated = action.payload.timestamp;
      })
      .addCase(fetchAllAnalytics.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to fetch analytics data';
      });

    // Record mode usage
    builder
      .addCase(recordModeUsage.fulfilled, (state, action) => {
        state.modeUsage[action.payload] += 1;
        state.lastUpdated = new Date().toISOString();
      });

    // Record transaction
    builder
      .addCase(recordTransaction.fulfilled, (state, action) => {
        const { mode, success, uploadTime } = action.payload;
        
        // Update mode usage
        state.modeUsage[mode] += 1;
        
        // Update performance metrics
        state.performanceMetrics.totalTransactions += 1;
        
        if (success) {
          // Recalculate success rate
          const total = state.performanceMetrics.totalTransactions;
          const currentSuccessful = (state.performanceMetrics.successRate * (total - 1));
          state.performanceMetrics.successRate = (currentSuccessful + 1) / total;
        } else {
          // Recalculate failure rate
          const total = state.performanceMetrics.totalTransactions;
          const currentFailed = (state.performanceMetrics.failureRate * (total - 1));
          state.performanceMetrics.failureRate = (currentFailed + 1) / total;
        }
        
        // Update upload time if provided
        if (uploadTime) {
          const total = state.performanceMetrics.totalStamps;
          const currentAverage = state.performanceMetrics.averageUploadTime;
          state.performanceMetrics.averageUploadTime = 
            (currentAverage * (total - 1) + uploadTime) / total;
        }
        
        state.lastUpdated = new Date().toISOString();
      });
  }
});

// Export actions
export const {
  clearError,
  incrementModeUsage,
  updatePerformanceMetric,
  addDailyUsage,
  updateModeUsage,
  updateUsageStatistics,
  recordSessionEvent
} = analyticsSlice.actions;

// Export reducer
export default analyticsSlice.reducer;

// Selectors
export const selectModeUsage = (state: RootState) => state.analytics.modeUsage;
export const selectPerformanceMetrics = (state: RootState) => state.analytics.performanceMetrics;
export const selectUsageStatistics = (state: RootState) => state.analytics.usageStatistics;
export const selectAnalyticsLoading = (state: RootState) => state.analytics.loading;
export const selectAnalyticsError = (state: RootState) => state.analytics.error;
export const selectAnalyticsLastUpdated = (state: RootState) => state.analytics.lastUpdated;

// Derived selectors
export const selectTotalModeUsage = (state: RootState) => {
  const usage = state.analytics.modeUsage;
  return usage.instant + usage.efficient + usage.balanced;
};

export const selectModeUsagePercentages = (state: RootState) => {
  const usage = state.analytics.modeUsage;
  const total = usage.instant + usage.efficient + usage.balanced;
  
  if (total === 0) {
    return { instant: 0, efficient: 0, balanced: 0 };
  }
  
  return {
    instant: Math.round((usage.instant / total) * 100),
    efficient: Math.round((usage.efficient / total) * 100),
    balanced: Math.round((usage.balanced / total) * 100)
  };
};

export const selectMostUsedMode = (state: RootState) => {
  const usage = state.analytics.modeUsage;
  const modes = Object.entries(usage) as [keyof ModeUsage, number][];
  
  return modes.reduce((max, current) => 
    current[1] > max[1] ? current : max
  )[0];
};

export const selectDailyUsageArray = (state: RootState) => {
  const daily = state.analytics.usageStatistics.daily;
  return Object.entries(daily)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));
};

export const selectWeeklyUsageArray = (state: RootState) => {
  const weekly = state.analytics.usageStatistics.weekly;
  return Object.entries(weekly).map(([week, count]) => ({ week, count }));
};

export const selectMonthlyUsageArray = (state: RootState) => {
  const monthly = state.analytics.usageStatistics.monthly;
  return Object.entries(monthly).map(([month, count]) => ({ month, count }));
};

export const selectAnalyticsSummary = (state: RootState) => {
  const { modeUsage, performanceMetrics } = state.analytics;
  const totalUsage = modeUsage.instant + modeUsage.efficient + modeUsage.balanced;
  
  return {
    totalUsage,
    totalStamps: performanceMetrics.totalStamps,
    totalTransactions: performanceMetrics.totalTransactions,
    successRate: Math.round(performanceMetrics.successRate * 100),
    averageUploadTime: Math.round(performanceMetrics.averageUploadTime * 10) / 10,
    averageConfirmationTime: Math.round(performanceMetrics.averageConfirmationTime),
    mostUsedMode: selectMostUsedMode(state)
  };
};

export const selectIsAnalyticsStale = (state: RootState) => {
  const lastUpdated = state.analytics.lastUpdated;
  if (!lastUpdated) return true;
  
  const staleThreshold = 5 * 60 * 1000; // 5 minutes
  return Date.now() - new Date(lastUpdated).getTime() > staleThreshold;
};