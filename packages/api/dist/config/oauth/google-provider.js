"use strict";
/**
 * Google OAuth Provider Implementation
 * Universal Stamps Protocol - OAuth Configuration
 *
 * Implements Requirement 5.2.1: Google OAuth Configuration
 * - Client ID from Google Cloud Console
 * - Scopes: email, profile
 * - Callback URL configured in Cognito
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.GoogleOAuthConfigFactory = exports.GoogleOAuthProvider = void 0;
const base_provider_1 = require("./base-provider");
const types_1 = require("./types");
/**
 * Google OAuth Provider
 *
 * Follows Google OAuth 2.0 specification:
 * https://developers.google.com/identity/protocols/oauth2
 */
class GoogleOAuthProvider extends base_provider_1.BaseOAuthProvider {
    constructor(config) {
        // Set Google-specific defaults
        const googleConfig = {
            ...config,
            provider: types_1.OAuthProviderType.GOOGLE,
            authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
            tokenUrl: 'https://oauth2.googleapis.com/token',
            scopes: config.scopes || ['email', 'profile'],
        };
        super(googleConfig);
        // Google-specific configuration
        this.hostedDomain = config.hostedDomain;
        this.accessType = config.accessType || 'online';
        this.approvalPrompt = config.approvalPrompt || 'auto';
    }
    /**
     * Validate Google-specific configuration
     */
    validateProviderSpecific() {
        const errors = [];
        // Validate required scopes
        const requiredScopes = ['email', 'profile'];
        for (const scope of requiredScopes) {
            if (!this.scopes.includes(scope)) {
                errors.push(`Missing required scope: ${scope}`);
            }
        }
        // Validate hosted domain format if provided
        if (this.hostedDomain && !this.isValidDomain(this.hostedDomain)) {
            errors.push('Invalid hosted domain format');
        }
        return errors;
    }
    /**
     * Get Google-specific authorization parameters
     */
    getProviderSpecificAuthParams() {
        const params = {
            access_type: this.accessType,
            include_granted_scopes: 'true'
        };
        if (this.approvalPrompt === 'force') {
            params.prompt = 'consent';
        }
        if (this.hostedDomain) {
            params.hd = this.hostedDomain;
        }
        return params;
    }
    /**
     * Get Google-specific token request parameters
     */
    getProviderSpecificTokenParams() {
        return {};
    }
    /**
     * Get user profile from Google APIs
     */
    async getUserProfile(accessToken) {
        try {
            const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Accept': 'application/json'
                }
            });
            if (!response.ok) {
                const error = await response.json();
                return {
                    error: 'server_error',
                    error_description: error.error?.message || 'Failed to fetch user profile'
                };
            }
            const userData = await response.json();
            // Validate required fields
            if (!userData.id || !userData.email) {
                return {
                    error: 'server_error',
                    error_description: 'Missing required user data from Google'
                };
            }
            // Validate hosted domain if configured
            if (this.hostedDomain && userData.hd !== this.hostedDomain) {
                return {
                    error: 'access_denied',
                    error_description: `User not from required domain: ${this.hostedDomain}`
                };
            }
            return {
                id: userData.id,
                email: userData.email,
                name: userData.name || userData.email,
                picture: userData.picture,
                provider: types_1.OAuthProviderType.GOOGLE,
                raw: userData
            };
        }
        catch (error) {
            return {
                error: 'server_error',
                error_description: error instanceof Error ? error.message : 'Unknown error'
            };
        }
    }
    /**
     * Validate domain format
     */
    isValidDomain(domain) {
        const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
        return domainRegex.test(domain) && domain.length <= 253;
    }
}
exports.GoogleOAuthProvider = GoogleOAuthProvider;
/**
 * Google OAuth Provider Configuration Factory
 */
class GoogleOAuthConfigFactory {
    /**
     * Create Google OAuth configuration
     */
    static create(options) {
        const baseScopes = ['email', 'profile'];
        const scopes = options.additionalScopes
            ? [...baseScopes, ...options.additionalScopes]
            : baseScopes;
        return {
            provider: types_1.OAuthProviderType.GOOGLE,
            clientId: options.clientId,
            clientSecret: options.clientSecret,
            authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
            tokenUrl: 'https://oauth2.googleapis.com/token',
            scopes: [...new Set(scopes)], // Remove duplicates
            callbackUrl: options.callbackUrl,
            hostedDomain: options.hostedDomain,
            accessType: options.accessType || 'online',
            approvalPrompt: options.approvalPrompt || 'auto'
        };
    }
    /**
     * Create configuration for different environments
     */
    static createForEnvironment(environment, options) {
        const callbackUrls = {
            development: `${options.baseCallbackUrl}/auth/callback/google`,
            staging: `${options.baseCallbackUrl}/auth/callback/google`,
            production: `${options.baseCallbackUrl}/auth/callback/google`
        };
        return this.create({
            clientId: options.clientId,
            callbackUrl: callbackUrls[environment],
            hostedDomain: options.hostedDomain,
            accessType: environment === 'development' ? 'offline' : 'online',
            approvalPrompt: environment === 'development' ? 'force' : 'auto'
        });
    }
}
exports.GoogleOAuthConfigFactory = GoogleOAuthConfigFactory;
//# sourceMappingURL=google-provider.js.map