import React, { useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { format, parseISO } from 'date-fns';
import './CostAnalysisChart.css';

interface CostAnalysisData {
  date: string;
  instantCost: number;
  efficientCost: number;
  balancedCost: number;
}

interface CostAnalysisChartProps {
  data: CostAnalysisData[];
  height?: number;
}

const MODE_COLORS = {
  instantCost: '#ef4444',
  efficientCost: '#22c55e',
  balancedCost: '#f59e0b'
};

const MODE_LABELS = {
  instantCost: 'Instant',
  efficientCost: 'Efficient',
  balancedCost: 'Balanced'
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="cost-analysis-tooltip">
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
                {entry.value.toFixed(6)} BTC
              </span>
              <span className="tooltip-usd">
                (~${(entry.value * 42000).toFixed(2)})
              </span>
            </div>
          ))}
          <div className="tooltip-savings">
            {(() => {
              const instant = payload.find((p: any) => p.dataKey === 'instantCost')?.value || 0;
              const efficient = payload.find((p: any) => p.dataKey === 'efficientCost')?.value || 0;
              const savings = instant - efficient;
              const savingsPercent = ((savings / instant) * 100).toFixed(1);
              
              return (
                <div className="savings-info">
                  <strong>
                    Efficient saves {savingsPercent}% 
                    ({savings.toFixed(6)} BTC)
                  </strong>
                </div>
              );
            })()}
          </div>
        </div>
      </div>
    );
  }
  return null;
};

const CustomLegend = ({ payload, onToggle, hiddenAreas }: any) => {
  return (
    <div className="cost-analysis-legend">
      {payload.map((entry: any, index: number) => (
        <div 
          key={index} 
          className={`legend-item ${hiddenAreas[entry.dataKey] ? 'hidden' : ''}`}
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

const CostAnalysisChart: React.FC<CostAnalysisChartProps> = ({ 
  data, 
  height = 400 
}) => {
  const [hiddenAreas, setHiddenAreas] = useState<Record<string, boolean>>({
    instantCost: false,
    efficientCost: false,
    balancedCost: false
  });

  const handleToggleArea = (dataKey: string) => {
    setHiddenAreas(prev => ({
      ...prev,
      [dataKey]: !prev[dataKey]
    }));
  };

  const formatXAxisLabel = (tickItem: string) => {
    return format(parseISO(tickItem), 'MMM dd');
  };

  const formatYAxisLabel = (value: number) => {
    return value.toFixed(4);
  };

  // Calculate statistics
  const avgCosts = data.reduce((acc, item) => {
    acc.instant += item.instantCost;
    acc.efficient += item.efficientCost;
    acc.balanced += item.balancedCost;
    return acc;
  }, { instant: 0, efficient: 0, balanced: 0 });

  const dataLength = data.length;
  avgCosts.instant /= dataLength;
  avgCosts.efficient /= dataLength;
  avgCosts.balanced /= dataLength;

  const totalSavings = {
    efficientVsInstant: ((avgCosts.instant - avgCosts.efficient) / avgCosts.instant * 100).toFixed(1),
    balancedVsInstant: ((avgCosts.instant - avgCosts.balanced) / avgCosts.instant * 100).toFixed(1),
    efficientVsBalanced: ((avgCosts.balanced - avgCosts.efficient) / avgCosts.balanced * 100).toFixed(1)
  };

  return (
    <div className="cost-analysis-chart">
      <div className="chart-summary">
        <div className="average-costs">
          <h4>Average Transaction Costs</h4>
          <div className="cost-breakdown">
            <div className="cost-item instant">
              <span className="cost-label">Instant</span>
              <span className="cost-value">{avgCosts.instant.toFixed(6)} BTC</span>
              <span className="cost-usd">${(avgCosts.instant * 42000).toFixed(2)}</span>
            </div>
            <div className="cost-item efficient">
              <span className="cost-label">Efficient</span>
              <span className="cost-value">{avgCosts.efficient.toFixed(6)} BTC</span>
              <span className="cost-usd">${(avgCosts.efficient * 42000).toFixed(2)}</span>
            </div>
            <div className="cost-item balanced">
              <span className="cost-label">Balanced</span>
              <span className="cost-value">{avgCosts.balanced.toFixed(6)} BTC</span>
              <span className="cost-usd">${(avgCosts.balanced * 42000).toFixed(2)}</span>
            </div>
          </div>
        </div>
        
        <div className="savings-summary">
          <h4>Potential Savings</h4>
          <div className="savings-items">
            <div className="savings-item">
              <span className="savings-comparison">Efficient vs Instant</span>
              <span className="savings-percent">{totalSavings.efficientVsInstant}% cheaper</span>
            </div>
            <div className="savings-item">
              <span className="savings-comparison">Balanced vs Instant</span>
              <span className="savings-percent">{totalSavings.balancedVsInstant}% cheaper</span>
            </div>
            <div className="savings-item">
              <span className="savings-comparison">Efficient vs Balanced</span>
              <span className="savings-percent">{totalSavings.efficientVsBalanced}% cheaper</span>
            </div>
          </div>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={height}>
        <AreaChart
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
            label={{ 
              value: 'Cost (BTC)', 
              angle: -90, 
              position: 'insideLeft',
              style: { textAnchor: 'middle' }
            }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend 
            content={
              <CustomLegend 
                onToggle={handleToggleArea} 
                hiddenAreas={hiddenAreas}
              />
            }
          />
          
          {!hiddenAreas.instantCost && (
            <Area
              type="monotone"
              dataKey="instantCost"
              stackId="1"
              stroke={MODE_COLORS.instantCost}
              fill={MODE_COLORS.instantCost}
              fillOpacity={0.6}
              strokeWidth={2}
            />
          )}
          
          {!hiddenAreas.balancedCost && (
            <Area
              type="monotone"
              dataKey="balancedCost"
              stackId="2"
              stroke={MODE_COLORS.balancedCost}
              fill={MODE_COLORS.balancedCost}
              fillOpacity={0.6}
              strokeWidth={2}
            />
          )}
          
          {!hiddenAreas.efficientCost && (
            <Area
              type="monotone"
              dataKey="efficientCost"
              stackId="3"
              stroke={MODE_COLORS.efficientCost}
              fill={MODE_COLORS.efficientCost}
              fillOpacity={0.6}
              strokeWidth={2}
            />
          )}
        </AreaChart>
      </ResponsiveContainer>

      <div className="cost-insights">
        <div className="insight-card">
          <div className="insight-title">💰 Cost Optimization</div>
          <div className="insight-content">
            Using Efficient mode can save up to <strong>{totalSavings.efficientVsInstant}%</strong> on transaction costs
            compared to Instant mode, while maintaining reliable delivery.
          </div>
        </div>
        
        <div className="insight-card">
          <div className="insight-title">⚖️ Balanced Approach</div>
          <div className="insight-content">
            Balanced mode offers <strong>{totalSavings.balancedVsInstant}%</strong> savings over Instant mode
            while providing faster confirmation than Efficient mode.
          </div>
        </div>
        
        <div className="insight-card">
          <div className="insight-title">📊 Smart Selection</div>
          <div className="insight-content">
            Our intelligent mode selection algorithm automatically chooses the optimal mode
            based on network conditions and user preferences.
          </div>
        </div>
      </div>
    </div>
  );
};

export default CostAnalysisChart;