/**
 * Google OAuth Provider Implementation
 * Universal Stamps Protocol - OAuth Configuration
 *
 * Implements Requirement 5.2.1: Google OAuth Configuration
 * - Client ID from Google Cloud Console
 * - Scopes: email, profile
 * - Callback URL configured in Cognito
 */
import { BaseOAuthProvider } from './base-provider';
import { GoogleOAuthConfig, OAuthUserProfile, OAuthError } from './types';
/**
 * Google OAuth Provider
 *
 * Follows Google OAuth 2.0 specification:
 * https://developers.google.com/identity/protocols/oauth2
 */
export declare class GoogleOAuthProvider extends BaseOAuthProvider {
    private readonly hostedDomain?;
    private readonly accessType;
    private readonly approvalPrompt;
    constructor(config: GoogleOAuthConfig);
    /**
     * Validate Google-specific configuration
     */
    protected validateProviderSpecific(): string[];
    /**
     * Get Google-specific authorization parameters
     */
    protected getProviderSpecificAuthParams(): Record<string, string | number>;
    /**
     * Get Google-specific token request parameters
     */
    protected getProviderSpecificTokenParams(): Record<string, string>;
    /**
     * Get user profile from Google APIs
     */
    getUserProfile(accessToken: string): Promise<OAuthUserProfile | OAuthError>;
    /**
     * Validate domain format
     */
    private isValidDomain;
}
/**
 * Google OAuth Provider Configuration Factory
 */
export declare class GoogleOAuthConfigFactory {
    /**
     * Create Google OAuth configuration
     */
    static create(options: {
        clientId: string;
        clientSecret?: string;
        callbackUrl: string;
        hostedDomain?: string;
        accessType?: 'online' | 'offline';
        approvalPrompt?: 'force' | 'auto';
        additionalScopes?: string[];
    }): GoogleOAuthConfig;
    /**
     * Create configuration for different environments
     */
    static createForEnvironment(environment: 'development' | 'staging' | 'production', options: {
        clientId: string;
        baseCallbackUrl: string;
        hostedDomain?: string;
    }): GoogleOAuthConfig;
}
//# sourceMappingURL=google-provider.d.ts.map