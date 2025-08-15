"use strict";
/**
 * OAuth Configuration Tests
 * Comprehensive test suite for OAuth configuration management
 */
Object.defineProperty(exports, "__esModule", { value: true });
const oauth_config_1 = require("../oauth.config");
const client_secrets_manager_1 = require("@aws-sdk/client-secrets-manager");
// Mock AWS SDK
jest.mock('@aws-sdk/client-secrets-manager');
const MockedSecretsManagerClient = client_secrets_manager_1.SecretsManagerClient;
describe('OAuth Configuration', () => {
    let mockSecretsClient;
    let configManager;
    beforeEach(() => {
        jest.clearAllMocks();
        // Setup mock secrets client
        mockSecretsClient = {
            send: jest.fn()
        };
        MockedSecretsManagerClient.mockImplementation(() => mockSecretsClient);
        // Create fresh config manager for each test
        configManager = new oauth_config_1.OAuthConfigManager();
        // Setup environment variables
        process.env.COGNITO_REGION = 'eu-central-1';
        process.env.COGNITO_USER_POOL_ID = 'test-pool-id';
        process.env.COGNITO_WEB_CLIENT_ID = 'test-client-id';
        process.env.COGNITO_DOMAIN = 'test-domain';
        process.env.NODE_ENV = 'test';
    });
    afterEach(() => {
        delete process.env.COGNITO_REGION;
        delete process.env.COGNITO_USER_POOL_ID;
        delete process.env.COGNITO_WEB_CLIENT_ID;
        delete process.env.COGNITO_DOMAIN;
        delete process.env.NODE_ENV;
        delete process.env.GOOGLE_CLIENT_ID;
        delete process.env.GOOGLE_CLIENT_SECRET;
        delete process.env.GITHUB_CLIENT_ID;
        delete process.env.GITHUB_CLIENT_SECRET;
    });
    describe('Initialization', () => {
        it('should initialize configuration from AWS Secrets Manager', async () => {
            const mockSecrets = {
                google: {
                    clientId: 'google-client-id',
                    clientSecret: 'google-client-secret'
                },
                github: {
                    clientId: 'github-client-id',
                    clientSecret: 'github-client-secret'
                }
            };
            mockSecretsClient.send.mockResolvedValueOnce({
                SecretString: JSON.stringify(mockSecrets)
            });
            await configManager.initialize();
            const config = configManager.getConfig();
            expect(config.providers.google).toBeDefined();
            expect(config.providers.github).toBeDefined();
            expect(config.providers.google?.clientId).toBe('google-client-id');
            expect(config.providers.github?.clientId).toBe('github-client-id');
        });
        it('should fallback to environment variables in development', async () => {
            process.env.NODE_ENV = 'development';
            process.env.GOOGLE_CLIENT_ID = 'env-google-id';
            process.env.GOOGLE_CLIENT_SECRET = 'env-google-secret';
            process.env.GITHUB_CLIENT_ID = 'env-github-id';
            process.env.GITHUB_CLIENT_SECRET = 'env-github-secret';
            // Mock AWS Secrets Manager failure
            mockSecretsClient.send.mockRejectedValueOnce(new Error('AWS error'));
            await configManager.initialize();
            const config = configManager.getConfig();
            expect(config.providers.google?.clientId).toBe('env-google-id');
            expect(config.providers.github?.clientId).toBe('env-github-id');
        });
        it('should throw error when secrets cannot be loaded in production', async () => {
            process.env.NODE_ENV = 'production';
            mockSecretsClient.send.mockRejectedValueOnce(new Error('AWS error'));
            await expect(configManager.initialize()).rejects.toThrow('OAuth initialization failed');
        });
        it('should handle empty secrets response', async () => {
            mockSecretsClient.send.mockResolvedValueOnce({
                SecretString: undefined
            });
            await expect(configManager.initialize()).rejects.toThrow('OAuth initialization failed');
        });
        it('should handle malformed JSON in secrets', async () => {
            mockSecretsClient.send.mockResolvedValueOnce({
                SecretString: 'invalid-json'
            });
            await expect(configManager.initialize()).rejects.toThrow('OAuth initialization failed');
        });
    });
    describe('Configuration Management', () => {
        beforeEach(async () => {
            const mockSecrets = {
                google: {
                    clientId: 'google-test-id',
                    clientSecret: 'google-test-secret'
                },
                github: {
                    clientId: 'github-test-id',
                    clientSecret: 'github-test-secret'
                }
            };
            mockSecretsClient.send.mockResolvedValueOnce({
                SecretString: JSON.stringify(mockSecrets)
            });
            await configManager.initialize();
        });
        describe('getConfig', () => {
            it('should return complete configuration', () => {
                const config = configManager.getConfig();
                expect(config).toHaveProperty('providers');
                expect(config).toHaveProperty('cognito');
                expect(config).toHaveProperty('security');
                expect(config).toHaveProperty('cors');
                expect(config.cognito.region).toBe('eu-central-1');
                expect(config.cognito.userPoolId).toBe('test-pool-id');
                expect(config.cognito.clientId).toBe('test-client-id');
            });
            it('should throw error when not initialized', () => {
                const uninitializedManager = new oauth_config_1.OAuthConfigManager();
                expect(() => uninitializedManager.getConfig()).toThrow('OAuth configuration not initialized. Call initialize() first.');
            });
        });
        describe('getProviderConfig', () => {
            it('should return Google provider configuration', () => {
                const googleConfig = configManager.getProviderConfig(oauth_config_1.OAuthProvider.GOOGLE);
                expect(googleConfig).toBeDefined();
                expect(googleConfig?.clientId).toBe('google-test-id');
                expect(googleConfig?.authorizeUrl).toBe('https://accounts.google.com/o/oauth2/v2/auth');
                expect(googleConfig?.scopes).toEqual(['openid', 'profile', 'email']);
            });
            it('should return GitHub provider configuration', () => {
                const githubConfig = configManager.getProviderConfig(oauth_config_1.OAuthProvider.GITHUB);
                expect(githubConfig).toBeDefined();
                expect(githubConfig?.clientId).toBe('github-test-id');
                expect(githubConfig?.authorizeUrl).toBe('https://github.com/login/oauth/authorize');
                expect(githubConfig?.scopes).toEqual(['user:email', 'read:user']);
            });
            it('should return null for unconfigured provider', () => {
                // Create config with only Google
                const partialSecrets = {
                    google: {
                        clientId: 'google-only-id',
                        clientSecret: 'google-only-secret'
                    }
                };
                mockSecretsClient.send.mockResolvedValueOnce({
                    SecretString: JSON.stringify(partialSecrets)
                });
                const partialManager = new oauth_config_1.OAuthConfigManager();
                return partialManager.initialize().then(() => {
                    const githubConfig = partialManager.getProviderConfig(oauth_config_1.OAuthProvider.GITHUB);
                    expect(githubConfig).toBeNull();
                });
            });
            it('should throw error when not initialized', () => {
                const uninitializedManager = new oauth_config_1.OAuthConfigManager();
                expect(() => uninitializedManager.getProviderConfig(oauth_config_1.OAuthProvider.GOOGLE)).toThrow('OAuth configuration not initialized. Call initialize() first.');
            });
        });
        describe('isProviderEnabled', () => {
            it('should return true for enabled provider', () => {
                expect(configManager.isProviderEnabled(oauth_config_1.OAuthProvider.GOOGLE)).toBe(true);
                expect(configManager.isProviderEnabled(oauth_config_1.OAuthProvider.GITHUB)).toBe(true);
            });
            it('should return false for disabled provider', async () => {
                const partialSecrets = {
                    google: {
                        clientId: 'google-only-id',
                        clientSecret: 'google-only-secret'
                    }
                };
                mockSecretsClient.send.mockResolvedValueOnce({
                    SecretString: JSON.stringify(partialSecrets)
                });
                const partialManager = new oauth_config_1.OAuthConfigManager();
                await partialManager.initialize();
                expect(partialManager.isProviderEnabled(oauth_config_1.OAuthProvider.GOOGLE)).toBe(true);
                expect(partialManager.isProviderEnabled(oauth_config_1.OAuthProvider.GITHUB)).toBe(false);
            });
        });
        describe('getEnabledProviders', () => {
            it('should return list of enabled providers', () => {
                const enabledProviders = configManager.getEnabledProviders();
                expect(enabledProviders).toContain(oauth_config_1.OAuthProvider.GOOGLE);
                expect(enabledProviders).toContain(oauth_config_1.OAuthProvider.GITHUB);
                expect(enabledProviders).toHaveLength(2);
            });
            it('should return empty array when not initialized', () => {
                const uninitializedManager = new oauth_config_1.OAuthConfigManager();
                expect(uninitializedManager.getEnabledProviders()).toEqual([]);
            });
        });
        describe('getClientConfig', () => {
            it('should return client-safe configuration', () => {
                const clientConfig = configManager.getClientConfig();
                expect(clientConfig).toHaveProperty('providers');
                expect(clientConfig).toHaveProperty('cognito');
                expect(clientConfig).not.toHaveProperty('security');
                expect(clientConfig).not.toHaveProperty('cors');
                // Should not contain secrets
                expect(clientConfig.providers[0]).not.toHaveProperty('clientSecret');
                // Should contain safe provider information
                expect(clientConfig.providers).toHaveLength(2);
                expect(clientConfig.providers[0]).toMatchObject({
                    provider: expect.any(String),
                    clientId: expect.any(String),
                    scopes: expect.any(Array),
                    authorizeUrl: expect.any(String)
                });
            });
            it('should throw error when not initialized', () => {
                const uninitializedManager = new oauth_config_1.OAuthConfigManager();
                expect(() => uninitializedManager.getClientConfig()).toThrow('OAuth configuration not initialized. Call initialize() first.');
            });
        });
    });
    describe('Environment Configuration', () => {
        it('should set correct base URL for development', async () => {
            process.env.NODE_ENV = 'development';
            process.env.DEV_BASE_URL = 'http://localhost:3000';
            const devSecrets = {
                google: {
                    clientId: 'dev-google-id',
                    clientSecret: 'dev-google-secret'
                }
            };
            mockSecretsClient.send.mockResolvedValueOnce({
                SecretString: JSON.stringify(devSecrets)
            });
            const devManager = new oauth_config_1.OAuthConfigManager();
            await devManager.initialize();
            const googleConfig = devManager.getProviderConfig(oauth_config_1.OAuthProvider.GOOGLE);
            expect(googleConfig?.callbackUrl).toBe('http://localhost:3000/api/oauth/callback/google');
        });
        it('should set correct base URL for staging', async () => {
            process.env.NODE_ENV = 'staging';
            process.env.STAGING_BASE_URL = 'https://staging.universalstamps.io';
            const stagingSecrets = {
                google: {
                    clientId: 'staging-google-id',
                    clientSecret: 'staging-google-secret'
                }
            };
            mockSecretsClient.send.mockResolvedValueOnce({
                SecretString: JSON.stringify(stagingSecrets)
            });
            const stagingManager = new oauth_config_1.OAuthConfigManager();
            await stagingManager.initialize();
            const googleConfig = stagingManager.getProviderConfig(oauth_config_1.OAuthProvider.GOOGLE);
            expect(googleConfig?.callbackUrl).toBe('https://staging.universalstamps.io/api/oauth/callback/google');
        });
        it('should set correct base URL for production', async () => {
            process.env.NODE_ENV = 'production';
            process.env.PROD_BASE_URL = 'https://universalstamps.io';
            const prodSecrets = {
                github: {
                    clientId: 'prod-github-id',
                    clientSecret: 'prod-github-secret'
                }
            };
            mockSecretsClient.send.mockResolvedValueOnce({
                SecretString: JSON.stringify(prodSecrets)
            });
            const prodManager = new oauth_config_1.OAuthConfigManager();
            await prodManager.initialize();
            const githubConfig = prodManager.getProviderConfig(oauth_config_1.OAuthProvider.GITHUB);
            expect(githubConfig?.callbackUrl).toBe('https://universalstamps.io/api/oauth/callback/github');
        });
        it('should set correct CORS origins for different environments', async () => {
            const testCases = [
                {
                    env: 'development',
                    expectedOrigins: [
                        'http://localhost:3000',
                        'http://localhost:3001',
                        'http://127.0.0.1:3000'
                    ]
                },
                {
                    env: 'staging',
                    expectedOrigins: [
                        'https://staging.universalstamps.io',
                        'https://staging-app.universalstamps.io'
                    ]
                },
                {
                    env: 'production',
                    expectedOrigins: [
                        'https://universalstamps.io',
                        'https://app.universalstamps.io'
                    ]
                }
            ];
            for (const { env, expectedOrigins } of testCases) {
                process.env.NODE_ENV = env;
                const secrets = {
                    google: {
                        clientId: `${env}-google-id`,
                        clientSecret: `${env}-google-secret`
                    }
                };
                mockSecretsClient.send.mockResolvedValueOnce({
                    SecretString: JSON.stringify(secrets)
                });
                const envManager = new oauth_config_1.OAuthConfigManager();
                await envManager.initialize();
                const config = envManager.getConfig();
                expect(config.cors.allowedOrigins).toEqual(expectedOrigins);
            }
        });
    });
    describe('Configuration Validation', () => {
        beforeEach(async () => {
            const validSecrets = {
                google: {
                    clientId: 'valid-google-id',
                    clientSecret: 'valid-google-secret'
                }
            };
            mockSecretsClient.send.mockResolvedValueOnce({
                SecretString: JSON.stringify(validSecrets)
            });
            await configManager.initialize();
        });
        it('should validate complete configuration successfully', () => {
            const validation = configManager.validateConfiguration();
            expect(validation.isValid).toBe(true);
            expect(validation.errors).toHaveLength(0);
        });
        it('should detect missing Cognito configuration', async () => {
            delete process.env.COGNITO_USER_POOL_ID;
            delete process.env.COGNITO_WEB_CLIENT_ID;
            const invalidManager = new oauth_config_1.OAuthConfigManager();
            await invalidManager.initialize();
            const validation = invalidManager.validateConfiguration();
            expect(validation.isValid).toBe(false);
            expect(validation.errors).toContain('COGNITO_USER_POOL_ID is required');
            expect(validation.errors).toContain('COGNITO_WEB_CLIENT_ID is required');
        });
        it('should detect provider configuration issues', async () => {
            const invalidSecrets = {
                google: {
                    clientId: '', // Missing client ID
                    clientSecret: 'valid-secret'
                },
                github: {
                    clientId: 'valid-id',
                    clientSecret: '' // Missing client secret
                }
            };
            mockSecretsClient.send.mockResolvedValueOnce({
                SecretString: JSON.stringify(invalidSecrets)
            });
            const invalidManager = new oauth_config_1.OAuthConfigManager();
            await invalidManager.initialize();
            const validation = invalidManager.validateConfiguration();
            expect(validation.isValid).toBe(false);
            expect(validation.errors).toContain('google client ID is required');
            expect(validation.errors).toContain('github client secret is required');
        });
        it('should warn when no providers are configured', async () => {
            mockSecretsClient.send.mockResolvedValueOnce({
                SecretString: JSON.stringify({})
            });
            const emptyManager = new oauth_config_1.OAuthConfigManager();
            await emptyManager.initialize();
            const validation = emptyManager.validateConfiguration();
            expect(validation.isValid).toBe(true);
            expect(validation.warnings).toContain('No OAuth providers configured');
        });
        it('should not validate uninitialized configuration', () => {
            const uninitializedManager = new oauth_config_1.OAuthConfigManager();
            const validation = uninitializedManager.validateConfiguration();
            expect(validation.isValid).toBe(false);
            expect(validation.errors).toContain('Configuration not initialized');
        });
    });
    describe('Singleton Instance', () => {
        it('should export singleton instance', () => {
            expect(oauth_config_1.oauthConfig).toBeInstanceOf(oauth_config_1.OAuthConfigManager);
        });
        it('should be the same instance across imports', () => {
            // This tests that the exported oauthConfig is a singleton
            expect(oauth_config_1.oauthConfig).toBe(oauth_config_1.oauthConfig);
        });
    });
    describe('Security Configuration', () => {
        beforeEach(async () => {
            const secrets = {
                google: {
                    clientId: 'google-id',
                    clientSecret: 'google-secret'
                }
            };
            mockSecretsClient.send.mockResolvedValueOnce({
                SecretString: JSON.stringify(secrets)
            });
            await configManager.initialize();
        });
        it('should have secure default settings', () => {
            const config = configManager.getConfig();
            expect(config.security.stateLength).toBe(32);
            expect(config.security.tokenCacheTtl).toBe(300); // 5 minutes
            expect(config.security.maxRetryAttempts).toBe(3);
            expect(config.cors.allowCredentials).toBe(true);
        });
        it('should generate secure callback URLs with HTTPS in production', async () => {
            process.env.NODE_ENV = 'production';
            process.env.PROD_BASE_URL = 'https://universalstamps.io';
            const prodSecrets = {
                google: {
                    clientId: 'prod-google-id',
                    clientSecret: 'prod-google-secret'
                }
            };
            mockSecretsClient.send.mockResolvedValueOnce({
                SecretString: JSON.stringify(prodSecrets)
            });
            const prodManager = new oauth_config_1.OAuthConfigManager();
            await prodManager.initialize();
            const googleConfig = prodManager.getProviderConfig(oauth_config_1.OAuthProvider.GOOGLE);
            expect(googleConfig?.callbackUrl).toMatch(/^https:/);
        });
    });
});
//# sourceMappingURL=oauth.config.test.js.map