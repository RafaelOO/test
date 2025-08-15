import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Card } from '../../components/core';
import { LoginForm, LoginFormData } from './components/LoginForm';
import { SocialLoginButtons } from './components/SocialLoginButtons';
import { EnterpriseSSO } from './components/EnterpriseSSO';
import {
  LoadingSpinner,
  ErrorMessage,
  SuccessMessage
} from '../../components/auth';
import './LoginPage.css';

export interface LoginPageProps {
  onSuccess?: (user: any) => void;
  className?: string;
}

interface LocationState {
  from?: {
    pathname: string;
  };
  message?: string;
}

interface LoginState {
  isLoading: boolean;
  error: string | null;
  successMessage: string | null;
  currentEmail: string;
  showEnterpriseSSO: boolean;
}

export const LoginPage: React.FC<LoginPageProps> = ({ 
  onSuccess,
  className = ''
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  const [state, setState] = useState<LoginState>({
    isLoading: false,
    error: null,
    successMessage: null,
    currentEmail: '',
    showEnterpriseSSO: false
  });

  // Get redirect path and success message from location state
  const locationState = location.state as LocationState;
  const redirectPath = locationState?.from?.pathname || '/dashboard';
  const locationMessage = locationState?.message;

  useEffect(() => {
    if (locationMessage) {
      setState(prev => ({ ...prev, successMessage: locationMessage }));
    }
  }, [locationMessage]);

  const handleLoginSubmit = async (formData: LoginFormData) => {
    setState(prev => ({ 
      ...prev, 
      isLoading: true, 
      error: null, 
      successMessage: null 
    }));

    try {
      // Mock login implementation - replace with actual auth service
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Simulate login validation
      if (formData.email === 'admin@test.com' && formData.password === 'password123') {
        const mockUser = {
          id: '1',
          email: formData.email,
          name: 'Test User',
          role: 'admin'
        };
        
        if (onSuccess) {
          onSuccess(mockUser);
        }
        
        setState(prev => ({ 
          ...prev, 
          isLoading: false, 
          successMessage: 'Login successful! Redirecting...' 
        }));
        
        // Redirect after successful login
        setTimeout(() => {
          navigate(redirectPath, { replace: true });
        }, 1500);
        
      } else {
        throw new Error('Invalid email or password');
      }
    } catch (error) {
      setState(prev => ({ 
        ...prev, 
        isLoading: false, 
        error: error instanceof Error ? error.message : 'Login failed' 
      }));
    }
  };

  const handleSocialLogin = async (provider: 'google' | 'github' | 'microsoft' | 'facebook') => {
    setState(prev => ({ 
      ...prev, 
      isLoading: true, 
      error: null, 
      successMessage: null 
    }));

    try {
      // Mock social login - replace with actual OAuth flow
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      const mockUser = {
        id: `${provider}_user`,
        email: `user@${provider}.com`,
        name: `${provider.charAt(0).toUpperCase() + provider.slice(1)} User`,
        provider
      };
      
      if (onSuccess) {
        onSuccess(mockUser);
      }
      
      setState(prev => ({ 
        ...prev, 
        isLoading: false, 
        successMessage: `${provider} login successful! Redirecting...` 
      }));
      
      setTimeout(() => {
        navigate(redirectPath, { replace: true });
      }, 1500);
      
    } catch (error) {
      setState(prev => ({ 
        ...prev, 
        isLoading: false, 
        error: `${provider} login failed` 
      }));
    }
  };

  const handleSSOLogin = async (provider: any) => {
    setState(prev => ({ 
      ...prev, 
      isLoading: true, 
      error: null, 
      successMessage: null 
    }));

    try {
      // Mock SSO login
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const mockUser = {
        id: `sso_${provider.id}`,
        email: `user@${provider.domain}`,
        name: 'Enterprise User',
        provider: provider.name
      };
      
      if (onSuccess) {
        onSuccess(mockUser);
      }
      
      setState(prev => ({ 
        ...prev, 
        isLoading: false, 
        successMessage: `${provider.name} login successful! Redirecting...` 
      }));
      
      setTimeout(() => {
        navigate(redirectPath, { replace: true });
      }, 1500);
      
    } catch (error) {
      setState(prev => ({ 
        ...prev, 
        isLoading: false, 
        error: `${provider.name} login failed` 
      }));
    }
  };

  const handleEmailChange = (email: string) => {
    setState(prev => ({ ...prev, currentEmail: email }));
    
    // Show enterprise SSO if email has enterprise domain
    const domain = email.split('@')[1];
    const enterpriseDomains = ['company.com', 'enterprise.com', 'corp.com'];
    const showSSO = Boolean(domain && enterpriseDomains.includes(domain));
    
    setState(prev => ({ ...prev, showEnterpriseSSO: showSSO }));
  };

  const handleDismissMessage = () => {
    setState(prev => ({ 
      ...prev, 
      error: null, 
      successMessage: null 
    }));
  };

  const isDisabled = state.isLoading;

  return (
    <div className={`login-page ${className}`} data-testid="login-page">
      <div className="login-page__container">
        <Card 
          className="login-page__card"
          data-testid="login-card"
        >
          <div className="login-page__header">
            <div className="login-page__logo">
              {/* Add your logo here */}
              <h1 className="login-page__title">Sign In</h1>
            </div>
            <p className="login-page__subtitle">
              Welcome back to Universal Stamps Protocol
            </p>
          </div>

          <div className="login-page__content">
            {/* Success Message */}
            {state.successMessage && (
              <SuccessMessage 
                message={state.successMessage}
                onClose={handleDismissMessage}
                data-testid="success-message"
              />
            )}

            {/* Error Message */}
            {state.error && (
              <ErrorMessage 
                error={state.error}
                onClose={handleDismissMessage}
                data-testid="error-message"
              />
            )}

            {/* Loading Overlay */}
            {state.isLoading && (
              <div className="login-page__loading-overlay" data-testid="loading-overlay">
                <LoadingSpinner size="large" />
                <p className="login-page__loading-text">Signing you in...</p>
              </div>
            )}

            {/* Login Form */}
            <LoginForm
              onSubmit={handleLoginSubmit}
              onEmailChange={handleEmailChange}
              loading={state.isLoading}
              disabled={isDisabled}
              error={state.error || undefined}
              initialEmail={state.currentEmail}
              className="login-page__form"
            />

            {/* Social Login Buttons */}
            <SocialLoginButtons
              onSuccess={handleSocialLogin}
              onError={(error) => setState(prev => ({ ...prev, error }))}
              disabled={isDisabled}
              providers={['google', 'github', 'microsoft']}
              className="login-page__social"
            />

            {/* Enterprise SSO */}
            {state.showEnterpriseSSO && (
              <EnterpriseSSO
                onSuccess={handleSSOLogin}
                onError={(error) => setState(prev => ({ ...prev, error }))}
                disabled={isDisabled}
                emailDomain={state.currentEmail}
                className="login-page__sso"
              />
            )}
          </div>

          <div className="login-page__footer">
            <p className="login-page__register-prompt">
              Don't have an account?{' '}
              <Link 
                to="/auth/register" 
                className="login-page__register-link"
                data-testid="register-link"
              >
                Create one
              </Link>
            </p>
            
            <div className="login-page__help">
              <Link 
                to="/help" 
                className="login-page__help-link"
                data-testid="help-link"
              >
                Need help?
              </Link>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default LoginPage;