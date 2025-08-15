import React from 'react';
import './Layout.styles.css';

export interface HeaderProps {
  title?: string;
  logo?: React.ReactNode;
  navigation?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  'data-testid'?: string;
  fixed?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  logo,
  navigation,
  actions,
  className = '',
  'data-testid': testId,
  fixed = false,
}) => {
  const headerClasses = [
    'header',
    fixed ? 'header--fixed' : '',
    className
  ].filter(Boolean).join(' ');

  return (
    <header 
      className={headerClasses}
      role="banner"
      data-testid={testId}
    >
      <div className="header__container">
        <div className="header__brand">
          {logo && (
            <div 
              className="header__logo"
              data-testid={testId ? `${testId}-logo` : undefined}
            >
              {logo}
            </div>
          )}
          {title && (
            <h1 
              className="header__title"
              data-testid={testId ? `${testId}-title` : undefined}
            >
              {title}
            </h1>
          )}
        </div>

        {navigation && (
          <nav 
            className="header__navigation"
            role="navigation"
            aria-label="Main navigation"
            data-testid={testId ? `${testId}-navigation` : undefined}
          >
            {navigation}
          </nav>
        )}

        {actions && (
          <div 
            className="header__actions"
            data-testid={testId ? `${testId}-actions` : undefined}
          >
            {actions}
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;