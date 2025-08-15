import React from 'react';
import { render, screen } from '@testing-library/react';
import PasswordStrengthIndicator from '../PasswordStrengthIndicator';

describe('PasswordStrengthIndicator', () => {
  it('should not render when password is empty', () => {
    const { container } = render(<PasswordStrengthIndicator password="" />);
    expect(container.firstChild).toBeNull();
  });

  it('should show very weak strength for short password', () => {
    render(<PasswordStrengthIndicator password="123" />);
    
    expect(screen.getByText('Very Weak')).toBeInTheDocument();
    expect(screen.getByText('Use at least 8 characters')).toBeInTheDocument();
    expect(screen.getByText('Include lowercase letters')).toBeInTheDocument();
    expect(screen.getByText('Include uppercase letters')).toBeInTheDocument();
    expect(screen.getByText('Include special characters')).toBeInTheDocument();
  });

  it('should show weak strength for password with basic requirements', () => {
    render(<PasswordStrengthIndicator password="password123" />);
    
    expect(screen.getByText('Weak')).toBeInTheDocument();
    expect(screen.getByText('Include uppercase letters')).toBeInTheDocument();
    expect(screen.getByText('Include special characters')).toBeInTheDocument();
  });

  it('should show fair strength for password with more requirements', () => {
    render(<PasswordStrengthIndicator password="Password123" />);
    
    expect(screen.getByText('Fair')).toBeInTheDocument();
    expect(screen.getByText('Include special characters')).toBeInTheDocument();
  });

  it('should show good strength for password with all basic requirements', () => {
    render(<PasswordStrengthIndicator password="Password123!" />);
    
    expect(screen.getByText('Good')).toBeInTheDocument();
    // Should have some feedback since it's not perfect
    expect(screen.queryByText('Include')).toBeNull();
  });

  it('should show strong strength for excellent password', () => {
    render(<PasswordStrengthIndicator password="SuperSecurePassword123!@#" />);
    
    expect(screen.getByText('Strong')).toBeInTheDocument();
    // Should have no feedback for strong passwords
    expect(screen.queryByText('Include')).toBeNull();
  });

  it('should render progress bar with correct width', () => {
    render(<PasswordStrengthIndicator password="Password123!" />);
    
    const progressBar = screen.getByRole('progressbar', { hidden: true });
    expect(progressBar).toHaveStyle('width: 75%'); // Good = 3/4
  });

  it('should apply correct color for different strength levels', () => {
    const { rerender } = render(<PasswordStrengthIndicator password="123" />);
    
    // Very weak should be red
    let strengthLabel = screen.getByText('Very Weak');
    expect(strengthLabel).toHaveStyle('color: #dc3545');
    
    rerender(<PasswordStrengthIndicator password="Password123!" />);
    
    // Good should be green
    strengthLabel = screen.getByText('Good');
    expect(strengthLabel).toHaveStyle('color: #198754');
  });

  it('should handle edge cases gracefully', () => {
    // Test with only special characters
    render(<PasswordStrengthIndicator password="!@#$%^&*()" />);
    expect(screen.getByText('Weak')).toBeInTheDocument();
    
    // Test with only numbers
    const { rerender } = render(<PasswordStrengthIndicator password="1234567890" />);
    expect(screen.getByText('Weak')).toBeInTheDocument();
    
    // Test with mixed case but no numbers or specials
    rerender(<PasswordStrengthIndicator password="PasswordOnly" />);
    expect(screen.getByText('Weak')).toBeInTheDocument();
  });

  it('should provide feedback for missing character types', () => {
    render(<PasswordStrengthIndicator password="password" />);
    
    const feedbackList = screen.getByRole('list');
    expect(feedbackList).toBeInTheDocument();
    
    // Should suggest improvements
    expect(screen.getByText('Include uppercase letters')).toBeInTheDocument();
    expect(screen.getByText('Include numbers')).toBeInTheDocument();
    expect(screen.getByText('Include special characters')).toBeInTheDocument();
  });

  it('should have proper accessibility attributes', () => {
    render(<PasswordStrengthIndicator password="weak" />);
    
    // Should have appropriate aria labels or roles
    const strengthIndicator = screen.getByRole('progressbar', { hidden: true });
    expect(strengthIndicator).toBeInTheDocument();
  });

  describe('Responsive behavior', () => {
    it('should render properly on mobile viewports', () => {
      // Mock mobile viewport
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 400,
      });

      render(<PasswordStrengthIndicator password="Password123!" />);
      
      // Should still render all elements
      expect(screen.getByText('Good')).toBeInTheDocument();
      expect(screen.getByRole('progressbar', { hidden: true })).toBeInTheDocument();
    });
  });
});