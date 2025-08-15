import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider, useAuth } from '../AuthContext';
import authService from '../../services/auth.service';
import { UserRole } from '../../services/auth.service';

// Mock the auth service
jest.mock('../../services/auth.service');
const mockedAuthService = authService as jest.Mocked<typeof authService>;

// Test component that uses the auth context
const TestComponent: React.FC = () => {
  const {
    user,
    isAuthenticated,
    isLoading,
    error,
    login,
    register,
    logout,
    clearError,
    hasRole
  } = useAuth();

  return (
    <div>
      <div data-testid="user">{user?.email || 'No user'}</div>
      <div data-testid="isAuthenticated">{isAuthenticated ? 'true' : 'false'}</div>
      <div data-testid="isLoading">{isLoading ? 'true' : 'false'}</div>
      <div data-testid="error">{error || 'No error'}</div>
      <div data-testid="hasUserRole">{hasRole(UserRole.USER) ? 'true' : 'false'}</div>
      <div data-testid="hasAdminRole">{hasRole(UserRole.ADMIN) ? 'true' : 'false'}</div>
      
      <button onClick={() => login('test@example.com', 'password')}>
        Login
      </button>
      <button onClick={() => register({
        email: 'test@example.com',
        password: 'password123',
        confirmPassword: 'password123',
        acceptTerms: true
      })}>
        Register
      </button>
      <button onClick={logout}>Logout</button>
      <button onClick={clearError}>Clear Error</button>
    </div>
  );
};

const renderWithAuthProvider = () => {
  return render(
    <AuthProvider>
      <TestComponent />
    </AuthProvider>
  );
};

describe('AuthContext', () => {
  const mockUser = {
    id: '123',
    email: 'test@example.com',
    name: 'Test User',
    role: UserRole.USER,
    isEmailVerified: true,
    createdAt: '2023-01-01T00:00:00Z',
    updatedAt: '2023-01-01T00:00:00Z'
  };

  const mockAuthResponse = {
    user: mockUser,
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
    expiresIn: 3600
  };

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mocks
    mockedAuthService.init.mockImplementation(() => {});
    mockedAuthService.isAuthenticated.mockReturnValue(false);
    mockedAuthService.getUser.mockReturnValue(null);
    mockedAuthService.hasRole.mockReturnValue(false);
  });

  describe('Initialization', () => {
    it('should initialize with unauthenticated state', async () => {
      renderWithAuthProvider();

      await waitFor(() => {
        expect(screen.getByTestId('user')).toHaveTextContent('No user');
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('false');
        expect(screen.getByTestId('isLoading')).toHaveTextContent('false');
        expect(screen.getByTestId('error')).toHaveTextContent('No error');
      });

      expect(mockedAuthService.init).toHaveBeenCalled();
    });

    it('should load existing authenticated user on initialization', async () => {
      mockedAuthService.isAuthenticated.mockReturnValue(true);
      mockedAuthService.getUser.mockReturnValue(mockUser);

      renderWithAuthProvider();

      await waitFor(() => {
        expect(screen.getByTestId('user')).toHaveTextContent('test@example.com');
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('true');
        expect(screen.getByTestId('isLoading')).toHaveTextContent('false');
      });
    });

    it('should fetch user data if authenticated but no stored user', async () => {
      mockedAuthService.isAuthenticated.mockReturnValue(true);
      mockedAuthService.getUser.mockReturnValue(null);
      mockedAuthService.getCurrentUser.mockResolvedValue(mockUser);

      renderWithAuthProvider();

      await waitFor(() => {
        expect(screen.getByTestId('user')).toHaveTextContent('test@example.com');
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('true');
      });

      expect(mockedAuthService.getCurrentUser).toHaveBeenCalled();
    });

    it('should clear tokens if fetching user fails', async () => {
      mockedAuthService.isAuthenticated.mockReturnValue(true);
      mockedAuthService.getUser.mockReturnValue(null);
      mockedAuthService.getCurrentUser.mockRejectedValue(new Error('Fetch failed'));

      renderWithAuthProvider();

      await waitFor(() => {
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('false');
      });

      expect(mockedAuthService.clearTokens).toHaveBeenCalled();
    });
  });

  describe('Login', () => {
    it('should login successfully', async () => {
      mockedAuthService.login.mockResolvedValue(mockAuthResponse);
      const user = userEvent.setup();

      renderWithAuthProvider();

      const loginButton = screen.getByText('Login');
      await user.click(loginButton);

      await waitFor(() => {
        expect(screen.getByTestId('user')).toHaveTextContent('test@example.com');
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('true');
      });

      expect(mockedAuthService.login).toHaveBeenCalledWith('test@example.com', 'password', false);
    });

    it('should handle login errors', async () => {
      mockedAuthService.login.mockRejectedValue(new Error('Invalid credentials'));
      const user = userEvent.setup();

      renderWithAuthProvider();

      const loginButton = screen.getByText('Login');
      await user.click(loginButton);

      await waitFor(() => {
        expect(screen.getByTestId('error')).toHaveTextContent('Invalid credentials');
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('false');
      });
    });

    it('should show loading state during login', async () => {
      let resolveLogin: (value: any) => void;
      const loginPromise = new Promise((resolve) => {
        resolveLogin = resolve;
      });
      mockedAuthService.login.mockReturnValue(loginPromise as any);

      const user = userEvent.setup();
      renderWithAuthProvider();

      const loginButton = screen.getByText('Login');
      await user.click(loginButton);

      // Should show loading state
      expect(screen.getByTestId('isLoading')).toHaveTextContent('true');

      // Complete the login
      act(() => {
        resolveLogin!(mockAuthResponse);
      });

      await waitFor(() => {
        expect(screen.getByTestId('isLoading')).toHaveTextContent('false');
      });
    });
  });

  describe('Registration', () => {
    it('should register successfully', async () => {
      mockedAuthService.register.mockResolvedValue(mockAuthResponse);
      const user = userEvent.setup();

      renderWithAuthProvider();

      const registerButton = screen.getByText('Register');
      await user.click(registerButton);

      await waitFor(() => {
        expect(screen.getByTestId('user')).toHaveTextContent('test@example.com');
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('true');
      });

      expect(mockedAuthService.register).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
        confirmPassword: 'password123',
        acceptTerms: true
      });
    });

    it('should handle registration errors', async () => {
      mockedAuthService.register.mockRejectedValue(new Error('Email already exists'));
      const user = userEvent.setup();

      renderWithAuthProvider();

      const registerButton = screen.getByText('Register');
      await user.click(registerButton);

      await waitFor(() => {
        expect(screen.getByTestId('error')).toHaveTextContent('Email already exists');
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('false');
      });
    });
  });

  describe('Logout', () => {
    it('should logout successfully', async () => {
      // Start with authenticated user
      mockedAuthService.isAuthenticated.mockReturnValue(true);
      mockedAuthService.getUser.mockReturnValue(mockUser);
      mockedAuthService.logout.mockResolvedValue();

      const user = userEvent.setup();
      renderWithAuthProvider();

      // Wait for initial auth state
      await waitFor(() => {
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('true');
      });

      const logoutButton = screen.getByText('Logout');
      await user.click(logoutButton);

      await waitFor(() => {
        expect(screen.getByTestId('user')).toHaveTextContent('No user');
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('false');
      });

      expect(mockedAuthService.logout).toHaveBeenCalled();
    });

    it('should logout even if API call fails', async () => {
      // Start with authenticated user
      mockedAuthService.isAuthenticated.mockReturnValue(true);
      mockedAuthService.getUser.mockReturnValue(mockUser);
      mockedAuthService.logout.mockRejectedValue(new Error('Network error'));

      const user = userEvent.setup();
      renderWithAuthProvider();

      // Wait for initial auth state
      await waitFor(() => {
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('true');
      });

      const logoutButton = screen.getByText('Logout');
      await user.click(logoutButton);

      await waitFor(() => {
        expect(screen.getByTestId('user')).toHaveTextContent('No user');
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('false');
      });
    });
  });

  describe('Error Handling', () => {
    it('should clear errors', async () => {
      mockedAuthService.login.mockRejectedValue(new Error('Test error'));
      const user = userEvent.setup();

      renderWithAuthProvider();

      // Trigger an error
      const loginButton = screen.getByText('Login');
      await user.click(loginButton);

      await waitFor(() => {
        expect(screen.getByTestId('error')).toHaveTextContent('Test error');
      });

      // Clear the error
      const clearErrorButton = screen.getByText('Clear Error');
      await user.click(clearErrorButton);

      expect(screen.getByTestId('error')).toHaveTextContent('No error');
    });
  });

  describe('Role Management', () => {
    it('should check user roles correctly', async () => {
      const adminUser = { ...mockUser, role: UserRole.ADMIN };
      mockedAuthService.isAuthenticated.mockReturnValue(true);
      mockedAuthService.getUser.mockReturnValue(adminUser);
      mockedAuthService.hasRole.mockImplementation((role: UserRole) => {
        const roleHierarchy = {
          [UserRole.USER]: 0,
          [UserRole.PREMIUM]: 1,
          [UserRole.ADMIN]: 2
        };
        return roleHierarchy[UserRole.ADMIN] >= roleHierarchy[role];
      });

      renderWithAuthProvider();

      await waitFor(() => {
        expect(screen.getByTestId('hasUserRole')).toHaveTextContent('true');
        expect(screen.getByTestId('hasAdminRole')).toHaveTextContent('true');
      });
    });
  });
});

// Test hook usage outside provider
describe('useAuth hook', () => {
  it('should throw error when used outside AuthProvider', () => {
    // Suppress console.error for this test
    const originalError = console.error;
    console.error = jest.fn();

    expect(() => {
      render(<TestComponent />);
    }).toThrow('useAuth must be used within an AuthProvider');

    console.error = originalError;
  });
});