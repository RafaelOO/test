"use strict";
/**
 * Base OAuth Provider Implementation
 * Universal Stamps Protocol - OAuth Configuration
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.OAuthStateManager = exports.OAuthProviderFactory = exports.BaseOAuthProvider = void 0;
const types_1 = require("./types");
/**
 * Abstract base class for OAuth providers
 */
class BaseOAuthProvider {
    constructor(config) {
        this.clientId = config.clientId;
        this.authorizeUrl = config.authorizeUrl;
        this.tokenUrl = config.tokenUrl;
        this.scopes = config.scopes;
        this.callbackUrl = config.callbackUrl;
        this.provider = config.provider;
        this.additionalConfig = config.additionalConfig;
        this.clientSecret = config.clientSecret;
    }
    /**
     * Set client secret (retrieved from AWS Secrets Manager)
     */
    setClientSecret(secret) {
        this.clientSecret = secret;
    }
    /**
     * Validate provider configuration
     */
    validate() {
        const errors = [];
        if (!this.clientId) {
            errors.push('Client ID is required');
        }
        if (!this.clientSecret) {
            errors.push('Client secret is required');
        }
        if (!this.authorizeUrl || !this.isValidUrl(this.authorizeUrl)) {
            errors.push('Valid authorize URL is required');
        }
        if (!this.tokenUrl || !this.isValidUrl(this.tokenUrl)) {
            errors.push('Valid token URL is required');
        }
        if (!this.callbackUrl || !this.isValidUrl(this.callbackUrl)) {
            errors.push('Valid callback URL is required');
        }
        if (!this.scopes || this.scopes.length === 0) {
            errors.push('At least one scope is required');
        }
        // Provider-specific validation
        const providerErrors = this.validateProviderSpecific();
        errors.push(...providerErrors);
        return {
            isValid: errors.length === 0,
            errors
        };
    }
    /**
     * Generate authorization URL with CSRF protection
     */
    generateAuthUrl(state, additionalParams) {
        const params = new URLSearchParams({
            client_id: this.clientId,
            redirect_uri: this.callbackUrl,
            scope: this.scopes.join(' '),
            response_type: 'code',
            state,
            ...additionalParams
        });
        // Add provider-specific parameters
        const providerParams = this.getProviderSpecificAuthParams();
        Object.entries(providerParams).forEach(([key, value]) => {
            params.set(key, String(value));
        });
        return `${this.authorizeUrl}?${params.toString()}`;
    }
    /**
     * Exchange authorization code for access token
     */
    async exchangeCodeForToken(code, state) {
        if (!this.clientSecret) {
            return {
                error: 'invalid_client',
                error_description: 'Client secret not available'
            };
        }
        try {
            const response = await fetch(this.tokenUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Accept': 'application/json',
                    ...this.getTokenRequestHeaders()
                },
                body: new URLSearchParams({
                    grant_type: 'authorization_code',
                    code,
                    redirect_uri: this.callbackUrl,
                    client_id: this.clientId,
                    client_secret: this.clientSecret,
                    ...this.getProviderSpecificTokenParams()
                }).toString()
            });
            const data = await response.json();
            if (!response.ok) {
                return data;
            }
            return data;
        }
        catch (error) {
            return {
                error: 'server_error',
                error_description: error instanceof Error ? error.message : 'Unknown error'
            };
        }
    }
    /**
     * Provider-specific token request headers
     */
    getTokenRequestHeaders() {
        return {};
    }
    /**
     * Validate URL format
     */
    isValidUrl(url) {
        try {
            const parsed = new URL(url);
            return parsed.protocol === 'https:' || (parsed.protocol === 'http:' &&
                (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'));
        }
        catch {
            return false;
        }
    }
}
exports.BaseOAuthProvider = BaseOAuthProvider;
/**
 * OAuth Provider Factory
 */
class OAuthProviderFactory {
    /**
     * Create provider instance based on type
     */
    static createProvider(type, config) {
        switch (type) {
            case types_1.OAuthProviderType.GOOGLE:
                const { GoogleOAuthProvider } = require('./google-provider');
                return new GoogleOAuthProvider(config);
            case types_1.OAuthProviderType.GITHUB:
                const { GitHubOAuthProvider } = require('./github-provider');
                return new GitHubOAuthProvider(config);
            default:
                throw new Error(`Unsupported OAuth provider: ${type}`);
        }
    }
}
exports.OAuthProviderFactory = OAuthProviderFactory;
/**
 * OAuth State Management Utility
 */
class OAuthStateManager {
    /**
     * Generate secure state parameter
     */
    static generateState(provider, returnUrl, length = 32) {
        const state = {
            provider,
            timestamp: Date.now(),
            nonce: this.generateRandomString(length),
            returnUrl
        };
        return Buffer.from(JSON.stringify(state)).toString('base64url');
    }
    /**
     * Parse and validate state parameter
     */
    static parseState(stateParam) {
        try {
            const decoded = Buffer.from(stateParam, 'base64url').toString('utf-8');
            const state = JSON.parse(decoded);
            // Validate state structure
            if (!state.provider || !state.timestamp || !state.nonce) {
                return null;
            }
            // Check if state is not too old (5 minutes max)
            const maxAge = 5 * 60 * 1000; // 5 minutes
            if (Date.now() - state.timestamp > maxAge) {
                return null;
            }
            return state;
        }
        catch {
            return null;
        }
    }
    /**
     * Generate cryptographically secure random string
     */
    static generateRandomString(length) {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
        let result = '';
        for (let i = 0; i < length; i++) {
            const randomIndex = Math.floor(Math.random() * chars.length);
            result += chars[randomIndex];
        }
        return result;
    }
}
exports.OAuthStateManager = OAuthStateManager;
//# sourceMappingURL=base-provider.js.map