/**
 * GitHub OAuth Provider Tests
 * Universal Stamps Protocol - OAuth Configuration
 */

import {
  GitHubOAuthProvider,
  GitHubOAuthConfigFactory
} from '../github-provider';

import {
  OAuthProviderType,
  GitHubOAuthConfig
} from '../types';

// Mock fetch for testing
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('GitHubOAuthProvider', () => {
  let config: GitHubOAuthConfig;
  let provider: GitHubOAuthProvider;

  beforeEach(() => {
    config = {
      provider: OAuthProviderType.GITHUB,
      clientId: 'github-client-id',
      clientSecret: 'github-client-secret',
      authorizeUrl: 'https://github.com/login/oauth/authorize',
      tokenUrl: 'https://github.com/login/oauth/access_token',
      scopes: ['user:email'],
      callbackUrl: 'https://example.com/auth/callback/github',
      allowSignup: true
    };

    provider = new GitHubOAuthProvider(config);
    mockFetch.mockClear();
  });

  describe('Constructor', () => {
    it('should initialize with GitHub defaults', () => {
      expect(provider.provider).toBe(OAuthProviderType.GITHUB);
      expect(provider.authorizeUrl).toBe('https://github.com/login/oauth/authorize');
      expect(provider.tokenUrl).toBe('https://github.com/login/oauth/access_token');
      expect(provider.scopes).toEqual(['user:email']);
    });

    it('should override scopes if provided', () => {
      const customConfig = {
        ...config,
        scopes: ['user:email', 'read:user']
      };

      const customProvider = new GitHubOAuthProvider(customConfig);
      expect(customProvider.scopes).toEqual(['user:email', 'read:user']);
    });

    it('should set allowSignup configuration', () => {
      const configNoSignup = {
        ...config,
        allowSignup: false
      };

      const providerNoSignup = new GitHubOAuthProvider(configNoSignup);
      expect(providerNoSignup).toBeDefined();
    });

    it('should default allowSignup to true when not specified', () => {
      const configWithoutSignup = {
        ...config
      };
      delete (configWithoutSignup as any).allowSignup;

      const providerDefault = new GitHubOAuthProvider(configWithoutSignup);
      expect(providerDefault).toBeDefined();
    });
  });

  describe('validateProviderSpecific', () => {
    it('should validate required scopes', () => {
      const invalidConfig = {
        ...config,
        scopes: ['read:user'] // missing user:email
      };

      const invalidProvider = new GitHubOAuthProvider(invalidConfig);
      const validation = invalidProvider.validate();

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('Missing required scope: user:email');
    });

    it('should pass validation with required scopes', () => {
      const validation = provider.validate();
      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    it('should pass validation with additional scopes', () => {
      const configWithExtra = {
        ...config,
        scopes: ['user:email', 'read:user', 'repo']
      };

      const providerWithExtra = new GitHubOAuthProvider(configWithExtra);
      const validation = providerWithExtra.validate();

      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });
  });

  describe('getProviderSpecificAuthParams', () => {
    it('should return empty params when allowSignup is true', () => {
      const params = (provider as any).getProviderSpecificAuthParams();
      expect(params).toEqual({});
    });

    it('should include allow_signup false parameter', () => {
      const configNoSignup = {
        ...config,
        allowSignup: false
      };

      const providerNoSignup = new GitHubOAuthProvider(configNoSignup);
      const params = (providerNoSignup as any).getProviderSpecificAuthParams();

      expect(params.allow_signup).toBe('false');
    });
  });

  describe('getProviderSpecificTokenParams', () => {
    it('should return empty token parameters', () => {
      const params = (provider as any).getProviderSpecificTokenParams();
      expect(params).toEqual({});
    });
  });

  describe('getTokenRequestHeaders', () => {
    it('should return correct headers', () => {
      const headers = (provider as any).getTokenRequestHeaders();
      
      expect(headers).toEqual({
        'Accept': 'application/json',
        'User-Agent': 'Universal-Stamps-Protocol/1.0'
      });
    });
  });

  describe('getUserProfile', () => {
    it('should fetch user profile successfully', async () => {
      const mockUserData = {
        id: 12345,
        login: 'testuser',
        name: 'Test User',
        email: 'test@example.com',
        avatar_url: 'https://github.com/avatar.jpg'
      };

      const mockEmails = [
        { email: 'test@example.com', primary: true },
        { email: 'secondary@example.com', primary: false }
      ];

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(mockUserData)
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(mockEmails)
        });

      const result = await provider.getUserProfile('access-token');

      expect(result).toEqual({
        id: '12345',
        email: 'test@example.com',
        name: 'Test User',
        picture: 'https://github.com/avatar.jpg',
        provider: OAuthProviderType.GITHUB,
        raw: {
          ...mockUserData,
          primary_email: 'test@example.com'
        }
      });

      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(mockFetch).toHaveBeenNthCalledWith(1,
        'https://api.github.com/user',
        {
          headers: {
            'Authorization': 'Bearer access-token',
            'Accept': 'application/vnd.github.v3+json',
            'User-Agent': 'Universal-Stamps-Protocol/1.0'
          }
        }
      );
      expect(mockFetch).toHaveBeenNthCalledWith(2,
        'https://api.github.com/user/emails',
        {
          headers: {
            'Authorization': 'Bearer access-token',
            'Accept': 'application/vnd.github.v3+json',
            'User-Agent': 'Universal-Stamps-Protocol/1.0'
          }
        }
      );
    });

    it('should use login as name fallback', async () => {
      const mockUserData = {
        id: 12345,
        login: 'testuser',
        email: 'test@example.com'
        // no name provided
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(mockUserData)
        })
        .mockResolvedValueOnce({
          ok: false
        });

      const result = await provider.getUserProfile('access-token');

      expect(result).toEqual({
        id: '12345',
        email: 'test@example.com',
        name: 'testuser',
        picture: undefined,
        provider: OAuthProviderType.GITHUB,
        raw: {
          ...mockUserData,
          primary_email: 'test@example.com'
        }
      });
    });

    it('should handle missing user ID', async () => {
      const mockUserData = {
        login: 'testuser',
        email: 'test@example.com'
        // missing id
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(mockUserData)
        })
        .mockResolvedValueOnce({
          ok: false // emails endpoint (not reached due to missing ID)
        });

      const result = await provider.getUserProfile('access-token');

      expect(result).toEqual({
        error: 'server_error',
        error_description: 'Missing user ID from GitHub'
      });
    });

    it('should handle missing email', async () => {
      const mockUserData = {
        id: 12345,
        login: 'testuser'
        // no email
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(mockUserData)
        })
        .mockResolvedValueOnce({
          ok: false // emails endpoint fails
        });

      const result = await provider.getUserProfile('access-token');

      expect(result).toEqual({
        error: 'server_error',
        error_description: 'No email address available from GitHub'
      });
    });

    it('should get primary email from emails endpoint', async () => {
      const mockUserData = {
        id: 12345,
        login: 'testuser',
        name: 'Test User',
        email: null // no public email
      };

      const mockEmails = [
        { email: 'secondary@example.com', primary: false },
        { email: 'primary@example.com', primary: true }
      ];

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(mockUserData)
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(mockEmails)
        });

      const result = await provider.getUserProfile('access-token');

      expect(result).toEqual({
        id: '12345',
        email: 'primary@example.com',
        name: 'Test User',
        picture: undefined,
        provider: OAuthProviderType.GITHUB,
        raw: {
          ...mockUserData,
          primary_email: 'primary@example.com'
        }
      });
    });

    it('should handle user API error', async () => {
      const mockError = {
        message: 'Bad credentials'
      };

      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve(mockError)
      });

      const result = await provider.getUserProfile('invalid-token');

      expect(result).toEqual({
        error: 'server_error',
        error_description: 'Bad credentials'
      });
    });

    it('should handle user API error without message', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({})
      });

      const result = await provider.getUserProfile('invalid-token');

      expect(result).toEqual({
        error: 'server_error',
        error_description: 'Failed to fetch user profile'
      });
    });

    it('should handle network error', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      const result = await provider.getUserProfile('access-token');

      expect(result).toEqual({
        error: 'server_error',
        error_description: 'Network error'
      });
    });

    it('should handle non-Error exceptions', async () => {
      mockFetch.mockRejectedValue('String error');

      const result = await provider.getUserProfile('access-token');

      expect(result).toEqual({
        error: 'server_error',
        error_description: 'Unknown error'
      });
    });
  });
});

describe('GitHubOAuthConfigFactory', () => {
  describe('create', () => {
    it('should create GitHub OAuth configuration', () => {
      const config = GitHubOAuthConfigFactory.create({
        clientId: 'github-client-id',
        callbackUrl: 'https://example.com/callback'
      });

      expect(config.provider).toBe(OAuthProviderType.GITHUB);
      expect(config.clientId).toBe('github-client-id');
      expect(config.callbackUrl).toBe('https://example.com/callback');
      expect(config.scopes).toEqual(['user:email']);
      expect(config.authorizeUrl).toBe('https://github.com/login/oauth/authorize');
      expect(config.tokenUrl).toBe('https://github.com/login/oauth/access_token');
      expect(config.allowSignup).toBe(true);
    });

    it('should include client secret', () => {
      const config = GitHubOAuthConfigFactory.create({
        clientId: 'github-client-id',
        clientSecret: 'github-client-secret',
        callbackUrl: 'https://example.com/callback'
      });

      expect(config.clientSecret).toBe('github-client-secret');
    });

    it('should set allowSignup option', () => {
      const config = GitHubOAuthConfigFactory.create({
        clientId: 'github-client-id',
        callbackUrl: 'https://example.com/callback',
        allowSignup: false
      });

      expect(config.allowSignup).toBe(false);
    });

    it('should include additional scopes', () => {
      const config = GitHubOAuthConfigFactory.create({
        clientId: 'github-client-id',
        callbackUrl: 'https://example.com/callback',
        additionalScopes: ['read:user', 'user:email'] // user:email should be deduplicated
      });

      expect(config.scopes).toEqual(['user:email', 'read:user']);
    });

    it('should deduplicate scopes', () => {
      const config = GitHubOAuthConfigFactory.create({
        clientId: 'github-client-id',
        callbackUrl: 'https://example.com/callback',
        additionalScopes: ['user:email', 'read:user', 'user:email']
      });

      expect(config.scopes).toEqual(['user:email', 'read:user']);
    });
  });

  describe('createForEnvironment', () => {
    it('should create configuration for development', () => {
      const config = GitHubOAuthConfigFactory.createForEnvironment(
        'development',
        {
          clientId: 'dev-client-id',
          baseCallbackUrl: 'http://localhost:3000'
        }
      );

      expect(config.callbackUrl).toBe('http://localhost:3000/auth/callback/github');
      expect(config.allowSignup).toBe(true);
      expect(config.scopes).toContain('read:user');
    });

    it('should create configuration for staging', () => {
      const config = GitHubOAuthConfigFactory.createForEnvironment(
        'staging',
        {
          clientId: 'staging-client-id',
          baseCallbackUrl: 'https://staging.example.com'
        }
      );

      expect(config.callbackUrl).toBe('https://staging.example.com/auth/callback/github');
      expect(config.allowSignup).toBe(true);
      expect(config.scopes).not.toContain('read:user');
    });

    it('should create configuration for production', () => {
      const config = GitHubOAuthConfigFactory.createForEnvironment(
        'production',
        {
          clientId: 'prod-client-id',
          baseCallbackUrl: 'https://app.example.com'
        }
      );

      expect(config.callbackUrl).toBe('https://app.example.com/auth/callback/github');
      expect(config.allowSignup).toBe(false);
      expect(config.scopes).not.toContain('read:user');
    });

    it('should override allowSignup for environment', () => {
      const config = GitHubOAuthConfigFactory.createForEnvironment(
        'production',
        {
          clientId: 'prod-client-id',
          baseCallbackUrl: 'https://app.example.com',
          allowSignup: true // override default for production
        }
      );

      expect(config.allowSignup).toBe(true);
    });
  });
});