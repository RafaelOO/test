import React from 'react';
import './StatCard.css';

interface ActiveUsersProps {
  value: number;
  previousValue?: number;
  loading?: boolean;
}

const ActiveUsers: React.FC<ActiveUsersProps> = ({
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

  // Calculate activity levels
  const getActivityLevel = (users: number) => {
    if (users >= 500) return { level: 'high', color: '#22c55e', label: 'High Activity' };
    if (users >= 200) return { level: 'medium', color: '#f59e0b', label: 'Medium Activity' };
    if (users >= 50) return { level: 'low', color: '#ef4444', label: 'Low Activity' };
    return { level: 'minimal', color: '#6b7280', label: 'Getting Started' };
  };

  const activityLevel = getActivityLevel(value);

  if (loading) {
    return (
      <div className="stat-card loading">
        <div className="stat-header">
          <div className="stat-icon active-users">
            👥
          </div>
          <div className="stat-info">
            <div className="stat-label">Active Users</div>
            <div className="stat-value loading-placeholder">---</div>
          </div>
        </div>
        <div className="stat-change loading-placeholder-small">Loading...</div>
      </div>
    );
  }

  return (
    <div className="stat-card active-users">
      <div className="stat-header">
        <div className="stat-icon active-users">
          👥
        </div>
        <div className="stat-info">
          <div className="stat-label">Active Users</div>
          <div className="stat-value">{value.toLocaleString()}</div>
          <div className="stat-secondary">
            <span 
              className={`activity-level ${activityLevel.level}`}
              style={{ color: activityLevel.color }}
            >
              {activityLevel.label}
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
              {change.percentage}%
            </span>
            <span className="change-description">
              {change.isPositive ? 'growth' : 'decline'} this period
            </span>
          </div>
        )}
        
        {!change && (
          <div className="stat-description">
            Users who completed at least one transaction
          </div>
        )}
      </div>

      <div className="stat-footer">
        <div className="user-metrics">
          <div className="metric-row">
            <div className="metric-item">
              <span className="metric-label">Avg per day:</span>
              <span className="metric-value">{Math.round(value / 30)}</span>
            </div>
            <div className="metric-item">
              <span className="metric-label">Growth rate:</span>
              <span className={`metric-value ${change?.isPositive ? 'positive' : 'neutral'}`}>
                {change ? `${change.isPositive ? '+' : '-'}${change.percentage}%` : 'N/A'}
              </span>
            </div>
          </div>
          
          <div className="activity-distribution">
            <div className="distribution-item">
              <div className="distribution-bar">
                <div className="bar new-users" style={{ width: '30%' }} title="New Users (30%)" />
                <div className="bar returning-users" style={{ width: '50%' }} title="Returning Users (50%)" />
                <div className="bar power-users" style={{ width: '20%' }} title="Power Users (20%)" />
              </div>
            </div>
            <div className="distribution-legend">
              <span className="legend-item new">
                <span className="legend-color new" />
                New (30%)
              </span>
              <span className="legend-item returning">
                <span className="legend-color returning" />
                Returning (50%)
              </span>
              <span className="legend-item power">
                <span className="legend-color power" />
                Power (20%)
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ActiveUsers;