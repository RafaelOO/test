import React, { useState } from 'react';
import './Layout.styles.css';

export interface SidebarItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  href?: string;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  children?: SidebarItem[];
}

export interface SidebarProps {
  items: SidebarItem[];
  className?: string;
  'data-testid'?: string;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  width?: string;
  position?: 'left' | 'right';
  onItemClick?: (item: SidebarItem) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  items,
  className = '',
  'data-testid': testId,
  collapsible = true,
  defaultCollapsed = false,
  width = '250px',
  position = 'left',
  onItemClick,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());

  const sidebarClasses = [
    'sidebar',
    `sidebar--${position}`,
    isCollapsed && collapsible ? 'sidebar--collapsed' : '',
    className
  ].filter(Boolean).join(' ');

  const sidebarStyle = {
    width: isCollapsed ? '60px' : width,
  };

  const handleToggleCollapse = () => {
    if (collapsible) {
      setIsCollapsed(!isCollapsed);
    }
  };

  const handleItemClick = (item: SidebarItem, event: React.MouseEvent) => {
    if (item.disabled) {
      event.preventDefault();
      return;
    }

    if (item.children) {
      event.preventDefault();
      setExpandedItems(prev => {
        const newSet = new Set(prev);
        if (newSet.has(item.id)) {
          newSet.delete(item.id);
        } else {
          newSet.add(item.id);
        }
        return newSet;
      });
    }

    if (item.onClick) {
      item.onClick();
    }

    if (onItemClick) {
      onItemClick(item);
    }
  };

  const renderItem = (item: SidebarItem, level = 0) => {
    const hasChildren = item.children && item.children.length > 0;
    const isExpanded = expandedItems.has(item.id);
    
    const itemClasses = [
      'sidebar__item',
      item.active ? 'sidebar__item--active' : '',
      item.disabled ? 'sidebar__item--disabled' : '',
      hasChildren ? 'sidebar__item--expandable' : '',
      level > 0 ? `sidebar__item--level-${level}` : ''
    ].filter(Boolean).join(' ');

    const content = (
      <>
        {item.icon && (
          <span className="sidebar__item-icon">
            {item.icon}
          </span>
        )}
        {!isCollapsed && (
          <span className="sidebar__item-label">
            {item.label}
          </span>
        )}
        {hasChildren && !isCollapsed && (
          <span className="sidebar__item-chevron">
            <svg
              className={`sidebar__chevron-icon ${isExpanded ? 'sidebar__chevron-icon--expanded' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </span>
        )}
      </>
    );

    return (
      <li key={item.id} className="sidebar__list-item">
        {item.href && !item.disabled ? (
          <a
            href={item.href}
            className={itemClasses}
            onClick={(e) => handleItemClick(item, e)}
            data-testid={testId ? `${testId}-item-${item.id}` : undefined}
            title={isCollapsed ? item.label : undefined}
          >
            {content}
          </a>
        ) : (
          <button
            type="button"
            className={itemClasses}
            onClick={(e) => handleItemClick(item, e)}
            disabled={item.disabled}
            data-testid={testId ? `${testId}-item-${item.id}` : undefined}
            title={isCollapsed ? item.label : undefined}
          >
            {content}
          </button>
        )}
        
        {hasChildren && !isCollapsed && (
          <ul className={`sidebar__submenu ${isExpanded ? 'sidebar__submenu--expanded' : ''}`}>
            {item.children!.map(child => renderItem(child, level + 1))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <aside 
      className={sidebarClasses}
      style={sidebarStyle}
      role="navigation"
      aria-label="Sidebar navigation"
      data-testid={testId}
    >
      {collapsible && (
        <div className="sidebar__header">
          <button
            type="button"
            className="sidebar__toggle"
            onClick={handleToggleCollapse}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            data-testid={testId ? `${testId}-toggle` : undefined}
          >
            <svg
              className={`sidebar__toggle-icon ${isCollapsed ? 'sidebar__toggle-icon--collapsed' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
            </svg>
          </button>
        </div>
      )}

      <nav className="sidebar__content">
        <ul className="sidebar__list">
          {items.map(item => renderItem(item))}
        </ul>
      </nav>
    </aside>
  );
};

export default Sidebar;