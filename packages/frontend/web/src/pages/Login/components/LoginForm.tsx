import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Input, Button } from '../../../components/core';

export interface LoginFormData {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface LoginFormProps {
  onSubmit: (formData: LoginFormData) => Promise<void> | void;
  onEmailChange?: (email: string) => void;
  loading?: boolean;
  disabled?: boolean;
  error?: string;
  className?: string;
  initialEmail?: string;
  showRememberMe?: boolean;
  showForgotPassword?: boolean;
  forgotPasswordUrl?: string;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  onSubmit,
  onEmailChange,
  loading = false,
  disabled = false,
  error,
  className = '',
  initialEmail = '',
  showRememberMe = true,
  showForgotPassword = true,
  forgotPasswordUrl = '/auth/password-reset'
}) => {
  const [formData, setFormData] = useState<LoginFormData>({
    email: initialEmail,
    password: '',
    rememberMe: false
  });

  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  // Update form when initial email changes
  useEffect(() => {
    if (initialEmail && initialEmail !== formData.email) {
      setFormData(prev => ({ ...prev, email: initialEmail }));
    }
  }, [initialEmail]);

  // Call onEmailChange when email changes
  useEffect(() => {
    if (onEmailChange && formData.email !== initialEmail) {
      onEmailChange(formData.email);
    }
  }, [formData.email, onEmailChange, initialEmail]);

  const validateEmail = (email: string): string => {
    if (!email) {
      return 'Email is required';
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return 'Please enter a valid email address';
    }
    
    return '';
  };

  const validatePassword = (password: string): string => {
    if (!password) {
      return 'Password is required';
    }
    
    if (password.length < 6) {
      return 'Password must be at least 6 characters';
    }
    
    return '';
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    
    const emailError = validateEmail(formData.email);
    if (emailError) errors.email = emailError;
    
    const passwordError = validatePassword(formData.password);
    if (passwordError) errors.password = passwordError;
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));

    // Clear validation error when user starts typing
    if (validationErrors[name]) {
      setValidationErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const handleInputBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    
    setTouched(prev => ({ ...prev, [name]: true }));
    
    // Validate field on blur
    if (name === 'email') {
      const emailError = validateEmail(value);
      if (emailError) {
        setValidationErrors(prev => ({ ...prev, email: emailError }));
      }
    } else if (name === 'password') {
      const passwordError = validatePassword(value);
      if (passwordError) {
        setValidationErrors(prev => ({ ...prev, password: passwordError }));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm() || loading || disabled) {
      return;
    }
    
    try {
      await onSubmit(formData);
    } catch (error) {
      // Error handling is done by parent component
      console.error('Form submission error:', error);
    }
  };

  const isFormDisabled = loading || disabled;

  return (
    <form 
      className={`login-form ${className}`}
      onSubmit={handleSubmit}
      noValidate
      data-testid="login-form"
    >
      <div className="login-form__fields">
        <Input
          label="Email Address"
          type="email"
          name="email"
          value={formData.email}
          onChange={handleInputChange}
          onBlur={handleInputBlur}
          error={touched.email ? validationErrors.email : ''}
          disabled={isFormDisabled}
          required
          autoComplete="email"
          className="login-form__field"
          data-testid="email-input"
        />

        <Input
          label="Password"
          type="password"
          name="password"
          value={formData.password}
          onChange={handleInputChange}
          onBlur={handleInputBlur}
          error={touched.password ? validationErrors.password : ''}
          disabled={isFormDisabled}
          required
          autoComplete="current-password"
          showPasswordToggle
          className="login-form__field"
          data-testid="password-input"
        />
      </div>

      {showRememberMe || showForgotPassword ? (
        <div className="login-form__options">
          {showRememberMe && (
            <label className="login-form__checkbox">
              <input
                type="checkbox"
                name="rememberMe"
                checked={formData.rememberMe}
                onChange={handleInputChange}
                disabled={isFormDisabled}
                data-testid="remember-me-checkbox"
              />
              <span className="login-form__checkbox-text">Remember me</span>
            </label>
          )}
          
          {showForgotPassword && (
            <Link 
              to={forgotPasswordUrl}
              className="login-form__forgot-password"
              data-testid="forgot-password-link"
            >
              Forgot password?
            </Link>
          )}
        </div>
      ) : null}

      {error && (
        <div className="login-form__error" role="alert" data-testid="login-form-error">
          {error}
        </div>
      )}

      <Button
        type="submit"
        variant="primary"
        size="lg"
        loading={loading}
        disabled={isFormDisabled}
        className="login-form__submit"
        data-testid="login-submit-btn"
      >
        {loading ? 'Signing in...' : 'Sign In'}
      </Button>
    </form>
  );
};

export default LoginForm;