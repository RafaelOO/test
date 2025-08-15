import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute, { ProtectionLevel } from './components/ProtectedRoute';
import { UserRole } from './services/auth.service';
import BreadcrumbNavigation from './components/BreadcrumbNavigation';

// Auth pages
import Login from './pages/Login';
import Register from './pages/Register';
import { RequestPasswordReset, ResetPassword } from './pages/PasswordReset';

// Main app pages
import Dashboard from './pages/Dashboard';
import UserProfile from './components/UserProfile';
import AnalyticsDashboard from './pages/Analytics/AnalyticsDashboard';

// Import existing app as the main stamps interface
import StampsApp from './StampsApp';

// Custom loading components
const RouteLoading: React.FC = () => (
  <div style={{
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: '400px',
    fontSize: '1.1rem',
    color: '#6c757d'
  }}>
    Loading...
  </div>
);

// Custom unauthorized component for admin routes
const AdminUnauthorized: React.FC = () => (
  <div style={{
    textAlign: 'center',
    padding: '3rem',
    backgroundColor: '#fff3cd',
    border: '1px solid #ffeaa7',
    borderRadius: '8px',
    margin: '2rem'
  }}>
    <h2>Admin Access Required</h2>
    <p>This section is restricted to administrators only.</p>
    <p>Please contact your system administrator if you need access.</p>
  </div>
);

export const AppRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <BreadcrumbNavigation />
        <Routes>
          {/* Public auth routes */}
          <Route path="/auth/login" element={<Login />} />
          <Route path="/auth/register" element={<Register />} />
          <Route path="/auth/password-reset" element={<RequestPasswordReset />} />
          <Route path="/auth/reset-password" element={<ResetPassword />} />
          
          {/* Protected routes with comprehensive access control */}
          <Route 
            path="/dashboard" 
            element={
              <ProtectedRoute
                protectionLevel={ProtectionLevel.AUTH_REQUIRED}
                loadingComponent={RouteLoading}
              >
                <Dashboard />
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/profile" 
            element={
              <ProtectedRoute
                protectionLevel={ProtectionLevel.PERMISSION_BASED}
                requiredPermissions={['profile:read']}
                loadingComponent={RouteLoading}
              >
                <UserProfile />
              </ProtectedRoute>
            } 
          />
          
          {/* Stamps routes with granular permissions */}
          <Route 
            path="/stamps" 
            element={
              <ProtectedRoute
                protectionLevel={ProtectionLevel.PERMISSION_BASED}
                requiredPermissions={['stamps:read']}
                loadingComponent={RouteLoading}
              >
                <StampsApp />
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/stamps/create" 
            element={
              <ProtectedRoute
                protectionLevel={ProtectionLevel.PERMISSION_BASED}
                requiredPermissions={['stamps:create']}
                loadingComponent={RouteLoading}
              >
                <div>Create Stamp - Coming Soon</div>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/stamps/manage" 
            element={
              <ProtectedRoute
                protectionLevel={ProtectionLevel.PERMISSION_BASED}
                requiredPermissions={['stamps:manage']}
                loadingComponent={RouteLoading}
              >
                <div>Manage Stamps - Coming Soon</div>
              </ProtectedRoute>
            } 
          />
          
          {/* Analytics for premium users */}
          <Route 
            path="/analytics" 
            element={
              <ProtectedRoute
                protectionLevel={ProtectionLevel.ROLE_BASED}
                requiredRoles={[UserRole.PREMIUM, UserRole.ADMIN]}
                loadingComponent={RouteLoading}
              >
                <AnalyticsDashboard />
              </ProtectedRoute>
            } 
          />
          
          {/* Admin routes */}
          <Route 
            path="/admin" 
            element={
              <ProtectedRoute
                protectionLevel={ProtectionLevel.ROLE_BASED}
                requiredRoles={[UserRole.ADMIN]}
                fallbackComponent={AdminUnauthorized}
                loadingComponent={RouteLoading}
              >
                <div>Admin Panel - Coming Soon</div>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/admin/users" 
            element={
              <ProtectedRoute
                protectionLevel={ProtectionLevel.PERMISSION_BASED}
                requiredPermissions={['users:read']}
                fallbackComponent={AdminUnauthorized}
                loadingComponent={RouteLoading}
              >
                <div>User Management - Coming Soon</div>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/admin/analytics" 
            element={
              <ProtectedRoute
                protectionLevel={ProtectionLevel.PERMISSION_BASED}
                requiredPermissions={['analytics:read']}
                fallbackComponent={AdminUnauthorized}
                loadingComponent={RouteLoading}
              >
                <div>Admin Analytics - Coming Soon</div>
              </ProtectedRoute>
            } 
          />
          
          {/* Public landing page for non-authenticated users */}
          <Route 
            path="/" 
            element={
              <ProtectedRoute
                protectionLevel={ProtectionLevel.PUBLIC}
                fallbackComponent={() => <Navigate to="/dashboard" replace />}
              >
                <Navigate to="/dashboard" replace />
              </ProtectedRoute>
            } 
          />
          
          {/* Auth route redirects */}
          <Route path="/auth" element={<Navigate to="/auth/login" replace />} />
          
          {/* 404 fallback */}
          <Route path="*" element={
            <div style={{ 
              display: 'flex', 
              flexDirection: 'column',
              alignItems: 'center', 
              justifyContent: 'center',
              minHeight: '100vh',
              padding: '2rem',
              textAlign: 'center'
            }}>
              <h1>404 - Page Not Found</h1>
              <p>The page you're looking for doesn't exist.</p>
              <a href="/dashboard" style={{ 
                color: '#667eea', 
                textDecoration: 'none',
                fontWeight: '600',
                marginTop: '1rem'
              }}>
                Go to Dashboard
              </a>
            </div>
          } />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default AppRouter;