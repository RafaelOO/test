import React from 'react';
import { render, screen } from '@testing-library/react';
import { AuthProviderIcon } from '../components/AuthProviderIcons';
import '@testing-library/jest-dom';

describe('AuthProviderIcon', () => {
  test('renders Google icon correctly', () => {
    render(<AuthProviderIcon provider="google" />);
    
    const icon = screen.getByRole('img', { name: 'Google' });
    expect(icon).toBeInTheDocument();
    expect(icon).toHaveClass('auth-provider-icon--google');
  });

  test('renders GitHub icon correctly', () => {
    render(<AuthProviderIcon provider="github" />);
    
    const icon = screen.getByRole('img', { name: 'GitHub' });
    expect(icon).toBeInTheDocument();
    expect(icon).toHaveClass('auth-provider-icon--github');
  });

  test('renders Microsoft icon correctly', () => {
    render(<AuthProviderIcon provider="microsoft" />);
    
    const icon = screen.getByRole('img', { name: 'Microsoft' });
    expect(icon).toBeInTheDocument();
    expect(icon).toHaveClass('auth-provider-icon--microsoft');
  });

  test('renders Facebook icon correctly', () => {
    render(<AuthProviderIcon provider="facebook" />);
    
    const icon = screen.getByRole('img', { name: 'Facebook' });
    expect(icon).toBeInTheDocument();
    expect(icon).toHaveClass('auth-provider-icon--facebook');
  });

  test('renders Twitter icon correctly', () => {
    render(<AuthProviderIcon provider="twitter" />);
    
    const icon = screen.getByRole('img', { name: 'Twitter' });
    expect(icon).toBeInTheDocument();
    expect(icon).toHaveClass('auth-provider-icon--twitter');
  });

  test('renders SAML icon correctly', () => {
    render(<AuthProviderIcon provider="saml" />);
    
    const icon = screen.getByRole('img', { name: 'SAML' });
    expect(icon).toBeInTheDocument();
    expect(icon).toHaveClass('auth-provider-icon--saml');
  });

  test('renders Okta icon correctly', () => {
    render(<AuthProviderIcon provider="okta" />);
    
    const icon = screen.getByRole('img', { name: 'Okta' });
    expect(icon).toBeInTheDocument();
    expect(icon).toHaveClass('auth-provider-icon--okta');
  });

  test('renders Auth0 icon correctly', () => {
    render(<AuthProviderIcon provider="auth0" />);
    
    const icon = screen.getByRole('img', { name: 'Auth0' });
    expect(icon).toBeInTheDocument();
    expect(icon).toHaveClass('auth-provider-icon--auth0');
  });

  test('handles different icon sizes', () => {
    const { rerender } = render(<AuthProviderIcon provider="google" size="sm" />);
    let icon = screen.getByRole('img', { name: 'Google' });
    expect(icon).toHaveAttribute('width', '16');
    expect(icon).toHaveAttribute('height', '16');

    rerender(<AuthProviderIcon provider="google" size="md" />);
    icon = screen.getByRole('img', { name: 'Google' });
    expect(icon).toHaveAttribute('width', '20');
    expect(icon).toHaveAttribute('height', '20');

    rerender(<AuthProviderIcon provider="google" size="lg" />);
    icon = screen.getByRole('img', { name: 'Google' });
    expect(icon).toHaveAttribute('width', '24');
    expect(icon).toHaveAttribute('height', '24');
  });

  test('uses medium size by default', () => {
    render(<AuthProviderIcon provider="google" />);
    
    const icon = screen.getByRole('img', { name: 'Google' });
    expect(icon).toHaveAttribute('width', '20');
    expect(icon).toHaveAttribute('height', '20');
  });

  test('applies custom className', () => {
    render(<AuthProviderIcon provider="google" className="custom-icon" />);
    
    const icon = screen.getByRole('img', { name: 'Google' });
    expect(icon).toHaveClass('auth-provider-icon', 'auth-provider-icon--google', 'custom-icon');
  });

  test('renders fallback icon for unknown provider', () => {
    // Type assertion needed for testing invalid provider
    render(<AuthProviderIcon provider={'unknown' as any} />);
    
    const icon = screen.getByRole('img', { name: 'Login' });
    expect(icon).toBeInTheDocument();
    expect(icon).toHaveClass('auth-provider-icon--unknown');
  });

  test('has proper viewBox for SVG icons', () => {
    render(<AuthProviderIcon provider="google" />);
    
    const icon = screen.getByRole('img', { name: 'Google' });
    expect(icon).toHaveAttribute('viewBox', '0 0 24 24');
  });

  test('has proper accessibility attributes', () => {
    render(<AuthProviderIcon provider="github" />);
    
    const icon = screen.getByRole('img', { name: 'GitHub' });
    expect(icon).toHaveAttribute('role', 'img');
    expect(icon).toHaveAttribute('aria-label', 'GitHub');
  });

  test('renders correct base classes', () => {
    render(<AuthProviderIcon provider="microsoft" size="lg" className="extra-class" />);
    
    const icon = screen.getByRole('img', { name: 'Microsoft' });
    expect(icon).toHaveClass(
      'auth-provider-icon',
      'auth-provider-icon--microsoft',
      'extra-class'
    );
  });

  test('all provider variants have unique visual elements', () => {
    const providers: Array<'google' | 'github' | 'microsoft' | 'facebook' | 'twitter' | 'saml' | 'okta' | 'auth0'> = [
      'google', 'github', 'microsoft', 'facebook', 'twitter', 'saml', 'okta', 'auth0'
    ];

    providers.forEach(provider => {
      const { unmount } = render(<AuthProviderIcon provider={provider} />);
      
      const icon = screen.getByRole('img', { name: new RegExp(provider.charAt(0).toUpperCase() + provider.slice(1), 'i') });
      expect(icon).toBeInTheDocument();
      expect(icon).toHaveClass(`auth-provider-icon--${provider}`);
      
      unmount();
    });
  });

  test('Google icon has proper color paths', () => {
    render(<AuthProviderIcon provider="google" />);
    
    const icon = screen.getByRole('img', { name: 'Google' });
    const paths = icon.querySelectorAll('path');
    
    expect(paths.length).toBeGreaterThan(0);
    expect(paths[0]).toHaveAttribute('fill', '#4285F4');
  });

  test('GitHub icon uses currentColor', () => {
    render(<AuthProviderIcon provider="github" />);
    
    const icon = screen.getByRole('img', { name: 'GitHub' });
    const path = icon.querySelector('path');
    
    expect(path).toHaveAttribute('fill', 'currentColor');
  });

  test('Microsoft icon has colored squares', () => {
    render(<AuthProviderIcon provider="microsoft" />);
    
    const icon = screen.getByRole('img', { name: 'Microsoft' });
    const paths = icon.querySelectorAll('path');
    
    expect(paths.length).toBe(4); // Four colored squares
    expect(paths[0]).toHaveAttribute('fill', '#f25022');
    expect(paths[1]).toHaveAttribute('fill', '#00a4ef');
    expect(paths[2]).toHaveAttribute('fill', '#7fba00');
    expect(paths[3]).toHaveAttribute('fill', '#ffb900');
  });
});