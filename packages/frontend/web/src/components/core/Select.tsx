import React, { forwardRef, useState } from 'react';
import './Form.styles.css';

export interface SelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  label: string;
  error?: string;
  helperText?: string;
  required?: boolean;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  'data-testid'?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(({
  label,
  error,
  helperText,
  required = false,
  options,
  placeholder,
  className = '',
  'data-testid': testId,
  ...props
}, ref) => {
  const [focused, setFocused] = useState(false);

  const selectId = props.id || `select-${Math.random().toString(36).substr(2, 9)}`;
  const helperTextId = `${selectId}-helper`;
  const errorId = `${selectId}-error`;
  
  const hasError = Boolean(error);
  const hasValue = Boolean(props.value || props.defaultValue);
  
  const selectClasses = [
    'form-select',
    hasError ? 'form-select--error' : '',
    focused ? 'form-select--focused' : '',
    !hasValue && placeholder ? 'form-select--placeholder' : '',
    className
  ].filter(Boolean).join(' ');

  const handleFocus = (e: React.FocusEvent<HTMLSelectElement>) => {
    setFocused(true);
    props.onFocus?.(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLSelectElement>) => {
    setFocused(false);
    props.onBlur?.(e);
  };

  return (
    <div className="form-field" data-testid={testId}>
      <label 
        htmlFor={selectId} 
        className="form-label"
        data-testid={testId ? `${testId}-label` : undefined}
      >
        {label}
        {required && <span className="form-label__required" aria-label="required">*</span>}
      </label>
      
      <div className="form-select-container">
        <select
          {...props}
          ref={ref}
          id={selectId}
          className={selectClasses}
          onFocus={handleFocus}
          onBlur={handleBlur}
          aria-invalid={hasError}
          aria-describedby={
            [
              error ? errorId : null,
              helperText ? helperTextId : null
            ].filter(Boolean).join(' ') || undefined
          }
          data-testid={testId ? `${testId}-select` : undefined}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              disabled={option.disabled}
            >
              {option.label}
            </option>
          ))}
        </select>
        
        <div className="form-select__chevron" aria-hidden="true">
          <svg className="form-select__chevron-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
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

Select.displayName = 'Select';

export default Select;