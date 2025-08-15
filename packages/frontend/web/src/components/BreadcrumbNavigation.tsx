import React from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

interface BreadcrumbItem {
  label: string;
  path: string;
  isActive: boolean;
}

// Route label mapping
const routeLabels: Record<string, string> = {
  '/': 'Home',
  '/dashboard': 'Dashboard',
  '/profile': 'Profile',
  '/stamps': 'Stamps',
  '/stamps/create': 'Create Stamp',
  '/stamps/manage': 'Manage Stamps',
  '/analytics': 'Analytics',
  '/admin': 'Admin',
  '/admin/users': 'User Management',
  '/admin/analytics': 'Admin Analytics',
  '/auth': 'Authentication',
  '/auth/login': 'Login',
  '/auth/register': 'Register',
  '/auth/password-reset': 'Password Reset',
  '/auth/reset-password': 'Reset Password'
};

const BreadcrumbNavigation: React.FC = () => {
  const location = useLocation();
  const { isAuthenticated } = useAuth();

  // Don't show breadcrumbs on auth pages or for non-authenticated users
  if (!isAuthenticated || location.pathname.startsWith('/auth')) {
    return null;
  }

  // Generate breadcrumb items from current path
  const pathSegments = location.pathname.split('/').filter(Boolean);
  const breadcrumbItems: BreadcrumbItem[] = [];

  // Always start with dashboard for authenticated users
  if (location.pathname !== '/dashboard') {
    breadcrumbItems.push({
      label: 'Dashboard',
      path: '/dashboard',
      isActive: false
    });
  }

  // Build breadcrumb path incrementally
  let currentPath = '';
  pathSegments.forEach((segment, index) => {
    currentPath += `/${segment}`;
    const isLast = index === pathSegments.length - 1;
    
    breadcrumbItems.push({
      label: routeLabels[currentPath] || segment.charAt(0).toUpperCase() + segment.slice(1),
      path: currentPath,
      isActive: isLast
    });
  });

  // Don't show breadcrumbs if there's only one item (current page)
  if (breadcrumbItems.length <= 1) {
    return null;
  }

  return (
    <nav 
      aria-label="Breadcrumb navigation"
      style={{
        backgroundColor: '#f8f9fa',
        padding: '0.75rem 1.5rem',
        borderBottom: '1px solid #e9ecef',
        fontSize: '0.875rem'
      }}
    >
      <ol style={{
        display: 'flex',
        alignItems: 'center',
        margin: 0,
        padding: 0,
        listStyle: 'none'
      }}>
        {breadcrumbItems.map((item, index) => (
          <li 
            key={item.path}
            style={{
              display: 'flex',
              alignItems: 'center'
            }}
          >
            {index > 0 && (
              <span 
                style={{
                  margin: '0 0.5rem',
                  color: '#6c757d'
                }}
                aria-hidden="true"
              >
                /
              </span>
            )}
            
            {item.isActive ? (
              <span 
                style={{
                  color: '#6c757d',
                  fontWeight: '600'
                }}
                aria-current="page"
              >
                {item.label}
              </span>
            ) : (
              <Link
                to={item.path}
                style={{
                  color: '#007bff',
                  textDecoration: 'none',
                  fontWeight: '500',
                  transition: 'color 0.2s'
                }}
                onMouseEnter={(e) => (e.target as HTMLElement).style.color = '#0056b3'}
                onMouseLeave={(e) => (e.target as HTMLElement).style.color = '#007bff'}
              >
                {item.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
};

export default BreadcrumbNavigation;