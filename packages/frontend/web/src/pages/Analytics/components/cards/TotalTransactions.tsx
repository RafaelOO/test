import React from 'react';
import './StatCard.css';

interface TotalTransactionsProps {
  value: number;
  previousValue?: number;
  loading?: boolean;
}

const TotalTransactions: React.FC<TotalTransactionsProps> = ({
  value,
  previousValue,
  loading = false
}) => {
  const calculateChange = () => {
    if (!previousValue || previousValue === 0) return null;
    const change = ((value - previousValue) / previousValue) * 100;
    return {
      percentage: Math.abs(change).toFixed(1),
      isPositive: change > 0,
      isNegative: change < 0
    };
  };

  const change = calculateChange();

  if (loading) {
    return (
      <div className="stat-card loading">
        <div className="stat-header">
          <div className="stat-icon transactions">
            📊
          </div>
          <div className="stat-info">
            <div className="stat-label">Total Transactions</div>
            <div className="stat-value loading-placeholder">---</div>
          </div>
        </div>
        <div className="stat-change loading-placeholder-small">Loading...</div>
      </div>
    );
  }

  return (
    <div className="stat-card transactions">
      <div className="stat-header">
        <div className="stat-icon transactions">
          📊
        </div>
        <div className="stat-info">
          <div className="stat-label">Total Transactions</div>
          <div className="stat-value">{value.toLocaleString()}</div>
        </div>
      </div>
      
      <div className="stat-details">
        {change && (
          <div className={`stat-change ${change.isPositive ? 'positive' : 'negative'}`}>
            <span className="change-indicator">
              {change.isPositive ? '↗' : '↘'}
            </span>
            <span className="change-percentage">
              {change.percentage}%
            </span>
            <span className="change-description">
              vs previous period
            </span>
          </div>
        )}
        
        {!change && (
          <div className="stat-description">
            Total number of transactions processed
          </div>
        )}
      </div>

      <div className="stat-footer">
        <div className="stat-trend">
          <span className="trend-label">Processing Rate:</span>
          <span className="trend-value">
            {((value / 30)).toFixed(1)} per day
          </span>
        </div>
      </div>
    </div>
  );
};

export default TotalTransactions;