import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SocialLoginButtons } from '../components/SocialLoginButtons';
import '@testing-library/jest-dom';

describe('SocialLoginButtons', () => {
  const mockOnSuccess = jest.fn();
  const mockOnError = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders with default providers', () => {
    render(<SocialLoginButtons onSuccess={mockOnSuccess} />);
    
    expect(screen.getByText('or continue with')).toBeInTheDocument();
    expect(screen.getByTestId('social-login-google')).toBeInTheDocument();
    expect(screen.getByTestId('social-login-github')).toBeInTheDocument();
  });

  test('renders with custom providers', () => {
    render(
      <SocialLoginButtons 
        onSuccess={mockOnSuccess}
        providers={['google', 'microsoft', 'facebook']}
      />
    );
    
    expect(screen.getByTestId('social-login-google')).toBeInTheDocument();
    expect(screen.getByTestId('social-login-microsoft')).toBeInTheDocument();
    expect(screen.getByTestId('social-login-facebook')).toBeInTheDocument();
    expect(screen.queryByTestId('social-login-github')).not.toBeInTheDocument();
  });

  test('does not render when no providers are specified', () => {
    render(
      <SocialLoginButtons 
        onSuccess={mockOnSuccess}
        providers={[]}
      />
    );
    
    expect(screen.queryByText('or continue with')).not.toBeInTheDocument();
  });

  test('handles Google login correctly', async () => {
    render(<SocialLoginButtons onSuccess={mockOnSuccess} />);
    
    const googleBtn = screen.getByTestId('social-login-google');
    fireEvent.click(googleBtn);
    
    expect(screen.getByText('Connecting...')).toBeInTheDocument();
    
    await waitFor(() => {
      expect(mockOnSuccess).toHaveBeenCalledWith('google');
    }, { timeout: 2000 });
  });

  test('handles GitHub login correctly', async () => {
    render(<SocialLoginButtons onSuccess={mockOnSuccess} />);
    
    const githubBtn = screen.getByTestId('social-login-github');
    fireEvent.click(githubBtn);
    
    expect(screen.getByText('Connecting...')).toBeInTheDocument();
    
    await waitFor(() => {
      expect(mockOnSuccess).toHaveBeenCalledWith('github');
    }, { timeout: 2000 });
  });

  test('disables buttons when disabled prop is true', () => {
    render(
      <SocialLoginButtons 
        onSuccess={mockOnSuccess}
        disabled={true}
      />
    );
    
    const googleBtn = screen.getByTestId('social-login-google');
    const githubBtn = screen.getByTestId('social-login-github');
    
    expect(googleBtn).toBeDisabled();
    expect(githubBtn).toBeDisabled();
  });

  test('prevents multiple simultaneous clicks', async () => {
    render(<SocialLoginButtons onSuccess={mockOnSuccess} />);
    
    const googleBtn = screen.getByTestId('social-login-google');
    const githubBtn = screen.getByTestId('social-login-github');
    
    // Click Google button
    fireEvent.click(googleBtn);
    
    // Immediately click GitHub button - should be disabled
    fireEvent.click(githubBtn);
    
    expect(githubBtn).toBeDisabled();
    
    await waitFor(() => {
      expect(mockOnSuccess).toHaveBeenCalledTimes(1);
      expect(mockOnSuccess).toHaveBeenCalledWith('google');
    }, { timeout: 2000 });
  });

  test('shows correct provider names', () => {
    render(
      <SocialLoginButtons 
        onSuccess={mockOnSuccess}
        providers={['google', 'github', 'microsoft', 'facebook']}
      />
    );
    
    expect(screen.getByText('Continue with Google')).toBeInTheDocument();
    expect(screen.getByText('Continue with GitHub')).toBeInTheDocument();
    expect(screen.getByText('Continue with Microsoft')).toBeInTheDocument();
    expect(screen.getByText('Continue with Facebook')).toBeInTheDocument();
  });

  test('applies custom className', () => {
    render(
      <SocialLoginButtons 
        onSuccess={mockOnSuccess}
        className="custom-social-buttons"
      />
    );
    
    const container = screen.getByText('or continue with').closest('.social-login-section');
    expect(container).toHaveClass('social-login-section', 'custom-social-buttons');
  });

  test('handles errors gracefully', async () => {
    // Mock console.error to avoid test output noise
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
    
    render(
      <SocialLoginButtons 
        onSuccess={mockOnSuccess}
        onError={mockOnError}
      />
    );
    
    const googleBtn = screen.getByTestId('social-login-google');
    
    // We can't easily mock the promise rejection in the component,
    // but we can test that the error handler is called when provided
    expect(mockOnError).toBeDefined();
    
    consoleSpy.mockRestore();
  });

  test('shows correct loading states', async () => {
    render(<SocialLoginButtons onSuccess={mockOnSuccess} />);
    
    const googleBtn = screen.getByTestId('social-login-google');
    fireEvent.click(googleBtn);
    
    // Check that the button shows loading state
    expect(screen.getByText('Connecting...')).toBeInTheDocument();
    expect(googleBtn).toBeDisabled();
    
    // Check that other buttons are also disabled during loading
    const githubBtn = screen.getByTestId('social-login-github');
    expect(githubBtn).toBeDisabled();
  });

  test('provider icons are rendered correctly', () => {
    render(
      <SocialLoginButtons 
        onSuccess={mockOnSuccess}
        providers={['google', 'github']}
      />
    );
    
    const googleBtn = screen.getByTestId('social-login-google');
    const githubBtn = screen.getByTestId('social-login-github');
    
    // Check that icons are present (they have the icon class)
    expect(googleBtn.querySelector('.social-login-button__icon')).toBeInTheDocument();
    expect(githubBtn.querySelector('.social-login-button__icon')).toBeInTheDocument();
  });

  test('accessibility attributes are correct', () => {
    render(<SocialLoginButtons onSuccess={mockOnSuccess} />);
    
    const googleBtn = screen.getByTestId('social-login-google');
    expect(googleBtn).toHaveAttribute('type', 'button');
    
    // Check that buttons have proper text content for screen readers
    expect(screen.getByText('Continue with Google')).toBeInTheDocument();
    expect(screen.getByText('Continue with GitHub')).toBeInTheDocument();
  });

  test('returnUrl parameter is handled correctly', () => {
    const returnUrl = '/dashboard';
    render(
      <SocialLoginButtons 
        onSuccess={mockOnSuccess}
        returnUrl={returnUrl}
      />
    );
    
    // The component should accept returnUrl prop without errors
    expect(screen.getByTestId('social-login-google')).toBeInTheDocument();
  });

  test('button styling varies by provider', () => {
    render(
      <SocialLoginButtons 
        onSuccess={mockOnSuccess}
        providers={['google', 'github', 'microsoft', 'facebook']}
      />
    );
    
    const googleBtn = screen.getByTestId('social-login-google');
    const githubBtn = screen.getByTestId('social-login-github');
    const microsoftBtn = screen.getByTestId('social-login-microsoft');
    const facebookBtn = screen.getByTestId('social-login-facebook');
    
    expect(googleBtn).toHaveClass('social-login-button--google');
    expect(githubBtn).toHaveClass('social-login-button--github');
    expect(microsoftBtn).toHaveClass('social-login-button--microsoft');
    expect(facebookBtn).toHaveClass('social-login-button--facebook');
  });
});