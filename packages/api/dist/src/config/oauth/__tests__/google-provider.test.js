"use strict";
/**
 * Google OAuth Provider Tests
 * Universal Stamps Protocol - OAuth Configuration
 */
Object.defineProperty(exports, "__esModule", { value: true });
const google_provider_1 = require("../google-provider");
const types_1 = require("../types");
// Mock fetch for testing
const mockFetch = jest.fn();
global.fetch = mockFetch;
describe('GoogleOAuthProvider', () => {
    let config;
    let provider;
    beforeEach(() => {
        config = {
            provider: types_1.OAuthProviderType.GOOGLE,
            clientId: 'google-client-id.googleusercontent.com',
            clientSecret: 'google-client-secret',
            authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
            tokenUrl: 'https://oauth2.googleapis.com/token',
            scopes: ['email', 'profile'],
            callbackUrl: 'https://example.com/auth/callback/google'
        };
        provider = new google_provider_1.GoogleOAuthProvider(config);
        mockFetch.mockClear();
    });
    describe('Constructor', () => {
        it('should initialize with Google defaults', () => {
            expect(provider.provider).toBe(types_1.OAuthProviderType.GOOGLE);
            expect(provider.authorizeUrl).toBe('https://accounts.google.com/o/oauth2/v2/auth');
            expect(provider.tokenUrl).toBe('https://oauth2.googleapis.com/token');
            expect(provider.scopes).toEqual(['email', 'profile']);
        });
        it('should override scopes if provided', () => {
            const customConfig = {
                ...config,
                scopes: ['email', 'profile', 'openid']
            };
            const customProvider = new google_provider_1.GoogleOAuthProvider(customConfig);
            expect(customProvider.scopes).toEqual(['email', 'profile', 'openid']);
        });
        it('should set Google-specific configuration', () => {
            const configWithOptions = {
                ...config,
                hostedDomain: 'company.com',
                accessType: 'offline',
                approvalPrompt: 'force'
            };
            const providerWithOptions = new google_provider_1.GoogleOAuthProvider(configWithOptions);
            expect(providerWithOptions).toBeDefined();
        });
    });
    describe('validateProviderSpecific', () => {
        it('should validate required scopes', () => {
            const invalidConfig = {
                ...config,
                scopes: ['openid'] // missing email and profile
            };
            const invalidProvider = new google_provider_1.GoogleOAuthProvider(invalidConfig);
            const validation = invalidProvider.validate();
            expect(validation.isValid).toBe(false);
            expect(validation.errors).toContain('Missing required scope: email');
            expect(validation.errors).toContain('Missing required scope: profile');
        });
        it('should validate hosted domain format', () => {
            const invalidConfig = {
                ...config,
                hostedDomain: 'invalid..domain'
            };
            const invalidProvider = new google_provider_1.GoogleOAuthProvider(invalidConfig);
            const validation = invalidProvider.validate();
            expect(validation.isValid).toBe(false);
            expect(validation.errors).toContain('Invalid hosted domain format');
        });
        it('should pass validation with valid configuration', () => {
            const validation = provider.validate();
            expect(validation.isValid).toBe(true);
            expect(validation.errors).toHaveLength(0);
        });
        it('should pass validation with valid hosted domain', () => {
            const configWithDomain = {
                ...config,
                hostedDomain: 'company.com'
            };
            const providerWithDomain = new google_provider_1.GoogleOAuthProvider(configWithDomain);
            const validation = providerWithDomain.validate();
            expect(validation.isValid).toBe(true);
        });
    });
    describe('getProviderSpecificAuthParams', () => {
        it('should return default auth parameters', () => {
            const params = provider.getProviderSpecificAuthParams();
            expect(params).toEqual({
                access_type: 'online',
                include_granted_scopes: 'true'
            });
        });
        it('should include hosted domain parameter', () => {
            const configWithDomain = {
                ...config,
                hostedDomain: 'company.com'
            };
            const providerWithDomain = new google_provider_1.GoogleOAuthProvider(configWithDomain);
            const params = providerWithDomain.getProviderSpecificAuthParams();
            expect(params.hd).toBe('company.com');
        });
        it('should include consent prompt for force approval', () => {
            const configWithForce = {
                ...config,
                approvalPrompt: 'force'
            };
            const providerWithForce = new google_provider_1.GoogleOAuthProvider(configWithForce);
            const params = providerWithForce.getProviderSpecificAuthParams();
            expect(params.prompt).toBe('consent');
        });
        it('should set offline access type', () => {
            const configWithOffline = {
                ...config,
                accessType: 'offline'
            };
            const providerWithOffline = new google_provider_1.GoogleOAuthProvider(configWithOffline);
            const params = providerWithOffline.getProviderSpecificAuthParams();
            expect(params.access_type).toBe('offline');
        });
    });
    describe('getUserProfile', () => {
        it('should fetch user profile successfully', async () => {
            const mockUserData = {
                id: '12345',
                email: 'test@example.com',
                name: 'Test User',
                picture: 'https://example.com/avatar.jpg'
            };
            mockFetch.mockResolvedValue({
                ok: true,
                json: () => Promise.resolve(mockUserData)
            });
            const result = await provider.getUserProfile('access-token');
            expect(result).toEqual({
                id: '12345',
                email: 'test@example.com',
                name: 'Test User',
                picture: 'https://example.com/avatar.jpg',
                provider: types_1.OAuthProviderType.GOOGLE,
                raw: mockUserData
            });
            expect(mockFetch).toHaveBeenCalledWith('https://www.googleapis.com/oauth2/v2/userinfo', {
                headers: {
                    'Authorization': 'Bearer access-token',
                    'Accept': 'application/json'
                }
            });
        });
        it('should handle missing user data', async () => {
            const mockUserData = {
                // missing id and email
                name: 'Test User'
            };
            mockFetch.mockResolvedValue({
                ok: true,
                json: () => Promise.resolve(mockUserData)
            });
            const result = await provider.getUserProfile('access-token');
            expect(result).toEqual({
                error: 'server_error',
                error_description: 'Missing required user data from Google'
            });
        });
        it('should validate hosted domain', async () => {
            const configWithDomain = {
                ...config,
                hostedDomain: 'company.com'
            };
            const providerWithDomain = new google_provider_1.GoogleOAuthProvider(configWithDomain);
            const mockUserData = {
                id: '12345',
                email: 'test@wrongdomain.com',
                name: 'Test User',
                hd: 'wrongdomain.com'
            };
            mockFetch.mockResolvedValue({
                ok: true,
                json: () => Promise.resolve(mockUserData)
            });
            const result = await providerWithDomain.getUserProfile('access-token');
            expect(result).toEqual({
                error: 'access_denied',
                error_description: 'User not from required domain: company.com'
            });
        });
        it('should handle API error response', async () => {
            const mockError = {
                error: {
                    message: 'Invalid token'
                }
            };
            mockFetch.mockResolvedValue({
                ok: false,
                json: () => Promise.resolve(mockError)
            });
            const result = await provider.getUserProfile('invalid-token');
            expect(result).toEqual({
                error: 'server_error',
                error_description: 'Invalid token'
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
        it('should use email as name fallback', async () => {
            const mockUserData = {
                id: '12345',
                email: 'test@example.com'
                // no name provided
            };
            mockFetch.mockResolvedValue({
                ok: true,
                json: () => Promise.resolve(mockUserData)
            });
            const result = await provider.getUserProfile('access-token');
            expect(result).toEqual({
                id: '12345',
                email: 'test@example.com',
                name: 'test@example.com',
                provider: types_1.OAuthProviderType.GOOGLE,
                raw: mockUserData
            });
        });
    });
});
describe('GoogleOAuthConfigFactory', () => {
    describe('create', () => {
        it('should create Google OAuth configuration', () => {
            const config = google_provider_1.GoogleOAuthConfigFactory.create({
                clientId: 'google-client-id',
                callbackUrl: 'https://example.com/callback'
            });
            expect(config.provider).toBe(types_1.OAuthProviderType.GOOGLE);
            expect(config.clientId).toBe('google-client-id');
            expect(config.callbackUrl).toBe('https://example.com/callback');
            expect(config.scopes).toEqual(['email', 'profile']);
            expect(config.authorizeUrl).toBe('https://accounts.google.com/o/oauth2/v2/auth');
            expect(config.tokenUrl).toBe('https://oauth2.googleapis.com/token');
        });
        it('should include additional scopes', () => {
            const config = google_provider_1.GoogleOAuthConfigFactory.create({
                clientId: 'google-client-id',
                callbackUrl: 'https://example.com/callback',
                additionalScopes: ['openid', 'profile'] // profile should be deduplicated
            });
            expect(config.scopes).toEqual(['email', 'profile', 'openid']);
        });
        it('should include optional properties', () => {
            const config = google_provider_1.GoogleOAuthConfigFactory.create({
                clientId: 'google-client-id',
                callbackUrl: 'https://example.com/callback',
                hostedDomain: 'company.com',
                accessType: 'offline',
                approvalPrompt: 'force'
            });
            expect(config.hostedDomain).toBe('company.com');
            expect(config.accessType).toBe('offline');
            expect(config.approvalPrompt).toBe('force');
        });
    });
    describe('createForEnvironment', () => {
        it('should create configuration for development', () => {
            const config = google_provider_1.GoogleOAuthConfigFactory.createForEnvironment('development', {
                clientId: 'dev-client-id',
                baseCallbackUrl: 'http://localhost:3000'
            });
            expect(config.callbackUrl).toBe('http://localhost:3000/auth/callback/google');
            expect(config.accessType).toBe('offline');
            expect(config.approvalPrompt).toBe('force');
        });
        it('should create configuration for staging', () => {
            const config = google_provider_1.GoogleOAuthConfigFactory.createForEnvironment('staging', {
                clientId: 'staging-client-id',
                baseCallbackUrl: 'https://staging.example.com'
            });
            expect(config.callbackUrl).toBe('https://staging.example.com/auth/callback/google');
            expect(config.accessType).toBe('online');
            expect(config.approvalPrompt).toBe('auto');
        });
        it('should create configuration for production', () => {
            const config = google_provider_1.GoogleOAuthConfigFactory.createForEnvironment('production', {
                clientId: 'prod-client-id',
                baseCallbackUrl: 'https://app.example.com'
            });
            expect(config.callbackUrl).toBe('https://app.example.com/auth/callback/google');
            expect(config.accessType).toBe('online');
            expect(config.approvalPrompt).toBe('auto');
        });
        it('should include hosted domain', () => {
            const config = google_provider_1.GoogleOAuthConfigFactory.createForEnvironment('production', {
                clientId: 'prod-client-id',
                baseCallbackUrl: 'https://app.example.com',
                hostedDomain: 'company.com'
            });
            expect(config.hostedDomain).toBe('company.com');
        });
    });
});
//# sourceMappingURL=google-provider.test.js.map