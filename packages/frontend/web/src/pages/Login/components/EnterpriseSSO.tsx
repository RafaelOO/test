import React, { useState, useEffect } from 'react';
import { AuthProviderIcon } from './AuthProviderIcons';
import { Button, Select } from '../../../components/core';

export interface SSOProvider {
  id: string;
  name: string;
  type: 'saml' | 'oidc' | 'oauth' | 'ldap';
  domain?: string;
  enabled: boolean;
  loginUrl?: string;
}

export interface EnterpriseSSO extends SSOProvider {
  metadata?: {
    entityId?: string;
    ssoUrl?: string;
    certificate?: string;
  };
}

export interface EnterpriseSSOProps {
  onSuccess?: (provider: SSOProvider) => void;
  onError?: (error: string) => void;
  disabled?: boolean;
  className?: string;
  returnUrl?: string;
  allowDomainDetection?: boolean;
  emailDomain?: string;
}

export const EnterpriseSSO: React.FC<EnterpriseSSOProps> = ({
  onSuccess,
  onError,
  disabled = false,
  className = '',
  returnUrl,
  allowDomainDetection = true,
  emailDomain
}) => {
  const [ssoProviders, setSsoProviders] = useState<EnterpriseSSO[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [domainInput, setDomainInput] = useState(emailDomain || '');

  // Mock SSO providers - in production, these would be loaded from API
  const mockSSOProviders: EnterpriseSSO[] = [
    {
      id: 'company-okta',
      name: 'Company Okta',
      type: 'saml',
      domain: 'company.com',
      enabled: true,
      loginUrl: '/api/auth/saml/okta'
    },
    {
      id: 'enterprise-azure',
      name: 'Azure AD',
      type: 'oidc',
      domain: 'enterprise.com',
      enabled: true,
      loginUrl: '/api/auth/oidc/azure'
    },
    {
      id: 'corp-gsuite',
      name: 'Google Workspace',
      type: 'oauth',
      domain: 'corp.com',
      enabled: true,
      loginUrl: '/api/auth/oauth/gsuite'
    }
  ];

  useEffect(() => {
    loadSSOProviders();
  }, []);

  useEffect(() => {
    if (allowDomainDetection && emailDomain) {
      detectSSO(emailDomain);
    }
  }, [emailDomain, allowDomainDetection]);

  const loadSSOProviders = async () => {
    try {
      // In production, load from API
      // const response = await fetch('/api/auth/sso/providers');
      // const data = await response.json();
      // setSsoProviders(data.providers || []);
      
      // For now, use mock data
      setSsoProviders(mockSSOProviders);
    } catch (error) {
      console.error('Failed to load SSO providers:', error);
      onError?.('Failed to load enterprise SSO options');
    }
  };

  const detectSSO = async (domain: string) => {
    if (!domain || detecting) return;
    
    setDetecting(true);
    try {
      const domainOnly = domain.split('@')[1] || domain;
      
      // Find SSO provider for domain
      const provider = ssoProviders.find(p => p.domain === domainOnly && p.enabled);
      
      if (provider) {
        setSelectedProvider(provider.id);
      }
    } catch (error) {
      console.error('Domain detection failed:', error);
    } finally {
      setDetecting(false);
    }
  };

  const handleSSOLogin = async (provider?: SSOProvider) => {
    if (disabled || loading) return;

    const ssoProvider = provider || ssoProviders.find(p => p.id === selectedProvider);
    
    if (!ssoProvider) {
      onError?.('Please select an SSO provider');
      return;
    }

    setLoading(true);
    
    try {
      const loginUrl = ssoProvider.loginUrl || `/api/auth/sso/${ssoProvider.id}`;
      const urlWithParams = returnUrl 
        ? `${loginUrl}?returnUrl=${encodeURIComponent(returnUrl)}`
        : loginUrl;
      
      // Simulate SSO flow
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      // In production, redirect to SSO provider
      // window.location.href = urlWithParams;
      
      if (onSuccess) {
        onSuccess(ssoProvider);
      }
      
    } catch (error) {
      console.error('SSO login error:', error);
      onError?.(`Failed to login with ${ssoProvider.name}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDomainDetect = () => {
    if (domainInput) {
      detectSSO(domainInput);
    }
  };

  const getProviderTypeIcon = (type: string) => {
    switch (type) {
      case 'saml':
        return 'saml';
      case 'oidc':
        return 'microsoft';
      case 'oauth':
        return 'google';
      case 'ldap':
        return 'auth0';
      default:
        return 'saml';
    }
  };

  if (!ssoProviders.length) {
    return null;
  }

  return (
    <div className={`enterprise-sso-section ${className}`}>
      <div className="enterprise-sso-divider">
        <span className="enterprise-sso-divider__text">Enterprise Login</span>
      </div>

      {allowDomainDetection && (
        <div className="enterprise-sso-detection">
          <div className="enterprise-sso-domain-input">
            <label htmlFor="domain-input" className="enterprise-sso-label">
              Enter your company domain or email
            </label>
            <div className="enterprise-sso-input-group">
              <input
                id="domain-input"
                type="text"
                className="enterprise-sso-input"
                placeholder="company.com or user@company.com"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                disabled={disabled || loading}
                onKeyDown={(e) => e.key === 'Enter' && handleDomainDetect()}
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={handleDomainDetect}
                disabled={disabled || loading || !domainInput.trim()}
                loading={detecting}
                className="enterprise-sso-detect-btn"
                data-testid="domain-detect-btn"
              >
                Detect
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="enterprise-sso-providers">
        {selectedProvider && (
          <div className="enterprise-sso-recommended">
            {(() => {
              const provider = ssoProviders.find(p => p.id === selectedProvider);
              return provider ? (
                <Button
                  variant="primary"
                  size="md"
                  loading={loading}
                  disabled={disabled}
                  onClick={() => handleSSOLogin(provider)}
                  className="enterprise-sso-button enterprise-sso-button--recommended"
                  data-testid={`sso-login-${provider.id}`}
                >
                  <AuthProviderIcon 
                    provider={getProviderTypeIcon(provider.type) as any}
                    size="md" 
                    className="enterprise-sso-button__icon"
                  />
                  <span className="enterprise-sso-button__text">
                    Continue with {provider.name}
                  </span>
                  <span className="enterprise-sso-button__badge">Recommended</span>
                </Button>
              ) : null;
            })()}
          </div>
        )}

        <div className="enterprise-sso-all-providers">
          <Select
            label="Or choose your SSO provider"
            value={selectedProvider}
            onChange={(e) => setSelectedProvider(e.target.value)}
            disabled={disabled || loading}
            className="enterprise-sso-select"
            data-testid="sso-provider-select"
            placeholder="Select SSO Provider..."
            options={[
              ...ssoProviders.map((provider) => ({
                value: provider.id,
                label: `${provider.name} (${provider.type.toUpperCase()})`
              }))
            ]}
          />

          {selectedProvider && (
            <Button
              variant="secondary"
              size="md"
              loading={loading}
              disabled={disabled}
              onClick={() => handleSSOLogin()}
              className="enterprise-sso-login-btn"
              data-testid="sso-login-btn"
            >
              Login with Selected Provider
            </Button>
          )}
        </div>
      </div>

      <div className="enterprise-sso-help">
        <p className="enterprise-sso-help-text">
          Can't find your organization? Contact your IT administrator for SSO setup.
        </p>
      </div>
    </div>
  );
};

export default EnterpriseSSO;