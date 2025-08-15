import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Button, ButtonProps } from './Button';

describe('Button Component', () => {
  const defaultProps: ButtonProps = {
    variant: 'primary',
    size: 'md',
    children: 'Test Button',
  };

  it('renders button with correct text', () => {
    render(<Button {...defaultProps} />);
    expect(screen.getByRole('button')).toBeInTheDocument();
    expect(screen.getByText('Test Button')).toBeInTheDocument();
  });

  it('applies correct variant classes', () => {
    const { rerender } = render(<Button {...defaultProps} variant="primary" />);
    expect(screen.getByRole('button')).toHaveClass('btn--primary');

    rerender(<Button {...defaultProps} variant="secondary" />);
    expect(screen.getByRole('button')).toHaveClass('btn--secondary');

    rerender(<Button {...defaultProps} variant="danger" />);
    expect(screen.getByRole('button')).toHaveClass('btn--danger');

    rerender(<Button {...defaultProps} variant="success" />);
    expect(screen.getByRole('button')).toHaveClass('btn--success');
  });

  it('applies correct size classes', () => {
    const { rerender } = render(<Button {...defaultProps} size="sm" />);
    expect(screen.getByRole('button')).toHaveClass('btn--sm');

    rerender(<Button {...defaultProps} size="md" />);
    expect(screen.getByRole('button')).toHaveClass('btn--md');

    rerender(<Button {...defaultProps} size="lg" />);
    expect(screen.getByRole('button')).toHaveClass('btn--lg');
  });

  it('handles click events', () => {
    const handleClick = jest.fn();
    render(<Button {...defaultProps} onClick={handleClick} />);
    
    fireEvent.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('does not call onClick when disabled', () => {
    const handleClick = jest.fn();
    render(<Button {...defaultProps} onClick={handleClick} disabled />);
    
    fireEvent.click(screen.getByRole('button'));
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('does not call onClick when loading', () => {
    const handleClick = jest.fn();
    render(<Button {...defaultProps} onClick={handleClick} loading />);
    
    fireEvent.click(screen.getByRole('button'));
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('shows loading state correctly', () => {
    render(<Button {...defaultProps} loading />);
    const button = screen.getByRole('button');
    
    expect(button).toHaveClass('btn--loading');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByLabelText('Loading')).toBeInTheDocument();
  });

  it('shows disabled state correctly', () => {
    render(<Button {...defaultProps} disabled />);
    const button = screen.getByRole('button');
    
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-disabled', 'true');
  });

  it('sets correct button type', () => {
    const { rerender } = render(<Button {...defaultProps} type="submit" />);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'submit');

    rerender(<Button {...defaultProps} type="reset" />);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'reset');

    rerender(<Button {...defaultProps} />);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });

  it('applies custom className', () => {
    render(<Button {...defaultProps} className="custom-class" />);
    expect(screen.getByRole('button')).toHaveClass('custom-class');
  });

  it('applies custom test id', () => {
    render(<Button {...defaultProps} data-testid="custom-button" />);
    expect(screen.getByTestId('custom-button')).toBeInTheDocument();
  });

  it('has proper accessibility attributes', () => {
    render(<Button {...defaultProps} />);
    const button = screen.getByRole('button');
    
    expect(button).toHaveAttribute('aria-disabled', 'false');
    expect(button).toHaveAttribute('aria-busy', 'false');
  });

  it('renders with different child types', () => {
    render(
      <Button {...defaultProps}>
        <span>Icon</span>
        Text Content
      </Button>
    );
    
    expect(screen.getByText('Icon')).toBeInTheDocument();
    expect(screen.getByText('Text Content')).toBeInTheDocument();
  });

  it('maintains focus outline for accessibility', () => {
    render(<Button {...defaultProps} />);
    const button = screen.getByRole('button');
    
    // Focus the button
    button.focus();
    expect(button).toHaveFocus();
  });

  it('combines loading and disabled states correctly', () => {
    render(<Button {...defaultProps} loading disabled />);
    const button = screen.getByRole('button');
    
    expect(button).toBeDisabled();
    expect(button).toHaveClass('btn--loading');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
  });
});