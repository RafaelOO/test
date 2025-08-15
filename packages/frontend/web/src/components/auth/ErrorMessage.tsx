import React from 'react';
import './ErrorMessage.css';

interface ErrorMessageProps {
  error: string | null;
  className?: string;
  onClose?: () => void;
}

export const ErrorMessage: React.FC<ErrorMessageProps> = ({
  error,
  className = '',
  onClose
}) => {
  if (!error) return null;

  return (
    <div className={`error-message ${className}`} role="alert">
      <div className="error-message__content">
        <span className="error-message__icon">⚠️</span>
        <span className="error-message__text">{error}</span>
        {onClose && (
          <button 
            className="error-message__close"
            onClick={onClose}
            aria-label="Close error message"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
};

export default ErrorMessage;