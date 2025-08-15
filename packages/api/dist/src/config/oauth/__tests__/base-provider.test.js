"use strict";
/**
 * Base OAuth Provider Tests
 * Universal Stamps Protocol - OAuth Configuration
 */
Object.defineProperty(exports, "__esModule", { value: true });
const base_provider_1 = require("../base-provider");
const types_1 = require("../types");
// Mock implementation for testing
class MockOAuthProvider extends base_provider_1.BaseOAuthProvider {
    validateProviderSpecific() {
        return [];
    }
    getProviderSpecificAuthParams() {
        return { mockParam: 'value' };
    }
    getProviderSpecificTokenParams() {
        return { mockTokenParam: 'tokenValue' };
    }
    async getUserProfile(accessToken) {
        return {
            id: 'mock-user-id',
            email: 'mock@example.com',
            name: 'Mock User',
            provider: types_1.OAuthProviderType.GOOGLE,
            raw: { mockData: true }
        };
    }
}
// Mock fetch for testing
const mockFetch = jest.fn();
global.fetch = mockFetch;
describe('BaseOAuthProvider', () => {
    let mockConfig;
    let provider;
    beforeEach(() => {
        mockConfig = {
            clientId: 'test-client-id',
            authorizeUrl: 'https://example.com/auth',
            tokenUrl: 'https://example.com/token',
            scopes: ['email', 'profile'],
            callbackUrl: 'https://example.com/callback',
            provider: types_1.OAuthProviderType.GOOGLE,
            clientSecret: 'test-secret'
        };
        provider = new MockOAuthProvider(mockConfig);
        mockFetch.mockClear();
    });
    describe('Constructor', () => {
        it('should initialize with provided configuration', () => {
            expect(provider.clientId).toBe('test-client-id');
            expect(provider.authorizeUrl).toBe('https://example.com/auth');
            expect(provider.tokenUrl).toBe('https://example.com/token');
            expect(provider.scopes).toEqual(['email', 'profile']);
            expect(provider.callbackUrl).toBe('https://example.com/callback');
            expect(provider.provider).toBe(types_1.OAuthProviderType.GOOGLE);
        });
        it('should handle optional properties', () => {
            const configWithOptional = {
                ...mockConfig,
                additionalConfig: { key: 'value' }
            };
            const providerWithOptional = new MockOAuthProvider(configWithOptional);
            expect(providerWithOptional.additionalConfig).toEqual({ key: 'value' });
        });
    });
    describe('setClientSecret', () => {
        it('should set client secret', () => {
            const newProvider = new MockOAuthProvider({
                ...mockConfig,
                clientSecret: undefined
            });
            newProvider.setClientSecret('new-secret');
            // Client secret is private, but we can test validation passes
            const validation = newProvider.validate();
            expect(validation.isValid).toBe(true);
        });
    });
    describe('validate', () => {
        it('should validate valid configuration', () => {
            const validation = provider.validate();
            expect(validation.isValid).toBe(true);
            expect(validation.errors).toHaveLength(0);
        });
        it('should detect missing client ID', () => {
            const invalidProvider = new MockOAuthProvider({
                ...mockConfig,
                clientId: ''
            });
            const validation = invalidProvider.validate();
            expect(validation.isValid).toBe(false);
            expect(validation.errors).toContain('Client ID is required');
        });
        it('should detect missing client secret', () => {
            const invalidProvider = new MockOAuthProvider({
                ...mockConfig,
                clientSecret: undefined
            });
            const validation = invalidProvider.validate();
            expect(validation.isValid).toBe(false);
            expect(validation.errors).toContain('Client secret is required');
        });
        it('should detect invalid authorize URL', () => {
            const invalidProvider = new MockOAuthProvider({
                ...mockConfig,
                authorizeUrl: 'invalid-url'
            });
            const validation = invalidProvider.validate();
            expect(validation.isValid).toBe(false);
            expect(validation.errors).toContain('Valid authorize URL is required');
        });
        it('should detect invalid token URL', () => {
            const invalidProvider = new MockOAuthProvider({
                ...mockConfig,
                tokenUrl: 'ftp://invalid.com'
            });
            const validation = invalidProvider.validate();
            expect(validation.isValid).toBe(false);
            expect(validation.errors).toContain('Valid token URL is required');
        });
        it('should detect missing scopes', () => {
            const invalidProvider = new MockOAuthProvider({
                ...mockConfig,
                scopes: []
            });
            const validation = invalidProvider.validate();
            expect(validation.isValid).toBe(false);
            expect(validation.errors).toContain('At least one scope is required');
        });
        it('should allow localhost URLs in development', () => {
            const localhostProvider = new MockOAuthProvider({
                ...mockConfig,
                callbackUrl: 'http://localhost:3000/callback'
            });
            const validation = localhostProvider.validate();
            expect(validation.isValid).toBe(true);
        });
    });
    describe('generateAuthUrl', () => {
        it('should generate valid authorization URL', () => {
            const state = 'test-state';
            const url = provider.generateAuthUrl(state);
            const parsedUrl = new URL(url);
            expect(parsedUrl.origin + parsedUrl.pathname).toBe('https://example.com/auth');
            const params = parsedUrl.searchParams;
            expect(params.get('client_id')).toBe('test-client-id');
            expect(params.get('redirect_uri')).toBe('https://example.com/callback');
            expect(params.get('scope')).toBe('email profile');
            expect(params.get('response_type')).toBe('code');
            expect(params.get('state')).toBe(state);
            expect(params.get('mockParam')).toBe('value');
        });
        it('should include additional parameters', () => {
            const state = 'test-state';
            const additionalParams = { custom: 'param' };
            const url = provider.generateAuthUrl(state, additionalParams);
            const parsedUrl = new URL(url);
            expect(parsedUrl.searchParams.get('custom')).toBe('param');
        });
    });
    describe('exchangeCodeForToken', () => {
        it('should exchange code for token successfully', async () => {
            const mockTokenResponse = {
                access_token: 'access-token',
                token_type: 'Bearer',
                expires_in: 3600,
                scope: 'email profile'
            };
            mockFetch.mockResolvedValue({
                ok: true,
                json: () => Promise.resolve(mockTokenResponse)
            });
            const result = await provider.exchangeCodeForToken('auth-code', 'state');
            expect(result).toEqual(mockTokenResponse);
            expect(mockFetch).toHaveBeenCalledWith('https://example.com/token', expect.objectContaining({
                method: 'POST',
                headers: expect.objectContaining({
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Accept': 'application/json'
                })
            }));
        });
        it('should handle error response', async () => {
            const mockErrorResponse = {
                error: 'invalid_grant',
                error_description: 'Invalid authorization code'
            };
            mockFetch.mockResolvedValue({
                ok: false,
                json: () => Promise.resolve(mockErrorResponse)
            });
            const result = await provider.exchangeCodeForToken('invalid-code');
            expect(result).toEqual(mockErrorResponse);
        });
        it('should handle network error', async () => {
            mockFetch.mockRejectedValue(new Error('Network error'));
            const result = await provider.exchangeCodeForToken('auth-code');
            expect(result).toEqual({
                error: 'server_error',
                error_description: 'Network error'
            });
        });
        it('should require client secret', async () => {
            const providerWithoutSecret = new MockOAuthProvider({
                ...mockConfig,
                clientSecret: undefined
            });
            const result = await providerWithoutSecret.exchangeCodeForToken('auth-code');
            expect(result).toEqual({
                error: 'invalid_client',
                error_description: 'Client secret not available'
            });
        });
    });
});
describe('OAuthProviderFactory', () => {
    it('should throw error for unsupported provider', () => {
        expect(() => {
            base_provider_1.OAuthProviderFactory.createProvider('unsupported', {});
        }).toThrow('Unsupported OAuth provider: unsupported');
    });
});
describe('OAuthStateManager', () => {
    describe('generateState', () => {
        it('should generate state parameter', () => {
            const state = base_provider_1.OAuthStateManager.generateState(types_1.OAuthProviderType.GOOGLE);
            expect(typeof state).toBe('string');
            expect(state.length).toBeGreaterThan(0);
        });
        it('should generate state with return URL', () => {
            const state = base_provider_1.OAuthStateManager.generateState(types_1.OAuthProviderType.GOOGLE, '/dashboard');
            expect(typeof state).toBe('string');
            expect(state.length).toBeGreaterThan(0);
        });
        it('should generate state with custom length', () => {
            const state = base_provider_1.OAuthStateManager.generateState(types_1.OAuthProviderType.GOOGLE, undefined, 64);
            expect(typeof state).toBe('string');
            expect(state.length).toBeGreaterThan(0);
        });
    });
    describe('parseState', () => {
        it('should parse valid state parameter', () => {
            const originalState = base_provider_1.OAuthStateManager.generateState(types_1.OAuthProviderType.GOOGLE, '/dashboard');
            const parsed = base_provider_1.OAuthStateManager.parseState(originalState);
            expect(parsed).toBeTruthy();
            expect(parsed.provider).toBe(types_1.OAuthProviderType.GOOGLE);
            expect(parsed.returnUrl).toBe('/dashboard');
            expect(parsed.timestamp).toBeGreaterThan(0);
            expect(parsed.nonce).toBeDefined();
        });
        it('should return null for invalid state parameter', () => {
            const parsed = base_provider_1.OAuthStateManager.parseState('invalid-state');
            expect(parsed).toBeNull();
        });
        it('should return null for expired state parameter', () => {
            // Create a state parameter with old timestamp
            const expiredState = {
                provider: types_1.OAuthProviderType.GOOGLE,
                timestamp: Date.now() - 10 * 60 * 1000, // 10 minutes ago
                nonce: 'nonce'
            };
            const stateParam = Buffer.from(JSON.stringify(expiredState)).toString('base64url');
            const parsed = base_provider_1.OAuthStateManager.parseState(stateParam);
            expect(parsed).toBeNull();
        });
        it('should handle malformed state parameter', () => {
            const malformed = Buffer.from('not-json').toString('base64url');
            const parsed = base_provider_1.OAuthStateManager.parseState(malformed);
            expect(parsed).toBeNull();
        });
        it('should handle incomplete state parameter', () => {
            const incompleteState = {
                provider: types_1.OAuthProviderType.GOOGLE
                // missing timestamp and nonce
            };
            const stateParam = Buffer.from(JSON.stringify(incompleteState)).toString('base64url');
            const parsed = base_provider_1.OAuthStateManager.parseState(stateParam);
            expect(parsed).toBeNull();
        });
    });
});
//# sourceMappingURL=base-provider.test.js.map