import React from 'react';
import './SuccessMessage.css';

interface SuccessMessageProps {
  message: string | null;
  className?: string;
  onClose?: () => void;
}

export const SuccessMessage: React.FC<SuccessMessageProps> = ({
  message,
  className = '',
  onClose
}) => {
  if (!message) return null;

  return (
    <div className={`success-message ${className}`} role="alert">
      <div className="success-message__content">
        <span className="success-message__icon">✓</span>
        <span className="success-message__text">{message}</span>
        {onClose && (
          <button 
            className="success-message__close"
            onClick={onClose}
            aria-label="Close success message"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
};

export default SuccessMessage;