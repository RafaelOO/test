import React, { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { UserRole } from '../services/auth.service';
import { LoadingSpinner, ErrorMessage } from './auth';

// Enhanced protection levels
export enum ProtectionLevel {
  PUBLIC = 'public',           // No authentication required
  AUTH_REQUIRED = 'auth',      // Must be logged in
  ROLE_BASED = 'role',         // Specific role required
  PERMISSION_BASED = 'permission' // Specific permissions required
}

// Permission system for fine-grained access control
export interface Permission {
  resource: string;  // e.g., 'stamps', 'users', 'analytics'
  action: string;    // e.g., 'create', 'read', 'update', 'delete', 'manage'
}

interface ProtectedRouteProps {
  children: ReactNode;
  requireAuth?: boolean;                    // Simple auth check
  requiredRoles?: UserRole[];              // Multiple roles allowed
  requiredPermissions?: string[];          // Permission strings like 'stamps:create'
  protectionLevel?: ProtectionLevel;       // Explicit protection level
  fallbackComponent?: React.ComponentType; // Custom unauthorized component
  redirectTo?: string;                     // Custom redirect path
  loadingComponent?: React.ComponentType;  // Custom loading component
  onUnauthorized?: () => void;            // Callback for unauthorized access
  allowedUserTypes?: ('email' | 'google' | 'github' | 'wallet')[]; // Provider restrictions
  // Legacy support props
  requiredRole?: UserRole | string;       // Single role (legacy, can be string or enum)
  fallback?: React.ReactNode;             // Legacy fallback component
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireAuth = true,
  requiredRoles,
  requiredPermissions,
  protectionLevel,
  fallbackComponent: FallbackComponent,
  redirectTo = '/auth/login',
  loadingComponent: LoadingComponent,
  onUnauthorized,
  allowedUserTypes,
  // Legacy support
  requiredRole,
  fallback
}) => {
  const { user, isAuthenticated, isLoading, hasRole, hasPermission } = useAuth();
  const location = useLocation();

  // Determine effective protection level
  const effectiveProtectionLevel = protectionLevel || 
    (requiredRole || requiredRoles ? ProtectionLevel.ROLE_BASED : 
     requiredPermissions ? ProtectionLevel.PERMISSION_BASED :
     requireAuth ? ProtectionLevel.AUTH_REQUIRED : ProtectionLevel.PUBLIC);

  // Handle legacy props - convert string role to UserRole enum if needed
  const effectiveRequiredRoles = requiredRoles || 
    (requiredRole ? [requiredRole as UserRole] : undefined);
  const FallbackElement = FallbackComponent || (fallback ? () => <>{fallback}</> : undefined);

  // Show loading spinner while checking authentication
  if (isLoading) {
    if (LoadingComponent) {
      return <LoadingComponent />;
    }
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        minHeight: '200px' 
      }}>
        <LoadingSpinner size="large" />
      </div>
    );
  }

  // Public routes don't need authentication
  if (effectiveProtectionLevel === ProtectionLevel.PUBLIC) {
    return <>{children}</>;
  }

  // If not authenticated, redirect to login with return path
  if (!isAuthenticated || !user) {
    if (onUnauthorized) {
      onUnauthorized();
    }
    return (
      <Navigate 
        to={redirectTo} 
        state={{ from: location, reason: 'not_authenticated' }} 
        replace 
      />
    );
  }

  // Check user provider restrictions
  if (allowedUserTypes && user.provider && !allowedUserTypes.includes(user.provider)) {
    if (onUnauthorized) {
      onUnauthorized();
    }
    return (
      <UnauthorizedAccess 
        reason="Provider not allowed"
        details={`This page requires authentication via: ${allowedUserTypes.join(', ')}`}
        userProvider={user.provider}
        fallbackComponent={FallbackElement}
      />
    );
  }

  // Role-based access control
  if (effectiveProtectionLevel === ProtectionLevel.ROLE_BASED && effectiveRequiredRoles) {
    const hasRequiredRole = effectiveRequiredRoles.some(role => hasRole(role));
    if (!hasRequiredRole) {
      if (onUnauthorized) {
        onUnauthorized();
      }
      return (
        <UnauthorizedAccess 
          reason="Insufficient role"
          details={`Required roles: ${effectiveRequiredRoles.join(' or ')}`}
          userRole={user.role}
          fallbackComponent={FallbackElement}
        />
      );
    }
  }

  // Permission-based access control
  if (effectiveProtectionLevel === ProtectionLevel.PERMISSION_BASED && requiredPermissions) {
    const hasRequiredPermissions = requiredPermissions.every(permission => hasPermission(permission));
    if (!hasRequiredPermissions) {
      if (onUnauthorized) {
        onUnauthorized();
      }
      return (
        <UnauthorizedAccess 
          reason="Insufficient permissions"
          details={`Required permissions: ${requiredPermissions.join(', ')}`}
          userRole={user.role}
          fallbackComponent={FallbackElement}
        />
      );
    }
  }

  // User is authenticated and has required permissions, render children
  return <>{children}</>;
};

// Unauthorized access component
interface UnauthorizedAccessProps {
  reason: string;
  details: string;
  userRole?: UserRole;
  userProvider?: string;
  fallbackComponent?: React.ComponentType;
}

const UnauthorizedAccess: React.FC<UnauthorizedAccessProps> = ({
  reason,
  details,
  userRole,
  userProvider,
  fallbackComponent: FallbackComponent
}) => {
  if (FallbackComponent) {
    return <FallbackComponent />;
  }

  return (
    <div style={{ 
      display: 'flex', 
      flexDirection: 'column',
      alignItems: 'center', 
      justifyContent: 'center',
      minHeight: '400px',
      padding: '2rem',
      textAlign: 'center',
      backgroundColor: '#f8f9fa',
      borderRadius: '8px',
      margin: '2rem',
      boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
    }}>
      <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🚫</div>
      
      <h2 style={{ 
        color: '#dc3545', 
        marginBottom: '1rem',
        fontSize: '1.5rem'
      }}>
        Access Denied
      </h2>
      
      <ErrorMessage error={`Access denied: ${reason}`} />
      
      <div style={{ 
        marginTop: '1rem',
        padding: '1rem',
        backgroundColor: '#fff3cd',
        borderRadius: '4px',
        border: '1px solid #ffeaa7'
      }}>
        <p style={{ margin: '0 0 0.5rem 0', fontWeight: '600' }}>{details}</p>
        {userRole && (
          <p style={{ margin: '0', fontSize: '0.875rem', color: '#6c757d' }}>
            Your current role: <strong>{userRole}</strong>
          </p>
        )}
        {userProvider && (
          <p style={{ margin: '0', fontSize: '0.875rem', color: '#6c757d' }}>
            Your login method: <strong>{userProvider}</strong>
          </p>
        )}
      </div>
      
      <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem' }}>
        <button
          onClick={() => window.history.back()}
          style={{
            padding: '0.75rem 1.5rem',
            backgroundColor: '#6c757d',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontWeight: '600',
            transition: 'background-color 0.2s'
          }}
          onMouseEnter={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#5a6268'}
          onMouseLeave={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#6c757d'}
        >
          Go Back
        </button>
        
        <button
          onClick={() => window.location.href = '/dashboard'}
          style={{
            padding: '0.75rem 1.5rem',
            backgroundColor: '#007bff',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontWeight: '600',
            transition: 'background-color 0.2s'
          }}
          onMouseEnter={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#0056b3'}
          onMouseLeave={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#007bff'}
        >
          Go to Dashboard
        </button>
      </div>
    </div>
  );
};

export default ProtectedRoute;
export { UnauthorizedAccess };