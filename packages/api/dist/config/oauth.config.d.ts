/**
 * OAuth Configuration Module
 * Universal Stamps Protocol - OAuth Provider Configuration
 *
 * This module provides centralized OAuth configuration for Google and GitHub providers,
 * integrated with AWS Cognito User Pool and AWS Secrets Manager.
 *
 * Features:
 * - OAuth 2.0 configuration for Google and GitHub
 * - Integration with AWS Cognito eu-central-1
 * - Secure secrets management via AWS Secrets Manager
 * - GDPR compliance for EU users
 * - Environment-specific configuration
 */
/**
 * OAuth Provider Types
 */
export declare enum OAuthProvider {
    GOOGLE = "google",
    GITHUB = "github"
}
/**
 * OAuth Provider Configuration Interface
 */
export interface OAuthProviderConfig {
    clientId: string;
    clientSecret: string;
    authorizeUrl: string;
    tokenUrl: string;
    scopes: string[];
    callbackUrl: string;
    userInfoUrl: string;
}
/**
 * Complete OAuth Configuration
 */
export interface OAuthConfig {
    providers: {
        [OAuthProvider.GOOGLE]?: OAuthProviderConfig;
        [OAuthProvider.GITHUB]?: OAuthProviderConfig;
    };
    cognito: {
        region: string;
        userPoolId: string;
        clientId: string;
        domain: string;
    };
    security: {
        stateLength: number;
        tokenCacheTtl: number;
        maxRetryAttempts: number;
    };
    cors: {
        allowedOrigins: string[];
        allowCredentials: boolean;
    };
}
/**
 * OAuth Configuration Manager
 */
declare class OAuthConfigManager {
    private config;
    private secretsClient;
    private readonly secretsName;
    constructor();
    /**
     * Initialize OAuth configuration
     */
    initialize(): Promise<void>;
    /**
     * Get OAuth configuration
     */
    getConfig(): OAuthConfig;
    /**
     * Get provider configuration
     */
    getProviderConfig(provider: OAuthProvider): OAuthProviderConfig | null;
    /**
     * Check if provider is enabled
     */
    isProviderEnabled(provider: OAuthProvider): boolean;
    /**
     * Get enabled providers
     */
    getEnabledProviders(): OAuthProvider[];
    /**
     * Get client-safe configuration (without secrets)
     */
    getClientConfig(): {
        providers: Array<{
            provider: OAuthProvider;
            clientId: string;
            scopes: string[];
            authorizeUrl: string;
        }>;
        cognito: {
            region: string;
            userPoolId: string;
            clientId: string;
            domain: string;
        };
    };
    /**
     * Load secrets from AWS Secrets Manager
     */
    private loadSecretsFromAWS;
    /**
     * Fallback: Load secrets from environment variables
     */
    private loadSecretsFromEnvironment;
    /**
     * Build complete OAuth configuration
     */
    private buildConfiguration;
    /**
     * Get base URL for environment
     */
    private getBaseUrl;
    /**
     * Get allowed origins for CORS
     */
    private getAllowedOrigins;
    /**
     * Validate configuration
     */
    validateConfiguration(): {
        isValid: boolean;
        errors: string[];
        warnings: string[];
    };
}
export declare const oauthConfig: OAuthConfigManager;
export {};
//# sourceMappingURL=oauth.config.d.ts.map