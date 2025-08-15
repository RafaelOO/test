import React, { forwardRef, useState } from 'react';
import './Form.styles.css';

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  error?: string;
  helperText?: string;
  required?: boolean;
  type?: 'text' | 'email' | 'password' | 'number' | 'tel' | 'url' | 'search';
  className?: string;
  'data-testid'?: string;
  showPasswordToggle?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(({
  label,
  error,
  helperText,
  required = false,
  type = 'text',
  className = '',
  'data-testid': testId,
  showPasswordToggle = false,
  ...props
}, ref) => {
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState(false);

  const inputId = props.id || `input-${Math.random().toString(36).substr(2, 9)}`;
  const helperTextId = `${inputId}-helper`;
  const errorId = `${inputId}-error`;
  
  const hasError = Boolean(error);
  const isPasswordType = type === 'password';
  const actualType = isPasswordType && showPassword ? 'text' : type;
  
  const inputClasses = [
    'form-input',
    hasError ? 'form-input--error' : '',
    focused ? 'form-input--focused' : '',
    className
  ].filter(Boolean).join(' ');

  const containerClasses = [
    'form-field',
    isPasswordType && showPasswordToggle ? 'form-field--password' : ''
  ].filter(Boolean).join(' ');

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setFocused(true);
    props.onFocus?.(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    setFocused(false);
    props.onBlur?.(e);
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  return (
    <div className={containerClasses} data-testid={testId}>
      <label 
        htmlFor={inputId} 
        className="form-label"
        data-testid={testId ? `${testId}-label` : undefined}
      >
        {label}
        {required && <span className="form-label__required" aria-label="required">*</span>}
      </label>
      
      <div className="form-input-container">
        <input
          {...props}
          ref={ref}
          id={inputId}
          type={actualType}
          className={inputClasses}
          onFocus={handleFocus}
          onBlur={handleBlur}
          aria-invalid={hasError}
          aria-describedby={
            [
              error ? errorId : null,
              helperText ? helperTextId : null
            ].filter(Boolean).join(' ') || undefined
          }
          data-testid={testId ? `${testId}-input` : undefined}
        />
        
        {isPasswordType && showPasswordToggle && (
          <button
            type="button"
            className="form-input__password-toggle"
            onClick={togglePasswordVisibility}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            data-testid={testId ? `${testId}-password-toggle` : undefined}
          >
            {showPassword ? (
              <svg className="form-input__toggle-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21" />
              </svg>
            ) : (
              <svg className="form-input__toggle-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
            )}
          </button>
        )}
      </div>
      
      {error && (
        <p 
          className="form-error" 
          id={errorId}
          role="alert"
          data-testid={testId ? `${testId}-error` : undefined}
        >
          {error}
        </p>
      )}
      
      {helperText && !error && (
        <p 
          className="form-helper-text" 
          id={helperTextId}
          data-testid={testId ? `${testId}-helper` : undefined}
        >
          {helperText}
        </p>
      )}
    </div>
  );
});

Input.displayName = 'Input';

export default Input;