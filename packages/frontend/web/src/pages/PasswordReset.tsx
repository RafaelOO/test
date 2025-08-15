import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import authService from '../services/auth.service';
import {
  LoadingSpinner,
  ErrorMessage,
  SuccessMessage,
  PasswordStrengthIndicator
} from '../components/auth';
import './PasswordReset.css';

// Request password reset component
export const RequestPasswordReset: React.FC = () => {
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const validateEmail = (email: string): boolean => {
    if (!email) {
      setValidationError('Email is required');
      return false;
    }
    
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setValidationError('Please enter a valid email address');
      return false;
    }

    setValidationError(null);
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateEmail(email) || isSubmitting) {
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      setSuccessMessage(null);
      
      await authService.requestPasswordReset(email);
      
      setSuccessMessage(
        'Password reset instructions have been sent to your email address. Please check your inbox and follow the instructions.'
      );
    } catch (err: any) {
      setError(err.message || 'Failed to send password reset email');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    setValidationError(null);
    setError(null);
  };

  return (
    <div className="password-reset-page">
      <div className="password-reset-container">
        <div className="password-reset-header">
          <h1>Reset Password</h1>
          <p>Enter your email address and we'll send you a link to reset your password</p>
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
            onClose={() => setError(null)}
          />
        )}

        <form className="password-reset-form" onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="email" className="form-label">
              Email Address
            </label>
            <input
              type="email"
              id="email"
              name="email"
              className={`form-input ${validationError ? 'form-input--error' : ''}`}
              value={email}
              onChange={handleEmailChange}
              disabled={isSubmitting}
              autoComplete="email"
              aria-describedby={validationError ? 'email-error' : undefined}
              required
            />
            {validationError && (
              <span id="email-error" className="form-error">
                {validationError}
              </span>
            )}
          </div>

          <button
            type="submit"
            className="submit-button"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <LoadingSpinner size="small" />
                Sending...
              </>
            ) : (
              'Send Reset Link'
            )}
          </button>
        </form>

        <div className="password-reset-footer">
          <p>
            Remember your password?{' '}
            <Link to="/auth/login" className="back-to-login-link">
              Back to Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

// Reset password component (with token)
export const ResetPassword: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  
  const [formData, setFormData] = useState({
    password: '',
    confirmPassword: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  
  const token = searchParams.get('token');

  // Redirect if no token
  useEffect(() => {
    if (!token) {
      navigate('/auth/password-reset', { replace: true });
    }
  }, [token, navigate]);

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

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

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear validation errors when user starts typing
    if (validationErrors[name]) {
      setValidationErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm() || isSubmitting || !token) {
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      
      await authService.resetPassword(token, formData.password);
      
      // Redirect to login with success message
      navigate('/auth/login', {
        state: {
          message: 'Password reset successful! Please sign in with your new password.'
        }
      });
    } catch (err: any) {
      setError(err.message || 'Failed to reset password');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!token) {
    return null; // Will redirect
  }

  return (
    <div className="password-reset-page">
      <div className="password-reset-container">
        <div className="password-reset-header">
          <h1>Create New Password</h1>
          <p>Choose a strong password for your account</p>
        </div>

        {error && (
          <ErrorMessage 
            error={error}
            onClose={() => setError(null)}
          />
        )}

        <form className="password-reset-form" onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="password" className="form-label">
              New Password
            </label>
            <input
              type="password"
              id="password"
              name="password"
              className={`form-input ${validationErrors.password ? 'form-input--error' : ''}`}
              value={formData.password}
              onChange={handleInputChange}
              disabled={isSubmitting}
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
              Confirm New Password
            </label>
            <input
              type="password"
              id="confirmPassword"
              name="confirmPassword"
              className={`form-input ${validationErrors.confirmPassword ? 'form-input--error' : ''}`}
              value={formData.confirmPassword}
              onChange={handleInputChange}
              disabled={isSubmitting}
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

          <button
            type="submit"
            className="submit-button"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <LoadingSpinner size="small" />
                Updating password...
              </>
            ) : (
              'Update Password'
            )}
          </button>
        </form>

        <div className="password-reset-footer">
          <p>
            Remember your password?{' '}
            <Link to="/auth/login" className="back-to-login-link">
              Back to Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

const PasswordResetComponents = { RequestPasswordReset, ResetPassword };
export default PasswordResetComponents;