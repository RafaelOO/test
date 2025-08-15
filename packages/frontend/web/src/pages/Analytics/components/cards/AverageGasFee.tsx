import React from 'react';
import './StatCard.css';

interface AverageGasFeeProps {
  value: number; // in BTC
  previousValue?: number;
  loading?: boolean;
}

const AverageGasFee: React.FC<AverageGasFeeProps> = ({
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
  
  // Convert BTC to USD (approximate)
  const btcToUsd = 42000; // Approximate BTC price
  const usdValue = value * btcToUsd;

  if (loading) {
    return (
      <div className="stat-card loading">
        <div className="stat-header">
          <div className="stat-icon gas-fee">
            ⛽
          </div>
          <div className="stat-info">
            <div className="stat-label">Average Gas Fee</div>
            <div className="stat-value loading-placeholder">---</div>
          </div>
        </div>
        <div className="stat-change loading-placeholder-small">Loading...</div>
      </div>
    );
  }

  return (
    <div className="stat-card gas-fee">
      <div className="stat-header">
        <div className="stat-icon gas-fee">
          ⛽
        </div>
        <div className="stat-info">
          <div className="stat-label">Average Gas Fee</div>
          <div className="stat-value">
            {value.toFixed(6)} BTC
          </div>
          <div className="stat-secondary">
            ${usdValue.toFixed(2)} USD
          </div>
        </div>
      </div>
      
      <div className="stat-details">
        {change && (
          <div className={`stat-change ${change.isPositive ? 'negative' : 'positive'}`}>
            <span className="change-indicator">
              {change.isPositive ? '↗' : '↘'}
            </span>
            <span className="change-percentage">
              {change.percentage}%
            </span>
            <span className="change-description">
              {change.isPositive ? 'higher' : 'lower'} than before
            </span>
          </div>
        )}
        
        {!change && (
          <div className="stat-description">
            Average transaction fee across all modes
          </div>
        )}
      </div>

      <div className="stat-footer">
        <div className="stat-breakdown">
          <div className="breakdown-item">
            <span className="breakdown-mode instant">Instant</span>
            <span className="breakdown-value">{(value * 1.2).toFixed(6)}</span>
          </div>
          <div className="breakdown-item">
            <span className="breakdown-mode balanced">Balanced</span>
            <span className="breakdown-value">{(value * 0.95).toFixed(6)}</span>
          </div>
          <div className="breakdown-item">
            <span className="breakdown-mode efficient">Efficient</span>
            <span className="breakdown-value">{(value * 0.75).toFixed(6)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AverageGasFee;