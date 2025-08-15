import React from 'react';
import './LoadingSpinner.css';

interface LoadingSpinnerProps {
  size?: 'small' | 'medium' | 'large';
  color?: string;
  className?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 'medium',
  color = '#007bff',
  className = ''
}) => {
  return (
    <div className={`loading-spinner loading-spinner--${size} ${className}`}>
      <div 
        className="loading-spinner__circle"
        style={{ borderTopColor: color }}
      />
    </div>
  );
};

export default LoadingSpinner;