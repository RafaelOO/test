import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Input, InputProps } from './Input';

describe('Input Component', () => {
  const defaultProps: InputProps = {
    label: 'Test Input',
  };

  it('renders input with label', () => {
    render(<Input {...defaultProps} />);
    expect(screen.getByLabelText('Test Input')).toBeInTheDocument();
    expect(screen.getByText('Test Input')).toBeInTheDocument();
  });

  it('shows required asterisk when required prop is true', () => {
    render(<Input {...defaultProps} required />);
    expect(screen.getByLabelText('required')).toBeInTheDocument();
  });

  it('does not show required asterisk when required prop is false', () => {
    render(<Input {...defaultProps} required={false} />);
    expect(screen.queryByLabelText('required')).not.toBeInTheDocument();
  });

  it('displays error message when error prop is provided', () => {
    render(<Input {...defaultProps} error="This field is required" />);
    expect(screen.getByText('This field is required')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('displays helper text when provided and no error', () => {
    render(<Input {...defaultProps} helperText="Enter your email address" />);
    expect(screen.getByText('Enter your email address')).toBeInTheDocument();
  });

  it('does not display helper text when error is present', () => {
    render(
      <Input 
        {...defaultProps} 
        error="This field is required" 
        helperText="Enter your email address" 
      />
    );
    expect(screen.getByText('This field is required')).toBeInTheDocument();
    expect(screen.queryByText('Enter your email address')).not.toBeInTheDocument();
  });

  it('applies error class when error is present', () => {
    render(<Input {...defaultProps} error="Error message" />);
    const input = screen.getByLabelText('Test Input');
    expect(input).toHaveClass('form-input--error');
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('handles different input types', () => {
    const { rerender } = render(<Input {...defaultProps} type="email" />);
    expect(screen.getByLabelText('Test Input')).toHaveAttribute('type', 'email');

    rerender(<Input {...defaultProps} type="password" />);
    expect(screen.getByLabelText('Test Input')).toHaveAttribute('type', 'password');

    rerender(<Input {...defaultProps} type="number" />);
    expect(screen.getByLabelText('Test Input')).toHaveAttribute('type', 'number');
  });

  it('shows password toggle button for password type when enabled', () => {
    render(<Input {...defaultProps} type="password" showPasswordToggle />);
    expect(screen.getByLabelText('Show password')).toBeInTheDocument();
  });

  it('toggles password visibility when toggle button is clicked', () => {
    render(<Input {...defaultProps} type="password" showPasswordToggle />);
    const input = screen.getByLabelText('Test Input');
    const toggleButton = screen.getByLabelText('Show password');

    expect(input).toHaveAttribute('type', 'password');

    fireEvent.click(toggleButton);
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Hide password')).toBeInTheDocument();

    fireEvent.click(toggleButton);
    expect(input).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Show password')).toBeInTheDocument();
  });

  it('does not show password toggle for non-password types', () => {
    render(<Input {...defaultProps} type="text" showPasswordToggle />);
    expect(screen.queryByLabelText('Show password')).not.toBeInTheDocument();
  });

  it('handles focus and blur events', () => {
    const handleFocus = jest.fn();
    const handleBlur = jest.fn();
    
    render(
      <Input 
        {...defaultProps} 
        onFocus={handleFocus} 
        onBlur={handleBlur} 
      />
    );
    
    const input = screen.getByLabelText('Test Input');
    
    fireEvent.focus(input);
    expect(handleFocus).toHaveBeenCalledTimes(1);
    expect(input).toHaveClass('form-input--focused');
    
    fireEvent.blur(input);
    expect(handleBlur).toHaveBeenCalledTimes(1);
    expect(input).not.toHaveClass('form-input--focused');
  });

  it('handles change events', () => {
    const handleChange = jest.fn();
    render(<Input {...defaultProps} onChange={handleChange} />);
    
    const input = screen.getByLabelText('Test Input');
    fireEvent.change(input, { target: { value: 'test value' } });
    
    expect(handleChange).toHaveBeenCalledTimes(1);
  });

  it('applies custom className', () => {
    render(<Input {...defaultProps} className="custom-input" />);
    expect(screen.getByLabelText('Test Input')).toHaveClass('custom-input');
  });

  it('applies custom test id and creates sub-element test ids', () => {
    render(
      <Input 
        {...defaultProps} 
        data-testid="custom-input" 
        error="Error message"
        helperText="Helper text"
      />
    );
    
    expect(screen.getByTestId('custom-input')).toBeInTheDocument();
    expect(screen.getByTestId('custom-input-label')).toBeInTheDocument();
    expect(screen.getByTestId('custom-input-input')).toBeInTheDocument();
    expect(screen.getByTestId('custom-input-error')).toBeInTheDocument();
  });

  it('has proper accessibility attributes', () => {
    render(
      <Input 
        {...defaultProps} 
        error="Error message" 
        helperText="Helper text" 
        data-testid="accessible-input"
      />
    );
    
    const input = screen.getByLabelText('Test Input');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby');
  });

  it('forwards ref correctly', () => {
    const ref = React.createRef<HTMLInputElement>();
    render(<Input {...defaultProps} ref={ref} />);
    
    expect(ref.current).toBeInstanceOf(HTMLInputElement);
    expect(ref.current).toBe(screen.getByLabelText('Test Input'));
  });

  it('passes through standard HTML input props', () => {
    render(
      <Input 
        {...defaultProps} 
        placeholder="Enter text"
        disabled
        value="test value"
        readOnly
      />
    );
    
    const input = screen.getByLabelText('Test Input');
    expect(input).toHaveAttribute('placeholder', 'Enter text');
    expect(input).toBeDisabled();
    expect(input).toHaveValue('test value');
    expect(input).toHaveAttribute('readonly');
  });

  it('generates unique IDs when not provided', () => {
    const { container } = render(
      <>
        <Input label="Input 1" />
        <Input label="Input 2" />
      </>
    );
    
    const inputs = container.querySelectorAll('input');
    expect(inputs[0].id).not.toBe(inputs[1].id);
    expect(inputs[0].id).toBeTruthy();
    expect(inputs[1].id).toBeTruthy();
  });

  it('uses provided ID when given', () => {
    render(<Input {...defaultProps} id="custom-id" />);
    expect(screen.getByLabelText('Test Input')).toHaveAttribute('id', 'custom-id');
  });
});