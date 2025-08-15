/**
 * OAuth Configuration Module
 * Universal Stamps Protocol - OAuth Configuration
 *
 * Main configuration module that orchestrates OAuth providers,
 * secrets management, and environment-specific settings
 */
import { OAuthProviderType, OAuthEnvironmentConfig } from './types';
import { BaseOAuthProvider } from './base-provider';
/**
 * OAuth Configuration Manager
 *
 * Centralized management of OAuth providers and their configurations
 */
export declare class OAuthConfigManager {
    private readonly secretsService;
    private readonly environmentConfig;
    private readonly providers;
    private initialized;
    constructor(environmentConfig: OAuthEnvironmentConfig);
    /**
     * Initialize OAuth configuration
     * Loads all configured providers and their credentials
     */
    initialize(): Promise<void>;
    /**
     * Get OAuth provider instance
     */
    getProvider(type: OAuthProviderType): BaseOAuthProvider | null;
    /**
     * Get all available OAuth providers
     */
    getAvailableProviders(): OAuthProviderType[];
    /**
     * Check if a provider is configured and available
     */
    isProviderAvailable(type: OAuthProviderType): boolean;
    /**
     * Get OAuth configuration for client-side use (without secrets)
     */
    getClientConfig(): {
        providers: Array<{
            type: OAuthProviderType;
            clientId: string;
            scopes: string[];
        }>;
        callbackUrls: Record<OAuthProviderType, string>;
    };
    /**
     * Reload configuration (useful for credential rotation)
     */
    reload(): Promise<void>;
    /**
     * Validate all configured providers
     */
    validateConfiguration(): {
        isValid: boolean;
        errors: Array<{
            provider: OAuthProviderType;
            errors: string[];
        }>;
    };
    /**
     * Load Google OAuth provider
     */
    private loadGoogleProvider;
    /**
     * Load GitHub OAuth provider
     */
    private loadGitHubProvider;
}
/**
 * OAuth Configuration Factory
 */
export declare class OAuthConfigFactory {
    /**
     * Create OAuth configuration manager for current environment
     */
    static create(): OAuthConfigManager;
    /**
     * Create OAuth configuration manager for specific environment
     */
    static createForEnvironment(environment: 'development' | 'staging' | 'production'): OAuthConfigManager;
    /**
     * Get environment-specific configuration
     */
    private static getEnvironmentConfig;
    /**
     * Get allowed origins for CORS
     */
    private static getAllowedOrigins;
    /**
     * Get cookie domain for environment
     */
    private static getCookieDomain;
}
export declare const oauthConfig: OAuthConfigManager;
//# sourceMappingURL=config.d.ts.map