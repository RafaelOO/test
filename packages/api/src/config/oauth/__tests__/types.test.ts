/**
 * OAuth Types Tests
 * Universal Stamps Protocol - OAuth Configuration
 */

import {
  OAuthProviderType,
  OAuthErrorType,
  OAuthState,
  OAuthProvider,
  OAuthCredentials,
  OAuthTokenResponse,
  OAuthUserProfile,
  GoogleOAuthConfig,
  GitHubOAuthConfig
} from '../types';

describe('OAuth Types', () => {
  describe('OAuthProviderType', () => {
    it('should contain expected provider types', () => {
      expect(OAuthProviderType.GOOGLE).toBe('google');
      expect(OAuthProviderType.GITHUB).toBe('github');
    });

    it('should have string values', () => {
      Object.values(OAuthProviderType).forEach(value => {
        expect(typeof value).toBe('string');
      });
    });
  });

  describe('OAuthErrorType', () => {
    it('should contain standard OAuth error types', () => {
      expect(OAuthErrorType.INVALID_CLIENT).toBe('invalid_client');
      expect(OAuthErrorType.INVALID_GRANT).toBe('invalid_grant');
      expect(OAuthErrorType.INVALID_REQUEST).toBe('invalid_request');
      expect(OAuthErrorType.ACCESS_DENIED).toBe('access_denied');
      expect(OAuthErrorType.SERVER_ERROR).toBe('server_error');
    });
  });

  describe('OAuthProvider Interface', () => {
    it('should define required properties', () => {
      const provider: OAuthProvider = {
        clientId: 'test-client-id',
        authorizeUrl: 'https://example.com/auth',
        tokenUrl: 'https://example.com/token',
        scopes: ['email', 'profile'],
        callbackUrl: 'https://example.com/callback',
        provider: OAuthProviderType.GOOGLE
      };

      expect(provider.clientId).toBeDefined();
      expect(provider.authorizeUrl).toBeDefined();
      expect(provider.tokenUrl).toBeDefined();
      expect(provider.scopes).toBeInstanceOf(Array);
      expect(provider.callbackUrl).toBeDefined();
      expect(provider.provider).toBeDefined();
    });

    it('should allow optional properties', () => {
      const provider: OAuthProvider = {
        clientId: 'test-client-id',
        authorizeUrl: 'https://example.com/auth',
        tokenUrl: 'https://example.com/token',
        scopes: ['email'],
        callbackUrl: 'https://example.com/callback',
        provider: OAuthProviderType.GITHUB,
        clientSecret: 'secret',
        additionalConfig: { key: 'value' }
      };

      expect(provider.clientSecret).toBe('secret');
      expect(provider.additionalConfig).toEqual({ key: 'value' });
    });
  });

  describe('OAuthCredentials Interface', () => {
    it('should define required properties', () => {
      const credentials: OAuthCredentials = {
        clientId: 'test-client-id',
        clientSecret: 'test-secret',
        provider: OAuthProviderType.GOOGLE,
        environment: 'development',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      expect(credentials.clientId).toBeDefined();
      expect(credentials.clientSecret).toBeDefined();
      expect(credentials.provider).toBeDefined();
      expect(credentials.environment).toBeDefined();
      expect(credentials.createdAt).toBeInstanceOf(Date);
      expect(credentials.updatedAt).toBeInstanceOf(Date);
    });

    it('should allow valid environments', () => {
      const environments: Array<OAuthCredentials['environment']> = [
        'development',
        'staging',
        'production'
      ];

      environments.forEach(env => {
        const credentials: OAuthCredentials = {
          clientId: 'test-client-id',
          clientSecret: 'test-secret',
          provider: OAuthProviderType.GOOGLE,
          environment: env,
          createdAt: new Date(),
          updatedAt: new Date()
        };

        expect(credentials.environment).toBe(env);
      });
    });
  });

  describe('OAuthTokenResponse Interface', () => {
    it('should define required token properties', () => {
      const tokenResponse: OAuthTokenResponse = {
        access_token: 'access-token',
        token_type: 'Bearer',
        expires_in: 3600,
        scope: 'email profile'
      };

      expect(tokenResponse.access_token).toBeDefined();
      expect(tokenResponse.token_type).toBeDefined();
      expect(tokenResponse.expires_in).toBeDefined();
      expect(tokenResponse.scope).toBeDefined();
    });

    it('should allow optional properties', () => {
      const tokenResponse: OAuthTokenResponse = {
        access_token: 'access-token',
        token_type: 'Bearer',
        expires_in: 3600,
        scope: 'email profile',
        refresh_token: 'refresh-token',
        id_token: 'id-token'
      };

      expect(tokenResponse.refresh_token).toBe('refresh-token');
      expect(tokenResponse.id_token).toBe('id-token');
    });
  });

  describe('OAuthUserProfile Interface', () => {
    it('should define required user profile properties', () => {
      const userProfile: OAuthUserProfile = {
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        provider: OAuthProviderType.GOOGLE,
        raw: { originalData: 'value' }
      };

      expect(userProfile.id).toBeDefined();
      expect(userProfile.email).toBeDefined();
      expect(userProfile.name).toBeDefined();
      expect(userProfile.provider).toBeDefined();
      expect(userProfile.raw).toBeDefined();
    });

    it('should allow optional picture', () => {
      const userProfile: OAuthUserProfile = {
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        picture: 'https://example.com/avatar.jpg',
        provider: OAuthProviderType.GOOGLE,
        raw: {}
      };

      expect(userProfile.picture).toBe('https://example.com/avatar.jpg');
    });
  });

  describe('OAuthState Interface', () => {
    it('should define required state properties', () => {
      const state: OAuthState = {
        provider: OAuthProviderType.GOOGLE,
        timestamp: Date.now(),
        nonce: 'random-nonce'
      };

      expect(state.provider).toBeDefined();
      expect(state.timestamp).toBeDefined();
      expect(state.nonce).toBeDefined();
    });

    it('should allow optional returnUrl', () => {
      const state: OAuthState = {
        provider: OAuthProviderType.GOOGLE,
        timestamp: Date.now(),
        nonce: 'random-nonce',
        returnUrl: '/dashboard'
      };

      expect(state.returnUrl).toBe('/dashboard');
    });
  });

  describe('GoogleOAuthConfig Interface', () => {
    it('should extend OAuthProvider with Google-specific properties', () => {
      const googleConfig: GoogleOAuthConfig = {
        provider: OAuthProviderType.GOOGLE,
        clientId: 'google-client-id',
        authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
        tokenUrl: 'https://oauth2.googleapis.com/token',
        scopes: ['email', 'profile'],
        callbackUrl: 'https://example.com/callback/google',
        hostedDomain: 'company.com',
        accessType: 'offline',
        approvalPrompt: 'force'
      };

      expect(googleConfig.provider).toBe(OAuthProviderType.GOOGLE);
      expect(googleConfig.hostedDomain).toBe('company.com');
      expect(googleConfig.accessType).toBe('offline');
      expect(googleConfig.approvalPrompt).toBe('force');
    });

    it('should allow optional Google-specific properties', () => {
      const googleConfig: GoogleOAuthConfig = {
        provider: OAuthProviderType.GOOGLE,
        clientId: 'google-client-id',
        authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
        tokenUrl: 'https://oauth2.googleapis.com/token',
        scopes: ['email', 'profile'],
        callbackUrl: 'https://example.com/callback/google'
      };

      expect(googleConfig.hostedDomain).toBeUndefined();
      expect(googleConfig.accessType).toBeUndefined();
      expect(googleConfig.approvalPrompt).toBeUndefined();
    });
  });

  describe('GitHubOAuthConfig Interface', () => {
    it('should extend OAuthProvider with GitHub-specific properties', () => {
      const githubConfig: GitHubOAuthConfig = {
        provider: OAuthProviderType.GITHUB,
        clientId: 'github-client-id',
        authorizeUrl: 'https://github.com/login/oauth/authorize',
        tokenUrl: 'https://github.com/login/oauth/access_token',
        scopes: ['user:email'],
        callbackUrl: 'https://example.com/callback/github',
        allowSignup: false
      };

      expect(githubConfig.provider).toBe(OAuthProviderType.GITHUB);
      expect(githubConfig.allowSignup).toBe(false);
    });

    it('should allow optional GitHub-specific properties', () => {
      const githubConfig: GitHubOAuthConfig = {
        provider: OAuthProviderType.GITHUB,
        clientId: 'github-client-id',
        authorizeUrl: 'https://github.com/login/oauth/authorize',
        tokenUrl: 'https://github.com/login/oauth/access_token',
        scopes: ['user:email'],
        callbackUrl: 'https://example.com/callback/github'
      };

      expect(githubConfig.allowSignup).toBeUndefined();
    });
  });
});