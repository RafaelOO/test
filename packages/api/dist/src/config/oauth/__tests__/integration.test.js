"use strict";
/**
 * OAuth Integration Tests (Stubs)
 * Universal Stamps Protocol - OAuth Configuration
 *
 * These are integration test stubs that can be completed when AWS resources
 * and OAuth applications are properly configured.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const index_1 = require("../index");
// Skip these tests by default since they require real AWS resources and OAuth apps
const SKIP_INTEGRATION_TESTS = process.env.RUN_INTEGRATION_TESTS !== 'true';
describe('OAuth Integration Tests', () => {
    let configManager;
    let secretsService;
    beforeEach(() => {
        if (SKIP_INTEGRATION_TESTS) {
            console.log('Skipping OAuth integration tests. Set RUN_INTEGRATION_TESTS=true to enable.');
            return;
        }
        // These would be real configurations for integration testing
        const environmentConfig = {
            secretsManager: {
                region: process.env.AWS_REGION || 'us-east-1',
                secretPrefix: 'usp/oauth/test/',
                cacheEnabled: true,
                cacheTtl: 60000 // 1 minute for testing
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
        configManager = new index_1.OAuthConfigManager(environmentConfig);
        secretsService = new index_1.OAuthSecretsService(environmentConfig.secretsManager);
    });
    describe.skip('AWS Secrets Manager Integration', () => {
        it('should store and retrieve Google OAuth credentials', async () => {
            const testCredentials = {
                clientId: 'test-google-client-id',
                clientSecret: 'test-google-secret'
            };
            // Store credentials
            await secretsService.storeOAuthCredentials(index_1.OAuthProviderType.GOOGLE, testCredentials, 'test');
            // Retrieve credentials
            const retrieved = await secretsService.getOAuthCredentials(index_1.OAuthProviderType.GOOGLE, 'test');
            expect(retrieved).toBeTruthy();
            expect(retrieved.clientId).toBe(testCredentials.clientId);
            expect(retrieved.clientSecret).toBe(testCredentials.clientSecret);
            expect(retrieved.provider).toBe(index_1.OAuthProviderType.GOOGLE);
            expect(retrieved.environment).toBe('test');
            // Cleanup
            await secretsService.deleteOAuthCredentials(index_1.OAuthProviderType.GOOGLE, 'test');
        });
        it('should store and retrieve GitHub OAuth credentials', async () => {
            const testCredentials = {
                clientId: 'test-github-client-id',
                clientSecret: 'test-github-secret'
            };
            // Store credentials
            await secretsService.storeOAuthCredentials(index_1.OAuthProviderType.GITHUB, testCredentials, 'test');
            // Retrieve credentials
            const retrieved = await secretsService.getOAuthCredentials(index_1.OAuthProviderType.GITHUB, 'test');
            expect(retrieved).toBeTruthy();
            expect(retrieved.clientId).toBe(testCredentials.clientId);
            expect(retrieved.clientSecret).toBe(testCredentials.clientSecret);
            expect(retrieved.provider).toBe(index_1.OAuthProviderType.GITHUB);
            // Cleanup
            await secretsService.deleteOAuthCredentials(index_1.OAuthProviderType.GITHUB, 'test');
        });
        it('should handle non-existent credentials gracefully', async () => {
            const nonExistent = await secretsService.getOAuthCredentials(index_1.OAuthProviderType.GOOGLE, 'non-existent-environment');
            expect(nonExistent).toBeNull();
        });
        it('should list available OAuth providers', async () => {
            // Store test credentials
            await secretsService.storeOAuthCredentials(index_1.OAuthProviderType.GOOGLE, { clientId: 'test', clientSecret: 'test' }, 'test');
            const providers = await secretsService.listOAuthProviders('test');
            expect(providers).toContain(index_1.OAuthProviderType.GOOGLE);
            // Cleanup
            await secretsService.deleteOAuthCredentials(index_1.OAuthProviderType.GOOGLE, 'test');
        });
        it('should cache credentials for performance', async () => {
            const testCredentials = {
                clientId: 'cache-test-client-id',
                clientSecret: 'cache-test-secret'
            };
            // Store credentials
            await secretsService.storeOAuthCredentials(index_1.OAuthProviderType.GOOGLE, testCredentials, 'test');
            // First call should fetch from AWS
            const start1 = Date.now();
            const result1 = await secretsService.getOAuthCredentials(index_1.OAuthProviderType.GOOGLE, 'test');
            const time1 = Date.now() - start1;
            // Second call should use cache (should be faster)
            const start2 = Date.now();
            const result2 = await secretsService.getOAuthCredentials(index_1.OAuthProviderType.GOOGLE, 'test');
            const time2 = Date.now() - start2;
            expect(result1).toEqual(result2);
            expect(time2).toBeLessThan(time1); // Cache should be faster
            // Cleanup
            await secretsService.deleteOAuthCredentials(index_1.OAuthProviderType.GOOGLE, 'test');
        });
    });
    describe.skip('OAuth Provider Configuration Integration', () => {
        beforeEach(async () => {
            // Setup test environment variables
            process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';
            process.env.GOOGLE_CALLBACK_URL = 'http://localhost:3000/auth/callback/google';
            process.env.GITHUB_CLIENT_ID = 'test-github-client-id';
            process.env.GITHUB_CALLBACK_URL = 'http://localhost:3000/auth/callback/github';
            process.env.NODE_ENV = 'test';
            // Store test credentials in AWS Secrets Manager
            await secretsService.storeOAuthCredentials(index_1.OAuthProviderType.GOOGLE, { clientId: 'test-google-client-id', clientSecret: 'test-google-secret' }, 'test');
            await secretsService.storeOAuthCredentials(index_1.OAuthProviderType.GITHUB, { clientId: 'test-github-client-id', clientSecret: 'test-github-secret' }, 'test');
        });
        afterEach(async () => {
            // Cleanup test credentials
            await secretsService.deleteOAuthCredentials(index_1.OAuthProviderType.GOOGLE, 'test');
            await secretsService.deleteOAuthCredentials(index_1.OAuthProviderType.GITHUB, 'test');
            // Cleanup environment variables
            delete process.env.GOOGLE_CLIENT_ID;
            delete process.env.GOOGLE_CALLBACK_URL;
            delete process.env.GITHUB_CLIENT_ID;
            delete process.env.GITHUB_CALLBACK_URL;
            delete process.env.NODE_ENV;
        });
        it('should initialize configuration manager with real providers', async () => {
            await configManager.initialize();
            const availableProviders = configManager.getAvailableProviders();
            expect(availableProviders).toContain(index_1.OAuthProviderType.GOOGLE);
            expect(availableProviders).toContain(index_1.OAuthProviderType.GITHUB);
        });
        it('should provide valid client configuration', async () => {
            await configManager.initialize();
            const clientConfig = configManager.getClientConfig();
            expect(clientConfig.providers).toHaveLength(2);
            expect(clientConfig.providers.find(p => p.type === index_1.OAuthProviderType.GOOGLE)).toMatchObject({
                type: index_1.OAuthProviderType.GOOGLE,
                clientId: 'test-google-client-id',
                scopes: ['email', 'profile']
            });
            expect(clientConfig.providers.find(p => p.type === index_1.OAuthProviderType.GITHUB)).toMatchObject({
                type: index_1.OAuthProviderType.GITHUB,
                clientId: 'test-github-client-id',
                scopes: ['user:email']
            });
        });
        it('should validate provider configurations', async () => {
            await configManager.initialize();
            const validation = configManager.validateConfiguration();
            expect(validation.isValid).toBe(true);
            expect(validation.errors).toHaveLength(0);
        });
        it('should reload configuration successfully', async () => {
            await configManager.initialize();
            // Update credentials
            await secretsService.storeOAuthCredentials(index_1.OAuthProviderType.GOOGLE, { clientId: 'updated-google-client-id', clientSecret: 'updated-secret' }, 'test');
            await configManager.reload();
            const provider = configManager.getProvider(index_1.OAuthProviderType.GOOGLE);
            expect(provider?.clientId).toBe('updated-google-client-id');
        });
    });
    describe.skip('OAuth Flow Integration', () => {
        beforeEach(async () => {
            // These tests would require real OAuth app configurations
            // and would test the actual OAuth flows with providers
        });
        it('should generate valid Google authorization URL', () => {
            // Test OAuth flow URL generation
            // This would use real Google OAuth endpoints
        });
        it('should generate valid GitHub authorization URL', () => {
            // Test OAuth flow URL generation
            // This would use real GitHub OAuth endpoints
        });
        it('should handle OAuth state parameter correctly', () => {
            // Test CSRF protection state parameter
        });
    });
    describe.skip('End-to-End OAuth Flow', () => {
        beforeEach(() => {
            // These tests would require:
            // 1. Real OAuth applications configured in Google/GitHub
            // 2. Test user accounts
            // 3. Automated browser testing (e.g., Puppeteer)
            // 4. Mock or test callback endpoints
        });
        it('should complete Google OAuth flow successfully', async () => {
            // This would test the complete flow:
            // 1. Generate auth URL
            // 2. Redirect user to Google
            // 3. Handle callback with authorization code
            // 4. Exchange code for access token
            // 5. Fetch user profile
        });
        it('should complete GitHub OAuth flow successfully', async () => {
            // Similar to Google but for GitHub
        });
        it('should handle OAuth errors gracefully', async () => {
            // Test error scenarios:
            // 1. Invalid authorization code
            // 2. Expired state parameter
            // 3. Network errors
            // 4. Provider errors
        });
    });
});
/**
 * Manual Testing Guidelines
 *
 * To run these integration tests manually:
 *
 * 1. Set up AWS credentials (IAM role or access keys)
 * 2. Create OAuth applications in Google Cloud Console and GitHub
 * 3. Store the credentials in AWS Secrets Manager using the format:
 *    - Secret name: usp/oauth/test/{provider}
 *    - Secret value: {"clientId": "...", "clientSecret": "..."}
 * 4. Set environment variables:
 *    - RUN_INTEGRATION_TESTS=true
 *    - AWS_REGION=us-east-1
 *    - GOOGLE_CLIENT_ID=your-google-client-id
 *    - GOOGLE_CALLBACK_URL=http://localhost:3000/auth/callback/google
 *    - GITHUB_CLIENT_ID=your-github-client-id
 *    - GITHUB_CALLBACK_URL=http://localhost:3000/auth/callback/github
 * 5. Run: npm test -- --testNamePattern="OAuth Integration Tests"
 *
 * Expected AWS permissions:
 * - secretsmanager:GetSecretValue
 * - secretsmanager:CreateSecret
 * - secretsmanager:UpdateSecret
 * - secretsmanager:DeleteSecret
 * - secretsmanager:DescribeSecret
 * - secretsmanager:PutSecretValue
 */ 
//# sourceMappingURL=integration.test.js.map