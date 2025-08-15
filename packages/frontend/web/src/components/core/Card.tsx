import React from 'react';
import './Card.styles.css';

export interface CardProps {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  hoverable?: boolean;
  className?: string;
  'data-testid'?: string;
  onClick?: () => void;
}

export const Card: React.FC<CardProps> = ({
  title,
  subtitle,
  actions,
  children,
  hoverable = false,
  className = '',
  'data-testid': testId,
  onClick,
}) => {
  const baseClass = 'card';
  const hoverableClass = hoverable ? 'card--hoverable' : '';
  const clickableClass = onClick ? 'card--clickable' : '';
  
  const classes = [
    baseClass,
    hoverableClass,
    clickableClass,
    className
  ].filter(Boolean).join(' ');

  const handleClick = () => {
    if (onClick) {
      onClick();
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (onClick && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      onClick();
    }
  };

  return (
    <div
      className={classes}
      data-testid={testId}
      onClick={onClick ? handleClick : undefined}
      onKeyDown={onClick ? handleKeyDown : undefined}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-pressed={onClick ? 'false' : undefined}
    >
      {(title || subtitle || actions) && (
        <div className="card__header">
          <div className="card__header-content">
            {title && (
              <h3 className="card__title" data-testid={testId ? `${testId}-title` : undefined}>
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="card__subtitle" data-testid={testId ? `${testId}-subtitle` : undefined}>
                {subtitle}
              </p>
            )}
          </div>
          {actions && (
            <div className="card__actions" data-testid={testId ? `${testId}-actions` : undefined}>
              {actions}
            </div>
          )}
        </div>
      )}
      <div className="card__content" data-testid={testId ? `${testId}-content` : undefined}>
        {children}
      </div>
    </div>
  );
};

export default Card;