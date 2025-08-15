/**
 * OAuth Buttons Component
 * Universal Stamps Protocol - Social Authentication
 * 
 * React components for Google and GitHub OAuth login
 */

import React, { useState, useEffect } from 'react';
import './SocialLoginButtons.css';

interface OAuthButtonsProps {
  onSuccess?: (provider: 'google' | 'github') => void;
  onError?: (error: string) => void;
  disabled?: boolean;
  className?: string;
  returnUrl?: string;
}

interface OAuthProvider {
  type: string;
  name: string;
  authUrl: string;
  available: boolean;
}

/**
 * Google Login Button Component
 */
export const GoogleLoginButton: React.FC<{
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}> = ({ onClick, disabled = false, loading = false }) => (
  <button
    type="button"
    className="social-login-button social-login-button--google"
    onClick={onClick}
    disabled={disabled || loading}
    aria-label="Continue with Google"
  >
    <svg className="social-login-button__icon" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
    </svg>
    <span>{loading ? 'Redirecting...' : 'Google'}</span>
  </button>
);

/**
 * GitHub Login Button Component
 */
export const GitHubLoginButton: React.FC<{
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}> = ({ onClick, disabled = false, loading = false }) => (
  <button
    type="button"
    className="social-login-button social-login-button--github"
    onClick={onClick}
    disabled={disabled || loading}
    aria-label="Continue with GitHub"
  >
    <svg className="social-login-button__icon" viewBox="0 0 24 24">
      <path fill="currentColor" d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
    </svg>
    <span>{loading ? 'Redirecting...' : 'GitHub'}</span>
  </button>
);

/**
 * OAuth Callback Handler Component
 * Handles OAuth callback processing and displays status
 */
export const OAuthCallbackHandler: React.FC = () => {
  const [status, setStatus] = useState<'processing' | 'success' | 'error'>('processing');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const error = urlParams.get('error');
    
    if (error) {
      setStatus('error');
      setError(error === 'oauth_failed' ? 'Authentication failed' : error);
    } else {
      // Check if we have an auth token cookie
      const hasAuthToken = document.cookie.includes('auth-token=');
      if (hasAuthToken) {
        setStatus('success');
        // Redirect to dashboard after brief success display
        setTimeout(() => {
          window.location.href = '/dashboard';
        }, 2000);
      } else {
        setStatus('error');
        setError('Authentication incomplete');
      }
    }
  }, []);

  if (status === 'processing') {
    return (
      <div className="oauth-callback-handler processing">
        <div className="loading-spinner"></div>
        <p>Completing authentication...</p>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="oauth-callback-handler success">
        <div className="success-icon">✓</div>
        <p>Authentication successful! Redirecting...</p>
      </div>
    );
  }

  return (
    <div className="oauth-callback-handler error">
      <div className="error-icon">✗</div>
      <p>Authentication failed: {error}</p>
      <button onClick={() => window.location.href = '/login'}>
        Try Again
      </button>
    </div>
  );
};

/**
 * Combined OAuth Buttons Component
 */
export const OAuthButtons: React.FC<OAuthButtonsProps> = ({
  onSuccess,
  onError,
  disabled = false,
  className = '',
  returnUrl
}) => {
  const [providers, setProviders] = useState<OAuthProvider[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingProvider, setLoadingProvider] = useState<string | null>(null);

  useEffect(() => {
    loadProviders();
  }, []);

  const loadProviders = async () => {
    try {
      const response = await fetch('/api/auth/oauth/providers');
      if (response.ok) {
        const data = await response.json();
        setProviders(data.providers || []);
      }
    } catch (error) {
      console.error('Failed to load OAuth providers:', error);
      onError?.('Failed to load social login options');
    }
  };

  const handleSocialLogin = (provider: 'google' | 'github') => {
    if (disabled || loading) return;
    
    setLoading(true);
    setLoadingProvider(provider);
    
    try {
      // Build OAuth URL with return URL
      const authUrl = `/api/auth/${provider}`;
      const urlWithParams = returnUrl 
        ? `${authUrl}?returnUrl=${encodeURIComponent(returnUrl)}`
        : authUrl;
      
      // Call success callback if provided
      onSuccess?.(provider);
      
      // Redirect to OAuth provider
      window.location.href = urlWithParams;
      
    } catch (error) {
      console.error('Social login error:', error);
      onError?.('Failed to initiate social login');
      setLoading(false);
      setLoadingProvider(null);
    }
  };

  const isProviderAvailable = (type: string): boolean => {
    return providers.some(p => p.type === type && p.available);
  };

  return (
    <div className={`social-login-buttons ${className}`}>
      <div className="social-login-buttons__divider">
        <span>or continue with</span>
      </div>
      <div className="social-login-buttons__container">
        {isProviderAvailable('google') && (
          <GoogleLoginButton
            onClick={() => handleSocialLogin('google')}
            disabled={disabled || loading}
            loading={loadingProvider === 'google'}
          />
        )}

        {isProviderAvailable('github') && (
          <GitHubLoginButton
            onClick={() => handleSocialLogin('github')}
            disabled={disabled || loading}
            loading={loadingProvider === 'github'}
          />
        )}

        {providers.length === 0 && !loading && (
          <div className="social-login-unavailable">
            <span>Social login options not available</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default OAuthButtons;