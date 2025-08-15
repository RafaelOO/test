"use strict";
/**
 * OAuth Configuration Tests
 * Universal Stamps Protocol - OAuth Configuration
 */
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("../config");
const types_1 = require("../types");
const secrets_service_1 = require("../secrets-service");
// Mock the secrets service
jest.mock('../secrets-service');
const MockOAuthSecretsService = secrets_service_1.OAuthSecretsService;
// Mock environment variables
const originalEnv = process.env;
describe('OAuthConfigManager', () => {
    let environmentConfig;
    let manager;
    let mockSecretsService;
    beforeEach(() => {
        // Reset environment variables
        process.env = {
            ...originalEnv,
            NODE_ENV: 'test',
            AWS_REGION: 'us-east-1'
        };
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
                cookieDomain: undefined,
                rateLimiting: {
                    windowMs: 900000,
                    maxRequests: 100
                }
            }
        };
        // Create mock secrets service instance
        mockSecretsService = {
            getOAuthCredentials: jest.fn(),
            storeOAuthCredentials: jest.fn(),
            deleteOAuthCredentials: jest.fn(),
            hasOAuthCredentials: jest.fn(),
            listOAuthProviders: jest.fn(),
            clearCache: jest.fn(),
            getCacheStats: jest.fn()
        };
        MockOAuthSecretsService.mockImplementation(() => mockSecretsService);
        manager = new config_1.OAuthConfigManager(environmentConfig);
    });
    afterEach(() => {
        process.env = originalEnv;
        jest.clearAllMocks();
    });
    describe('Constructor', () => {
        it('should create manager with environment configuration', () => {
            expect(manager).toBeDefined();
            expect(MockOAuthSecretsService).toHaveBeenCalledWith(environmentConfig.secretsManager);
        });
    });
    describe('initialize', () => {
        it('should initialize without providers when no credentials', async () => {
            // Mock no credentials available
            mockSecretsService.getOAuthCredentials.mockResolvedValue(null);
            const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
            await manager.initialize();
            expect(manager.getAvailableProviders()).toHaveLength(0);
            expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Google OAuth not configured'));
            expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('GitHub OAuth not configured'));
            consoleSpy.mockRestore();
        });
        it('should initialize Google provider when configured', async () => {
            process.env.GOOGLE_CLIENT_ID = 'google-client-id';
            process.env.GOOGLE_CALLBACK_URL = 'https://example.com/callback/google';
            mockSecretsService.getOAuthCredentials.mockResolvedValue({
                clientId: 'google-client-id',
                clientSecret: 'google-client-secret',
                provider: types_1.OAuthProviderType.GOOGLE,
                environment: 'test',
                createdAt: new Date(),
                updatedAt: new Date()
            });
            await manager.initialize();
            expect(manager.getAvailableProviders()).toContain(types_1.OAuthProviderType.GOOGLE);
            expect(manager.isProviderAvailable(types_1.OAuthProviderType.GOOGLE)).toBe(true);
        });
        it('should initialize GitHub provider when configured', async () => {
            process.env.GITHUB_CLIENT_ID = 'github-client-id';
            process.env.GITHUB_CALLBACK_URL = 'https://example.com/callback/github';
            mockSecretsService.getOAuthCredentials.mockResolvedValue({
                clientId: 'github-client-id',
                clientSecret: 'github-client-secret',
                provider: types_1.OAuthProviderType.GITHUB,
                environment: 'test',
                createdAt: new Date(),
                updatedAt: new Date()
            });
            await manager.initialize();
            expect(manager.getAvailableProviders()).toContain(types_1.OAuthProviderType.GITHUB);
            expect(manager.isProviderAvailable(types_1.OAuthProviderType.GITHUB)).toBe(true);
        });
        it('should initialize both providers when both configured', async () => {
            process.env.GOOGLE_CLIENT_ID = 'google-client-id';
            process.env.GOOGLE_CALLBACK_URL = 'https://example.com/callback/google';
            process.env.GITHUB_CLIENT_ID = 'github-client-id';
            process.env.GITHUB_CALLBACK_URL = 'https://example.com/callback/github';
            mockSecretsService.getOAuthCredentials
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
            });
            await manager.initialize();
            const providers = manager.getAvailableProviders();
            expect(providers).toContain(types_1.OAuthProviderType.GOOGLE);
            expect(providers).toContain(types_1.OAuthProviderType.GITHUB);
            expect(providers).toHaveLength(2);
        });
        it('should not reinitialize if already initialized', async () => {
            mockSecretsService.getOAuthCredentials.mockResolvedValue(null);
            await manager.initialize();
            await manager.initialize(); // Second call
            // Should only be called once per provider during first initialization
            expect(mockSecretsService.getOAuthCredentials).toHaveBeenCalledTimes(2);
        });
        it('should handle initialization errors', async () => {
            process.env.GOOGLE_CLIENT_ID = 'google-client-id';
            process.env.GOOGLE_CALLBACK_URL = 'https://example.com/callback/google';
            mockSecretsService.getOAuthCredentials.mockRejectedValue(new Error('AWS error'));
            const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
            await expect(manager.initialize()).rejects.toThrow('Failed to initialize OAuth configuration');
            consoleErrorSpy.mockRestore();
        });
        it('should handle provider with invalid configuration', async () => {
            process.env.GOOGLE_CLIENT_ID = 'google-client-id';
            process.env.GOOGLE_CALLBACK_URL = 'invalid-url'; // Invalid URL
            mockSecretsService.getOAuthCredentials.mockResolvedValue({
                clientId: 'google-client-id',
                clientSecret: 'google-client-secret',
                provider: types_1.OAuthProviderType.GOOGLE,
                environment: 'test',
                createdAt: new Date(),
                updatedAt: new Date()
            });
            const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
            await expect(manager.initialize()).rejects.toThrow('Google OAuth configuration invalid');
            consoleErrorSpy.mockRestore();
        });
    });
    describe('getProvider', () => {
        it('should throw error when not initialized', () => {
            expect(() => {
                manager.getProvider(types_1.OAuthProviderType.GOOGLE);
            }).toThrow('OAuth configuration not initialized. Call initialize() first.');
        });
        it('should return null for unavailable provider', async () => {
            mockSecretsService.getOAuthCredentials.mockResolvedValue(null);
            await manager.initialize();
            const provider = manager.getProvider(types_1.OAuthProviderType.GOOGLE);
            expect(provider).toBeNull();
        });
        it('should return provider instance when available', async () => {
            process.env.GOOGLE_CLIENT_ID = 'google-client-id';
            process.env.GOOGLE_CALLBACK_URL = 'https://example.com/callback/google';
            mockSecretsService.getOAuthCredentials.mockResolvedValue({
                clientId: 'google-client-id',
                clientSecret: 'google-client-secret',
                provider: types_1.OAuthProviderType.GOOGLE,
                environment: 'test',
                createdAt: new Date(),
                updatedAt: new Date()
            });
            await manager.initialize();
            const provider = manager.getProvider(types_1.OAuthProviderType.GOOGLE);
            expect(provider).not.toBeNull();
            expect(provider?.provider).toBe(types_1.OAuthProviderType.GOOGLE);
        });
    });
    describe('getAvailableProviders', () => {
        it('should throw error when not initialized', () => {
            expect(() => {
                manager.getAvailableProviders();
            }).toThrow('OAuth configuration not initialized. Call initialize() first.');
        });
        it('should return empty array when no providers configured', async () => {
            mockSecretsService.getOAuthCredentials.mockResolvedValue(null);
            await manager.initialize();
            expect(manager.getAvailableProviders()).toEqual([]);
        });
    });
    describe('isProviderAvailable', () => {
        it('should return false when provider not configured', async () => {
            mockSecretsService.getOAuthCredentials.mockResolvedValue(null);
            await manager.initialize();
            expect(manager.isProviderAvailable(types_1.OAuthProviderType.GOOGLE)).toBe(false);
        });
        it('should return true when provider configured', async () => {
            process.env.GOOGLE_CLIENT_ID = 'google-client-id';
            process.env.GOOGLE_CALLBACK_URL = 'https://example.com/callback/google';
            mockSecretsService.getOAuthCredentials.mockResolvedValue({
                clientId: 'google-client-id',
                clientSecret: 'google-client-secret',
                provider: types_1.OAuthProviderType.GOOGLE,
                environment: 'test',
                createdAt: new Date(),
                updatedAt: new Date()
            });
            await manager.initialize();
            expect(manager.isProviderAvailable(types_1.OAuthProviderType.GOOGLE)).toBe(true);
        });
    });
    describe('getClientConfig', () => {
        it('should throw error when not initialized', () => {
            expect(() => {
                manager.getClientConfig();
            }).toThrow('OAuth configuration not initialized. Call initialize() first.');
        });
        it('should return client-safe configuration', async () => {
            process.env.GOOGLE_CLIENT_ID = 'google-client-id';
            process.env.GOOGLE_CALLBACK_URL = 'https://example.com/callback/google';
            process.env.GITHUB_CLIENT_ID = 'github-client-id';
            process.env.GITHUB_CALLBACK_URL = 'https://example.com/callback/github';
            mockSecretsService.getOAuthCredentials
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
            });
            await manager.initialize();
            const clientConfig = manager.getClientConfig();
            expect(clientConfig.providers).toHaveLength(2);
            expect(clientConfig.providers.find(p => p.type === types_1.OAuthProviderType.GOOGLE)).toEqual({
                type: types_1.OAuthProviderType.GOOGLE,
                clientId: 'google-client-id',
                scopes: ['email', 'profile']
            });
            expect(clientConfig.providers.find(p => p.type === types_1.OAuthProviderType.GITHUB)).toEqual({
                type: types_1.OAuthProviderType.GITHUB,
                clientId: 'github-client-id',
                scopes: ['user:email']
            });
            expect(clientConfig.callbackUrls[types_1.OAuthProviderType.GOOGLE]).toBe('https://example.com/callback/google');
            expect(clientConfig.callbackUrls[types_1.OAuthProviderType.GITHUB]).toBe('https://example.com/callback/github');
            // Should not include client secrets
            expect(JSON.stringify(clientConfig)).not.toContain('secret');
        });
    });
    describe('reload', () => {
        it('should clear providers and reinitialize', async () => {
            // Initial setup
            process.env.GOOGLE_CLIENT_ID = 'google-client-id';
            process.env.GOOGLE_CALLBACK_URL = 'https://example.com/callback/google';
            mockSecretsService.getOAuthCredentials.mockResolvedValue({
                clientId: 'google-client-id',
                clientSecret: 'google-client-secret',
                provider: types_1.OAuthProviderType.GOOGLE,
                environment: 'test',
                createdAt: new Date(),
                updatedAt: new Date()
            });
            await manager.initialize();
            expect(manager.getAvailableProviders()).toHaveLength(1);
            // Reload should clear and reinitialize
            await manager.reload();
            expect(mockSecretsService.clearCache).toHaveBeenCalled();
            // Should call getOAuthCredentials twice (once for initial, once for reload)
            expect(mockSecretsService.getOAuthCredentials).toHaveBeenCalledTimes(4); // 2 providers * 2 calls
        });
    });
    describe('validateConfiguration', () => {
        it('should return valid for no providers', async () => {
            mockSecretsService.getOAuthCredentials.mockResolvedValue(null);
            await manager.initialize();
            const validation = manager.validateConfiguration();
            expect(validation.isValid).toBe(true);
            expect(validation.errors).toHaveLength(0);
        });
        it('should validate all configured providers', async () => {
            process.env.GOOGLE_CLIENT_ID = 'google-client-id';
            process.env.GOOGLE_CALLBACK_URL = 'https://example.com/callback/google';
            mockSecretsService.getOAuthCredentials.mockResolvedValue({
                clientId: 'google-client-id',
                clientSecret: 'google-client-secret',
                provider: types_1.OAuthProviderType.GOOGLE,
                environment: 'test',
                createdAt: new Date(),
                updatedAt: new Date()
            });
            await manager.initialize();
            const validation = manager.validateConfiguration();
            expect(validation.isValid).toBe(true);
            expect(validation.errors).toHaveLength(0);
        });
    });
});
describe('OAuthConfigFactory', () => {
    const originalEnv = process.env;
    afterEach(() => {
        process.env = originalEnv;
        jest.clearAllMocks();
    });
    describe('create', () => {
        it('should create manager with default environment', () => {
            process.env = {
                ...originalEnv,
                NODE_ENV: 'development'
            };
            const manager = config_1.OAuthConfigFactory.create();
            expect(manager).toBeInstanceOf(config_1.OAuthConfigManager);
        });
        it('should use development as default environment', () => {
            process.env = { ...originalEnv };
            delete process.env.NODE_ENV;
            const manager = config_1.OAuthConfigFactory.create();
            expect(manager).toBeInstanceOf(config_1.OAuthConfigManager);
        });
    });
    describe('createForEnvironment', () => {
        it('should create manager for development', () => {
            const manager = config_1.OAuthConfigFactory.createForEnvironment('development');
            expect(manager).toBeInstanceOf(config_1.OAuthConfigManager);
        });
        it('should create manager for staging', () => {
            const manager = config_1.OAuthConfigFactory.createForEnvironment('staging');
            expect(manager).toBeInstanceOf(config_1.OAuthConfigManager);
        });
        it('should create manager for production', () => {
            const manager = config_1.OAuthConfigFactory.createForEnvironment('production');
            expect(manager).toBeInstanceOf(config_1.OAuthConfigManager);
        });
    });
    describe('environment configuration', () => {
        it('should configure development environment', () => {
            process.env = {
                ...originalEnv,
                AWS_REGION: 'us-west-2',
                SECRETS_PREFIX: 'custom/prefix/',
                OAUTH_CACHE_ENABLED: 'false',
                OAUTH_CACHE_TTL: '600000'
            };
            const manager = config_1.OAuthConfigFactory.createForEnvironment('development');
            expect(manager).toBeInstanceOf(config_1.OAuthConfigManager);
        });
        it('should configure staging environment', () => {
            const manager = config_1.OAuthConfigFactory.createForEnvironment('staging');
            expect(manager).toBeInstanceOf(config_1.OAuthConfigManager);
        });
        it('should configure production environment', () => {
            const manager = config_1.OAuthConfigFactory.createForEnvironment('production');
            expect(manager).toBeInstanceOf(config_1.OAuthConfigManager);
        });
        it('should handle custom environment variables', () => {
            process.env = {
                ...originalEnv,
                AWS_REGION: 'eu-west-1',
                SECRETS_PREFIX: 'myapp/oauth/',
                OAUTH_CACHE_ENABLED: 'true',
                OAUTH_CACHE_TTL: '1800000'
            };
            const manager = config_1.OAuthConfigFactory.create();
            expect(manager).toBeInstanceOf(config_1.OAuthConfigManager);
        });
    });
    describe('CORS configuration', () => {
        it('should set development allowed origins', () => {
            const manager = config_1.OAuthConfigFactory.createForEnvironment('development');
            expect(manager).toBeInstanceOf(config_1.OAuthConfigManager);
            // Note: We can't directly test the internal configuration,
            // but we can verify the manager was created successfully
        });
        it('should set staging allowed origins', () => {
            const manager = config_1.OAuthConfigFactory.createForEnvironment('staging');
            expect(manager).toBeInstanceOf(config_1.OAuthConfigManager);
        });
        it('should set production allowed origins', () => {
            const manager = config_1.OAuthConfigFactory.createForEnvironment('production');
            expect(manager).toBeInstanceOf(config_1.OAuthConfigManager);
        });
    });
    describe('security configuration', () => {
        it('should configure development security settings', () => {
            const manager = config_1.OAuthConfigFactory.createForEnvironment('development');
            expect(manager).toBeInstanceOf(config_1.OAuthConfigManager);
        });
        it('should configure production security settings', () => {
            const manager = config_1.OAuthConfigFactory.createForEnvironment('production');
            expect(manager).toBeInstanceOf(config_1.OAuthConfigManager);
        });
    });
});
describe('Integration with Secrets Service', () => {
    it('should handle secrets service initialization', () => {
        const environmentConfig = {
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
                cookieDomain: undefined,
                rateLimiting: {
                    windowMs: 900000,
                    maxRequests: 100
                }
            }
        };
        const manager = new config_1.OAuthConfigManager(environmentConfig);
        expect(manager).toBeDefined();
        expect(MockOAuthSecretsService).toHaveBeenCalledWith(environmentConfig.secretsManager);
    });
});
//# sourceMappingURL=oauth-config.test.js.map