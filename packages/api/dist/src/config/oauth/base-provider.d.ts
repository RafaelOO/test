/**
 * Base OAuth Provider Implementation
 * Universal Stamps Protocol - OAuth Configuration
 */
import { OAuthProvider, OAuthProviderType, OAuthTokenResponse, OAuthUserProfile, OAuthError, OAuthState } from './types';
/**
 * Abstract base class for OAuth providers
 */
export declare abstract class BaseOAuthProvider implements OAuthProvider {
    readonly clientId: string;
    readonly authorizeUrl: string;
    readonly tokenUrl: string;
    readonly scopes: string[];
    readonly callbackUrl: string;
    readonly provider: OAuthProviderType;
    readonly additionalConfig?: Record<string, unknown>;
    clientSecret?: string;
    constructor(config: OAuthProvider);
    /**
     * Set client secret (retrieved from AWS Secrets Manager)
     */
    setClientSecret(secret: string): void;
    /**
     * Validate provider configuration
     */
    validate(): {
        isValid: boolean;
        errors: string[];
    };
    /**
     * Generate authorization URL with CSRF protection
     */
    generateAuthUrl(state: string, additionalParams?: Record<string, string>): string;
    /**
     * Exchange authorization code for access token
     */
    exchangeCodeForToken(code: string, state?: string): Promise<OAuthTokenResponse | OAuthError>;
    /**
     * Get user profile information using access token
     */
    abstract getUserProfile(accessToken: string): Promise<OAuthUserProfile | OAuthError>;
    /**
     * Provider-specific validation
     */
    protected abstract validateProviderSpecific(): string[];
    /**
     * Provider-specific authorization parameters
     */
    protected abstract getProviderSpecificAuthParams(): Record<string, string | number>;
    /**
     * Provider-specific token request parameters
     */
    protected abstract getProviderSpecificTokenParams(): Record<string, string>;
    /**
     * Provider-specific token request headers
     */
    protected getTokenRequestHeaders(): Record<string, string>;
    /**
     * Validate URL format
     */
    private isValidUrl;
}
/**
 * OAuth Provider Factory
 */
export declare class OAuthProviderFactory {
    /**
     * Create provider instance based on type
     */
    static createProvider(type: OAuthProviderType, config: OAuthProvider): BaseOAuthProvider;
}
/**
 * OAuth State Management Utility
 */
export declare class OAuthStateManager {
    /**
     * Generate secure state parameter
     */
    static generateState(provider: OAuthProviderType, returnUrl?: string, length?: number): string;
    /**
     * Parse and validate state parameter
     */
    static parseState(stateParam: string): OAuthState | null;
    /**
     * Generate cryptographically secure random string
     */
    private static generateRandomString;
}
//# sourceMappingURL=base-provider.d.ts.map