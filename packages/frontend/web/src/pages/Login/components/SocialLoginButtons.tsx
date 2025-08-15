import React, { useState } from 'react';
import { AuthProviderIcon } from './AuthProviderIcons';
import { Button } from '../../../components/core';

export interface SocialLoginButtonsProps {
  onSuccess?: (provider: 'google' | 'github' | 'microsoft' | 'facebook') => void;
  onError?: (error: string) => void;
  disabled?: boolean;
  className?: string;
  returnUrl?: string;
  providers?: Array<'google' | 'github' | 'microsoft' | 'facebook'>;
}

export const SocialLoginButtons: React.FC<SocialLoginButtonsProps> = ({
  onSuccess,
  onError,
  disabled = false,
  className = '',
  returnUrl,
  providers = ['google', 'github']
}) => {
  const [loadingProvider, setLoadingProvider] = useState<string | null>(null);

  const handleSocialLogin = async (provider: 'google' | 'github' | 'microsoft' | 'facebook') => {
    if (disabled || loadingProvider) return;
    
    setLoadingProvider(provider);
    
    try {
      // For now, this is a mock implementation
      // In production, this would redirect to OAuth provider
      const authUrl = `/api/auth/oauth/${provider}`;
      const urlWithParams = returnUrl 
        ? `${authUrl}?returnUrl=${encodeURIComponent(returnUrl)}`
        : authUrl;
      
      // Simulate OAuth flow
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // In a real implementation, this would be handled by the OAuth callback
      if (onSuccess) {
        onSuccess(provider);
      }
      
      // For actual OAuth, redirect to provider:
      // window.location.href = urlWithParams;
      
    } catch (error) {
      console.error(`${provider} login error:`, error);
      if (onError) {
        onError(`Failed to login with ${provider}`);
      }
    } finally {
      setLoadingProvider(null);
    }
  };

  const getProviderName = (provider: string) => {
    switch (provider) {
      case 'google': return 'Google';
      case 'github': return 'GitHub';
      case 'microsoft': return 'Microsoft';
      case 'facebook': return 'Facebook';
      default: return provider;
    }
  };

  const getProviderColor = (provider: string) => {
    switch (provider) {
      case 'google': return '#4285F4';
      case 'github': return '#333';
      case 'microsoft': return '#00A4EF';
      case 'facebook': return '#1877F2';
      default: return '#667eea';
    }
  };

  if (!providers.length) {
    return null;
  }

  return (
    <div className={`social-login-section ${className}`}>
      <div className="social-login-divider">
        <span className="social-login-divider__text">or continue with</span>
      </div>
      
      <div className="social-login-buttons">
        {providers.map((provider) => (
          <Button
            key={provider}
            variant="secondary"
            size="md"
            loading={loadingProvider === provider}
            disabled={disabled || Boolean(loadingProvider)}
            onClick={() => handleSocialLogin(provider)}
            className={`social-login-button social-login-button--${provider}`}
            data-testid={`social-login-${provider}`}
          >
            {loadingProvider !== provider && (
              <AuthProviderIcon 
                provider={provider as any} 
                size="md" 
                className="social-login-button__icon"
              />
            )}
            <span className="social-login-button__text">
              {loadingProvider === provider ? 'Connecting...' : `Continue with ${getProviderName(provider)}`}
            </span>
          </Button>
        ))}
      </div>
    </div>
  );
};

export default SocialLoginButtons;