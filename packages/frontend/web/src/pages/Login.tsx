import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { WalletProvider } from '../services/auth.service';
import {
  LoadingSpinner,
  ErrorMessage,
  SuccessMessage,
  SocialLoginButtons,
  WalletLoginButtons
} from '../components/auth';
import './Login.css';

interface LoginPageProps {
  onSuccess?: (user: any) => void;
}

interface LocationState {
  from?: {
    pathname: string;
  };
  message?: string;
}

export const Login: React.FC<LoginPageProps> = ({ onSuccess }) => {
  const { login, loginWithWallet, loginWithSocial, user, isLoading, error, clearError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Form state
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: false
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Get redirect path and success message from location state
  const state = location.state as LocationState;
  const from = state?.from?.pathname || '/dashboard';
  const locationMessage = state?.message;

  // Clear errors when component mounts or form data changes
  useEffect(() => {
    clearError();
    setValidationErrors({});
  }, [formData, clearError]);

  // Show success message from location state
  useEffect(() => {
    if (locationMessage) {
      setSuccessMessage(locationMessage);
    }
  }, [locationMessage]);

  // Redirect if already authenticated
  useEffect(() => {
    if (user && !isLoading) {
      if (onSuccess) {
        onSuccess(user);
      }
      navigate(from, { replace: true });
    }
  }, [user, isLoading, navigate, from, onSuccess]);

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formData.email) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = 'Please enter a valid email address';
    }

    if (!formData.password) {
      errors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      errors.password = 'Password must be at least 6 characters';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm() || isSubmitting) {
      return;
    }

    try {
      setIsSubmitting(true);
      setSuccessMessage(null);
      
      await login('email', {
        email: formData.email,
        password: formData.password,
        rememberMe: formData.rememberMe
      });
      
      // Success handling is done in useEffect when user state updates
    } catch (err) {
      // Error handling is done by AuthContext
      console.error('Login failed:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSocialLogin = (provider: 'google' | 'github') => {
    setSuccessMessage(null);
    loginWithSocial(provider);
  };

  const handleWalletLogin = async (provider: WalletProvider) => {
    try {
      setIsSubmitting(true);
      setSuccessMessage(null);
      
      await loginWithWallet(provider);
      
      // Success handling is done in useEffect when user state updates
    } catch (err) {
      // Error handling is done by AuthContext
      console.error('Wallet login failed:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isDisabled = isLoading || isSubmitting;

  return (
    <div className="login-page">
      <div className="login-container">
        <div className="login-header">
          <h1>Sign In</h1>
          <p>Welcome back to Universal Stamps Protocol</p>
        </div>

        {successMessage && (
          <SuccessMessage 
            message={successMessage}
            onClose={() => setSuccessMessage(null)}
          />
        )}

        {error && (
          <ErrorMessage 
            error={error}
            onClose={clearError}
          />
        )}

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="email" className="form-label">
              Email Address
            </label>
            <input
              type="email"
              id="email"
              name="email"
              className={`form-input ${validationErrors.email ? 'form-input--error' : ''}`}
              value={formData.email}
              onChange={handleInputChange}
              disabled={isDisabled}
              autoComplete="email"
              aria-describedby={validationErrors.email ? 'email-error' : undefined}
            />
            {validationErrors.email && (
              <span id="email-error" className="form-error">
                {validationErrors.email}
              </span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="password" className="form-label">
              Password
            </label>
            <input
              type="password"
              id="password"
              name="password"
              className={`form-input ${validationErrors.password ? 'form-input--error' : ''}`}
              value={formData.password}
              onChange={handleInputChange}
              disabled={isDisabled}
              autoComplete="current-password"
              aria-describedby={validationErrors.password ? 'password-error' : undefined}
            />
            {validationErrors.password && (
              <span id="password-error" className="form-error">
                {validationErrors.password}
              </span>
            )}
          </div>

          <div className="form-group form-group--checkbox">
            <label className="checkbox-label">
              <input
                type="checkbox"
                name="rememberMe"
                checked={formData.rememberMe}
                onChange={handleInputChange}
                disabled={isDisabled}
              />
              <span className="checkbox-text">Remember me</span>
            </label>
            <Link 
              to="/auth/password-reset" 
              className="forgot-password-link"
            >
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            className="submit-button"
            disabled={isDisabled}
          >
            {isSubmitting ? (
              <>
                <LoadingSpinner size="small" />
                Signing in...
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        <SocialLoginButtons 
          onSuccess={handleSocialLogin}
          disabled={isDisabled}
        />

        <WalletLoginButtons 
          onSuccess={handleWalletLogin}
          disabled={isDisabled}
        />

        <div className="login-footer">
          <p>
            Don't have an account?{' '}
            <Link to="/auth/register" className="register-link">
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;