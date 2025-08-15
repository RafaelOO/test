"use strict";
/**
 * OAuth Secrets Service Tests
 * Universal Stamps Protocol - OAuth Configuration
 */
Object.defineProperty(exports, "__esModule", { value: true });
const secrets_service_1 = require("../secrets-service");
const types_1 = require("../types");
const client_secrets_manager_1 = require("@aws-sdk/client-secrets-manager");
// Mock AWS SDK
jest.mock('@aws-sdk/client-secrets-manager');
const MockSecretsManagerClient = client_secrets_manager_1.SecretsManagerClient;
const MockGetSecretValueCommand = client_secrets_manager_1.GetSecretValueCommand;
const MockCreateSecretCommand = client_secrets_manager_1.CreateSecretCommand;
const MockPutSecretValueCommand = client_secrets_manager_1.PutSecretValueCommand;
const MockDeleteSecretCommand = client_secrets_manager_1.DeleteSecretCommand;
const MockDescribeSecretCommand = client_secrets_manager_1.DescribeSecretCommand;
describe('OAuthSecretsService', () => {
    let service;
    let mockClient;
    const originalEnv = process.env;
    beforeEach(() => {
        // Reset environment
        process.env = {
            ...originalEnv,
            NODE_ENV: 'test',
            AWS_REGION: 'us-east-1'
        };
        // Mock SecretsManager client
        mockClient = {
            send: jest.fn()
        };
        MockSecretsManagerClient.mockImplementation(() => mockClient);
        // Create service instance
        service = new secrets_service_1.OAuthSecretsService({
            region: 'us-east-1',
            secretPrefix: 'usp/oauth/',
            cacheEnabled: true,
            cacheTtl: 300000
        });
    });
    afterEach(() => {
        process.env = originalEnv;
        jest.clearAllMocks();
    });
    describe('Constructor', () => {
        it('should initialize with provided configuration', () => {
            expect(MockSecretsManagerClient).toHaveBeenCalledWith({
                region: 'us-east-1'
            });
        });
        it('should initialize with cache disabled', () => {
            const serviceNoCache = new secrets_service_1.OAuthSecretsService({
                region: 'us-east-1',
                secretPrefix: 'usp/oauth/',
                cacheEnabled: false,
                cacheTtl: 300000
            });
            expect(serviceNoCache).toBeDefined();
        });
    });
    describe('getOAuthCredentials', () => {
        const mockCredentials = {
            clientId: 'test-client-id',
            clientSecret: 'test-client-secret',
            provider: 'google',
            environment: 'test',
            createdAt: '2023-01-01T00:00:00.000Z',
            updatedAt: '2023-01-02T00:00:00.000Z'
        };
        it('should retrieve credentials successfully', async () => {
            mockClient.send.mockResolvedValue({
                SecretString: JSON.stringify(mockCredentials)
            });
            const result = await service.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            expect(result).toEqual({
                clientId: 'test-client-id',
                clientSecret: 'test-client-secret',
                provider: types_1.OAuthProviderType.GOOGLE,
                environment: 'test',
                createdAt: new Date('2023-01-01T00:00:00.000Z'),
                updatedAt: new Date('2023-01-02T00:00:00.000Z')
            });
            expect(MockGetSecretValueCommand).toHaveBeenCalledWith({
                SecretId: 'usp/oauth/google/test'
            });
        });
        it('should return null when secret not found', async () => {
            const error = new Error('Resource not found');
            error.name = 'ResourceNotFoundException';
            mockClient.send.mockRejectedValue(error);
            const result = await service.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            expect(result).toBeNull();
        });
        it('should return null when SecretString is empty', async () => {
            mockClient.send.mockResolvedValue({
                SecretString: undefined
            });
            const result = await service.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            expect(result).toBeNull();
        });
        it('should throw error for other AWS errors', async () => {
            const error = new Error('Access denied');
            error.name = 'AccessDeniedException';
            mockClient.send.mockRejectedValue(error);
            await expect(service.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test'))
                .rejects.toThrow('Failed to retrieve OAuth credentials for google: Access denied');
        });
        it('should handle backwards compatibility for updatedAt', async () => {
            const credentialsWithoutUpdated = {
                clientId: 'test-client-id',
                clientSecret: 'test-client-secret',
                provider: 'google',
                environment: 'test',
                createdAt: '2023-01-01T00:00:00.000Z'
                // no updatedAt
            };
            mockClient.send.mockResolvedValue({
                SecretString: JSON.stringify(credentialsWithoutUpdated)
            });
            const result = await service.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            expect(result?.updatedAt).toEqual(new Date('2023-01-01T00:00:00.000Z'));
        });
        it('should use default environment when not provided', async () => {
            process.env.NODE_ENV = 'development';
            mockClient.send.mockResolvedValue({
                SecretString: JSON.stringify(mockCredentials)
            });
            await service.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE);
            expect(MockGetSecretValueCommand).toHaveBeenCalledWith({
                SecretId: 'usp/oauth/google/development'
            });
        });
        it('should use cache when enabled and available', async () => {
            mockClient.send.mockResolvedValue({
                SecretString: JSON.stringify(mockCredentials)
            });
            // First call - should hit AWS
            const result1 = await service.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            // Second call - should use cache
            const result2 = await service.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            expect(result1).toEqual(result2);
            expect(mockClient.send).toHaveBeenCalledTimes(1);
        });
        it('should skip cache when disabled', async () => {
            const serviceNoCache = new secrets_service_1.OAuthSecretsService({
                region: 'us-east-1',
                secretPrefix: 'usp/oauth/',
                cacheEnabled: false,
                cacheTtl: 300000
            });
            mockClient.send.mockResolvedValue({
                SecretString: JSON.stringify(mockCredentials)
            });
            // Both calls should hit AWS
            await serviceNoCache.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            await serviceNoCache.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            expect(mockClient.send).toHaveBeenCalledTimes(2);
        });
        it('should handle expired cache entries', async () => {
            // Create service with very short cache TTL
            const serviceShortCache = new secrets_service_1.OAuthSecretsService({
                region: 'us-east-1',
                secretPrefix: 'usp/oauth/',
                cacheEnabled: true,
                cacheTtl: 10 // 10ms TTL
            });
            mockClient.send.mockResolvedValue({
                SecretString: JSON.stringify(mockCredentials)
            });
            // First call
            await serviceShortCache.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            // Wait for cache to expire
            await new Promise(resolve => setTimeout(resolve, 20));
            // Second call should hit AWS again
            await serviceShortCache.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            expect(mockClient.send).toHaveBeenCalledTimes(2);
        });
    });
    describe('storeOAuthCredentials', () => {
        const credentialsToStore = {
            clientId: 'new-client-id',
            clientSecret: 'new-client-secret'
        };
        it('should update existing secret successfully', async () => {
            mockClient.send.mockResolvedValue({});
            await service.storeOAuthCredentials(types_1.OAuthProviderType.GOOGLE, credentialsToStore, 'test');
            expect(MockPutSecretValueCommand).toHaveBeenCalledWith({
                SecretId: 'usp/oauth/google/test',
                SecretString: expect.stringContaining('"clientId":"new-client-id"')
            });
        });
        it('should create new secret when not found', async () => {
            const error = new Error('Resource not found');
            error.name = 'ResourceNotFoundException';
            mockClient.send
                .mockRejectedValueOnce(error) // PutSecretValue fails
                .mockResolvedValueOnce({}); // CreateSecret succeeds
            await service.storeOAuthCredentials(types_1.OAuthProviderType.GOOGLE, credentialsToStore, 'test');
            expect(MockCreateSecretCommand).toHaveBeenCalledWith({
                Name: 'usp/oauth/google/test',
                SecretString: expect.stringContaining('"clientId":"new-client-id"'),
                Description: 'OAuth credentials for google (test)'
            });
        });
        it('should throw error for other AWS errors', async () => {
            const error = new Error('Access denied');
            error.name = 'AccessDeniedException';
            mockClient.send.mockRejectedValue(error);
            await expect(service.storeOAuthCredentials(types_1.OAuthProviderType.GOOGLE, credentialsToStore, 'test')).rejects.toThrow('Failed to store OAuth credentials for google: Access denied');
        });
        it('should use default environment when not provided', async () => {
            process.env.NODE_ENV = 'production';
            mockClient.send.mockResolvedValue({});
            await service.storeOAuthCredentials(types_1.OAuthProviderType.GOOGLE, credentialsToStore);
            expect(MockPutSecretValueCommand).toHaveBeenCalledWith({
                SecretId: 'usp/oauth/google/production',
                SecretString: expect.any(String)
            });
        });
        it('should invalidate cache after storing', async () => {
            mockClient.send.mockResolvedValue({});
            // First, populate cache
            mockClient.send.mockResolvedValueOnce({
                SecretString: JSON.stringify({
                    clientId: 'old-client-id',
                    clientSecret: 'old-client-secret',
                    provider: 'google',
                    environment: 'test',
                    createdAt: '2023-01-01T00:00:00.000Z'
                })
            });
            await service.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            // Clear previous calls
            mockClient.send.mockClear();
            // Store new credentials
            mockClient.send.mockResolvedValue({});
            await service.storeOAuthCredentials(types_1.OAuthProviderType.GOOGLE, credentialsToStore, 'test');
            // Next call should hit AWS again (cache invalidated)
            mockClient.send.mockResolvedValue({
                SecretString: JSON.stringify({
                    clientId: 'new-client-id',
                    clientSecret: 'new-client-secret',
                    provider: 'google',
                    environment: 'test',
                    createdAt: '2023-01-02T00:00:00.000Z'
                })
            });
            await service.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            expect(mockClient.send).toHaveBeenCalledTimes(2); // store + get
        });
        it('should include correct metadata in stored secret', async () => {
            mockClient.send.mockResolvedValue({});
            await service.storeOAuthCredentials(types_1.OAuthProviderType.GITHUB, credentialsToStore, 'staging');
            expect(MockPutSecretValueCommand).toHaveBeenCalledWith({
                SecretId: 'usp/oauth/github/staging',
                SecretString: expect.stringMatching(/"provider":"github"/)
            });
            const callArgs = MockPutSecretValueCommand.mock.calls[0][0];
            const secretData = JSON.parse(callArgs.SecretString);
            expect(secretData).toMatchObject({
                clientId: 'new-client-id',
                clientSecret: 'new-client-secret',
                provider: 'github',
                environment: 'staging'
            });
            expect(secretData.createdAt).toBeTruthy();
            expect(secretData.updatedAt).toBeTruthy();
        });
    });
    describe('deleteOAuthCredentials', () => {
        it('should delete secret successfully', async () => {
            mockClient.send.mockResolvedValue({});
            await service.deleteOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            expect(MockDeleteSecretCommand).toHaveBeenCalledWith({
                SecretId: 'usp/oauth/google/test',
                ForceDeleteWithoutRecovery: false,
                RecoveryWindowInDays: 30
            });
        });
        it('should ignore ResourceNotFoundException', async () => {
            const error = new Error('Resource not found');
            error.name = 'ResourceNotFoundException';
            mockClient.send.mockRejectedValue(error);
            // Should not throw
            await service.deleteOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
        });
        it('should throw error for other AWS errors', async () => {
            const error = new Error('Access denied');
            error.name = 'AccessDeniedException';
            mockClient.send.mockRejectedValue(error);
            await expect(service.deleteOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test'))
                .rejects.toThrow('Failed to delete OAuth credentials for google: Access denied');
        });
        it('should remove from cache after deletion', async () => {
            mockClient.send.mockResolvedValue({});
            await service.deleteOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            // Cache should be empty
            const stats = service.getCacheStats();
            expect(stats.entries.find(e => e.key.includes('google/test'))).toBeUndefined();
        });
    });
    describe('hasOAuthCredentials', () => {
        it('should return true when secret exists', async () => {
            mockClient.send.mockResolvedValue({
                DeletedDate: undefined
            });
            const result = await service.hasOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            expect(result).toBe(true);
            expect(MockDescribeSecretCommand).toHaveBeenCalledWith({
                SecretId: 'usp/oauth/google/test'
            });
        });
        it('should return false when secret is deleted', async () => {
            mockClient.send.mockResolvedValue({
                DeletedDate: new Date()
            });
            const result = await service.hasOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            expect(result).toBe(false);
        });
        it('should return false when secret not found', async () => {
            const error = new Error('Resource not found');
            error.name = 'ResourceNotFoundException';
            mockClient.send.mockRejectedValue(error);
            const result = await service.hasOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            expect(result).toBe(false);
        });
        it('should throw error for other AWS errors', async () => {
            const error = new Error('Access denied');
            error.name = 'AccessDeniedException';
            mockClient.send.mockRejectedValue(error);
            await expect(service.hasOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test'))
                .rejects.toThrow('Failed to check OAuth credentials for google: Access denied');
        });
    });
    describe('listOAuthProviders', () => {
        it('should return list of available providers', async () => {
            // Mock hasOAuthCredentials for different providers
            const originalHas = service.hasOAuthCredentials;
            service.hasOAuthCredentials = jest.fn()
                .mockResolvedValueOnce(true) // GOOGLE
                .mockResolvedValueOnce(false); // GITHUB
            const result = await service.listOAuthProviders('test');
            expect(result).toEqual([types_1.OAuthProviderType.GOOGLE]);
            expect(service.hasOAuthCredentials).toHaveBeenCalledWith(types_1.OAuthProviderType.GOOGLE, 'test');
            expect(service.hasOAuthCredentials).toHaveBeenCalledWith(types_1.OAuthProviderType.GITHUB, 'test');
            // Restore original method
            service.hasOAuthCredentials = originalHas;
        });
        it('should return empty array when no providers available', async () => {
            const originalHas = service.hasOAuthCredentials;
            service.hasOAuthCredentials = jest.fn()
                .mockResolvedValue(false);
            const result = await service.listOAuthProviders('test');
            expect(result).toEqual([]);
            service.hasOAuthCredentials = originalHas;
        });
        it('should use default environment', async () => {
            process.env.NODE_ENV = 'staging';
            const originalHas = service.hasOAuthCredentials;
            service.hasOAuthCredentials = jest.fn()
                .mockResolvedValue(true);
            await service.listOAuthProviders();
            expect(service.hasOAuthCredentials).toHaveBeenCalledWith(types_1.OAuthProviderType.GOOGLE, 'staging');
            expect(service.hasOAuthCredentials).toHaveBeenCalledWith(types_1.OAuthProviderType.GITHUB, 'staging');
            service.hasOAuthCredentials = originalHas;
        });
    });
    describe('clearCache', () => {
        it('should clear all cached entries', async () => {
            // Populate cache first
            mockClient.send.mockResolvedValue({
                SecretString: JSON.stringify({
                    clientId: 'test-client-id',
                    clientSecret: 'test-client-secret',
                    provider: 'google',
                    environment: 'test',
                    createdAt: '2023-01-01T00:00:00.000Z'
                })
            });
            await service.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            let stats = service.getCacheStats();
            expect(stats.size).toBe(1);
            service.clearCache();
            stats = service.getCacheStats();
            expect(stats.size).toBe(0);
        });
    });
    describe('getCacheStats', () => {
        it('should return cache statistics', async () => {
            const stats = service.getCacheStats();
            expect(stats).toEqual({
                size: 0,
                entries: []
            });
        });
        it('should return populated cache statistics', async () => {
            mockClient.send.mockResolvedValue({
                SecretString: JSON.stringify({
                    clientId: 'test-client-id',
                    clientSecret: 'test-client-secret',
                    provider: 'google',
                    environment: 'test',
                    createdAt: '2023-01-01T00:00:00.000Z'
                })
            });
            await service.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test');
            const stats = service.getCacheStats();
            expect(stats.size).toBe(1);
            expect(stats.entries).toHaveLength(1);
            expect(stats.entries[0].key).toBe('usp/oauth/google/test');
            expect(stats.entries[0].timestamp).toBeTruthy();
            expect(stats.entries[0].ttl).toBe(300000);
        });
    });
    describe('cache cleanup', () => {
        it('should clean up expired entries', async () => {
            // Create service with manual cleanup control
            mockClient.send.mockResolvedValue({
                SecretString: JSON.stringify({
                    clientId: 'test-client-id',
                    clientSecret: 'test-client-secret',
                    provider: 'google',
                    environment: 'test',
                    createdAt: '2023-01-01T00:00:00.000Z'
                })
            });
            // Add some entries to cache
            await service.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test-1');
            await service.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test-2');
            let stats = service.getCacheStats();
            expect(stats.size).toBe(2);
            // Clear the cache manually to test cleanup functionality
            service.clearCache();
            stats = service.getCacheStats();
            expect(stats.size).toBe(0);
        });
    });
});
describe('OAuthSecretsServiceFactory', () => {
    const originalEnv = process.env;
    afterEach(() => {
        process.env = originalEnv;
        jest.clearAllMocks();
    });
    describe('create', () => {
        it('should create service with default configuration', () => {
            process.env = {
                ...originalEnv,
                AWS_REGION: 'us-west-2',
                SECRETS_PREFIX: 'custom/prefix/',
                OAUTH_CACHE_ENABLED: 'true',
                OAUTH_CACHE_TTL: '600000'
            };
            const service = secrets_service_1.OAuthSecretsServiceFactory.create();
            expect(service).toBeInstanceOf(secrets_service_1.OAuthSecretsService);
        });
        it('should use environment variables for configuration', () => {
            process.env = {
                ...originalEnv,
                AWS_REGION: 'eu-central-1',
                SECRETS_PREFIX: 'myapp/oauth/',
                OAUTH_CACHE_ENABLED: 'false',
                OAUTH_CACHE_TTL: '120000'
            };
            const service = secrets_service_1.OAuthSecretsServiceFactory.create();
            expect(service).toBeInstanceOf(secrets_service_1.OAuthSecretsService);
        });
        it('should override with provided configuration', () => {
            const service = secrets_service_1.OAuthSecretsServiceFactory.create({
                region: 'ap-southeast-1',
                secretPrefix: 'override/prefix/',
                cacheEnabled: false,
                cacheTtl: 900000
            });
            expect(service).toBeInstanceOf(secrets_service_1.OAuthSecretsService);
        });
        it('should handle missing environment variables with defaults', () => {
            process.env = { ...originalEnv };
            delete process.env.AWS_REGION;
            delete process.env.SECRETS_PREFIX;
            delete process.env.OAUTH_CACHE_ENABLED;
            delete process.env.OAUTH_CACHE_TTL;
            const service = secrets_service_1.OAuthSecretsServiceFactory.create();
            expect(service).toBeInstanceOf(secrets_service_1.OAuthSecretsService);
        });
    });
    describe('createForEnvironment', () => {
        it('should create service for development environment', () => {
            const service = secrets_service_1.OAuthSecretsServiceFactory.createForEnvironment('development');
            expect(service).toBeInstanceOf(secrets_service_1.OAuthSecretsService);
        });
        it('should create service for staging environment', () => {
            const service = secrets_service_1.OAuthSecretsServiceFactory.createForEnvironment('staging');
            expect(service).toBeInstanceOf(secrets_service_1.OAuthSecretsService);
        });
        it('should create service for production environment', () => {
            const service = secrets_service_1.OAuthSecretsServiceFactory.createForEnvironment('production');
            expect(service).toBeInstanceOf(secrets_service_1.OAuthSecretsService);
        });
        it('should use environment-specific configuration', () => {
            const devService = secrets_service_1.OAuthSecretsServiceFactory.createForEnvironment('development');
            const prodService = secrets_service_1.OAuthSecretsServiceFactory.createForEnvironment('production');
            // Both should be created successfully with their respective configurations
            expect(devService).toBeInstanceOf(secrets_service_1.OAuthSecretsService);
            expect(prodService).toBeInstanceOf(secrets_service_1.OAuthSecretsService);
        });
    });
});
describe('Error Handling', () => {
    let service;
    let mockClient;
    beforeEach(() => {
        mockClient = {
            send: jest.fn()
        };
        MockSecretsManagerClient.mockImplementation(() => mockClient);
        service = new secrets_service_1.OAuthSecretsService({
            region: 'us-east-1',
            secretPrefix: 'usp/oauth/',
            cacheEnabled: true,
            cacheTtl: 300000
        });
    });
    it('should handle malformed JSON in secret', async () => {
        mockClient.send.mockResolvedValue({
            SecretString: 'invalid-json'
        });
        await expect(service.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test'))
            .rejects.toThrow();
    });
    it('should handle network timeouts', async () => {
        const timeoutError = new Error('Timeout');
        timeoutError.name = 'TimeoutError';
        mockClient.send.mockRejectedValue(timeoutError);
        await expect(service.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test'))
            .rejects.toThrow('Failed to retrieve OAuth credentials for google: Timeout');
    });
    it('should handle throttling errors', async () => {
        const throttlingError = new Error('Request throttled');
        throttlingError.name = 'ThrottlingException';
        mockClient.send.mockRejectedValue(throttlingError);
        await expect(service.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, 'test'))
            .rejects.toThrow('Failed to retrieve OAuth credentials for google: Request throttled');
    });
});
//# sourceMappingURL=secrets-service.test.js.map