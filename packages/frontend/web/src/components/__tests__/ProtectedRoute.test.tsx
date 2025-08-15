import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../../contexts/AuthContext';
import ProtectedRoute, { ProtectionLevel } from '../ProtectedRoute';
import { UserRole } from '../../services/auth.service';
import type { User } from '../../services/auth.service';

// Mock the auth service
jest.mock('../../services/auth.service', () => ({
  authService: {
    isAuthenticated: jest.fn(() => true),
    hasRole: jest.fn(() => true),
    getUser: jest.fn(() => mockUser),
    getAccessToken: jest.fn(() => 'mock-token'),
    init: jest.fn()
  },
  UserRole: {
    USER: 'user',
    PREMIUM: 'premium',
    ADMIN: 'admin'
  }
}));

const mockUser: User = {
  id: 'test-user-id',
  email: 'test@example.com',
  name: 'Test User',
  role: UserRole.USER,
  isEmailVerified: true,
  provider: 'email',
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z'
};

// Test components
const TestComponent: React.FC = () => <div>Test Content</div>;
const LoadingComponent: React.FC = () => <div>Loading...</div>;
const FallbackComponent: React.FC = () => <div>Access Denied</div>;

// Wrapper component for testing
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <BrowserRouter>
    <AuthProvider>
      <Routes>
        <Route path="*" element={children} />
      </Routes>
    </AuthProvider>
  </BrowserRouter>
);

describe('ProtectedRoute Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Public Routes', () => {
    it('should render children for public routes without authentication', async () => {
      const authService = require('../../services/auth.service').authService;
      authService.isAuthenticated.mockReturnValue(false);

      render(
        <TestWrapper>
          <ProtectedRoute protectionLevel={ProtectionLevel.PUBLIC}>
            <TestComponent />
          </ProtectedRoute>
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Test Content')).toBeInTheDocument();
      });
    });
  });

  describe('Authentication Required Routes', () => {
    it('should render children when user is authenticated', async () => {
      const authService = require('../../services/auth.service').authService;
      authService.isAuthenticated.mockReturnValue(true);

      render(
        <TestWrapper>
          <ProtectedRoute protectionLevel={ProtectionLevel.AUTH_REQUIRED}>
            <TestComponent />
          </ProtectedRoute>
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Test Content')).toBeInTheDocument();
      });
    });

    it('should redirect to login when user is not authenticated', async () => {
      const authService = require('../../services/auth.service').authService;
      authService.isAuthenticated.mockReturnValue(false);
      authService.getUser.mockReturnValue(null);

      render(
        <TestWrapper>
          <ProtectedRoute protectionLevel={ProtectionLevel.AUTH_REQUIRED}>
            <TestComponent />
          </ProtectedRoute>
        </TestWrapper>
      );

      await waitFor(() => {
        expect(window.location.pathname).toBe('/');
      });
    });
  });

  describe('Role-Based Routes', () => {
    it('should render children when user has required role', async () => {
      const authService = require('../../services/auth.service').authService;
      authService.hasRole.mockReturnValue(true);
      authService.getUser.mockReturnValue({ ...mockUser, role: UserRole.ADMIN });

      render(
        <TestWrapper>
          <ProtectedRoute 
            protectionLevel={ProtectionLevel.ROLE_BASED}
            requiredRoles={[UserRole.ADMIN]}
          >
            <TestComponent />
          </ProtectedRoute>
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Test Content')).toBeInTheDocument();
      });
    });

    it('should show access denied when user lacks required role', async () => {
      const authService = require('../../services/auth.service').authService;
      authService.hasRole.mockReturnValue(false);
      authService.getUser.mockReturnValue({ ...mockUser, role: UserRole.USER });

      render(
        <TestWrapper>
          <ProtectedRoute 
            protectionLevel={ProtectionLevel.ROLE_BASED}
            requiredRoles={[UserRole.ADMIN]}
          >
            <TestComponent />
          </ProtectedRoute>
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Access Denied')).toBeInTheDocument();
      });
    });
  });

  describe('Legacy Support', () => {
    it('should work with legacy requiredRole prop', async () => {
      const authService = require('../../services/auth.service').authService;
      authService.hasRole.mockReturnValue(true);

      render(
        <TestWrapper>
          <ProtectedRoute requiredRole={UserRole.ADMIN}>
            <TestComponent />
          </ProtectedRoute>
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Test Content')).toBeInTheDocument();
      });
    });
  });
});