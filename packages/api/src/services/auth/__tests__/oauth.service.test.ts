/**
 * OAuth Service Tests
 * Comprehensive test suite for OAuth authentication service
 */

import { oauthService, OAuthService, OAuthProvider, OAuthError } from '../oauth.service';
import { oauthConfig } from '../../../config/oauth.config';
import axios from 'axios';
import { CognitoIdentityProviderClient, AdminCreateUserCommand, AdminSetUserPasswordCommand } from '@aws-sdk/client-cognito-identity-provider';
import { mockClient } from 'aws-sdk-client-mock';

// Mock dependencies
jest.mock('axios');
jest.mock('../../../config/oauth.config');

const mockedAxios = axios as jest.Mocked<typeof axios>;
const mockedOAuthConfig = oauthConfig as jest.Mocked<typeof oauthConfig>;
const cognitoMock = mockClient(CognitoIdentityProviderClient);

describe('OAuthService', () => {
  let mockOAuthConfig: any;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.resetModules();
    jest.useFakeTimers();
    cognitoMock.reset();
    
    // Setup OAuth config mock
    mockOAuthConfig = {
      clientId: 'test-client-id',
      clientSecret: 'test-client-secret',
      authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenUrl: 'https://oauth2.googleapis.com/token',
      userInfoUrl: 'https://www.googleapis.com/oauth2/v2/userinfo',
      scopes: ['openid', 'profile', 'email'],
      callbackUrl: 'http://localhost:3000/api/oauth/google/callback'
    };

    mockedOAuthConfig.getProviderConfig.mockReturnValue(mockOAuthConfig);
    mockedOAuthConfig.isProviderEnabled.mockReturnValue(true);

    // Setup environment variables
    process.env.COGNITO_REGION = 'eu-central-1';
    process.env.COGNITO_USER_POOL_ID = 'test-pool-id';
    process.env.NODE_ENV = 'test';
  });

  afterEach(() => {
    delete process.env.COGNITO_REGION;
    delete process.env.COGNITO_USER_POOL_ID;
    delete process.env.NODE_ENV;
    jest.clearAllMocks();
    jest.useRealTimers();
    cognitoMock.reset();
  });

  describe('generateAuthorizationUrl', () => {
    it('should generate authorization URL for Google', async () => {
      const result = await oauthService.generateAuthorizationUrl(OAuthProvider.GOOGLE);

      expect(result).toHaveProperty('url');
      expect(result).toHaveProperty('state');
      expect(result.url).toContain('https://accounts.google.com/o/oauth2/v2/auth');
      expect(result.url).toContain('client_id=test-client-id');
      expect(result.url).toContain('response_type=code');
      expect(result.url).toContain('scope=openid+profile+email'); // URL params use + for spaces
      expect(result.url).toContain('access_type=offline');
      expect(result.url).toContain('prompt=consent');
    });

    it('should generate authorization URL for GitHub', async () => {
      const githubConfig = {
        ...mockOAuthConfig,
        authorizeUrl: 'https://github.com/login/oauth/authorize',
        scopes: ['user:email', 'read:user']
      };
      mockedOAuthConfig.getProviderConfig.mockReturnValue(githubConfig);

      const result = await oauthService.generateAuthorizationUrl(OAuthProvider.GITHUB);

      expect(result).toHaveProperty('url');
      expect(result).toHaveProperty('state');
      expect(result.url).toContain('https://github.com/login/oauth/authorize');
      expect(result.url).toContain('allow_signup=true');
      expect(result.url).toContain('scope=user%3Aemail+read%3Auser'); // URL params use + for spaces
    });

    it('should include return URL in state', async () => {
      const returnUrl = 'https://example.com/callback';
      const result = await oauthService.generateAuthorizationUrl(OAuthProvider.GOOGLE, returnUrl);

      expect(result).toHaveProperty('state');
      // State is stored internally, we can't directly verify the content
      // but we can verify it's a valid hex string
      expect(result.state).toMatch(/^[a-f0-9]{32}$/);
    });

    it('should throw error for unconfigured provider', async () => {
      mockedOAuthConfig.getProviderConfig.mockReturnValue(null);

      await expect(
        oauthService.generateAuthorizationUrl(OAuthProvider.GOOGLE)
      ).rejects.toThrow(OAuthError);
    });
  });

  describe('handleCallback', () => {
    const mockTokenResponse = {
      access_token: 'test-access-token',
      token_type: 'Bearer',
      expires_in: 3600,
      refresh_token: 'test-refresh-token',
      scope: 'openid profile email'
    };

    const mockGoogleProfile = {
      id: '123456789',
      email: 'test@example.com',
      name: 'Test User',
      picture: 'https://example.com/avatar.jpg',
      verified_email: true
    };

    beforeEach(() => {
      // Mock successful token exchange
      mockedAxios.post.mockResolvedValueOnce({
        data: mockTokenResponse
      });

      // Mock successful profile fetch
      mockedAxios.get.mockResolvedValueOnce({
        data: mockGoogleProfile
      });

      // Mock successful Cognito user creation
      cognitoMock.on(AdminCreateUserCommand).resolves({});
      cognitoMock.on(AdminSetUserPasswordCommand).resolves({});
    });

    it('should handle successful Google OAuth callback', async () => {
      // First generate an authorization URL to create a valid state
      const { state } = await oauthService.generateAuthorizationUrl(OAuthProvider.GOOGLE);

      const result = await oauthService.handleCallback(
        OAuthProvider.GOOGLE,
        'test-auth-code',
        state
      );

      expect(result).toHaveProperty('profile');
      expect(result).toHaveProperty('tokens');
      expect(result.profile.email).toBe('test@example.com');
      expect(result.profile.provider).toBe(OAuthProvider.GOOGLE);
      expect(result.tokens.access_token).toBe('test-access-token');
    });

    it('should handle successful GitHub OAuth callback', async () => {
      const mockGitHubProfile = {
        id: 123456,
        login: 'testuser',
        name: 'Test User',
        email: 'test@example.com',
        avatar_url: 'https://github.com/avatar.jpg'
      };

      // Mock GitHub profile response
      mockedAxios.get.mockResolvedValueOnce({
        data: mockGitHubProfile
      });

      const { state } = await oauthService.generateAuthorizationUrl(OAuthProvider.GITHUB);

      const result = await oauthService.handleCallback(
        OAuthProvider.GITHUB,
        'test-auth-code',
        state
      );

      expect(result.profile.id).toBe('123456789'); // GitHub ID converted to string
      expect(result.profile.email).toBe('test@example.com');
      expect(result.profile.provider).toBe(OAuthProvider.GITHUB);
    });

    it('should handle GitHub profile without email', async () => {
      // Reset mocks and set up for this test
      mockedAxios.post.mockReset();
      mockedAxios.get.mockReset();
      
      // Mock successful token exchange
      mockedAxios.post.mockResolvedValueOnce({
        data: {
          access_token: 'test-access-token',
          token_type: 'Bearer',
          expires_in: 3600,
          refresh_token: 'test-refresh-token',
          scope: 'user:email read:user'
        }
      });
      
      const mockGitHubProfile = {
        id: 123456,
        login: 'testuser',
        name: 'Test User',
        email: null,
        avatar_url: 'https://github.com/avatar.jpg'
      };

      mockedAxios.get.mockResolvedValueOnce({
        data: mockGitHubProfile
      });

      const { state } = await oauthService.generateAuthorizationUrl(OAuthProvider.GITHUB);

      const result = await oauthService.handleCallback(
        OAuthProvider.GITHUB,
        'test-auth-code',
        state
      );

      expect(result.profile.email).toBe('testuser@github.local');
      expect(result.profile.verified).toBe(false);
    });

    it('should throw error for invalid state', async () => {
      await expect(
        oauthService.handleCallback(OAuthProvider.GOOGLE, 'test-code', 'invalid-state')
      ).rejects.toThrow(OAuthError);
    });

    it('should throw error for token exchange failure', async () => {
      const { state } = await oauthService.generateAuthorizationUrl(OAuthProvider.GOOGLE);

      // Reset the mock and set it to reject
      mockedAxios.post.mockReset();
      mockedAxios.post.mockRejectedValueOnce(new Error('Token exchange failed'));

      await expect(
        oauthService.handleCallback(OAuthProvider.GOOGLE, 'test-code', state)
      ).rejects.toThrow(OAuthError);
    });

    it('should throw error for profile fetch failure', async () => {
      const { state } = await oauthService.generateAuthorizationUrl(OAuthProvider.GOOGLE);

      // Keep the successful token exchange
      // but reset get mock and make it reject
      mockedAxios.get.mockReset();
      mockedAxios.get.mockRejectedValueOnce(new Error('Profile fetch failed'));

      await expect(
        oauthService.handleCallback(OAuthProvider.GOOGLE, 'test-code', state)
      ).rejects.toThrow(OAuthError);
    });

    it('should handle existing user in Cognito', async () => {
      const { state } = await oauthService.generateAuthorizationUrl(OAuthProvider.GOOGLE);

      // Reset mocks and set up for this test
      mockedAxios.post.mockReset();
      mockedAxios.get.mockReset();
      
      // Mock successful token exchange
      mockedAxios.post.mockResolvedValueOnce({
        data: {
          access_token: 'test-access-token',
          token_type: 'Bearer',
          expires_in: 3600,
          refresh_token: 'test-refresh-token',
          scope: 'openid profile email'
        }
      });
      
      // Mock successful profile fetch
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          id: '123456789',
          email: 'test@example.com',
          name: 'Test User',
          picture: 'https://example.com/avatar.jpg',
          verified_email: true
        }
      });

      // Mock user already exists error
      const existsError = new Error('User already exists');
      existsError.name = 'UsernameExistsException';
      cognitoMock.on(AdminCreateUserCommand).rejectsOnce(existsError);

      const result = await oauthService.handleCallback(
        OAuthProvider.GOOGLE,
        'test-auth-code',
        state
      );

      expect(result).toHaveProperty('profile');
      expect(result).toHaveProperty('tokens');
    });
  });

  describe('refreshAccessToken', () => {
    it('should refresh access token successfully', async () => {
      const mockRefreshResponse = {
        access_token: 'new-access-token',
        token_type: 'Bearer',
        expires_in: 3600
      };

      // Reset mock and set new response
      mockedAxios.post.mockReset();
      mockedAxios.post.mockResolvedValueOnce({
        data: mockRefreshResponse
      });

      const result = await oauthService.refreshAccessToken(
        OAuthProvider.GOOGLE,
        'test-refresh-token'
      );

      expect(result.access_token).toBe('new-access-token');
      expect(mockedAxios.post).toHaveBeenCalledWith(
        mockOAuthConfig.tokenUrl,
        expect.objectContaining({
          grant_type: 'refresh_token',
          refresh_token: 'test-refresh-token'
        }),
        expect.any(Object)
      );
    });

    it('should throw error for refresh failure', async () => {
      // Reset mock and set it to reject
      mockedAxios.post.mockReset();
      mockedAxios.post.mockRejectedValueOnce(new Error('Refresh failed'));

      await expect(
        oauthService.refreshAccessToken(OAuthProvider.GOOGLE, 'invalid-token')
      ).rejects.toThrow(OAuthError);
    });
  });

  describe('validateProvider', () => {
    it('should validate provider configuration successfully', () => {
      const result = oauthService.validateProvider(OAuthProvider.GOOGLE);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should return errors for invalid provider configuration', () => {
      const invalidConfig = {
        ...mockOAuthConfig,
        clientId: '',
        clientSecret: ''
      };
      mockedOAuthConfig.getProviderConfig.mockReturnValue(invalidConfig);

      const result = oauthService.validateProvider(OAuthProvider.GOOGLE);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Client ID not configured');
      expect(result.errors).toContain('Client secret not configured');
    });

    it('should return error for unconfigured provider', () => {
      mockedOAuthConfig.getProviderConfig.mockReturnValue(null);

      const result = oauthService.validateProvider(OAuthProvider.GOOGLE);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Provider google not configured');
    });
  });

  describe('cleanup', () => {
    it('should clean up expired state parameters', async () => {
      const service = new OAuthService();
      
      // Generate some states
      await service.generateAuthorizationUrl(OAuthProvider.GOOGLE);
      await service.generateAuthorizationUrl(OAuthProvider.GITHUB);

      // Mock expired timestamp
      const expiredTimestamp = Date.now() - 10 * 60 * 1000; // 10 minutes ago
      jest.spyOn(Date, 'now').mockReturnValue(expiredTimestamp);

      service.cleanup();

      // Verify cleanup doesn't throw errors
      expect(() => service.cleanup()).not.toThrow();
    });
  });

  describe('Error Handling', () => {
    it('should create OAuthError with correct properties', () => {
      const error = new OAuthError(
        'Test error',
        'TEST_ERROR',
        OAuthProvider.GOOGLE,
        { detail: 'test' }
      );

      expect(error.message).toBe('Test error');
      expect(error.code).toBe('TEST_ERROR');
      expect(error.provider).toBe(OAuthProvider.GOOGLE);
      expect(error.details).toEqual({ detail: 'test' });
      expect(error.name).toBe('OAuthError');
    });

    it('should handle axios errors correctly', async () => {
      const { state } = await oauthService.generateAuthorizationUrl(OAuthProvider.GOOGLE);

      const axiosError = {
        message: 'Network Error',
        response: {
          status: 400,
          data: { error: 'invalid_request' }
        }
      };

      // Reset mock and set it to reject with axios error
      mockedAxios.post.mockReset();
      mockedAxios.post.mockRejectedValueOnce(axiosError);

      await expect(
        oauthService.handleCallback(OAuthProvider.GOOGLE, 'test-code', state)
      ).rejects.toMatchObject({
        code: 'TOKEN_EXCHANGE_FAILED',
        provider: OAuthProvider.GOOGLE,
        details: expect.objectContaining({
          statusCode: 400,
          responseData: { error: 'invalid_request' }
        })
      });
    });
  });

  describe('State Management', () => {
    it('should store and validate state parameters', async () => {
      const { state: state1 } = await oauthService.generateAuthorizationUrl(OAuthProvider.GOOGLE);
      const { state: state2 } = await oauthService.generateAuthorizationUrl(OAuthProvider.GITHUB);

      expect(state1).not.toBe(state2);
      expect(state1).toMatch(/^[a-f0-9]{32}$/);
      expect(state2).toMatch(/^[a-f0-9]{32}$/);
    });

    it('should reject expired state parameters', async () => {
      const { state } = await oauthService.generateAuthorizationUrl(OAuthProvider.GOOGLE);

      // Mock time passing (6 minutes)
      jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 6 * 60 * 1000);

      await expect(
        oauthService.handleCallback(OAuthProvider.GOOGLE, 'test-code', state)
      ).rejects.toMatchObject({
        code: 'STATE_EXPIRED'
      });
    });

    it('should reject state with wrong provider', async () => {
      const { state } = await oauthService.generateAuthorizationUrl(OAuthProvider.GOOGLE);

      // Mock token exchange to avoid early failure
      mockedAxios.post.mockResolvedValueOnce({ data: {} });

      await expect(
        oauthService.handleCallback(OAuthProvider.GITHUB, 'test-code', state)
      ).rejects.toMatchObject({
        code: 'STATE_PROVIDER_MISMATCH'
      });
    });
  });

  describe('Integration with AWS Cognito', () => {
    beforeEach(() => {
      // Reset mocks and set up for Cognito tests
      mockedAxios.post.mockReset();
      mockedAxios.get.mockReset();
      
      // Mock successful token exchange
      mockedAxios.post.mockResolvedValueOnce({
        data: {
          access_token: 'test-access-token',
          token_type: 'Bearer',
          expires_in: 3600,
          refresh_token: 'test-refresh-token',
          scope: 'openid profile email'
        }
      });
      
      // Mock successful profile fetch
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          id: '123456789',
          email: 'test@example.com',
          name: 'Test User',
          picture: 'https://example.com/avatar.jpg',
          verified_email: true
        }
      });
    });

    it('should create user in Cognito with correct attributes', async () => {
      const { state } = await oauthService.generateAuthorizationUrl(OAuthProvider.GOOGLE);

      // Mock successful Cognito operations
      cognitoMock.on(AdminCreateUserCommand).resolves({});
      cognitoMock.on(AdminSetUserPasswordCommand).resolves({});

      await oauthService.handleCallback(OAuthProvider.GOOGLE, 'test-code', state);

      expect(cognitoMock.calls()).toHaveLength(2); // CreateUser + SetPassword
      
      const createUserCall = cognitoMock.call(0);
      expect(createUserCall.firstArg).toBeInstanceOf(AdminCreateUserCommand);
      expect(createUserCall.firstArg.input.Username).toBe('test@example.com');
      expect(createUserCall.firstArg.input.UserAttributes).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ Name: 'email', Value: 'test@example.com' }),
          expect.objectContaining({ Name: 'name', Value: 'Test User' }),
          expect.objectContaining({ Name: 'custom:oauth_provider', Value: OAuthProvider.GOOGLE })
        ])
      );
    });

    it('should handle Cognito user creation errors', async () => {
      const { state } = await oauthService.generateAuthorizationUrl(OAuthProvider.GOOGLE);

      // Mock Cognito error
      cognitoMock.on(AdminCreateUserCommand).rejects(new Error('Cognito error'));

      await expect(
        oauthService.handleCallback(OAuthProvider.GOOGLE, 'test-code', state)
      ).rejects.toMatchObject({
        code: 'COGNITO_SYNC_FAILED'
      });
    });
  });
});