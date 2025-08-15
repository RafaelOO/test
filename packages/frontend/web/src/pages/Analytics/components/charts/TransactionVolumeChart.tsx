import React, { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { format, parseISO } from 'date-fns';
import './TransactionVolumeChart.css';

interface TransactionVolumeData {
  date: string;
  instant: number;
  efficient: number;
  balanced: number;
}

interface TransactionVolumeChartProps {
  data: TransactionVolumeData[];
  height?: number;
}

const MODE_COLORS = {
  instant: '#ef4444',
  efficient: '#22c55e',
  balanced: '#f59e0b'
};

const MODE_LABELS = {
  instant: 'Instant',
  efficient: 'Efficient',
  balanced: 'Balanced'
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="transaction-volume-tooltip">
        <div className="tooltip-header">
          {format(parseISO(label), 'MMM dd, yyyy')}
        </div>
        <div className="tooltip-content">
          {payload.map((entry: any, index: number) => (
            <div key={index} className="tooltip-item">
              <div 
                className="tooltip-indicator" 
                style={{ backgroundColor: entry.color }}
              />
              <span className="tooltip-label">
                {MODE_LABELS[entry.dataKey as keyof typeof MODE_LABELS]}:
              </span>
              <span className="tooltip-value">
                {entry.value.toLocaleString()}
              </span>
            </div>
          ))}
          <div className="tooltip-total">
            <strong>
              Total: {payload.reduce((sum: number, entry: any) => sum + entry.value, 0).toLocaleString()}
            </strong>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

const CustomLegend = ({ payload, onToggle, hiddenLines }: any) => {
  return (
    <div className="transaction-volume-legend">
      {payload.map((entry: any, index: number) => (
        <div 
          key={index} 
          className={`legend-item ${hiddenLines[entry.dataKey] ? 'hidden' : ''}`}
          onClick={() => onToggle(entry.dataKey)}
        >
          <div 
            className="legend-color" 
            style={{ backgroundColor: entry.color }}
          />
          <span className="legend-text">
            {MODE_LABELS[entry.dataKey as keyof typeof MODE_LABELS]}
          </span>
        </div>
      ))}
    </div>
  );
};

const TransactionVolumeChart: React.FC<TransactionVolumeChartProps> = ({ 
  data, 
  height = 400 
}) => {
  const [hiddenLines, setHiddenLines] = useState<Record<string, boolean>>({
    instant: false,
    efficient: false,
    balanced: false
  });

  const handleToggleLine = (dataKey: string) => {
    setHiddenLines(prev => ({
      ...prev,
      [dataKey]: !prev[dataKey]
    }));
  };

  const formatXAxisLabel = (tickItem: string) => {
    return format(parseISO(tickItem), 'MMM dd');
  };

  const formatYAxisLabel = (value: number) => {
    if (value >= 1000) {
      return `${(value / 1000).toFixed(1)}k`;
    }
    return value.toString();
  };

  // Calculate totals for summary
  const totalInstant = data.reduce((sum, item) => sum + item.instant, 0);
  const totalEfficient = data.reduce((sum, item) => sum + item.efficient, 0);
  const totalBalanced = data.reduce((sum, item) => sum + item.balanced, 0);
  const grandTotal = totalInstant + totalEfficient + totalBalanced;

  return (
    <div className="transaction-volume-chart">
      <div className="chart-summary">
        <div className="summary-item">
          <span className="summary-label">Total Period</span>
          <span className="summary-value">{grandTotal.toLocaleString()}</span>
        </div>
        <div className="summary-breakdown">
          <div className="summary-mode" style={{ color: MODE_COLORS.instant }}>
            <span>{totalInstant.toLocaleString()}</span>
            <small>Instant</small>
          </div>
          <div className="summary-mode" style={{ color: MODE_COLORS.efficient }}>
            <span>{totalEfficient.toLocaleString()}</span>
            <small>Efficient</small>
          </div>
          <div className="summary-mode" style={{ color: MODE_COLORS.balanced }}>
            <span>{totalBalanced.toLocaleString()}</span>
            <small>Balanced</small>
          </div>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={height}>
        <LineChart
          data={data}
          margin={{
            top: 20,
            right: 30,
            left: 20,
            bottom: 20,
          }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color, #e5e7eb)" />
          <XAxis 
            dataKey="date" 
            tickFormatter={formatXAxisLabel}
            stroke="var(--text-secondary, #666666)"
            fontSize={12}
          />
          <YAxis 
            tickFormatter={formatYAxisLabel}
            stroke="var(--text-secondary, #666666)"
            fontSize={12}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend 
            content={
              <CustomLegend 
                onToggle={handleToggleLine} 
                hiddenLines={hiddenLines}
              />
            }
          />
          
          {!hiddenLines.instant && (
            <Line
              type="monotone"
              dataKey="instant"
              stroke={MODE_COLORS.instant}
              strokeWidth={2}
              dot={{ fill: MODE_COLORS.instant, strokeWidth: 2, r: 4 }}
              activeDot={{ r: 6, stroke: MODE_COLORS.instant, strokeWidth: 2 }}
            />
          )}
          
          {!hiddenLines.efficient && (
            <Line
              type="monotone"
              dataKey="efficient"
              stroke={MODE_COLORS.efficient}
              strokeWidth={2}
              dot={{ fill: MODE_COLORS.efficient, strokeWidth: 2, r: 4 }}
              activeDot={{ r: 6, stroke: MODE_COLORS.efficient, strokeWidth: 2 }}
            />
          )}
          
          {!hiddenLines.balanced && (
            <Line
              type="monotone"
              dataKey="balanced"
              stroke={MODE_COLORS.balanced}
              strokeWidth={2}
              dot={{ fill: MODE_COLORS.balanced, strokeWidth: 2, r: 4 }}
              activeDot={{ r: 6, stroke: MODE_COLORS.balanced, strokeWidth: 2 }}
            />
          )}
        </LineChart>
      </ResponsiveContainer>

      <div className="chart-controls">
        <div className="period-info">
          <span>
            {format(parseISO(data[0]?.date), 'MMM dd')} - {format(parseISO(data[data.length - 1]?.date), 'MMM dd, yyyy')}
          </span>
        </div>
      </div>
    </div>
  );
};

export default TransactionVolumeChart;