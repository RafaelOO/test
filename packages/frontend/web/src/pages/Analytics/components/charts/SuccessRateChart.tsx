import React, { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';
import './SuccessRateChart.css';

interface SuccessRateData {
  mode: string;
  success: number;
  failed: number;
  pending: number;
}

interface SuccessRateChartProps {
  data: SuccessRateData[];
  height?: number;
}

const STATUS_COLORS = {
  success: '#22c55e',
  failed: '#ef4444',
  pending: '#f59e0b'
};

const STATUS_LABELS = {
  success: 'Success',
  failed: 'Failed',
  pending: 'Pending'
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    const total = data.success + data.failed + data.pending;
    
    return (
      <div className="success-rate-tooltip">
        <div className="tooltip-header">
          {label} Mode
        </div>
        <div className="tooltip-content">
          <div className="tooltip-item success">
            <div className="tooltip-indicator" />
            <span className="tooltip-label">Success:</span>
            <span className="tooltip-value">
              {data.success.toLocaleString()} ({((data.success / total) * 100).toFixed(1)}%)
            </span>
          </div>
          <div className="tooltip-item failed">
            <div className="tooltip-indicator" />
            <span className="tooltip-label">Failed:</span>
            <span className="tooltip-value">
              {data.failed.toLocaleString()} ({((data.failed / total) * 100).toFixed(1)}%)
            </span>
          </div>
          <div className="tooltip-item pending">
            <div className="tooltip-indicator" />
            <span className="tooltip-label">Pending:</span>
            <span className="tooltip-value">
              {data.pending.toLocaleString()} ({((data.pending / total) * 100).toFixed(1)}%)
            </span>
          </div>
          <div className="tooltip-total">
            <strong>Total: {total.toLocaleString()}</strong>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

const CustomLegend = ({ payload, onToggle, hiddenBars }: any) => {
  return (
    <div className="success-rate-legend">
      {payload.map((entry: any, index: number) => (
        <div 
          key={index} 
          className={`legend-item ${hiddenBars[entry.dataKey] ? 'hidden' : ''}`}
          onClick={() => onToggle(entry.dataKey)}
        >
          <div 
            className="legend-color" 
            style={{ backgroundColor: entry.color }}
          />
          <span className="legend-text">
            {STATUS_LABELS[entry.dataKey as keyof typeof STATUS_LABELS]}
          </span>
        </div>
      ))}
    </div>
  );
};

const SuccessRateChart: React.FC<SuccessRateChartProps> = ({ 
  data, 
  height = 350 
}) => {
  const [hiddenBars, setHiddenBars] = useState<Record<string, boolean>>({
    success: false,
    failed: false,
    pending: false
  });
  
  const [viewMode, setViewMode] = useState<'percentage' | 'absolute'>('percentage');

  const handleToggleBar = (dataKey: string) => {
    setHiddenBars(prev => ({
      ...prev,
      [dataKey]: !prev[dataKey]
    }));
  };

  // Transform data based on view mode
  const transformedData = data.map(item => {
    const total = item.success + item.failed + item.pending;
    
    if (viewMode === 'percentage') {
      return {
        ...item,
        success: ((item.success / total) * 100),
        failed: ((item.failed / total) * 100),
        pending: ((item.pending / total) * 100)
      };
    }
    
    return item;
  });

  // Calculate overall statistics
  const overallStats = data.reduce((acc, item) => {
    acc.totalSuccess += item.success;
    acc.totalFailed += item.failed;
    acc.totalPending += item.pending;
    return acc;
  }, { totalSuccess: 0, totalFailed: 0, totalPending: 0 });

  const grandTotal = overallStats.totalSuccess + overallStats.totalFailed + overallStats.totalPending;
  const overallSuccessRate = ((overallStats.totalSuccess / grandTotal) * 100).toFixed(1);

  const formatYAxisLabel = (value: number) => {
    if (viewMode === 'percentage') {
      return `${value.toFixed(0)}%`;
    }
    return value.toString();
  };

  const formatTooltipValue = (value: number, name: string) => {
    if (viewMode === 'percentage') {
      return `${value.toFixed(1)}%`;
    }
    return value.toLocaleString();
  };

  return (
    <div className="success-rate-chart">
      <div className="chart-summary">
        <div className="summary-stats">
          <div className="overall-rate">
            <span className="label">Overall Success Rate</span>
            <span className="value">{overallSuccessRate}%</span>
          </div>
          <div className="breakdown">
            <div className="stat-item success">
              <span className="count">{overallStats.totalSuccess.toLocaleString()}</span>
              <span className="label">Success</span>
            </div>
            <div className="stat-item failed">
              <span className="count">{overallStats.totalFailed.toLocaleString()}</span>
              <span className="label">Failed</span>
            </div>
            <div className="stat-item pending">
              <span className="count">{overallStats.totalPending.toLocaleString()}</span>
              <span className="label">Pending</span>
            </div>
          </div>
        </div>
        
        <div className="view-controls">
          <button 
            className={viewMode === 'percentage' ? 'active' : ''}
            onClick={() => setViewMode('percentage')}
          >
            Percentage
          </button>
          <button 
            className={viewMode === 'absolute' ? 'active' : ''}
            onClick={() => setViewMode('absolute')}
          >
            Absolute
          </button>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={height}>
        <BarChart
          data={transformedData}
          margin={{
            top: 20,
            right: 30,
            left: 20,
            bottom: 5,
          }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color, #e5e7eb)" />
          <XAxis 
            dataKey="mode" 
            stroke="var(--text-secondary, #666666)"
            fontSize={12}
          />
          <YAxis 
            tickFormatter={formatYAxisLabel}
            stroke="var(--text-secondary, #666666)"
            fontSize={12}
          />
          <Tooltip 
            content={<CustomTooltip />}
            formatter={formatTooltipValue}
          />
          <Legend 
            content={
              <CustomLegend 
                onToggle={handleToggleBar} 
                hiddenBars={hiddenBars}
              />
            }
          />
          
          {!hiddenBars.success && (
            <Bar dataKey="success" fill={STATUS_COLORS.success} />
          )}
          {!hiddenBars.failed && (
            <Bar dataKey="failed" fill={STATUS_COLORS.failed} />
          )}
          {!hiddenBars.pending && (
            <Bar dataKey="pending" fill={STATUS_COLORS.pending} />
          )}
        </BarChart>
      </ResponsiveContainer>

      <div className="mode-comparison">
        {data.map((mode) => {
          const total = mode.success + mode.failed + mode.pending;
          const successRate = ((mode.success / total) * 100).toFixed(1);
          
          return (
            <div key={mode.mode} className="mode-stats">
              <div className="mode-header">
                <span className="mode-name">{mode.mode}</span>
                <span className="mode-rate">{successRate}%</span>
              </div>
              <div className="mode-progress">
                <div 
                  className="progress-bar success"
                  style={{ width: `${(mode.success / total) * 100}%` }}
                />
                <div 
                  className="progress-bar failed"
                  style={{ width: `${(mode.failed / total) * 100}%` }}
                />
                <div 
                  className="progress-bar pending"
                  style={{ width: `${(mode.pending / total) * 100}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SuccessRateChart;