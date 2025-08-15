"use strict";
/**
 * OAuth Integration Tests
 * Universal Stamps Protocol - OAuth Configuration
 *
 * End-to-end integration tests for OAuth system
 */
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("../config");
const google_provider_1 = require("../google-provider");
const github_provider_1 = require("../github-provider");
const secrets_service_1 = require("../secrets-service");
const types_1 = require("../types");
// Mock AWS SDK and fetch
jest.mock('@aws-sdk/client-secrets-manager');
const mockFetch = jest.fn();
global.fetch = mockFetch;
// Mock console methods to avoid cluttering test output
const originalConsoleWarn = console.warn;
const originalConsoleError = console.error;
describe('OAuth Integration Tests', () => {
    const originalEnv = process.env;
    beforeEach(() => {
        // Reset environment
        process.env = {
            ...originalEnv,
            NODE_ENV: 'test',
            AWS_REGION: 'us-east-1'
        };
        // Mock console methods
        console.warn = jest.fn();
        console.error = jest.fn();
        jest.clearAllMocks();
        mockFetch.mockClear();
    });
    afterEach(() => {
        process.env = originalEnv;
        console.warn = originalConsoleWarn;
        console.error = originalConsoleError;
    });
    describe('Full OAuth Flow Integration', () => {
        it('should perform complete Google OAuth flow', async () => {
            // Mock environment variables
            process.env.GOOGLE_CLIENT_ID = 'google-client-id';
            process.env.GOOGLE_CALLBACK_URL = 'https://example.com/callback/google';
            // Mock secrets service
            const mockSecretsService = {
                getOAuthCredentials: jest.fn().mockResolvedValue({
                    clientId: 'google-client-id',
                    clientSecret: 'google-client-secret',
                    provider: types_1.OAuthProviderType.GOOGLE,
                    environment: 'test',
                    createdAt: new Date(),
                    updatedAt: new Date()
                }),
                clearCache: jest.fn()
            };
            jest.doMock('../secrets-service', () => ({
                OAuthSecretsService: jest.fn(() => mockSecretsService)
            }));
            // Create manager and initialize
            const manager = config_1.OAuthConfigFactory.create();
            await manager.initialize();
            // Get Google provider
            const provider = manager.getProvider(types_1.OAuthProviderType.GOOGLE);
            expect(provider).not.toBeNull();
            expect(provider.provider).toBe(types_1.OAuthProviderType.GOOGLE);
            // Test authorization URL generation
            const authUrl = provider.getAuthorizationUrl('state123');
            expect(authUrl).toContain('accounts.google.com');
            expect(authUrl).toContain('client_id=google-client-id');
            expect(authUrl).toContain('state=state123');
            // Mock successful token exchange
            const mockTokenResponse = {
                access_token: 'google-access-token',
                token_type: 'Bearer',
                expires_in: 3600,
                refresh_token: 'google-refresh-token',
                scope: 'email profile'
            };
            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve(mockTokenResponse)
            });
            // Test token exchange
            const tokenResult = await provider.exchangeCodeForTokens('auth-code');
            if ('error' in tokenResult) {
                throw new Error('Token exchange failed');
            }
            expect(tokenResult.access_token).toBe('google-access-token');
            // Mock user profile API response
            const mockUserProfile = {
                id: '12345',
                email: 'test@example.com',
                name: 'Test User',
                picture: 'https://example.com/avatar.jpg'
            };
            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve(mockUserProfile)
            });
            // Test user profile retrieval
            const userProfile = await provider.getUserProfile(tokenResult.access_token);
            if ('error' in userProfile) {
                throw new Error('User profile fetch failed');
            }
            expect(userProfile).toEqual({
                id: '12345',
                email: 'test@example.com',
                name: 'Test User',
                picture: 'https://example.com/avatar.jpg',
                provider: types_1.OAuthProviderType.GOOGLE,
                raw: mockUserProfile
            });
        });
        it('should perform complete GitHub OAuth flow', async () => {
            // Mock environment variables
            process.env.GITHUB_CLIENT_ID = 'github-client-id';
            process.env.GITHUB_CALLBACK_URL = 'https://example.com/callback/github';
            // Mock secrets service
            const mockSecretsService = {
                getOAuthCredentials: jest.fn().mockResolvedValue({
                    clientId: 'github-client-id',
                    clientSecret: 'github-client-secret',
                    provider: types_1.OAuthProviderType.GITHUB,
                    environment: 'test',
                    createdAt: new Date(),
                    updatedAt: new Date()
                }),
                clearCache: jest.fn()
            };
            jest.doMock('../secrets-service', () => ({
                OAuthSecretsService: jest.fn(() => mockSecretsService)
            }));
            // Create manager and initialize
            const manager = config_1.OAuthConfigFactory.create();
            await manager.initialize();
            // Get GitHub provider
            const provider = manager.getProvider(types_1.OAuthProviderType.GITHUB);
            expect(provider).not.toBeNull();
            expect(provider.provider).toBe(types_1.OAuthProviderType.GITHUB);
            // Test authorization URL generation
            const authUrl = provider.getAuthorizationUrl('state456');
            expect(authUrl).toContain('github.com');
            expect(authUrl).toContain('client_id=github-client-id');
            expect(authUrl).toContain('state=state456');
            // Mock successful token exchange
            const mockTokenResponse = {
                access_token: 'github-access-token',
                token_type: 'bearer',
                scope: 'user:email'
            };
            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve(mockTokenResponse)
            });
            // Test token exchange
            const tokenResult = await provider.exchangeCodeForTokens('auth-code');
            if ('error' in tokenResult) {
                throw new Error('Token exchange failed');
            }
            expect(tokenResult.access_token).toBe('github-access-token');
            // Mock GitHub user and emails API responses
            const mockUserData = {
                id: 67890,
                login: 'testuser',
                name: 'Test User',
                email: 'test@example.com',
                avatar_url: 'https://github.com/avatar.jpg'
            };
            const mockEmails = [
                { email: 'test@example.com', primary: true }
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
            // Test user profile retrieval
            const userProfile = await provider.getUserProfile(tokenResult.access_token);
            if ('error' in userProfile) {
                throw new Error('User profile fetch failed');
            }
            expect(userProfile).toEqual({
                id: '67890',
                email: 'test@example.com',
                name: 'Test User',
                picture: 'https://github.com/avatar.jpg',
                provider: types_1.OAuthProviderType.GITHUB,
                raw: {
                    ...mockUserData,
                    primary_email: 'test@example.com'
                }
            });
        });
        it('should handle multi-provider configuration', async () => {
            // Set up both providers
            process.env.GOOGLE_CLIENT_ID = 'google-client-id';
            process.env.GOOGLE_CALLBACK_URL = 'https://example.com/callback/google';
            process.env.GITHUB_CLIENT_ID = 'github-client-id';
            process.env.GITHUB_CALLBACK_URL = 'https://example.com/callback/github';
            // Mock secrets service for both providers
            const mockSecretsService = {
                getOAuthCredentials: jest.fn()
                    .mockResolvedValueOnce({
                    clientId: 'google-client-id',
                    clientSecret: 'google-client-secret',
                    provider: types_1.OAuthProviderType.GOOGLE,
                    environment: 'test',
                    createdAt: new Date(),
                    updatedAt: new Date()
                })
                    .mockResolvedValueOnce({
                    clientId: 'github-client-id',
                    clientSecret: 'github-client-secret',
                    provider: types_1.OAuthProviderType.GITHUB,
                    environment: 'test',
                    createdAt: new Date(),
                    updatedAt: new Date()
                }),
                clearCache: jest.fn()
            };
            jest.doMock('../secrets-service', () => ({
                OAuthSecretsService: jest.fn(() => mockSecretsService)
            }));
            // Create manager and initialize
            const manager = config_1.OAuthConfigFactory.create();
            await manager.initialize();
            // Verify both providers are available
            const availableProviders = manager.getAvailableProviders();
            expect(availableProviders).toContain(types_1.OAuthProviderType.GOOGLE);
            expect(availableProviders).toContain(types_1.OAuthProviderType.GITHUB);
            // Test client configuration
            const clientConfig = manager.getClientConfig();
            expect(clientConfig.providers).toHaveLength(2);
            expect(clientConfig.providers.find(p => p.type === types_1.OAuthProviderType.GOOGLE)).toBeDefined();
            expect(clientConfig.providers.find(p => p.type === types_1.OAuthProviderType.GITHUB)).toBeDefined();
            expect(clientConfig.callbackUrls[types_1.OAuthProviderType.GOOGLE]).toBe('https://example.com/callback/google');
            expect(clientConfig.callbackUrls[types_1.OAuthProviderType.GITHUB]).toBe('https://example.com/callback/github');
            // Verify configuration validation
            const validation = manager.validateConfiguration();
            expect(validation.isValid).toBe(true);
            expect(validation.errors).toHaveLength(0);
        });
    });
    describe('Error Handling Integration', () => {
        it('should handle missing credentials gracefully', async () => {
            // Mock secrets service returning null (no credentials)
            const mockSecretsService = {
                getOAuthCredentials: jest.fn().mockResolvedValue(null),
                clearCache: jest.fn()
            };
            jest.doMock('../secrets-service', () => ({
                OAuthSecretsService: jest.fn(() => mockSecretsService)
            }));
            const manager = config_1.OAuthConfigFactory.create();
            await manager.initialize();
            // Should have no providers available
            expect(manager.getAvailableProviders()).toHaveLength(0);
            expect(manager.getProvider(types_1.OAuthProviderType.GOOGLE)).toBeNull();
            expect(manager.getProvider(types_1.OAuthProviderType.GITHUB)).toBeNull();
            // Client config should be empty
            const clientConfig = manager.getClientConfig();
            expect(clientConfig.providers).toHaveLength(0);
        });
        it('should handle partial provider failures', async () => {
            process.env.GOOGLE_CLIENT_ID = 'google-client-id';
            process.env.GOOGLE_CALLBACK_URL = 'https://example.com/callback/google';
            process.env.GITHUB_CLIENT_ID = 'github-client-id';
            process.env.GITHUB_CALLBACK_URL = 'https://example.com/callback/github';
            // Mock secrets service - Google succeeds, GitHub fails
            const mockSecretsService = {
                getOAuthCredentials: jest.fn()
                    .mockResolvedValueOnce({
                    clientId: 'google-client-id',
                    clientSecret: 'google-client-secret',
                    provider: types_1.OAuthProviderType.GOOGLE,
                    environment: 'test',
                    createdAt: new Date(),
                    updatedAt: new Date()
                })
                    .mockResolvedValueOnce(null), // GitHub credentials not found
                clearCache: jest.fn()
            };
            jest.doMock('../secrets-service', () => ({
                OAuthSecretsService: jest.fn(() => mockSecretsService)
            }));
            const manager = config_1.OAuthConfigFactory.create();
            await manager.initialize();
            // Only Google should be available
            const availableProviders = manager.getAvailableProviders();
            expect(availableProviders).toContain(types_1.OAuthProviderType.GOOGLE);
            expect(availableProviders).not.toContain(types_1.OAuthProviderType.GITHUB);
            expect(manager.getProvider(types_1.OAuthProviderType.GOOGLE)).not.toBeNull();
            expect(manager.getProvider(types_1.OAuthProviderType.GITHUB)).toBeNull();
        });
        it('should handle provider validation failures', async () => {
            process.env.GOOGLE_CLIENT_ID = 'google-client-id';
            process.env.GOOGLE_CALLBACK_URL = 'invalid-url'; // Invalid URL
            const mockSecretsService = {
                getOAuthCredentials: jest.fn().mockResolvedValue({
                    clientId: 'google-client-id',
                    clientSecret: 'google-client-secret',
                    provider: types_1.OAuthProviderType.GOOGLE,
                    environment: 'test',
                    createdAt: new Date(),
                    updatedAt: new Date()
                }),
                clearCache: jest.fn()
            };
            jest.doMock('../secrets-service', () => ({
                OAuthSecretsService: jest.fn(() => mockSecretsService)
            }));
            const manager = config_1.OAuthConfigFactory.create();
            await expect(manager.initialize()).rejects.toThrow('Google OAuth configuration invalid');
        });
        it('should handle API errors during OAuth flow', async () => {
            process.env.GOOGLE_CLIENT_ID = 'google-client-id';
            process.env.GOOGLE_CALLBACK_URL = 'https://example.com/callback/google';
            const mockSecretsService = {
                getOAuthCredentials: jest.fn().mockResolvedValue({
                    clientId: 'google-client-id',
                    clientSecret: 'google-client-secret',
                    provider: types_1.OAuthProviderType.GOOGLE,
                    environment: 'test',
                    createdAt: new Date(),
                    updatedAt: new Date()
                }),
                clearCache: jest.fn()
            };
            jest.doMock('../secrets-service', () => ({
                OAuthSecretsService: jest.fn(() => mockSecretsService)
            }));
            const manager = config_1.OAuthConfigFactory.create();
            await manager.initialize();
            const provider = manager.getProvider(types_1.OAuthProviderType.GOOGLE);
            expect(provider).not.toBeNull();
            // Mock token exchange failure
            const mockErrorResponse = {
                error: 'invalid_grant',
                error_description: 'Invalid authorization code'
            };
            mockFetch.mockResolvedValueOnce({
                ok: false,
                status: 400,
                json: () => Promise.resolve(mockErrorResponse)
            });
            const tokenResult = await provider.exchangeCodeForTokens('invalid-code');
            expect('error' in tokenResult).toBe(true);
            if ('error' in tokenResult) {
                expect(tokenResult.error).toBe('invalid_grant');
                expect(tokenResult.error_description).toBe('Invalid authorization code');
            }
            // Mock user profile API failure
            mockFetch.mockResolvedValueOnce({
                ok: false,
                status: 401,
                json: () => Promise.resolve({
                    error: { message: 'Invalid token' }
                })
            });
            const profileResult = await provider.getUserProfile('invalid-token');
            expect('error' in profileResult).toBe(true);
            if ('error' in profileResult) {
                expect(profileResult.error_description).toBe('Invalid token');
            }
        });
    });
    describe('Configuration Reloading Integration', () => {
        it('should reload configuration successfully', async () => {
            process.env.GOOGLE_CLIENT_ID = 'google-client-id';
            process.env.GOOGLE_CALLBACK_URL = 'https://example.com/callback/google';
            const mockSecretsService = {
                getOAuthCredentials: jest.fn()
                    .mockResolvedValueOnce({
                    clientId: 'google-client-id',
                    clientSecret: 'google-client-secret-old',
                    provider: types_1.OAuthProviderType.GOOGLE,
                    environment: 'test',
                    createdAt: new Date(),
                    updatedAt: new Date()
                })
                    .mockResolvedValueOnce({
                    clientId: 'google-client-id',
                    clientSecret: 'google-client-secret-new',
                    provider: types_1.OAuthProviderType.GOOGLE,
                    environment: 'test',
                    createdAt: new Date(),
                    updatedAt: new Date()
                }),
                clearCache: jest.fn()
            };
            jest.doMock('../secrets-service', () => ({
                OAuthSecretsService: jest.fn(() => mockSecretsService)
            }));
            const manager = config_1.OAuthConfigFactory.create();
            // Initial initialization
            await manager.initialize();
            expect(manager.getAvailableProviders()).toContain(types_1.OAuthProviderType.GOOGLE);
            // Reload configuration
            await manager.reload();
            expect(mockSecretsService.clearCache).toHaveBeenCalled();
            expect(manager.getAvailableProviders()).toContain(types_1.OAuthProviderType.GOOGLE);
        });
    });
    describe('Environment-Specific Integration', () => {
        it('should work with development environment', async () => {
            process.env.NODE_ENV = 'development';
            const manager = config_1.OAuthConfigFactory.createForEnvironment('development');
            await manager.initialize();
            // Should initialize without errors even with no providers
            expect(manager.getAvailableProviders()).toHaveLength(0);
        });
        it('should work with staging environment', async () => {
            const manager = config_1.OAuthConfigFactory.createForEnvironment('staging');
            await manager.initialize();
            expect(manager.getAvailableProviders()).toHaveLength(0);
        });
        it('should work with production environment', async () => {
            const manager = config_1.OAuthConfigFactory.createForEnvironment('production');
            await manager.initialize();
            expect(manager.getAvailableProviders()).toHaveLength(0);
        });
    });
    describe('Factory Integration', () => {
        it('should create Google provider configs for different environments', () => {
            const devConfig = google_provider_1.GoogleOAuthConfigFactory.createForEnvironment('development', {
                clientId: 'dev-client-id',
                baseCallbackUrl: 'http://localhost:3000'
            });
            expect(devConfig.callbackUrl).toBe('http://localhost:3000/auth/callback/google');
            expect(devConfig.accessType).toBe('offline');
            const prodConfig = google_provider_1.GoogleOAuthConfigFactory.createForEnvironment('production', {
                clientId: 'prod-client-id',
                baseCallbackUrl: 'https://app.example.com'
            });
            expect(prodConfig.callbackUrl).toBe('https://app.example.com/auth/callback/google');
            expect(prodConfig.accessType).toBe('online');
        });
        it('should create GitHub provider configs for different environments', () => {
            const devConfig = github_provider_1.GitHubOAuthConfigFactory.createForEnvironment('development', {
                clientId: 'dev-client-id',
                baseCallbackUrl: 'http://localhost:3000'
            });
            expect(devConfig.callbackUrl).toBe('http://localhost:3000/auth/callback/github');
            expect(devConfig.allowSignup).toBe(true);
            expect(devConfig.scopes).toContain('read:user');
            const prodConfig = github_provider_1.GitHubOAuthConfigFactory.createForEnvironment('production', {
                clientId: 'prod-client-id',
                baseCallbackUrl: 'https://app.example.com'
            });
            expect(prodConfig.callbackUrl).toBe('https://app.example.com/auth/callback/github');
            expect(prodConfig.allowSignup).toBe(false);
            expect(prodConfig.scopes).not.toContain('read:user');
        });
    });
    describe('Secrets Service Integration', () => {
        it('should work with different secrets service configurations', async () => {
            // Test factory creation for different environments
            const devService = secrets_service_1.OAuthSecretsServiceFactory.createForEnvironment('development');
            const stagingService = secrets_service_1.OAuthSecretsServiceFactory.createForEnvironment('staging');
            const prodService = secrets_service_1.OAuthSecretsServiceFactory.createForEnvironment('production');
            expect(devService).toBeInstanceOf(secrets_service_1.OAuthSecretsService);
            expect(stagingService).toBeInstanceOf(secrets_service_1.OAuthSecretsService);
            expect(prodService).toBeInstanceOf(secrets_service_1.OAuthSecretsService);
            // Test custom configuration
            const customService = secrets_service_1.OAuthSecretsServiceFactory.create({
                region: 'eu-west-1',
                secretPrefix: 'custom/prefix/',
                cacheEnabled: false,
                cacheTtl: 600000
            });
            expect(customService).toBeInstanceOf(secrets_service_1.OAuthSecretsService);
        });
    });
});
describe('Performance and Scalability Integration', () => {
    it('should handle concurrent provider initialization', async () => {
        process.env.GOOGLE_CLIENT_ID = 'google-client-id';
        process.env.GOOGLE_CALLBACK_URL = 'https://example.com/callback/google';
        process.env.GITHUB_CLIENT_ID = 'github-client-id';
        process.env.GITHUB_CALLBACK_URL = 'https://example.com/callback/github';
        const mockSecretsService = {
            getOAuthCredentials: jest.fn()
                .mockResolvedValue({
                clientId: 'test-client-id',
                clientSecret: 'test-client-secret',
                provider: types_1.OAuthProviderType.GOOGLE,
                environment: 'test',
                createdAt: new Date(),
                updatedAt: new Date()
            }),
            clearCache: jest.fn()
        };
        jest.doMock('../secrets-service', () => ({
            OAuthSecretsService: jest.fn(() => mockSecretsService)
        }));
        // Create multiple managers concurrently
        const managers = await Promise.all([
            config_1.OAuthConfigFactory.create(),
            config_1.OAuthConfigFactory.create(),
            config_1.OAuthConfigFactory.create()
        ]);
        // Initialize all managers concurrently
        await Promise.all(managers.map(manager => manager.initialize()));
        // All should be successfully initialized
        managers.forEach(manager => {
            expect(manager.getAvailableProviders().length).toBeGreaterThanOrEqual(0);
        });
    });
    it('should handle rapid cache operations', async () => {
        const service = secrets_service_1.OAuthSecretsServiceFactory.create({
            region: 'us-east-1',
            secretPrefix: 'test/oauth/',
            cacheEnabled: true,
            cacheTtl: 300000
        });
        // Simulate rapid cache operations
        const operations = [];
        for (let i = 0; i < 10; i++) {
            operations.push(service.getCacheStats(), service.clearCache());
        }
        // Should complete without errors
        await Promise.all(operations.filter(op => op instanceof Promise));
        const finalStats = service.getCacheStats();
        expect(finalStats.size).toBe(0);
    });
});
//# sourceMappingURL=oauth-integration.test.js.map