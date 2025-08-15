"use strict";
/**
 * OAuth Configuration Module
 * Universal Stamps Protocol - OAuth Configuration
 *
 * Main configuration module that orchestrates OAuth providers,
 * secrets management, and environment-specific settings
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.oauthConfig = exports.OAuthConfigFactory = exports.OAuthConfigManager = void 0;
const types_1 = require("./types");
const secrets_service_1 = require("./secrets-service");
const google_provider_1 = require("./google-provider");
const github_provider_1 = require("./github-provider");
const base_provider_1 = require("./base-provider");
/**
 * OAuth Configuration Manager
 *
 * Centralized management of OAuth providers and their configurations
 */
class OAuthConfigManager {
    constructor(environmentConfig) {
        this.providers = new Map();
        this.initialized = false;
        this.environmentConfig = environmentConfig;
        this.secretsService = new secrets_service_1.OAuthSecretsService(environmentConfig.secretsManager);
    }
    /**
     * Initialize OAuth configuration
     * Loads all configured providers and their credentials
     */
    async initialize() {
        if (this.initialized) {
            return;
        }
        try {
            // Load Google OAuth configuration if enabled
            await this.loadGoogleProvider();
            // Load GitHub OAuth configuration if enabled
            await this.loadGitHubProvider();
            this.initialized = true;
        }
        catch (error) {
            throw new Error(`Failed to initialize OAuth configuration: ${error}`);
        }
    }
    /**
     * Get OAuth provider instance
     */
    getProvider(type) {
        if (!this.initialized) {
            throw new Error('OAuth configuration not initialized. Call initialize() first.');
        }
        return this.providers.get(type) || null;
    }
    /**
     * Get all available OAuth providers
     */
    getAvailableProviders() {
        if (!this.initialized) {
            throw new Error('OAuth configuration not initialized. Call initialize() first.');
        }
        return Array.from(this.providers.keys());
    }
    /**
     * Check if a provider is configured and available
     */
    isProviderAvailable(type) {
        return this.providers.has(type);
    }
    /**
     * Get OAuth configuration for client-side use (without secrets)
     */
    getClientConfig() {
        if (!this.initialized) {
            throw new Error('OAuth configuration not initialized. Call initialize() first.');
        }
        const providers = Array.from(this.providers.entries()).map(([type, provider]) => ({
            type,
            clientId: provider.clientId,
            scopes: provider.scopes
        }));
        const callbackUrls = Object.fromEntries(Array.from(this.providers.entries()).map(([type, provider]) => [
            type,
            provider.callbackUrl
        ]));
        return {
            providers,
            callbackUrls
        };
    }
    /**
     * Reload configuration (useful for credential rotation)
     */
    async reload() {
        this.providers.clear();
        this.secretsService.clearCache();
        this.initialized = false;
        await this.initialize();
    }
    /**
     * Validate all configured providers
     */
    validateConfiguration() {
        const errors = [];
        for (const [type, provider] of this.providers.entries()) {
            const validation = provider.validate();
            if (!validation.isValid) {
                errors.push({
                    provider: type,
                    errors: validation.errors
                });
            }
        }
        return {
            isValid: errors.length === 0,
            errors
        };
    }
    /**
     * Load Google OAuth provider
     */
    async loadGoogleProvider() {
        const clientId = process.env.GOOGLE_CLIENT_ID;
        const callbackUrl = process.env.GOOGLE_CALLBACK_URL;
        if (!clientId || !callbackUrl) {
            console.warn('Google OAuth not configured (missing GOOGLE_CLIENT_ID or GOOGLE_CALLBACK_URL)');
            return;
        }
        try {
            // Get credentials from secrets manager
            const credentials = await this.secretsService.getOAuthCredentials(types_1.OAuthProviderType.GOOGLE, process.env.NODE_ENV);
            if (!credentials) {
                console.warn('Google OAuth credentials not found in AWS Secrets Manager');
                return;
            }
            // Create Google OAuth configuration
            const config = google_provider_1.GoogleOAuthConfigFactory.create({
                clientId,
                clientSecret: credentials.clientSecret,
                callbackUrl,
                hostedDomain: process.env.GOOGLE_HOSTED_DOMAIN,
                accessType: process.env.GOOGLE_ACCESS_TYPE || 'online'
            });
            // Create and validate provider
            const provider = base_provider_1.OAuthProviderFactory.createProvider(types_1.OAuthProviderType.GOOGLE, config);
            const validation = provider.validate();
            if (!validation.isValid) {
                throw new Error(`Google OAuth configuration invalid: ${validation.errors.join(', ')}`);
            }
            this.providers.set(types_1.OAuthProviderType.GOOGLE, provider);
        }
        catch (error) {
            console.error('Failed to load Google OAuth provider:', error);
            throw error;
        }
    }
    /**
     * Load GitHub OAuth provider
     */
    async loadGitHubProvider() {
        const clientId = process.env.GITHUB_CLIENT_ID;
        const callbackUrl = process.env.GITHUB_CALLBACK_URL;
        if (!clientId || !callbackUrl) {
            console.warn('GitHub OAuth not configured (missing GITHUB_CLIENT_ID or GITHUB_CALLBACK_URL)');
            return;
        }
        try {
            // Get credentials from secrets manager
            const credentials = await this.secretsService.getOAuthCredentials(types_1.OAuthProviderType.GITHUB, process.env.NODE_ENV);
            if (!credentials) {
                console.warn('GitHub OAuth credentials not found in AWS Secrets Manager');
                return;
            }
            // Create GitHub OAuth configuration
            const config = github_provider_1.GitHubOAuthConfigFactory.create({
                clientId,
                clientSecret: credentials.clientSecret,
                callbackUrl,
                allowSignup: process.env.GITHUB_ALLOW_SIGNUP !== 'false'
            });
            // Create and validate provider
            const provider = base_provider_1.OAuthProviderFactory.createProvider(types_1.OAuthProviderType.GITHUB, config);
            const validation = provider.validate();
            if (!validation.isValid) {
                throw new Error(`GitHub OAuth configuration invalid: ${validation.errors.join(', ')}`);
            }
            this.providers.set(types_1.OAuthProviderType.GITHUB, provider);
        }
        catch (error) {
            console.error('Failed to load GitHub OAuth provider:', error);
            throw error;
        }
    }
}
exports.OAuthConfigManager = OAuthConfigManager;
/**
 * OAuth Configuration Factory
 */
class OAuthConfigFactory {
    /**
     * Create OAuth configuration manager for current environment
     */
    static create() {
        const environment = process.env.NODE_ENV || 'development';
        const environmentConfig = this.getEnvironmentConfig(environment);
        return new OAuthConfigManager(environmentConfig);
    }
    /**
     * Create OAuth configuration manager for specific environment
     */
    static createForEnvironment(environment) {
        const environmentConfig = this.getEnvironmentConfig(environment);
        return new OAuthConfigManager(environmentConfig);
    }
    /**
     * Get environment-specific configuration
     */
    static getEnvironmentConfig(environment) {
        const baseConfig = {
            secretsManager: {
                region: process.env.AWS_REGION || 'us-east-1',
                secretPrefix: process.env.SECRETS_PREFIX || 'usp/oauth/',
                cacheEnabled: process.env.OAUTH_CACHE_ENABLED !== 'false',
                cacheTtl: parseInt(process.env.OAUTH_CACHE_TTL || '300000')
            },
            cors: {
                allowedOrigins: this.getAllowedOrigins(environment),
                allowCredentials: true
            },
            security: {
                csrfProtection: environment === 'production',
                secureCookies: environment === 'production',
                cookieDomain: this.getCookieDomain(environment),
                rateLimiting: {
                    windowMs: 15 * 60 * 1000, // 15 minutes
                    maxRequests: environment === 'development' ? 100 : 20
                }
            }
        };
        return baseConfig;
    }
    /**
     * Get allowed origins for CORS
     */
    static getAllowedOrigins(environment) {
        switch (environment) {
            case 'development':
                return [
                    'http://localhost:3000',
                    'http://localhost:3001',
                    'http://127.0.0.1:3000'
                ];
            case 'staging':
                return [
                    'https://staging.universalstamps.io',
                    'https://staging-app.universalstamps.io'
                ];
            case 'production':
                return [
                    'https://universalstamps.io',
                    'https://app.universalstamps.io'
                ];
            default:
                return ['http://localhost:3000'];
        }
    }
    /**
     * Get cookie domain for environment
     */
    static getCookieDomain(environment) {
        switch (environment) {
            case 'staging':
                return '.universalstamps.io';
            case 'production':
                return '.universalstamps.io';
            default:
                return undefined; // No domain restriction for development
        }
    }
}
exports.OAuthConfigFactory = OAuthConfigFactory;
// Export singleton instance
exports.oauthConfig = OAuthConfigFactory.create();
//# sourceMappingURL=config.js.map