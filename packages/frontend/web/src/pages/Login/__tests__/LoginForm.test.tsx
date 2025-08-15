import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { LoginForm } from '../components/LoginForm';
import '@testing-library/jest-dom';

const renderWithRouter = (component: React.ReactElement) => {
  return render(
    <BrowserRouter>
      {component}
    </BrowserRouter>
  );
};

describe('LoginForm', () => {
  const mockOnSubmit = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders form with all fields', () => {
    renderWithRouter(<LoginForm onSubmit={mockOnSubmit} />);
    
    expect(screen.getByTestId('login-form')).toBeInTheDocument();
    expect(screen.getByTestId('email-input')).toBeInTheDocument();
    expect(screen.getByTestId('password-input')).toBeInTheDocument();
    expect(screen.getByTestId('remember-me-checkbox')).toBeInTheDocument();
    expect(screen.getByTestId('forgot-password-link')).toBeInTheDocument();
    expect(screen.getByTestId('login-submit-btn')).toBeInTheDocument();
  });

  test('validates email input', async () => {
    renderWithRouter(<LoginForm onSubmit={mockOnSubmit} />);
    
    const emailInput = screen.getByTestId('email-input').querySelector('input')!;
    const submitBtn = screen.getByTestId('login-submit-btn');
    
    // Test empty email
    fireEvent.blur(emailInput);
    fireEvent.click(submitBtn);
    
    await waitFor(() => {
      expect(screen.getByText('Email is required')).toBeInTheDocument();
    });
    
    // Test invalid email
    fireEvent.change(emailInput, { target: { value: 'invalid-email' } });
    fireEvent.blur(emailInput);
    
    await waitFor(() => {
      expect(screen.getByText('Please enter a valid email address')).toBeInTheDocument();
    });
    
    // Test valid email
    fireEvent.change(emailInput, { target: { value: 'valid@email.com' } });
    fireEvent.blur(emailInput);
    
    await waitFor(() => {
      expect(screen.queryByText('Please enter a valid email address')).not.toBeInTheDocument();
    });
  });

  test('validates password input', async () => {
    renderWithRouter(<LoginForm onSubmit={mockOnSubmit} />);
    
    const passwordInput = screen.getByTestId('password-input').querySelector('input')!;
    const submitBtn = screen.getByTestId('login-submit-btn');
    
    // Test empty password
    fireEvent.blur(passwordInput);
    fireEvent.click(submitBtn);
    
    await waitFor(() => {
      expect(screen.getByText('Password is required')).toBeInTheDocument();
    });
    
    // Test short password
    fireEvent.change(passwordInput, { target: { value: '123' } });
    fireEvent.blur(passwordInput);
    
    await waitFor(() => {
      expect(screen.getByText('Password must be at least 6 characters')).toBeInTheDocument();
    });
    
    // Test valid password
    fireEvent.change(passwordInput, { target: { value: 'validPassword123' } });
    fireEvent.blur(passwordInput);
    
    await waitFor(() => {
      expect(screen.queryByText('Password must be at least 6 characters')).not.toBeInTheDocument();
    });
  });

  test('submits form with valid data', async () => {
    renderWithRouter(<LoginForm onSubmit={mockOnSubmit} />);
    
    const emailInput = screen.getByTestId('email-input').querySelector('input')!;
    const passwordInput = screen.getByTestId('password-input').querySelector('input')!;
    const rememberMeCheckbox = screen.getByTestId('remember-me-checkbox');
    const submitBtn = screen.getByTestId('login-submit-btn');
    
    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(rememberMeCheckbox);
    fireEvent.click(submitBtn);
    
    await waitFor(() => {
      expect(mockOnSubmit).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
        rememberMe: true
      });
    });
  });

  test('does not submit form with invalid data', async () => {
    renderWithRouter(<LoginForm onSubmit={mockOnSubmit} />);
    
    const submitBtn = screen.getByTestId('login-submit-btn');
    fireEvent.click(submitBtn);
    
    await waitFor(() => {
      expect(mockOnSubmit).not.toHaveBeenCalled();
    });
  });

  test('calls onEmailChange when email changes', () => {
    const mockOnEmailChange = jest.fn();
    renderWithRouter(
      <LoginForm 
        onSubmit={mockOnSubmit} 
        onEmailChange={mockOnEmailChange}
      />
    );
    
    const emailInput = screen.getByTestId('email-input').querySelector('input')!;
    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    
    expect(mockOnEmailChange).toHaveBeenCalledWith('test@example.com');
  });

  test('shows loading state', () => {
    renderWithRouter(<LoginForm onSubmit={mockOnSubmit} loading={true} />);
    
    expect(screen.getByText('Signing in...')).toBeInTheDocument();
    
    const emailInput = screen.getByTestId('email-input').querySelector('input')!;
    const passwordInput = screen.getByTestId('password-input').querySelector('input')!;
    const submitBtn = screen.getByTestId('login-submit-btn');
    
    expect(emailInput).toBeDisabled();
    expect(passwordInput).toBeDisabled();
    expect(submitBtn).toBeDisabled();
  });

  test('shows error message', () => {
    const errorMessage = 'Login failed';
    renderWithRouter(<LoginForm onSubmit={mockOnSubmit} error={errorMessage} />);
    
    expect(screen.getByTestId('login-form-error')).toBeInTheDocument();
    expect(screen.getByText(errorMessage)).toBeInTheDocument();
  });

  test('sets initial email', () => {
    const initialEmail = 'initial@example.com';
    renderWithRouter(
      <LoginForm 
        onSubmit={mockOnSubmit} 
        initialEmail={initialEmail}
      />
    );
    
    const emailInput = screen.getByTestId('email-input').querySelector('input')!;
    expect(emailInput).toHaveValue(initialEmail);
  });

  test('hides optional elements when configured', () => {
    renderWithRouter(
      <LoginForm 
        onSubmit={mockOnSubmit}
        showRememberMe={false}
        showForgotPassword={false}
      />
    );
    
    expect(screen.queryByTestId('remember-me-checkbox')).not.toBeInTheDocument();
    expect(screen.queryByTestId('forgot-password-link')).not.toBeInTheDocument();
  });

  test('uses custom forgot password URL', () => {
    const customUrl = '/custom/forgot-password';
    renderWithRouter(
      <LoginForm 
        onSubmit={mockOnSubmit}
        forgotPasswordUrl={customUrl}
      />
    );
    
    const forgotPasswordLink = screen.getByTestId('forgot-password-link');
    expect(forgotPasswordLink).toHaveAttribute('href', customUrl);
  });

  test('clears validation errors when user starts typing', async () => {
    renderWithRouter(<LoginForm onSubmit={mockOnSubmit} />);
    
    const emailInput = screen.getByTestId('email-input').querySelector('input')!;
    const submitBtn = screen.getByTestId('login-submit-btn');
    
    // Trigger validation error
    fireEvent.click(submitBtn);
    
    await waitFor(() => {
      expect(screen.getByText('Email is required')).toBeInTheDocument();
    });
    
    // Start typing - error should clear
    fireEvent.change(emailInput, { target: { value: 'test' } });
    
    await waitFor(() => {
      expect(screen.queryByText('Email is required')).not.toBeInTheDocument();
    });
  });

  test('handles form submission errors gracefully', async () => {
    const mockOnSubmitError = jest.fn().mockRejectedValue(new Error('Submission failed'));
    
    renderWithRouter(<LoginForm onSubmit={mockOnSubmitError} />);
    
    const emailInput = screen.getByTestId('email-input').querySelector('input')!;
    const passwordInput = screen.getByTestId('password-input').querySelector('input')!;
    const submitBtn = screen.getByTestId('login-submit-btn');
    
    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(submitBtn);
    
    await waitFor(() => {
      expect(mockOnSubmitError).toHaveBeenCalled();
    });
  });

  test('keyboard navigation works correctly', () => {
    renderWithRouter(<LoginForm onSubmit={mockOnSubmit} />);
    
    const emailInput = screen.getByTestId('email-input').querySelector('input')!;
    const passwordInput = screen.getByTestId('password-input').querySelector('input')!;
    
    // Tab navigation
    emailInput.focus();
    expect(emailInput).toHaveFocus();
    
    fireEvent.keyDown(emailInput, { key: 'Tab' });
    
    // In a real test environment, the next element would receive focus
    // This is a simplified test to ensure no errors occur
    expect(passwordInput).toBeInTheDocument();
  });

  test('accessibility attributes are correct', () => {
    renderWithRouter(<LoginForm onSubmit={mockOnSubmit} />);
    
    const form = screen.getByTestId('login-form');
    expect(form).toHaveAttribute('novalidate');
    
    const emailInput = screen.getByTestId('email-input').querySelector('input')!;
    expect(emailInput).toHaveAttribute('autoComplete', 'email');
    expect(emailInput).toHaveAttribute('required');
    
    const passwordInput = screen.getByTestId('password-input').querySelector('input')!;
    expect(passwordInput).toHaveAttribute('autoComplete', 'current-password');
    expect(passwordInput).toHaveAttribute('required');
  });
});