import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Login from '../Login';
import { useAuth } from '../../contexts/AuthContext';

// Mock the useAuth hook
jest.mock('../../contexts/AuthContext');
const mockedUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;

// Mock react-router-dom
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
  useLocation: () => ({ 
    state: null,
    pathname: '/auth/login'
  })
}));

const renderLogin = (props: any = {}) => {
  return render(
    <MemoryRouter>
      <Login {...props} />
    </MemoryRouter>
  );
};

describe('Login Component', () => {
  const mockAuthMethods = {
    user: null,
    isAuthenticated: false,
    isLoading: false,
    error: null,
    login: jest.fn(),
    loginWithWallet: jest.fn(),
    loginWithSocial: jest.fn(),
    register: jest.fn(),
    logout: jest.fn(),
    refreshToken: jest.fn(),
    clearError: jest.fn(),
    updateProfile: jest.fn(),
    changePassword: jest.fn(),
    hasRole: jest.fn()
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockNavigate.mockClear();
    mockedUseAuth.mockReturnValue(mockAuthMethods);
  });

  describe('Rendering', () => {
    it('should render login form with all elements', () => {
      renderLogin();

      expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();
      expect(screen.getByText('Welcome back to Universal Stamps Protocol')).toBeInTheDocument();
      
      expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/remember me/i)).toBeInTheDocument();
      
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
      expect(screen.getByText(/forgot password/i)).toBeInTheDocument();
      expect(screen.getByText(/don't have an account/i)).toBeInTheDocument();
    });

    it('should render social login buttons', () => {
      renderLogin();

      expect(screen.getByText(/or continue with/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/continue with google/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/continue with github/i)).toBeInTheDocument();
    });

    it('should render wallet login section', () => {
      renderLogin();

      expect(screen.getByText(/or connect wallet/i)).toBeInTheDocument();
    });
  });

  describe('Form Validation', () => {
    it('should show validation error for empty email', async () => {
      const user = userEvent.setup();
      renderLogin();

      const submitButton = screen.getByRole('button', { name: /sign in/i });
      await user.click(submitButton);

      expect(screen.getByText('Email is required')).toBeInTheDocument();
    });

    it('should show validation error for invalid email format', async () => {
      const user = userEvent.setup();
      renderLogin();

      const emailInput = screen.getByLabelText(/email address/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'invalid-email');
      await user.click(submitButton);

      expect(screen.getByText('Please enter a valid email address')).toBeInTheDocument();
    });

    it('should show validation error for empty password', async () => {
      const user = userEvent.setup();
      renderLogin();

      const emailInput = screen.getByLabelText(/email address/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'test@example.com');
      await user.click(submitButton);

      expect(screen.getByText('Password is required')).toBeInTheDocument();
    });

    it('should show validation error for short password', async () => {
      const user = userEvent.setup();
      renderLogin();

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, '123');
      await user.click(submitButton);

      expect(screen.getByText('Password must be at least 6 characters')).toBeInTheDocument();
    });

    it('should clear validation errors when user starts typing', async () => {
      const user = userEvent.setup();
      renderLogin();

      const emailInput = screen.getByLabelText(/email address/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      // Trigger validation error
      await user.click(submitButton);
      expect(screen.getByText('Email is required')).toBeInTheDocument();

      // Start typing to clear error
      await user.type(emailInput, 't');
      expect(screen.queryByText('Email is required')).not.toBeInTheDocument();
    });
  });

  describe('Form Submission', () => {
    it('should submit form with correct data', async () => {
      const user = userEvent.setup();
      renderLogin();

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const rememberMeCheckbox = screen.getByLabelText(/remember me/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(rememberMeCheckbox);
      await user.click(submitButton);

      expect(mockAuthMethods.login).toHaveBeenCalledWith('test@example.com', 'password123', true);
    });

    it('should show loading state during submission', async () => {
      const user = userEvent.setup();
      
      // Mock login to return a pending promise
      const loginPromise = new Promise(() => {}); // Never resolves
      mockAuthMethods.login.mockReturnValue(loginPromise as any);
      
      renderLogin();

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton);

      expect(screen.getByText('Signing in...')).toBeInTheDocument();
      expect(submitButton).toBeDisabled();
    });

    it('should disable form during loading state from auth context', () => {
      mockedUseAuth.mockReturnValue({
        ...mockAuthMethods,
        isLoading: true
      });

      renderLogin();

      expect(screen.getByLabelText(/email address/i)).toBeDisabled();
      expect(screen.getByLabelText(/password/i)).toBeDisabled();
      expect(screen.getByRole('button', { name: /sign in/i })).toBeDisabled();
    });
  });

  describe('Error Handling', () => {
    it('should display auth context errors', () => {
      mockedUseAuth.mockReturnValue({
        ...mockAuthMethods,
        error: 'Invalid credentials'
      });

      renderLogin();

      expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
    });

    it('should clear errors when clearError is called', async () => {
      const user = userEvent.setup();
      
      mockedUseAuth.mockReturnValue({
        ...mockAuthMethods,
        error: 'Test error'
      });

      renderLogin();

      const closeButton = screen.getByLabelText(/close error message/i);
      await user.click(closeButton);

      expect(mockAuthMethods.clearError).toHaveBeenCalled();
    });
  });

  describe('Social Login', () => {
    it('should call loginWithSocial when social button is clicked', async () => {
      const user = userEvent.setup();
      renderLogin();

      const googleButton = screen.getByLabelText(/continue with google/i);
      await user.click(googleButton);

      expect(mockAuthMethods.loginWithSocial).toHaveBeenCalledWith('google');
    });
  });

  describe('Success Message', () => {
    it('should display success message from location state', () => {
      // Mock useLocation to return success message
      jest.doMock('react-router-dom', () => ({
        ...jest.requireActual('react-router-dom'),
        useLocation: () => ({ 
          state: { message: 'Password reset successful!' },
          pathname: '/auth/login'
        })
      }));

      // Re-render with new location mock
      const { unmount } = renderLogin();
      unmount();
      
      const Login = require('../Login').default;
      render(
        <MemoryRouter>
          <Login />
        </MemoryRouter>
      );

      expect(screen.getByText('Password reset successful!')).toBeInTheDocument();
    });
  });

  describe('Navigation', () => {
    it('should redirect authenticated users', () => {
      mockedUseAuth.mockReturnValue({
        ...mockAuthMethods,
        user: { 
          id: '123', 
          email: 'test@example.com', 
          name: 'Test', 
          role: 'user' as any, 
          isEmailVerified: true,
          createdAt: '2023-01-01',
          updatedAt: '2023-01-01'
        },
        isAuthenticated: true
      });

      renderLogin();

      expect(mockNavigate).toHaveBeenCalledWith('/dashboard', { replace: true });
    });

    it('should have correct navigation links', () => {
      renderLogin();

      expect(screen.getByRole('link', { name: /forgot password/i })).toHaveAttribute('href', '/auth/password-reset');
      expect(screen.getByRole('link', { name: /create one/i })).toHaveAttribute('href', '/auth/register');
    });
  });

  describe('Accessibility', () => {
    it('should have proper form labels and associations', () => {
      renderLogin();

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);
      
      expect(emailInput).toHaveAttribute('type', 'email');
      expect(emailInput).toHaveAttribute('autoComplete', 'email');
      expect(passwordInput).toHaveAttribute('type', 'password');
      expect(passwordInput).toHaveAttribute('autoComplete', 'current-password');
    });

    it('should have proper error message associations', async () => {
      const user = userEvent.setup();
      renderLogin();

      const submitButton = screen.getByRole('button', { name: /sign in/i });
      await user.click(submitButton);

      const emailInput = screen.getByLabelText(/email address/i);
      const errorMessage = screen.getByText('Email is required');
      
      expect(emailInput).toHaveAttribute('aria-describedby');
      expect(errorMessage).toHaveAttribute('id', 'email-error');
    });

    it('should have proper form validation attributes', () => {
      renderLogin();

      const form = screen.getByRole('form', { hidden: true });
      expect(form).toHaveAttribute('noValidate');
    });
  });
});