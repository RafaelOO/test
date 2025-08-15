import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import './ModeUsageChart.css';

interface ModeUsageData {
  name: string;
  value: number;
  percentage: number;
}

interface ModeUsageChartProps {
  data: ModeUsageData[];
  height?: number;
}

const COLORS = {
  Instant: '#ef4444',      // Red for high speed
  Efficient: '#22c55e',    // Green for efficiency
  Balanced: '#f59e0b'      // Orange for balance
};

const RADIAN = Math.PI / 180;

const renderCustomizedLabel = ({
  cx,
  cy,
  midAngle,
  innerRadius,
  outerRadius,
  percentage
}: any) => {
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);

  if (percentage < 5) return null; // Don't show label for small slices

  return (
    <text
      x={x}
      y={y}
      fill="white"
      textAnchor={x > cx ? 'start' : 'end'}
      dominantBaseline="central"
      fontSize={14}
      fontWeight="bold"
    >
      {`${percentage}%`}
    </text>
  );
};

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="mode-usage-tooltip">
        <div className="tooltip-header" style={{ backgroundColor: COLORS[data.name as keyof typeof COLORS] }}>
          {data.name} Mode
        </div>
        <div className="tooltip-content">
          <p><strong>Transactions:</strong> {data.value.toLocaleString()}</p>
          <p><strong>Percentage:</strong> {data.percentage}%</p>
        </div>
      </div>
    );
  }
  return null;
};

const CustomLegend = (props: any) => {
  const { payload } = props;
  
  return (
    <div className="mode-usage-legend">
      {payload.map((entry: any, index: number) => (
        <div key={index} className="legend-item">
          <div 
            className="legend-color" 
            style={{ backgroundColor: entry.color }}
          />
          <span className="legend-text">{entry.value}</span>
          <span className="legend-count">
            ({entry.payload.value.toLocaleString()})
          </span>
        </div>
      ))}
    </div>
  );
};

const ModeUsageChart: React.FC<ModeUsageChartProps> = ({ 
  data, 
  height = 350 
}) => {
  const totalTransactions = data.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="mode-usage-chart">
      <div className="chart-summary">
        <div className="total-transactions">
          <span className="label">Total Transactions</span>
          <span className="value">{totalTransactions.toLocaleString()}</span>
        </div>
      </div>
      
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            labelLine={false}
            label={renderCustomizedLabel}
            outerRadius={120}
            innerRadius={60}
            fill="#8884d8"
            dataKey="value"
            paddingAngle={2}
          >
            {data.map((entry, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={COLORS[entry.name as keyof typeof COLORS]} 
              />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend 
            content={<CustomLegend />}
            wrapperStyle={{ paddingTop: '20px' }}
          />
        </PieChart>
      </ResponsiveContainer>

      <div className="mode-breakdown">
        {data.map((mode) => (
          <div key={mode.name} className="mode-item">
            <div 
              className="mode-indicator"
              style={{ backgroundColor: COLORS[mode.name as keyof typeof COLORS] }}
            />
            <div className="mode-details">
              <span className="mode-name">{mode.name}</span>
              <span className="mode-stats">
                {mode.value.toLocaleString()} ({mode.percentage}%)
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ModeUsageChart;