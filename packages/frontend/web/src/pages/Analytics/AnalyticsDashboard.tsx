import React, { useState, useEffect } from 'react';
import './AnalyticsDashboard.css';
import ModeUsageChart from './components/charts/ModeUsageChart';
import TransactionVolumeChart from './components/charts/TransactionVolumeChart';
import SuccessRateChart from './components/charts/SuccessRateChart';
import CostAnalysisChart from './components/charts/CostAnalysisChart';
import TotalTransactions from './components/cards/TotalTransactions';
import AverageGasFee from './components/cards/AverageGasFee';
import SuccessRate from './components/cards/SuccessRate';
import ActiveUsers from './components/cards/ActiveUsers';
import DateRangeSelector from './components/filters/DateRangeSelector';
import ModeFilter from './components/filters/ModeFilter';
import ExportControls from './components/filters/ExportControls';

export interface AnalyticsData {
  modeUsage: Array<{ name: string; value: number; percentage: number }>;
  transactionVolume: Array<{ date: string; instant: number; efficient: number; balanced: number }>;
  successRates: Array<{ mode: string; success: number; failed: number; pending: number }>;
  costAnalysis: Array<{ date: string; instantCost: number; efficientCost: number; balancedCost: number }>;
  totalTransactions: number;
  averageGasFee: number;
  overallSuccessRate: number;
  activeUsers: number;
}

export interface DateRange {
  startDate: Date;
  endDate: Date;
}

export interface FilterState {
  dateRange: DateRange;
  selectedModes: string[];
}

const AnalyticsDashboard: React.FC = () => {
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>({
    dateRange: {
      startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
      endDate: new Date()
    },
    selectedModes: ['instant', 'efficient', 'balanced']
  });

  // Mock data for development - replace with actual API calls
  const mockAnalyticsData: AnalyticsData = {
    modeUsage: [
      { name: 'Instant', value: 45, percentage: 45 },
      { name: 'Efficient', value: 35, percentage: 35 },
      { name: 'Balanced', value: 20, percentage: 20 }
    ],
    transactionVolume: [
      { date: '2025-01-01', instant: 120, efficient: 80, balanced: 40 },
      { date: '2025-01-02', instant: 135, efficient: 95, balanced: 45 },
      { date: '2025-01-03', instant: 110, efficient: 75, balanced: 35 },
      { date: '2025-01-04', instant: 145, efficient: 100, balanced: 50 },
      { date: '2025-01-05', instant: 160, efficient: 110, balanced: 55 },
      { date: '2025-01-06', instant: 140, efficient: 85, balanced: 42 },
      { date: '2025-01-07', instant: 155, efficient: 105, balanced: 48 }
    ],
    successRates: [
      { mode: 'Instant', success: 95, failed: 3, pending: 2 },
      { mode: 'Efficient', success: 98, failed: 1, pending: 1 },
      { mode: 'Balanced', success: 92, failed: 5, pending: 3 }
    ],
    costAnalysis: [
      { date: '2025-01-01', instantCost: 0.0015, efficientCost: 0.0008, balancedCost: 0.0012 },
      { date: '2025-01-02', instantCost: 0.0016, efficientCost: 0.0009, balancedCost: 0.0013 },
      { date: '2025-01-03', instantCost: 0.0014, efficientCost: 0.0007, balancedCost: 0.0011 },
      { date: '2025-01-04', instantCost: 0.0017, efficientCost: 0.0010, balancedCost: 0.0014 },
      { date: '2025-01-05', instantCost: 0.0018, efficientCost: 0.0011, balancedCost: 0.0015 },
      { date: '2025-01-06', instantCost: 0.0016, efficientCost: 0.0009, balancedCost: 0.0013 },
      { date: '2025-01-07', instantCost: 0.0015, efficientCost: 0.0008, balancedCost: 0.0012 }
    ],
    totalTransactions: 1543,
    averageGasFee: 0.00125,
    overallSuccessRate: 94.5,
    activeUsers: 234
  };

  useEffect(() => {
    const fetchAnalyticsData = async () => {
      try {
        setLoading(true);
        setError(null);
        
        // Simulate API call delay
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // TODO: Replace with actual API call
        // const response = await fetch('/api/analytics', {
        //   method: 'POST',
        //   headers: { 'Content-Type': 'application/json' },
        //   body: JSON.stringify(filters)
        // });
        // const data = await response.json();
        
        setAnalyticsData(mockAnalyticsData);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load analytics data');
      } finally {
        setLoading(false);
      }
    };

    fetchAnalyticsData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const handleDateRangeChange = (newDateRange: DateRange) => {
    setFilters(prev => ({ ...prev, dateRange: newDateRange }));
  };

  const handleModeFilterChange = (selectedModes: string[]) => {
    setFilters(prev => ({ ...prev, selectedModes }));
  };

  const handleExport = (format: 'csv' | 'pdf' | 'json') => {
    if (!analyticsData) return;
    
    console.log(`Exporting analytics data in ${format} format...`);
    // TODO: Implement actual export functionality
    alert(`Export in ${format.toUpperCase()} format will be implemented soon!`);
  };

  if (loading) {
    return (
      <div className="analytics-dashboard loading">
        <div className="loading-spinner">
          <div className="spinner"></div>
          <p>Loading analytics data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="analytics-dashboard error">
        <div className="error-message">
          <h2>Error Loading Analytics</h2>
          <p>{error}</p>
          <button onClick={() => window.location.reload()}>Retry</button>
        </div>
      </div>
    );
  }

  if (!analyticsData) {
    return (
      <div className="analytics-dashboard error">
        <div className="error-message">
          <h2>No Analytics Data</h2>
          <p>No analytics data available for the selected period.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="analytics-dashboard">
      <div className="analytics-header">
        <h1>Analytics Dashboard</h1>
        <p>Universal Stamps Protocol Analytics</p>
      </div>

      <div className="analytics-filters">
        <DateRangeSelector
          dateRange={filters.dateRange}
          onChange={handleDateRangeChange}
        />
        <ModeFilter
          selectedModes={filters.selectedModes}
          onChange={handleModeFilterChange}
        />
        <ExportControls onExport={handleExport} />
      </div>

      <div className="analytics-stats-cards">
        <TotalTransactions value={analyticsData.totalTransactions} />
        <AverageGasFee value={analyticsData.averageGasFee} />
        <SuccessRate value={analyticsData.overallSuccessRate} />
        <ActiveUsers value={analyticsData.activeUsers} />
      </div>

      <div className="analytics-charts">
        <div className="chart-row">
          <div className="chart-container half-width">
            <h3>Mode Usage Distribution</h3>
            <ModeUsageChart data={analyticsData.modeUsage} />
          </div>
          <div className="chart-container half-width">
            <h3>Success Rate by Mode</h3>
            <SuccessRateChart data={analyticsData.successRates} />
          </div>
        </div>

        <div className="chart-row">
          <div className="chart-container full-width">
            <h3>Transaction Volume Over Time</h3>
            <TransactionVolumeChart data={analyticsData.transactionVolume} />
          </div>
        </div>

        <div className="chart-row">
          <div className="chart-container full-width">
            <h3>Cost Analysis</h3>
            <CostAnalysisChart data={analyticsData.costAnalysis} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsDashboard;