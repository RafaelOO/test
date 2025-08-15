import React from 'react';
import './StatCard.css';

interface SuccessRateProps {
  value: number; // percentage
  previousValue?: number;
  loading?: boolean;
}

const SuccessRate: React.FC<SuccessRateProps> = ({
  value,
  previousValue,
  loading = false
}) => {
  const calculateChange = () => {
    if (!previousValue || previousValue === 0) return null;
    const change = value - previousValue;
    return {
      percentage: Math.abs(change).toFixed(1),
      isPositive: change > 0,
      isNegative: change < 0
    };
  };

  const change = calculateChange();
  
  const getHealthStatus = (rate: number) => {
    if (rate >= 98) return { status: 'excellent', color: '#22c55e', label: 'Excellent' };
    if (rate >= 95) return { status: 'good', color: '#84cc16', label: 'Good' };
    if (rate >= 90) return { status: 'fair', color: '#f59e0b', label: 'Fair' };
    return { status: 'poor', color: '#ef4444', label: 'Needs Attention' };
  };

  const healthStatus = getHealthStatus(value);

  if (loading) {
    return (
      <div className="stat-card loading">
        <div className="stat-header">
          <div className="stat-icon success-rate">
            ✅
          </div>
          <div className="stat-info">
            <div className="stat-label">Success Rate</div>
            <div className="stat-value loading-placeholder">---</div>
          </div>
        </div>
        <div className="stat-change loading-placeholder-small">Loading...</div>
      </div>
    );
  }

  return (
    <div className="stat-card success-rate">
      <div className="stat-header">
        <div className="stat-icon success-rate">
          ✅
        </div>
        <div className="stat-info">
          <div className="stat-label">Success Rate</div>
          <div className="stat-value" style={{ color: healthStatus.color }}>
            {value.toFixed(1)}%
          </div>
          <div className="stat-secondary">
            <span 
              className={`health-status ${healthStatus.status}`}
              style={{ color: healthStatus.color }}
            >
              {healthStatus.label}
            </span>
          </div>
        </div>
      </div>
      
      <div className="stat-details">
        {change && (
          <div className={`stat-change ${change.isPositive ? 'positive' : 'negative'}`}>
            <span className="change-indicator">
              {change.isPositive ? '↗' : '↘'}
            </span>
            <span className="change-percentage">
              {change.percentage}pp
            </span>
            <span className="change-description">
              vs previous period
            </span>
          </div>
        )}
        
        {!change && (
          <div className="stat-description">
            Percentage of successfully completed transactions
          </div>
        )}
      </div>

      <div className="stat-footer">
        <div className="success-breakdown">
          <div className="breakdown-row">
            <div className="breakdown-item">
              <span className="breakdown-label">Target:</span>
              <span className="breakdown-value target">≥95%</span>
            </div>
            <div className="breakdown-item">
              <span className="breakdown-label">Current:</span>
              <span className="breakdown-value current" style={{ color: healthStatus.color }}>
                {value.toFixed(1)}%
              </span>
            </div>
          </div>
          
          <div className="progress-bar">
            <div 
              className="progress-fill"
              style={{ 
                width: `${Math.min(value, 100)}%`,
                backgroundColor: healthStatus.color
              }}
            />
            <div className="progress-target" style={{ left: '95%' }} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default SuccessRate;