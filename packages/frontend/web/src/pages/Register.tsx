import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { WalletProvider, RegisterData } from '../services/auth.service';
import {
  LoadingSpinner,
  ErrorMessage,
  SuccessMessage,
  PasswordStrengthIndicator,
  SocialLoginButtons,
  WalletLoginButtons
} from '../components/auth';
import './Register.css';

interface RegisterPageProps {
  onSuccess?: (user: any) => void;
}

export const Register: React.FC<RegisterPageProps> = ({ onSuccess }) => {
  const { register, loginWithWallet, loginWithSocial, user, isLoading, error, clearError } = useAuth();
  const navigate = useNavigate();

  // Form state
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    name: '',
    acceptTerms: false
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Clear errors when component mounts or form data changes
  useEffect(() => {
    clearError();
    setValidationErrors({});
  }, [formData, clearError]);

  // Redirect if already authenticated
  useEffect(() => {
    if (user && !isLoading) {
      if (onSuccess) {
        onSuccess(user);
      }
      navigate('/dashboard', { replace: true });
    }
  }, [user, isLoading, navigate, onSuccess]);

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    // Email validation
    if (!formData.email) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = 'Please enter a valid email address';
    }

    // Password validation
    if (!formData.password) {
      errors.password = 'Password is required';
    } else if (formData.password.length < 8) {
      errors.password = 'Password must be at least 8 characters';
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(formData.password)) {
      errors.password = 'Password must contain uppercase, lowercase, and numbers';
    }

    // Confirm password validation
    if (!formData.confirmPassword) {
      errors.confirmPassword = 'Please confirm your password';
    } else if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }

    // Terms acceptance validation
    if (!formData.acceptTerms) {
      errors.acceptTerms = 'You must accept the terms of service';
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
      
      const registerData: RegisterData = {
        email: formData.email,
        password: formData.password,
        confirmPassword: formData.confirmPassword,
        name: formData.name || undefined,
        acceptTerms: formData.acceptTerms
      };

      await register(registerData);
      
      // Show success message and redirect
      setSuccessMessage('Registration successful! Welcome to USP.');
      
      // The useEffect will handle the redirect when user state updates
    } catch (err) {
      // Error handling is done by AuthContext
      console.error('Registration failed:', err);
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
    <div className="register-page">
      <div className="register-container">
        <div className="register-header">
          <h1>Create Account</h1>
          <p>Join Universal Stamps Protocol today</p>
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

        <form className="register-form" onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="name" className="form-label">
              Full Name (Optional)
            </label>
            <input
              type="text"
              id="name"
              name="name"
              className="form-input"
              value={formData.name}
              onChange={handleInputChange}
              disabled={isDisabled}
              autoComplete="name"
            />
          </div>

          <div className="form-group">
            <label htmlFor="email" className="form-label">
              Email Address *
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
              required
            />
            {validationErrors.email && (
              <span id="email-error" className="form-error">
                {validationErrors.email}
              </span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="password" className="form-label">
              Password *
            </label>
            <input
              type="password"
              id="password"
              name="password"
              className={`form-input ${validationErrors.password ? 'form-input--error' : ''}`}
              value={formData.password}
              onChange={handleInputChange}
              disabled={isDisabled}
              autoComplete="new-password"
              aria-describedby={validationErrors.password ? 'password-error' : 'password-strength'}
              required
            />
            {validationErrors.password && (
              <span id="password-error" className="form-error">
                {validationErrors.password}
              </span>
            )}
            <PasswordStrengthIndicator password={formData.password} />
          </div>

          <div className="form-group">
            <label htmlFor="confirmPassword" className="form-label">
              Confirm Password *
            </label>
            <input
              type="password"
              id="confirmPassword"
              name="confirmPassword"
              className={`form-input ${validationErrors.confirmPassword ? 'form-input--error' : ''}`}
              value={formData.confirmPassword}
              onChange={handleInputChange}
              disabled={isDisabled}
              autoComplete="new-password"
              aria-describedby={validationErrors.confirmPassword ? 'confirm-password-error' : undefined}
              required
            />
            {validationErrors.confirmPassword && (
              <span id="confirm-password-error" className="form-error">
                {validationErrors.confirmPassword}
              </span>
            )}
          </div>

          <div className="form-group form-group--checkbox">
            <label className="checkbox-label">
              <input
                type="checkbox"
                name="acceptTerms"
                checked={formData.acceptTerms}
                onChange={handleInputChange}
                disabled={isDisabled}
                aria-describedby={validationErrors.acceptTerms ? 'terms-error' : undefined}
                required
              />
              <span className="checkbox-text">
                I accept the{' '}
                <Link to="/terms" target="_blank" className="terms-link">
                  Terms of Service
                </Link>
                {' '}and{' '}
                <Link to="/privacy" target="_blank" className="terms-link">
                  Privacy Policy
                </Link>
              </span>
            </label>
            {validationErrors.acceptTerms && (
              <span id="terms-error" className="form-error">
                {validationErrors.acceptTerms}
              </span>
            )}
          </div>

          <button
            type="submit"
            className="submit-button"
            disabled={isDisabled}
          >
            {isSubmitting ? (
              <>
                <LoadingSpinner size="small" />
                Creating account...
              </>
            ) : (
              'Create Account'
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

        <div className="register-footer">
          <p>
            Already have an account?{' '}
            <Link to="/auth/login" className="login-link">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Register;