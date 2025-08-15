import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRouter } from '../AppRouter';
import { UserRole } from '../services/auth.service';

// Mock all the page components
jest.mock('../pages/Login', () => {
  return function MockLogin() {
    return <div>Login Page</div>;
  };
});

jest.mock('../pages/Register', () => {
  return function MockRegister() {
    return <div>Register Page</div>;
  };
});

jest.mock('../pages/PasswordReset', () => ({
  RequestPasswordReset: function MockRequestPasswordReset() {
    return <div>Request Password Reset Page</div>;
  },
  ResetPassword: function MockResetPassword() {
    return <div>Reset Password Page</div>;
  }
}));

jest.mock('../pages/Dashboard', () => {
  return function MockDashboard() {
    return <div>Dashboard Page</div>;
  };
});

jest.mock('../components/UserProfile', () => {
  return function MockUserProfile() {
    return <div>User Profile Page</div>;
  };
});

jest.mock('../pages/Analytics/AnalyticsDashboard', () => {
  return function MockAnalyticsDashboard() {
    return <div>Analytics Dashboard Page</div>;
  };
});

jest.mock('../StampsApp', () => {
  return function MockStampsApp() {
    return <div>Stamps App</div>;
  };
});

jest.mock('../components/BreadcrumbNavigation', () => {
  return function MockBreadcrumbNavigation() {
    return <div>Breadcrumb Navigation</div>;
  };
});

// Mock the auth service
jest.mock('../services/auth.service', () => ({
  authService: {
    isAuthenticated: jest.fn(() => true),
    hasRole: jest.fn(() => true),
    getUser: jest.fn(() => ({
      id: 'test-user',
      email: 'test@example.com',
      role: 'user',
      isEmailVerified: true,
      provider: 'email',
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z'
    })),
    getAccessToken: jest.fn(() => 'mock-token'),
    init: jest.fn()
  },
  UserRole: {
    USER: 'user',
    PREMIUM: 'premium',
    ADMIN: 'admin'
  }
}));

// Test wrapper that provides a specific route
const TestRouterWrapper: React.FC<{ 
  children: React.ReactNode; 
  initialEntries: string[] 
}> = ({ children, initialEntries }) => (
  <MemoryRouter initialEntries={initialEntries}>
    {children}
  </MemoryRouter>
);

describe('AppRouter', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Public Routes', () => {
    it('should render login page for /auth/login', async () => {
      render(
        <TestRouterWrapper initialEntries={['/auth/login']}>
          <AppRouter />
        </TestRouterWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Login Page')).toBeInTheDocument();
      });
    });

    it('should render register page for /auth/register', async () => {
      render(
        <TestRouterWrapper initialEntries={['/auth/register']}>
          <AppRouter />
        </TestRouterWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Register Page')).toBeInTheDocument();
      });
    });

    it('should render password reset page for /auth/password-reset', async () => {
      render(
        <TestRouterWrapper initialEntries={['/auth/password-reset']}>
          <AppRouter />
        </TestRouterWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Request Password Reset Page')).toBeInTheDocument();
      });
    });

    it('should render reset password page for /auth/reset-password', async () => {
      render(
        <TestRouterWrapper initialEntries={['/auth/reset-password']}>
          <AppRouter />
        </TestRouterWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Reset Password Page')).toBeInTheDocument();
      });
    });
  });

  describe('Protected Routes', () => {
    beforeEach(() => {
      const authService = require('../services/auth.service').authService;
      authService.isAuthenticated.mockReturnValue(true);
      authService.getUser.mockReturnValue({
        id: 'test-user',
        email: 'test@example.com',
        role: UserRole.USER,
        isEmailVerified: true,
        provider: 'email',
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z'
      });
    });

    it('should render dashboard for authenticated users', async () => {
      render(
        <TestRouterWrapper initialEntries={['/dashboard']}>
          <AppRouter />
        </TestRouterWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Dashboard Page')).toBeInTheDocument();
      });
    });

    it('should render profile page for authenticated users', async () => {
      render(
        <TestRouterWrapper initialEntries={['/profile']}>
          <AppRouter />
        </TestRouterWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('User Profile Page')).toBeInTheDocument();
      });
    });

    it('should render stamps app for authenticated users', async () => {
      render(
        <TestRouterWrapper initialEntries={['/stamps']}>
          <AppRouter />
        </TestRouterWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Stamps App')).toBeInTheDocument();
      });
    });

    it('should redirect root path to dashboard', async () => {
      render(
        <TestRouterWrapper initialEntries={['/']}>
          <AppRouter />
        </TestRouterWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Dashboard Page')).toBeInTheDocument();
      });
    });

    it('should redirect /auth to /auth/login', async () => {
      render(
        <TestRouterWrapper initialEntries={['/auth']}>
          <AppRouter />
        </TestRouterWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Login Page')).toBeInTheDocument();
      });
    });
  });

  describe('Role-Based Routes', () => {
    it('should render analytics for premium users', async () => {
      const authService = require('../services/auth.service').authService;
      authService.hasRole.mockReturnValue(true);
      authService.getUser.mockReturnValue({
        id: 'test-user',
        email: 'test@example.com',
        role: UserRole.PREMIUM,
        isEmailVerified: true,
        provider: 'email',
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z'
      });

      render(
        <TestRouterWrapper initialEntries={['/analytics']}>
          <AppRouter />
        </TestRouterWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Analytics Dashboard Page')).toBeInTheDocument();
      });
    });

    it('should render admin panel for admin users', async () => {
      const authService = require('../services/auth.service').authService;
      authService.hasRole.mockReturnValue(true);
      authService.getUser.mockReturnValue({
        id: 'test-user',
        email: 'test@example.com',
        role: UserRole.ADMIN,
        isEmailVerified: true,
        provider: 'email',
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z'
      });

      render(
        <TestRouterWrapper initialEntries={['/admin']}>
          <AppRouter />
        </TestRouterWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Admin Panel - Coming Soon')).toBeInTheDocument();
      });
    });

    it('should show access denied for regular users accessing admin routes', async () => {
      const authService = require('../services/auth.service').authService;
      authService.hasRole.mockReturnValue(false);
      authService.getUser.mockReturnValue({
        id: 'test-user',
        email: 'test@example.com',
        role: UserRole.USER,
        isEmailVerified: true,
        provider: 'email',
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z'
      });

      render(
        <TestRouterWrapper initialEntries={['/admin']}>
          <AppRouter />
        </TestRouterWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Admin Access Required')).toBeInTheDocument();
      });
    });
  });

  describe('404 Routes', () => {
    it('should render 404 page for non-existent routes', async () => {
      render(
        <TestRouterWrapper initialEntries={['/non-existent-route']}>
          <AppRouter />
        </TestRouterWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('404 - Page Not Found')).toBeInTheDocument();
      });
    });
  });

  describe('Navigation Components', () => {
    it('should include breadcrumb navigation', async () => {
      render(
        <TestRouterWrapper initialEntries={['/dashboard']}>
          <AppRouter />
        </TestRouterWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Breadcrumb Navigation')).toBeInTheDocument();
      });
    });
  });
});