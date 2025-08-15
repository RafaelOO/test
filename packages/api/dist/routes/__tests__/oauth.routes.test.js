"use strict";
/**
 * OAuth Routes Tests
 * Comprehensive test suite for OAuth authentication routes
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const supertest_1 = __importDefault(require("supertest"));
const express_1 = __importDefault(require("express"));
const oauth_routes_1 = require("../oauth.routes");
const oauth_service_1 = require("../../services/auth/oauth.service");
const oauth_config_1 = require("../../config/oauth.config");
// Mock dependencies
jest.mock('../../services/auth/oauth.service');
jest.mock('../../config/oauth.config');
const mockedOAuthService = oauth_service_1.oauthService;
const mockedOAuthConfig = oauth_config_1.oauthConfig;
// Create test app
const createTestApp = () => {
    const app = (0, express_1.default)();
    app.use(express_1.default.json());
    app.use('/api/oauth', oauth_routes_1.oauthRoutes);
    return app;
};
describe('OAuth Routes', () => {
    let app;
    beforeEach(() => {
        jest.clearAllMocks();
        app = createTestApp();
        // Set test environment
        process.env.NODE_ENV = 'test';
    });
    afterEach(() => {
        delete process.env.NODE_ENV;
        delete process.env.OAUTH_SUCCESS_REDIRECT;
        delete process.env.OAUTH_FAILURE_REDIRECT;
    });
    describe('Google OAuth Routes', () => {
        describe('GET /google', () => {
            it('should redirect to Google authorization URL', async () => {
                const mockAuthUrl = 'https://accounts.google.com/o/oauth2/v2/auth?client_id=test&response_type=code&scope=openid%20profile%20email&redirect_uri=http%3A//localhost%3A3000/callback&state=abc123';
                mockedOAuthService.generateAuthorizationUrl.mockResolvedValueOnce({
                    url: mockAuthUrl,
                    state: 'abc123'
                });
                const response = await (0, supertest_1.default)(app)
                    .get('/api/oauth/google')
                    .expect(302);
                expect(response.headers.location).toBe(mockAuthUrl);
                expect(mockedOAuthService.generateAuthorizationUrl).toHaveBeenCalledWith(oauth_service_1.OAuthProvider.GOOGLE, undefined);
            });
            it('should include return URL when provided', async () => {
                const mockAuthUrl = 'https://accounts.google.com/o/oauth2/v2/auth?state=abc123';
                const returnUrl = 'https://example.com/callback';
                mockedOAuthService.generateAuthorizationUrl.mockResolvedValueOnce({
                    url: mockAuthUrl,
                    state: 'abc123'
                });
                await (0, supertest_1.default)(app)
                    .get(`/api/oauth/google?returnUrl=${encodeURIComponent(returnUrl)}`)
                    .expect(302);
                expect(mockedOAuthService.generateAuthorizationUrl).toHaveBeenCalledWith(oauth_service_1.OAuthProvider.GOOGLE, returnUrl);
            });
            it('should handle OAuth service errors', async () => {
                mockedOAuthService.generateAuthorizationUrl.mockRejectedValueOnce(new oauth_service_1.OAuthError('Provider not configured', 'PROVIDER_NOT_CONFIGURED'));
                const response = await (0, supertest_1.default)(app)
                    .get('/api/oauth/google')
                    .expect(500);
                expect(response.body).toMatchObject({
                    error: 'Failed to initiate Google authentication'
                });
            });
        });
        describe('GET /google/callback', () => {
            const mockProfile = {
                id: '123456789',
                email: 'test@example.com',
                name: 'Test User',
                picture: 'https://example.com/avatar.jpg',
                provider: oauth_service_1.OAuthProvider.GOOGLE,
                verified: true,
                raw: {}
            };
            const mockTokens = {
                access_token: 'test-access-token',
                token_type: 'Bearer',
                expires_in: 3600,
                refresh_token: 'test-refresh-token',
                scope: 'openid profile email'
            };
            it('should handle successful Google OAuth callback in test environment', async () => {
                process.env.NODE_ENV = 'test';
                mockedOAuthService.handleCallback.mockResolvedValueOnce({
                    profile: mockProfile,
                    tokens: mockTokens
                });
                const response = await (0, supertest_1.default)(app)
                    .get('/api/oauth/google/callback?code=test-code&state=test-state')
                    .expect(200);
                expect(response.body).toMatchObject({
                    success: true,
                    user: {
                        id: '123456789',
                        email: 'test@example.com',
                        name: 'Test User',
                        provider: oauth_service_1.OAuthProvider.GOOGLE,
                        picture: 'https://example.com/avatar.jpg'
                    },
                    tokens: {
                        access_token: 'test-access-token',
                        expires_in: 3600
                    }
                });
                expect(mockedOAuthService.handleCallback).toHaveBeenCalledWith(oauth_service_1.OAuthProvider.GOOGLE, 'test-code', 'test-state');
            });
            it('should redirect in production environment', async () => {
                process.env.NODE_ENV = 'production';
                process.env.OAUTH_SUCCESS_REDIRECT = 'https://example.com/success';
                mockedOAuthService.handleCallback.mockResolvedValueOnce({
                    profile: mockProfile,
                    tokens: mockTokens
                });
                const response = await (0, supertest_1.default)(app)
                    .get('/api/oauth/google/callback?code=test-code&state=test-state')
                    .expect(302);
                expect(response.headers.location).toBe('https://example.com/success?user=test%40example.com');
            });
            it('should handle OAuth error parameter', async () => {
                const response = await (0, supertest_1.default)(app)
                    .get('/api/oauth/google/callback?error=access_denied&error_description=User%20denied%20access')
                    .expect(500);
                expect(response.body).toMatchObject({
                    error: 'Google OAuth error: access_denied'
                });
            });
            it('should handle missing authorization code', async () => {
                const response = await (0, supertest_1.default)(app)
                    .get('/api/oauth/google/callback?state=test-state')
                    .expect(500);
                expect(response.body).toMatchObject({
                    error: 'Missing authorization code or state'
                });
            });
            it('should handle missing state parameter', async () => {
                const response = await (0, supertest_1.default)(app)
                    .get('/api/oauth/google/callback?code=test-code')
                    .expect(500);
                expect(response.body).toMatchObject({
                    error: 'Missing authorization code or state'
                });
            });
            it('should handle OAuth service callback errors', async () => {
                mockedOAuthService.handleCallback.mockRejectedValueOnce(new oauth_service_1.OAuthError('Invalid state', 'INVALID_STATE'));
                const response = await (0, supertest_1.default)(app)
                    .get('/api/oauth/google/callback?code=test-code&state=invalid-state')
                    .expect(500);
                expect(response.body).toMatchObject({
                    error: 'Google authentication failed'
                });
            });
        });
    });
    describe('GitHub OAuth Routes', () => {
        describe('GET /github', () => {
            it('should redirect to GitHub authorization URL', async () => {
                const mockAuthUrl = 'https://github.com/login/oauth/authorize?client_id=test&response_type=code&scope=user%3Aemail%20read%3Auser&redirect_uri=http%3A//localhost%3A3000/callback&state=def456';
                mockedOAuthService.generateAuthorizationUrl.mockResolvedValueOnce({
                    url: mockAuthUrl,
                    state: 'def456'
                });
                const response = await (0, supertest_1.default)(app)
                    .get('/api/oauth/github')
                    .expect(302);
                expect(response.headers.location).toBe(mockAuthUrl);
                expect(mockedOAuthService.generateAuthorizationUrl).toHaveBeenCalledWith(oauth_service_1.OAuthProvider.GITHUB, undefined);
            });
            it('should handle OAuth service errors', async () => {
                mockedOAuthService.generateAuthorizationUrl.mockRejectedValueOnce(new oauth_service_1.OAuthError('Provider not configured', 'PROVIDER_NOT_CONFIGURED'));
                const response = await (0, supertest_1.default)(app)
                    .get('/api/oauth/github')
                    .expect(500);
                expect(response.body).toMatchObject({
                    error: 'Failed to initiate GitHub authentication'
                });
            });
        });
        describe('GET /github/callback', () => {
            const mockGitHubProfile = {
                id: '987654321',
                email: 'github@example.com',
                name: 'GitHub User',
                picture: 'https://github.com/avatar.jpg',
                provider: oauth_service_1.OAuthProvider.GITHUB,
                verified: true,
                raw: {}
            };
            const mockTokens = {
                access_token: 'github-access-token',
                token_type: 'Bearer',
                expires_in: 3600,
                scope: 'user:email read:user'
            };
            it('should handle successful GitHub OAuth callback', async () => {
                mockedOAuthService.handleCallback.mockResolvedValueOnce({
                    profile: mockGitHubProfile,
                    tokens: mockTokens
                });
                const response = await (0, supertest_1.default)(app)
                    .get('/api/oauth/github/callback?code=github-code&state=github-state')
                    .expect(200);
                expect(response.body).toMatchObject({
                    success: true,
                    user: {
                        id: '987654321',
                        email: 'github@example.com',
                        name: 'GitHub User',
                        provider: oauth_service_1.OAuthProvider.GITHUB
                    }
                });
                expect(mockedOAuthService.handleCallback).toHaveBeenCalledWith(oauth_service_1.OAuthProvider.GITHUB, 'github-code', 'github-state');
            });
            it('should handle GitHub OAuth errors', async () => {
                mockedOAuthService.handleCallback.mockRejectedValueOnce(new oauth_service_1.OAuthError('Token exchange failed', 'TOKEN_EXCHANGE_FAILED'));
                const response = await (0, supertest_1.default)(app)
                    .get('/api/oauth/github/callback?code=invalid-code&state=github-state')
                    .expect(500);
                expect(response.body).toMatchObject({
                    error: 'GitHub authentication failed'
                });
            });
        });
    });
    describe('Configuration Endpoints', () => {
        describe('GET /config', () => {
            it('should return OAuth configuration', async () => {
                const mockClientConfig = {
                    providers: [
                        {
                            provider: oauth_service_1.OAuthProvider.GOOGLE,
                            clientId: 'google-client-id',
                            scopes: ['openid', 'profile', 'email'],
                            authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth'
                        },
                        {
                            provider: oauth_service_1.OAuthProvider.GITHUB,
                            clientId: 'github-client-id',
                            scopes: ['user:email', 'read:user'],
                            authorizeUrl: 'https://github.com/login/oauth/authorize'
                        }
                    ],
                    cognito: {
                        region: 'eu-central-1',
                        userPoolId: 'test-pool-id',
                        clientId: 'test-client-id',
                        domain: 'test-domain'
                    }
                };
                mockedOAuthConfig.initialize.mockResolvedValueOnce(undefined);
                mockedOAuthConfig.getClientConfig.mockReturnValueOnce(mockClientConfig);
                const response = await (0, supertest_1.default)(app)
                    .get('/api/oauth/config')
                    .expect(200);
                expect(response.body).toEqual(mockClientConfig);
                expect(mockedOAuthConfig.initialize).toHaveBeenCalled();
                expect(mockedOAuthConfig.getClientConfig).toHaveBeenCalled();
            });
            it('should handle configuration initialization errors', async () => {
                mockedOAuthConfig.initialize.mockRejectedValueOnce(new Error('Failed to load configuration'));
                const response = await (0, supertest_1.default)(app)
                    .get('/api/oauth/config')
                    .expect(500);
                expect(response.body).toMatchObject({
                    error: 'Failed to get OAuth configuration',
                    details: 'Failed to load configuration'
                });
            });
        });
        describe('GET /providers', () => {
            it('should return available OAuth providers', async () => {
                const enabledProviders = [oauth_service_1.OAuthProvider.GOOGLE, oauth_service_1.OAuthProvider.GITHUB];
                const googleConfig = {
                    clientId: 'google-client-id',
                    callbackUrl: 'https://example.com/api/oauth/google/callback',
                    scopes: ['openid', 'profile', 'email']
                };
                const githubConfig = {
                    clientId: 'github-client-id',
                    callbackUrl: 'https://example.com/api/oauth/github/callback',
                    scopes: ['user:email', 'read:user']
                };
                mockedOAuthConfig.initialize.mockResolvedValueOnce(undefined);
                mockedOAuthConfig.getEnabledProviders.mockReturnValueOnce(enabledProviders);
                mockedOAuthConfig.getProviderConfig
                    .mockReturnValueOnce(googleConfig)
                    .mockReturnValueOnce(githubConfig);
                const response = await (0, supertest_1.default)(app)
                    .get('/api/oauth/providers')
                    .expect(200);
                expect(response.body).toMatchObject({
                    providers: [
                        {
                            type: oauth_service_1.OAuthProvider.GOOGLE,
                            name: 'Google',
                            authUrl: '/api/oauth/google',
                            callbackUrl: googleConfig.callbackUrl,
                            scopes: googleConfig.scopes
                        },
                        {
                            type: oauth_service_1.OAuthProvider.GITHUB,
                            name: 'GitHub',
                            authUrl: '/api/oauth/github',
                            callbackUrl: githubConfig.callbackUrl,
                            scopes: githubConfig.scopes
                        }
                    ],
                    total: 2
                });
            });
            it('should handle providers endpoint errors', async () => {
                mockedOAuthConfig.initialize.mockRejectedValueOnce(new Error('Configuration error'));
                const response = await (0, supertest_1.default)(app)
                    .get('/api/oauth/providers')
                    .expect(500);
                expect(response.body).toMatchObject({
                    error: 'Failed to get available providers',
                    details: 'Configuration error'
                });
            });
            it('should return empty providers list when none are enabled', async () => {
                mockedOAuthConfig.initialize.mockResolvedValueOnce(undefined);
                mockedOAuthConfig.getEnabledProviders.mockReturnValueOnce([]);
                const response = await (0, supertest_1.default)(app)
                    .get('/api/oauth/providers')
                    .expect(200);
                expect(response.body).toMatchObject({
                    providers: [],
                    total: 0
                });
            });
        });
    });
    describe('Error Handling', () => {
        it('should handle unexpected errors gracefully', async () => {
            mockedOAuthService.generateAuthorizationUrl.mockRejectedValueOnce(new Error('Unexpected error'));
            const response = await (0, supertest_1.default)(app)
                .get('/api/oauth/google')
                .expect(500);
            expect(response.body).toMatchObject({
                error: 'Failed to initiate Google authentication'
            });
        });
        it('should redirect to failure URL in production on error', async () => {
            process.env.NODE_ENV = 'production';
            process.env.OAUTH_FAILURE_REDIRECT = 'https://example.com/login?error=oauth_failed';
            mockedOAuthService.generateAuthorizationUrl.mockRejectedValueOnce(new oauth_service_1.OAuthError('Provider error', 'PROVIDER_ERROR'));
            const response = await (0, supertest_1.default)(app)
                .get('/api/oauth/google')
                .expect(302);
            expect(response.headers.location).toBe('https://example.com/login?error=oauth_failed');
        });
        it('should use default failure redirect when environment variable not set', async () => {
            process.env.NODE_ENV = 'production';
            mockedOAuthService.generateAuthorizationUrl.mockRejectedValueOnce(new oauth_service_1.OAuthError('Provider error', 'PROVIDER_ERROR'));
            const response = await (0, supertest_1.default)(app)
                .get('/api/oauth/google')
                .expect(302);
            expect(response.headers.location).toBe('/login?error=oauth_failed');
        });
    });
    describe('CORS and Security', () => {
        it('should handle preflight OPTIONS requests', async () => {
            const response = await (0, supertest_1.default)(app)
                .options('/api/oauth/google')
                .expect(404); // Express default - no OPTIONS handler defined
            // This test documents current behavior
            // In production, CORS middleware would handle this
        });
        it('should not expose sensitive information in error responses', async () => {
            mockedOAuthService.handleCallback.mockRejectedValueOnce(new oauth_service_1.OAuthError('Database connection failed: password=secret123', 'DB_ERROR'));
            const response = await (0, supertest_1.default)(app)
                .get('/api/oauth/google/callback?code=test-code&state=test-state')
                .expect(500);
            // Should not expose internal error details
            expect(response.body.error).toBe('Google authentication failed');
            expect(response.body).not.toHaveProperty('details');
        });
    });
    describe('Input Validation', () => {
        it('should handle malformed query parameters', async () => {
            const response = await (0, supertest_1.default)(app)
                .get('/api/oauth/google/callback?code=&state=')
                .expect(500);
            expect(response.body).toMatchObject({
                error: 'Missing authorization code or state'
            });
        });
        it('should handle very long query parameters', async () => {
            const longString = 'a'.repeat(10000);
            const response = await (0, supertest_1.default)(app)
                .get(`/api/oauth/google/callback?code=${longString}&state=${longString}`)
                .expect(500);
            // Should still attempt to process but likely fail at service level
            expect(mockedOAuthService.handleCallback).toHaveBeenCalledWith(oauth_service_1.OAuthProvider.GOOGLE, longString, longString);
        });
    });
});
//# sourceMappingURL=oauth.routes.test.js.map