/**
 * GitHub OAuth Provider Implementation
 * Universal Stamps Protocol - OAuth Configuration
 *
 * Implements Requirement 5.2.2: GitHub OAuth Configuration
 * - OAuth App registered in GitHub Settings
 * - Scopes: user:email
 * - Callback URL configured in Cognito
 */
import { BaseOAuthProvider } from './base-provider';
import { GitHubOAuthConfig, OAuthUserProfile, OAuthError } from './types';
/**
 * GitHub OAuth Provider
 *
 * Follows GitHub OAuth 2.0 specification:
 * https://docs.github.com/en/apps/oauth-apps/building-oauth-apps
 */
export declare class GitHubOAuthProvider extends BaseOAuthProvider {
    private readonly allowSignup;
    constructor(config: GitHubOAuthConfig);
    /**
     * Validate GitHub-specific configuration
     */
    protected validateProviderSpecific(): string[];
    /**
     * Get GitHub-specific authorization parameters
     */
    protected getProviderSpecificAuthParams(): Record<string, string | number>;
    /**
     * Get GitHub-specific token request parameters
     */
    protected getProviderSpecificTokenParams(): Record<string, string>;
    /**
     * Get GitHub-specific token request headers
     */
    protected getTokenRequestHeaders(): Record<string, string>;
    /**
     * Get user profile from GitHub APIs
     */
    getUserProfile(accessToken: string): Promise<OAuthUserProfile | OAuthError>;
}
/**
 * GitHub OAuth Provider Configuration Factory
 */
export declare class GitHubOAuthConfigFactory {
    /**
     * Create GitHub OAuth configuration
     */
    static create(options: {
        clientId: string;
        clientSecret?: string;
        callbackUrl: string;
        allowSignup?: boolean;
        additionalScopes?: string[];
    }): GitHubOAuthConfig;
    /**
     * Create configuration for different environments
     */
    static createForEnvironment(environment: 'development' | 'staging' | 'production', options: {
        clientId: string;
        baseCallbackUrl: string;
        allowSignup?: boolean;
    }): GitHubOAuthConfig;
}
//# sourceMappingURL=github-provider.d.ts.map