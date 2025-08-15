/**
 * OAuth Configuration Manager Tests
 * Universal Stamps Protocol - OAuth Configuration
 */

import {
  OAuthConfigManager,
  OAuthConfigFactory
} from '../config';

import {
  OAuthProviderType,
  OAuthEnvironmentConfig
} from '../types';

import { OAuthSecretsService } from '../secrets-service';
import { BaseOAuthProvider } from '../base-provider';

// Mock the secrets service
jest.mock('../secrets-service');
const MockOAuthSecretsService = OAuthSecretsService as jest.MockedClass<typeof OAuthSecretsService>;

// Mock the provider factory
jest.mock('../base-provider');
const MockOAuthProviderFactory = require('../base-provider').OAuthProviderFactory as jest.Mocked<any>;

// Mock provider instances
const mockGoogleProvider = {
  provider: OAuthProviderType.GOOGLE,
  clientId: 'google-client-id',
  scopes: ['email', 'profile'],
  callbackUrl: 'https://example.com/auth/callback/google',
  validate: jest.fn(() => ({ isValid: true, errors: [] }))
} as unknown as BaseOAuthProvider;

const mockGithubProvider = {
  provider: OAuthProviderType.GITHUB,
  clientId: 'github-client-id',
  scopes: ['user:email'],
  callbackUrl: 'https://example.com/auth/callback/github',
  validate: jest.fn(() => ({ isValid: true, errors: [] }))
} as unknown as BaseOAuthProvider;

describe('OAuthConfigManager', () => {
  let environmentConfig: OAuthEnvironmentConfig;
  let configManager: OAuthConfigManager;
  let mockSecretsService: jest.Mocked<OAuthSecretsService>;

  beforeEach(() => {
    environmentConfig = {
      secretsManager: {
        region: 'us-east-1',
        secretPrefix: 'usp/oauth/',
        cacheEnabled: true,
        cacheTtl: 300000
      },
      cors: {
        allowedOrigins: ['http://localhost:3000'],
        allowCredentials: true
      },
      security: {
        csrfProtection: false,
        secureCookies: false,
        rateLimiting: {
          windowMs: 900000,
          maxRequests: 100
        }
      }
    };

    configManager = new OAuthConfigManager(environmentConfig);

    // Setup mocks
    mockSecretsService = {
      getOAuthCredentials: jest.fn(),
      clearCache: jest.fn()
    } as any;

    MockOAuthSecretsService.mockImplementation(() => mockSecretsService);
    MockOAuthProviderFactory.createProvider = jest.fn();

    // Clear all mocks
    jest.clearAllMocks();

    // Set up environment variables
    process.env.GOOGLE_CLIENT_ID = 'google-client-id';
    process.env.GOOGLE_CALLBACK_URL = 'https://example.com/auth/callback/google';
    process.env.GITHUB_CLIENT_ID = 'github-client-id';
    process.env.GITHUB_CALLBACK_URL = 'https://example.com/auth/callback/github';
    process.env.NODE_ENV = 'development';
  });

  afterEach(() => {
    // Clean up environment variables
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CALLBACK_URL;
    delete process.env.GITHUB_CLIENT_ID;
    delete process.env.GITHUB_CALLBACK_URL;
    delete process.env.NODE_ENV;
  });

  describe('initialize', () => {
    it('should initialize OAuth configuration with available providers', async () => {
      mockSecretsService.getOAuthCredentials
        .mockResolvedValueOnce({
          clientId: 'google-client-id',
          clientSecret: 'google-secret',
          provider: OAuthProviderType.GOOGLE,
          environment: 'development',
          createdAt: new Date(),
          updatedAt: new Date()
        })
        .mockResolvedValueOnce({
          clientId: 'github-client-id',
          clientSecret: 'github-secret',
          provider: OAuthProviderType.GITHUB,
          environment: 'development',
          createdAt: new Date(),
          updatedAt: new Date()
        });

      MockOAuthProviderFactory.createProvider
        .mockReturnValueOnce(mockGoogleProvider)
        .mockReturnValueOnce(mockGithubProvider);

      await configManager.initialize();

      expect(mockSecretsService.getOAuthCredentials).toHaveBeenCalledWith(
        OAuthProviderType.GOOGLE,
        'development'
      );
      expect(mockSecretsService.getOAuthCredentials).toHaveBeenCalledWith(
        OAuthProviderType.GITHUB,
        'development'
      );

      expect(MockOAuthProviderFactory.createProvider).toHaveBeenCalledTimes(2);
      expect(mockGoogleProvider.validate).toHaveBeenCalled();
      expect(mockGithubProvider.validate).toHaveBeenCalled();
    });

    it('should skip providers with missing environment variables', async () => {
      delete process.env.GITHUB_CLIENT_ID;

      mockSecretsService.getOAuthCredentials.mockResolvedValue({
        clientId: 'google-client-id',
        clientSecret: 'google-secret',
        provider: OAuthProviderType.GOOGLE,
        environment: 'development',
        createdAt: new Date(),
        updatedAt: new Date()
      });

      MockOAuthProviderFactory.createProvider.mockReturnValue(mockGoogleProvider);

      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();

      await configManager.initialize();

      expect(consoleSpy).toHaveBeenCalledWith(
        'GitHub OAuth not configured (missing GITHUB_CLIENT_ID or GITHUB_CALLBACK_URL)'
      );

      expect(mockSecretsService.getOAuthCredentials).toHaveBeenCalledTimes(1);
      expect(mockSecretsService.getOAuthCredentials).toHaveBeenCalledWith(
        OAuthProviderType.GOOGLE,
        'development'
      );

      consoleSpy.mockRestore();
    });

    it('should skip providers with missing credentials', async () => {
      mockSecretsService.getOAuthCredentials
        .mockResolvedValueOnce(null) // Google credentials missing
        .mockResolvedValueOnce({
          clientId: 'github-client-id',
          clientSecret: 'github-secret',
          provider: OAuthProviderType.GITHUB,
          environment: 'development',
          createdAt: new Date(),
          updatedAt: new Date()
        });

      MockOAuthProviderFactory.createProvider.mockReturnValue(mockGithubProvider);

      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();

      await configManager.initialize();

      expect(consoleSpy).toHaveBeenCalledWith(
        'Google OAuth credentials not found in AWS Secrets Manager'
      );

      expect(MockOAuthProviderFactory.createProvider).toHaveBeenCalledTimes(1);

      consoleSpy.mockRestore();
    });

    it('should handle provider validation errors', async () => {
      mockSecretsService.getOAuthCredentials.mockResolvedValue({
        clientId: 'google-client-id',
        clientSecret: 'google-secret',
        provider: OAuthProviderType.GOOGLE,
        environment: 'development',
        createdAt: new Date(),
        updatedAt: new Date()
      });

      const invalidProvider = {
        ...mockGoogleProvider,
        validate: jest.fn(() => ({
          isValid: false,
          errors: ['Missing required scope: email']
        }))
      };

      MockOAuthProviderFactory.createProvider.mockReturnValue(invalidProvider);

      await expect(configManager.initialize()).rejects.toThrow(
        'Google OAuth configuration invalid: Missing required scope: email'
      );
    });

    it('should not initialize twice', async () => {
      mockSecretsService.getOAuthCredentials.mockResolvedValue({
        clientId: 'google-client-id',
        clientSecret: 'google-secret',
        provider: OAuthProviderType.GOOGLE,
        environment: 'development',
        createdAt: new Date(),
        updatedAt: new Date()
      });

      MockOAuthProviderFactory.createProvider.mockReturnValue(mockGoogleProvider);

      await configManager.initialize();
      await configManager.initialize(); // Second call should do nothing

      expect(mockSecretsService.getOAuthCredentials).toHaveBeenCalledTimes(2); // Google + GitHub
    });
  });

  describe('getProvider', () => {
    beforeEach(async () => {
      mockSecretsService.getOAuthCredentials.mockResolvedValue({
        clientId: 'google-client-id',
        clientSecret: 'google-secret',
        provider: OAuthProviderType.GOOGLE,
        environment: 'development',
        createdAt: new Date(),
        updatedAt: new Date()
      });

      MockOAuthProviderFactory.createProvider.mockReturnValue(mockGoogleProvider);

      await configManager.initialize();
    });

    it('should return provider if available', () => {
      const provider = configManager.getProvider(OAuthProviderType.GOOGLE);
      expect(provider).toBe(mockGoogleProvider);
    });

    it('should return null for unavailable provider', () => {
      const provider = configManager.getProvider(OAuthProviderType.GITHUB);
      expect(provider).toBeNull();
    });

    it('should throw error if not initialized', () => {
      const uninitializedManager = new OAuthConfigManager(environmentConfig);

      expect(() => {
        uninitializedManager.getProvider(OAuthProviderType.GOOGLE);
      }).toThrow('OAuth configuration not initialized. Call initialize() first.');
    });
  });

  describe('getAvailableProviders', () => {
    beforeEach(async () => {
      mockSecretsService.getOAuthCredentials
        .mockResolvedValueOnce({
          clientId: 'google-client-id',
          clientSecret: 'google-secret',
          provider: OAuthProviderType.GOOGLE,
          environment: 'development',
          createdAt: new Date(),
          updatedAt: new Date()
        })
        .mockResolvedValueOnce({
          clientId: 'github-client-id',
          clientSecret: 'github-secret',
          provider: OAuthProviderType.GITHUB,
          environment: 'development',
          createdAt: new Date(),
          updatedAt: new Date()
        });

      MockOAuthProviderFactory.createProvider
        .mockReturnValueOnce(mockGoogleProvider)
        .mockReturnValueOnce(mockGithubProvider);

      await configManager.initialize();
    });

    it('should return all available providers', () => {
      const providers = configManager.getAvailableProviders();
      expect(providers).toEqual([OAuthProviderType.GOOGLE, OAuthProviderType.GITHUB]);
    });

    it('should throw error if not initialized', () => {
      const uninitializedManager = new OAuthConfigManager(environmentConfig);

      expect(() => {
        uninitializedManager.getAvailableProviders();
      }).toThrow('OAuth configuration not initialized. Call initialize() first.');
    });
  });

  describe('isProviderAvailable', () => {
    beforeEach(async () => {
      mockSecretsService.getOAuthCredentials.mockResolvedValue({
        clientId: 'google-client-id',
        clientSecret: 'google-secret',
        provider: OAuthProviderType.GOOGLE,
        environment: 'development',
        createdAt: new Date(),
        updatedAt: new Date()
      });

      MockOAuthProviderFactory.createProvider.mockReturnValue(mockGoogleProvider);

      await configManager.initialize();
    });

    it('should return true for available provider', () => {
      expect(configManager.isProviderAvailable(OAuthProviderType.GOOGLE)).toBe(true);
    });

    it('should return false for unavailable provider', () => {
      expect(configManager.isProviderAvailable(OAuthProviderType.GITHUB)).toBe(false);
    });
  });

  describe('getClientConfig', () => {
    beforeEach(async () => {
      mockSecretsService.getOAuthCredentials
        .mockResolvedValueOnce({
          clientId: 'google-client-id',
          clientSecret: 'google-secret',
          provider: OAuthProviderType.GOOGLE,
          environment: 'development',
          createdAt: new Date(),
          updatedAt: new Date()
        })
        .mockResolvedValueOnce({
          clientId: 'github-client-id',
          clientSecret: 'github-secret',
          provider: OAuthProviderType.GITHUB,
          environment: 'development',
          createdAt: new Date(),
          updatedAt: new Date()
        });

      MockOAuthProviderFactory.createProvider
        .mockReturnValueOnce(mockGoogleProvider)
        .mockReturnValueOnce(mockGithubProvider);

      await configManager.initialize();
    });

    it('should return client configuration without secrets', () => {
      const clientConfig = configManager.getClientConfig();

      expect(clientConfig).toEqual({
        providers: [
          {
            type: OAuthProviderType.GOOGLE,
            clientId: 'google-client-id',
            scopes: ['email', 'profile']
          },
          {
            type: OAuthProviderType.GITHUB,
            clientId: 'github-client-id',
            scopes: ['user:email']
          }
        ],
        callbackUrls: {
          [OAuthProviderType.GOOGLE]: 'https://example.com/auth/callback/google',
          [OAuthProviderType.GITHUB]: 'https://example.com/auth/callback/github'
        }
      });
    });

    it('should throw error if not initialized', () => {
      const uninitializedManager = new OAuthConfigManager(environmentConfig);

      expect(() => {
        uninitializedManager.getClientConfig();
      }).toThrow('OAuth configuration not initialized. Call initialize() first.');
    });
  });

  describe('reload', () => {
    it('should reinitialize configuration', async () => {
      mockSecretsService.getOAuthCredentials.mockResolvedValue({
        clientId: 'google-client-id',
        clientSecret: 'google-secret',
        provider: OAuthProviderType.GOOGLE,
        environment: 'development',
        createdAt: new Date(),
        updatedAt: new Date()
      });

      MockOAuthProviderFactory.createProvider.mockReturnValue(mockGoogleProvider);

      await configManager.initialize();
      await configManager.reload();

      expect(mockSecretsService.clearCache).toHaveBeenCalled();
      expect(mockSecretsService.getOAuthCredentials).toHaveBeenCalledTimes(4); // 2 calls per initialize
    });
  });

  describe('validateConfiguration', () => {
    beforeEach(async () => {
      mockSecretsService.getOAuthCredentials.mockResolvedValue({
        clientId: 'google-client-id',
        clientSecret: 'google-secret',
        provider: OAuthProviderType.GOOGLE,
        environment: 'development',
        createdAt: new Date(),
        updatedAt: new Date()
      });

      MockOAuthProviderFactory.createProvider.mockReturnValue(mockGoogleProvider);

      await configManager.initialize();
    });

    it('should return valid configuration', () => {
      const validation = configManager.validateConfiguration();

      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    it('should return invalid configuration with errors', async () => {
      const invalidProvider = {
        ...mockGoogleProvider,
        validate: jest.fn(() => ({
          isValid: false,
          errors: ['Missing required scope: email', 'Invalid client ID']
        }))
      };

      // Reload with invalid provider
      MockOAuthProviderFactory.createProvider.mockReturnValue(invalidProvider);
      await configManager.reload();

      const validation = configManager.validateConfiguration();

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toEqual([
        {
          provider: OAuthProviderType.GOOGLE,
          errors: ['Missing required scope: email', 'Invalid client ID']
        }
      ]);
    });
  });
});

describe('OAuthConfigFactory', () => {
  beforeEach(() => {
    // Clear environment variables
    delete process.env.NODE_ENV;
    delete process.env.AWS_REGION;
    delete process.env.SECRETS_PREFIX;
  });

  describe('create', () => {
    it('should create OAuth configuration manager', () => {
      const manager = OAuthConfigFactory.create();
      expect(manager).toBeInstanceOf(OAuthConfigManager);
    });

    it('should use environment variables', () => {
      process.env.NODE_ENV = 'production';
      process.env.AWS_REGION = 'us-west-2';
      process.env.SECRETS_PREFIX = 'custom/oauth/';

      const manager = OAuthConfigFactory.create();
      expect(manager).toBeInstanceOf(OAuthConfigManager);
    });
  });

  describe('createForEnvironment', () => {
    it('should create configuration for development', () => {
      const manager = OAuthConfigFactory.createForEnvironment('development');
      expect(manager).toBeInstanceOf(OAuthConfigManager);
    });

    it('should create configuration for staging', () => {
      const manager = OAuthConfigFactory.createForEnvironment('staging');
      expect(manager).toBeInstanceOf(OAuthConfigManager);
    });

    it('should create configuration for production', () => {
      const manager = OAuthConfigFactory.createForEnvironment('production');
      expect(manager).toBeInstanceOf(OAuthConfigManager);
    });
  });
});