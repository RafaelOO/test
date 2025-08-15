/**
 * OAuth Service
 * Universal Stamps Protocol - OAuth Authentication Service
 *
 * This service handles OAuth 2.0 flows for Google and GitHub providers,
 * integrates with AWS Cognito, and manages user profile mapping.
 *
 * Features:
 * - OAuth 2.0 authorization code flow
 * - Token exchange and validation
 * - User profile normalization
 * - Cognito integration
 * - CSRF protection with state parameter
 * - Error handling and retry logic
 */
import { OAuthProvider } from '../../config/oauth.config';
/**
 * OAuth Token Response from Provider
 */
export interface OAuthTokenResponse {
    access_token: string;
    token_type: string;
    expires_in: number;
    refresh_token?: string;
    scope: string;
    id_token?: string;
}
/**
 * Normalized User Profile
 */
export interface OAuthUserProfile {
    id: string;
    email: string;
    name: string;
    picture?: string;
    provider: OAuthProvider;
    verified: boolean;
    raw: Record<string, any>;
}
/**
 * OAuth State Parameter (for CSRF protection)
 */
export interface OAuthState {
    provider: OAuthProvider;
    nonce: string;
    timestamp: number;
    returnUrl?: string;
}
/**
 * OAuth Error
 */
export declare class OAuthError extends Error {
    readonly code: string;
    readonly provider?: OAuthProvider | undefined;
    readonly details?: Record<string, any> | undefined;
    constructor(message: string, code: string, provider?: OAuthProvider | undefined, details?: Record<string, any> | undefined);
}
/**
 * OAuth Service Implementation
 */
export declare class OAuthService {
    private cognitoClient;
    private stateStore;
    constructor();
    /**
     * Generate authorization URL for OAuth provider
     */
    generateAuthorizationUrl(provider: OAuthProvider, returnUrl?: string): Promise<{
        url: string;
        state: string;
    }>;
    /**
     * Handle OAuth callback and exchange code for tokens
     */
    handleCallback(provider: OAuthProvider, code: string, state: string): Promise<{
        profile: OAuthUserProfile;
        tokens: OAuthTokenResponse;
    }>;
    /**
     * Refresh OAuth access token
     */
    refreshAccessToken(provider: OAuthProvider, refreshToken: string): Promise<OAuthTokenResponse>;
    /**
     * Generate state parameter for CSRF protection
     */
    private generateState;
    /**
     * Validate state parameter
     */
    private validateState;
    /**
     * Exchange authorization code for access tokens
     */
    private exchangeCodeForTokens;
    /**
     * Get user profile from OAuth provider
     */
    private getUserProfile;
    /**
     * Normalize token response across providers
     */
    private normalizeTokenResponse;
    /**
     * Normalize user profile across providers
     */
    private normalizeUserProfile;
    /**
     * Create or update user in AWS Cognito
     */
    private syncUserWithCognito;
    /**
     * Validate OAuth provider configuration
     */
    validateProvider(provider: OAuthProvider): {
        isValid: boolean;
        errors: string[];
    };
    /**
     * Clean up expired state parameters
     */
    cleanup(): void;
}
export declare const oauthService: OAuthService;
export { OAuthProvider };
//# sourceMappingURL=oauth.service.d.ts.map