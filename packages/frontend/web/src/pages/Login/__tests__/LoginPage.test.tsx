import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { LoginPage } from '../LoginPage';
import '@testing-library/jest-dom';

// Mock the auth components
jest.mock('../../../components/auth', () => ({
  LoadingSpinner: ({ size }: { size: string }) => (
    <div data-testid="loading-spinner" data-size={size}>Loading...</div>
  ),
  ErrorMessage: ({ error, onClose }: { error: string; onClose: () => void }) => (
    <div data-testid="error-message">
      {error}
      <button onClick={onClose} data-testid="error-close">Close</button>
    </div>
  ),
  SuccessMessage: ({ message, onClose }: { message: string; onClose: () => void }) => (
    <div data-testid="success-message">
      {message}
      <button onClick={onClose} data-testid="success-close">Close</button>
    </div>
  ),
}));

// Mock navigation
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
  useLocation: () => ({ state: null }),
}));

const renderWithRouter = (component: React.ReactElement) => {
  return render(
    <BrowserRouter>
      {component}
    </BrowserRouter>
  );
};

describe('LoginPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders login page with all components', () => {
    renderWithRouter(<LoginPage />);
    
    expect(screen.getByTestId('login-page')).toBeInTheDocument();
    expect(screen.getByTestId('login-card')).toBeInTheDocument();
    expect(screen.getByText('Sign In')).toBeInTheDocument();
    expect(screen.getByText('Welcome back to Universal Stamps Protocol')).toBeInTheDocument();
    expect(screen.getByTestId('email-input')).toBeInTheDocument();
    expect(screen.getByTestId('password-input')).toBeInTheDocument();
    expect(screen.getByTestId('login-submit-btn')).toBeInTheDocument();
  });

  test('displays error message when login fails', async () => {
    renderWithRouter(<LoginPage />);
    
    const emailInput = screen.getByTestId('email-input').querySelector('input')!;
    const passwordInput = screen.getByTestId('password-input').querySelector('input')!;
    const submitBtn = screen.getByTestId('login-submit-btn');
    
    fireEvent.change(emailInput, { target: { value: 'wrong@email.com' } });
    fireEvent.change(passwordInput, { target: { value: 'wrongpassword' } });
    fireEvent.click(submitBtn);
    
    await waitFor(() => {
      expect(screen.getByTestId('error-message')).toBeInTheDocument();
      expect(screen.getByText('Invalid email or password')).toBeInTheDocument();
    });
  });

  test('successful login with valid credentials', async () => {
    const mockOnSuccess = jest.fn();
    renderWithRouter(<LoginPage onSuccess={mockOnSuccess} />);
    
    const emailInput = screen.getByTestId('email-input').querySelector('input')!;
    const passwordInput = screen.getByTestId('password-input').querySelector('input')!;
    const submitBtn = screen.getByTestId('login-submit-btn');
    
    fireEvent.change(emailInput, { target: { value: 'admin@test.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(submitBtn);
    
    // Check loading state
    await waitFor(() => {
      expect(screen.getByTestId('loading-overlay')).toBeInTheDocument();
    });
    
    // Check success
    await waitFor(() => {
      expect(mockOnSuccess).toHaveBeenCalledWith({
        id: '1',
        email: 'admin@test.com',
        name: 'Test User',
        role: 'admin'
      });
    }, { timeout: 3000 });
  });

  test('social login buttons work correctly', async () => {
    const mockOnSuccess = jest.fn();
    renderWithRouter(<LoginPage onSuccess={mockOnSuccess} />);
    
    const googleBtn = screen.getByTestId('social-login-google');
    fireEvent.click(googleBtn);
    
    await waitFor(() => {
      expect(screen.getByTestId('loading-overlay')).toBeInTheDocument();
    });
    
    await waitFor(() => {
      expect(mockOnSuccess).toHaveBeenCalledWith({
        id: 'google_user',
        email: 'user@google.com',
        name: 'Google User',
        provider: 'google'
      });
    }, { timeout: 3000 });
  });

  test('shows enterprise SSO when enterprise email is entered', async () => {
    renderWithRouter(<LoginPage />);
    
    const emailInput = screen.getByTestId('email-input').querySelector('input')!;
    
    fireEvent.change(emailInput, { target: { value: 'user@company.com' } });
    fireEvent.blur(emailInput);
    
    await waitFor(() => {
      expect(screen.getByText('Enterprise Login')).toBeInTheDocument();
    });
  });

  test('handles message dismissal', () => {
    renderWithRouter(<LoginPage />);
    
    const emailInput = screen.getByTestId('email-input').querySelector('input')!;
    const passwordInput = screen.getByTestId('password-input').querySelector('input')!;
    const submitBtn = screen.getByTestId('login-submit-btn');
    
    // Trigger an error
    fireEvent.change(emailInput, { target: { value: 'wrong@email.com' } });
    fireEvent.change(passwordInput, { target: { value: 'wrongpassword' } });
    fireEvent.click(submitBtn);
    
    waitFor(() => {
      const closeBtn = screen.getByTestId('error-close');
      fireEvent.click(closeBtn);
      
      expect(screen.queryByTestId('error-message')).not.toBeInTheDocument();
    });
  });

  test('displays success message from location state', () => {
    const mockLocation = {
      state: {
        message: 'Password reset successful!'
      }
    };
    
    jest.mocked(require('react-router-dom').useLocation).mockReturnValue(mockLocation);
    
    renderWithRouter(<LoginPage />);
    
    expect(screen.getByTestId('success-message')).toBeInTheDocument();
    expect(screen.getByText('Password reset successful!')).toBeInTheDocument();
  });

  test('renders register link', () => {
    renderWithRouter(<LoginPage />);
    
    const registerLink = screen.getByTestId('register-link');
    expect(registerLink).toBeInTheDocument();
    expect(registerLink).toHaveAttribute('href', '/auth/register');
  });

  test('renders help link', () => {
    renderWithRouter(<LoginPage />);
    
    const helpLink = screen.getByTestId('help-link');
    expect(helpLink).toBeInTheDocument();
    expect(helpLink).toHaveAttribute('href', '/help');
  });

  test('form validation works correctly', async () => {
    renderWithRouter(<LoginPage />);
    
    const submitBtn = screen.getByTestId('login-submit-btn');
    fireEvent.click(submitBtn);
    
    // Form should not submit without valid inputs
    expect(screen.queryByTestId('loading-overlay')).not.toBeInTheDocument();
  });

  test('disables form during loading', async () => {
    renderWithRouter(<LoginPage />);
    
    const emailInput = screen.getByTestId('email-input').querySelector('input')!;
    const passwordInput = screen.getByTestId('password-input').querySelector('input')!;
    const submitBtn = screen.getByTestId('login-submit-btn');
    
    fireEvent.change(emailInput, { target: { value: 'admin@test.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(submitBtn);
    
    await waitFor(() => {
      expect(emailInput).toBeDisabled();
      expect(passwordInput).toBeDisabled();
      expect(submitBtn).toBeDisabled();
    });
  });

  test('accessibility attributes are present', () => {
    renderWithRouter(<LoginPage />);
    
    expect(screen.getByTestId('login-page')).toBeInTheDocument();
    
    // Check for proper ARIA labels and roles
    const form = screen.getByTestId('login-form');
    expect(form).toHaveAttribute('novalidate');
    
    const emailInput = screen.getByTestId('email-input').querySelector('input')!;
    expect(emailInput).toHaveAttribute('type', 'email');
    expect(emailInput).toHaveAttribute('autoComplete', 'email');
    
    const passwordInput = screen.getByTestId('password-input').querySelector('input')!;
    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(passwordInput).toHaveAttribute('autoComplete', 'current-password');
  });

  test('custom className is applied', () => {
    renderWithRouter(<LoginPage className="custom-login" />);
    
    const loginPage = screen.getByTestId('login-page');
    expect(loginPage).toHaveClass('login-page', 'custom-login');
  });
});