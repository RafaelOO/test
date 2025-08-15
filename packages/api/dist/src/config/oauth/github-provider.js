"use strict";
/**
 * GitHub OAuth Provider Implementation
 * Universal Stamps Protocol - OAuth Configuration
 *
 * Implements Requirement 5.2.2: GitHub OAuth Configuration
 * - OAuth App registered in GitHub Settings
 * - Scopes: user:email
 * - Callback URL configured in Cognito
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.GitHubOAuthConfigFactory = exports.GitHubOAuthProvider = void 0;
const base_provider_1 = require("./base-provider");
const types_1 = require("./types");
/**
 * GitHub OAuth Provider
 *
 * Follows GitHub OAuth 2.0 specification:
 * https://docs.github.com/en/apps/oauth-apps/building-oauth-apps
 */
class GitHubOAuthProvider extends base_provider_1.BaseOAuthProvider {
    constructor(config) {
        // Set GitHub-specific defaults
        const githubConfig = {
            ...config,
            provider: types_1.OAuthProviderType.GITHUB,
            authorizeUrl: 'https://github.com/login/oauth/authorize',
            tokenUrl: 'https://github.com/login/oauth/access_token',
            scopes: config.scopes || ['user:email'],
        };
        super(githubConfig);
        // GitHub-specific configuration
        this.allowSignup = config.allowSignup ?? true;
    }
    /**
     * Validate GitHub-specific configuration
     */
    validateProviderSpecific() {
        const errors = [];
        // Validate required scopes
        const requiredScopes = ['user:email'];
        for (const scope of requiredScopes) {
            if (!this.scopes.includes(scope)) {
                errors.push(`Missing required scope: ${scope}`);
            }
        }
        return errors;
    }
    /**
     * Get GitHub-specific authorization parameters
     */
    getProviderSpecificAuthParams() {
        const params = {};
        if (!this.allowSignup) {
            params.allow_signup = 'false';
        }
        return params;
    }
    /**
     * Get GitHub-specific token request parameters
     */
    getProviderSpecificTokenParams() {
        return {};
    }
    /**
     * Get GitHub-specific token request headers
     */
    getTokenRequestHeaders() {
        return {
            'Accept': 'application/json',
            'User-Agent': 'Universal-Stamps-Protocol/1.0'
        };
    }
    /**
     * Get user profile from GitHub APIs
     */
    async getUserProfile(accessToken) {
        try {
            // Get user basic information
            const userResponse = await fetch('https://api.github.com/user', {
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Accept': 'application/vnd.github.v3+json',
                    'User-Agent': 'Universal-Stamps-Protocol/1.0'
                }
            });
            if (!userResponse.ok) {
                const error = await userResponse.json();
                return {
                    error: 'server_error',
                    error_description: error.message || 'Failed to fetch user profile'
                };
            }
            const userData = await userResponse.json();
            // Get user emails (required for email scope)
            const emailsResponse = await fetch('https://api.github.com/user/emails', {
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Accept': 'application/vnd.github.v3+json',
                    'User-Agent': 'Universal-Stamps-Protocol/1.0'
                }
            });
            let primaryEmail = userData.email;
            if (emailsResponse.ok) {
                const emails = await emailsResponse.json();
                // Find primary email
                const primary = emails.find((email) => email.primary);
                if (primary) {
                    primaryEmail = primary.email;
                }
            }
            // Validate required fields
            if (!userData.id) {
                return {
                    error: 'server_error',
                    error_description: 'Missing user ID from GitHub'
                };
            }
            if (!primaryEmail) {
                return {
                    error: 'server_error',
                    error_description: 'No email address available from GitHub'
                };
            }
            return {
                id: String(userData.id),
                email: primaryEmail,
                name: userData.name || userData.login,
                picture: userData.avatar_url,
                provider: types_1.OAuthProviderType.GITHUB,
                raw: {
                    ...userData,
                    primary_email: primaryEmail
                }
            };
        }
        catch (error) {
            return {
                error: 'server_error',
                error_description: error instanceof Error ? error.message : 'Unknown error'
            };
        }
    }
}
exports.GitHubOAuthProvider = GitHubOAuthProvider;
/**
 * GitHub OAuth Provider Configuration Factory
 */
class GitHubOAuthConfigFactory {
    /**
     * Create GitHub OAuth configuration
     */
    static create(options) {
        const baseScopes = ['user:email'];
        const scopes = options.additionalScopes
            ? [...baseScopes, ...options.additionalScopes]
            : baseScopes;
        return {
            provider: types_1.OAuthProviderType.GITHUB,
            clientId: options.clientId,
            clientSecret: options.clientSecret,
            authorizeUrl: 'https://github.com/login/oauth/authorize',
            tokenUrl: 'https://github.com/login/oauth/access_token',
            scopes: [...new Set(scopes)], // Remove duplicates
            callbackUrl: options.callbackUrl,
            allowSignup: options.allowSignup ?? true
        };
    }
    /**
     * Create configuration for different environments
     */
    static createForEnvironment(environment, options) {
        const callbackUrls = {
            development: `${options.baseCallbackUrl}/auth/callback/github`,
            staging: `${options.baseCallbackUrl}/auth/callback/github`,
            production: `${options.baseCallbackUrl}/auth/callback/github`
        };
        return this.create({
            clientId: options.clientId,
            callbackUrl: callbackUrls[environment],
            allowSignup: options.allowSignup ?? (environment !== 'production'),
            additionalScopes: environment === 'development' ? ['read:user'] : undefined
        });
    }
}
exports.GitHubOAuthConfigFactory = GitHubOAuthConfigFactory;
//# sourceMappingURL=github-provider.js.map