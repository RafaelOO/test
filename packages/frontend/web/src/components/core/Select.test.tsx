import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Select, SelectProps, SelectOption } from './Select';

describe('Select Component', () => {
  const mockOptions: SelectOption[] = [
    { value: 'option1', label: 'Option 1' },
    { value: 'option2', label: 'Option 2' },
    { value: 'option3', label: 'Option 3', disabled: true },
  ];

  const defaultProps: SelectProps = {
    label: 'Test Select',
    options: mockOptions,
  };

  it('renders select with label and options', () => {
    render(<Select {...defaultProps} />);
    expect(screen.getByLabelText('Test Select')).toBeInTheDocument();
    expect(screen.getByText('Test Select')).toBeInTheDocument();
    
    // Check that options are rendered
    expect(screen.getByText('Option 1')).toBeInTheDocument();
    expect(screen.getByText('Option 2')).toBeInTheDocument();
    expect(screen.getByText('Option 3')).toBeInTheDocument();
  });

  it('shows required asterisk when required prop is true', () => {
    render(<Select {...defaultProps} required />);
    expect(screen.getByLabelText('required')).toBeInTheDocument();
  });

  it('does not show required asterisk when required prop is false', () => {
    render(<Select {...defaultProps} required={false} />);
    expect(screen.queryByLabelText('required')).not.toBeInTheDocument();
  });

  it('displays error message when error prop is provided', () => {
    render(<Select {...defaultProps} error="Please select an option" />);
    expect(screen.getByText('Please select an option')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('displays helper text when provided and no error', () => {
    render(<Select {...defaultProps} helperText="Choose one option" />);
    expect(screen.getByText('Choose one option')).toBeInTheDocument();
  });

  it('does not display helper text when error is present', () => {
    render(
      <Select 
        {...defaultProps} 
        error="Please select an option" 
        helperText="Choose one option" 
      />
    );
    expect(screen.getByText('Please select an option')).toBeInTheDocument();
    expect(screen.queryByText('Choose one option')).not.toBeInTheDocument();
  });

  it('applies error class when error is present', () => {
    render(<Select {...defaultProps} error="Error message" />);
    const select = screen.getByLabelText('Test Select');
    expect(select).toHaveClass('form-select--error');
    expect(select).toHaveAttribute('aria-invalid', 'true');
  });

  it('renders placeholder when provided', () => {
    render(<Select {...defaultProps} placeholder="Select an option" />);
    expect(screen.getByText('Select an option')).toBeInTheDocument();
    
    // Placeholder option should be disabled
    const placeholderOption = screen.getByText('Select an option') as HTMLOptionElement;
    expect(placeholderOption.disabled).toBe(true);
    expect(placeholderOption.value).toBe('');
  });

  it('applies placeholder class when no value is selected', () => {
    render(<Select {...defaultProps} placeholder="Select an option" />);
    const select = screen.getByLabelText('Test Select');
    expect(select).toHaveClass('form-select--placeholder');
  });

  it('does not apply placeholder class when value is selected', () => {
    render(<Select {...defaultProps} value="option1" onChange={() => {}} />);
    const select = screen.getByLabelText('Test Select');
    expect(select).not.toHaveClass('form-select--placeholder');
  });

  it('renders disabled options correctly', () => {
    render(<Select {...defaultProps} />);
    
    const option1 = screen.getByText('Option 1') as HTMLOptionElement;
    const option3 = screen.getByText('Option 3') as HTMLOptionElement;
    
    expect(option1.disabled).toBe(false);
    expect(option3.disabled).toBe(true);
  });

  it('handles options with different value types', () => {
    const numericOptions: SelectOption[] = [
      { value: 1, label: 'One' },
      { value: 2, label: 'Two' },
      { value: 'string', label: 'String Value' },
    ];
    
    render(<Select {...defaultProps} options={numericOptions} />);
    
    const option1 = screen.getByText('One') as HTMLOptionElement;
    const option2 = screen.getByText('Two') as HTMLOptionElement;
    const option3 = screen.getByText('String Value') as HTMLOptionElement;
    
    expect(option1.value).toBe('1');
    expect(option2.value).toBe('2');
    expect(option3.value).toBe('string');
  });

  it('handles focus and blur events', () => {
    const handleFocus = jest.fn();
    const handleBlur = jest.fn();
    
    render(
      <Select 
        {...defaultProps} 
        onFocus={handleFocus} 
        onBlur={handleBlur} 
      />
    );
    
    const select = screen.getByLabelText('Test Select');
    
    fireEvent.focus(select);
    expect(handleFocus).toHaveBeenCalledTimes(1);
    expect(select).toHaveClass('form-select--focused');
    
    fireEvent.blur(select);
    expect(handleBlur).toHaveBeenCalledTimes(1);
    expect(select).not.toHaveClass('form-select--focused');
  });

  it('handles change events', () => {
    const handleChange = jest.fn();
    render(<Select {...defaultProps} onChange={handleChange} />);
    
    const select = screen.getByLabelText('Test Select');
    fireEvent.change(select, { target: { value: 'option2' } });
    
    expect(handleChange).toHaveBeenCalledTimes(1);
  });

  it('applies custom className', () => {
    render(<Select {...defaultProps} className="custom-select" />);
    expect(screen.getByLabelText('Test Select')).toHaveClass('custom-select');
  });

  it('applies custom test id and creates sub-element test ids', () => {
    render(
      <Select 
        {...defaultProps} 
        data-testid="custom-select" 
        error="Error message"
        helperText="Helper text"
      />
    );
    
    expect(screen.getByTestId('custom-select')).toBeInTheDocument();
    expect(screen.getByTestId('custom-select-label')).toBeInTheDocument();
    expect(screen.getByTestId('custom-select-select')).toBeInTheDocument();
    expect(screen.getByTestId('custom-select-error')).toBeInTheDocument();
  });

  it('has proper accessibility attributes', () => {
    render(
      <Select 
        {...defaultProps} 
        error="Error message" 
        helperText="Helper text" 
        data-testid="accessible-select"
      />
    );
    
    const select = screen.getByLabelText('Test Select');
    expect(select).toHaveAttribute('aria-invalid', 'true');
    expect(select).toHaveAttribute('aria-describedby');
  });

  it('forwards ref correctly', () => {
    const ref = React.createRef<HTMLSelectElement>();
    render(<Select {...defaultProps} ref={ref} />);
    
    expect(ref.current).toBeInstanceOf(HTMLSelectElement);
    expect(ref.current).toBe(screen.getByLabelText('Test Select'));
  });

  it('passes through standard HTML select props', () => {
    render(
      <Select 
        {...defaultProps} 
        disabled
        defaultValue="option1"
      />
    );
    
    const select = screen.getByLabelText('Test Select');
    expect(select).toBeDisabled();
    expect(select).toHaveValue('option1');
  });

  it('generates unique IDs when not provided', () => {
    const { container } = render(
      <>
        <Select label="Select 1" options={mockOptions} />
        <Select label="Select 2" options={mockOptions} />
      </>
    );
    
    const selects = container.querySelectorAll('select');
    expect(selects[0].id).not.toBe(selects[1].id);
    expect(selects[0].id).toBeTruthy();
    expect(selects[1].id).toBeTruthy();
  });

  it('uses provided ID when given', () => {
    render(<Select {...defaultProps} id="custom-id" />);
    expect(screen.getByLabelText('Test Select')).toHaveAttribute('id', 'custom-id');
  });

  it('renders chevron icon', () => {
    const { container } = render(<Select {...defaultProps} />);
    expect(container.querySelector('.form-select__chevron')).toBeInTheDocument();
    expect(container.querySelector('.form-select__chevron-icon')).toBeInTheDocument();
  });

  it('handles empty options array', () => {
    render(<Select {...defaultProps} options={[]} />);
    expect(screen.getByLabelText('Test Select')).toBeInTheDocument();
    
    // Should not have any option elements except possibly placeholder
    const select = screen.getByLabelText('Test Select');
    expect(select.children).toHaveLength(0);
  });

  it('handles default value', () => {
    render(<Select {...defaultProps} defaultValue="option2" />);
    const select = screen.getByLabelText('Test Select') as HTMLSelectElement;
    expect(select.value).toBe('option2');
  });
});