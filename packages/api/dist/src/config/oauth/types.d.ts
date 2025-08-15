/**
 * OAuth Provider Types and Interfaces
 * Universal Stamps Protocol - OAuth Configuration
 */
/**
 * OAuth Provider Configuration Interface
 * Based on requirements in Section 5.2 of AUTHENTICATION-REQUIREMENTS.md
 */
export interface OAuthProvider {
    /** OAuth client ID (public) */
    clientId: string;
    /** OAuth client secret (private, retrieved from AWS Secrets Manager) */
    clientSecret?: string;
    /** Authorization endpoint URL */
    authorizeUrl: string;
    /** Token exchange endpoint URL */
    tokenUrl: string;
    /** Required OAuth scopes */
    scopes: string[];
    /** Callback URL for OAuth flow */
    callbackUrl: string;
    /** Provider name */
    provider: OAuthProviderType;
    /** Additional provider-specific configuration */
    additionalConfig?: Record<string, unknown>;
}
/**
 * Supported OAuth Provider Types
 */
export declare enum OAuthProviderType {
    GOOGLE = "google",
    GITHUB = "github"
}
/**
 * OAuth Configuration
 */
export interface OAuthConfig {
    /** Enabled OAuth providers */
    providers: {
        [K in OAuthProviderType]?: OAuthProvider;
    };
    /** Default callback URL patterns */
    callbackUrls: {
        development: string;
        staging: string;
        production: string;
    };
    /** OAuth flow configuration */
    flow: {
        /** State parameter length for CSRF protection */
        stateLength: number;
        /** Token cache TTL in seconds */
        tokenCacheTtl: number;
        /** Maximum retry attempts for token exchange */
        maxRetryAttempts: number;
    };
}
/**
 * OAuth Credentials (stored in AWS Secrets Manager)
 */
export interface OAuthCredentials {
    clientId: string;
    clientSecret: string;
    provider: OAuthProviderType;
    environment: 'development' | 'staging' | 'production';
    createdAt: Date;
    updatedAt: Date;
}
/**
 * OAuth Token Response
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
 * OAuth User Profile (normalized across providers)
 */
export interface OAuthUserProfile {
    id: string;
    email: string;
    name: string;
    picture?: string;
    provider: OAuthProviderType;
    raw: Record<string, unknown>;
}
/**
 * OAuth Error Types
 */
export declare enum OAuthErrorType {
    INVALID_CLIENT = "invalid_client",
    INVALID_GRANT = "invalid_grant",
    INVALID_REQUEST = "invalid_request",
    INVALID_SCOPE = "invalid_scope",
    UNAUTHORIZED_CLIENT = "unauthorized_client",
    UNSUPPORTED_GRANT_TYPE = "unsupported_grant_type",
    ACCESS_DENIED = "access_denied",
    SERVER_ERROR = "server_error",
    TEMPORARILY_UNAVAILABLE = "temporarily_unavailable"
}
/**
 * OAuth Error Response
 */
export interface OAuthError {
    error: OAuthErrorType;
    error_description?: string;
    error_uri?: string;
    state?: string;
}
/**
 * OAuth State Parameter (for CSRF protection)
 */
export interface OAuthState {
    provider: OAuthProviderType;
    timestamp: number;
    nonce: string;
    returnUrl?: string;
}
/**
 * Provider-specific configurations
 */
export interface GoogleOAuthConfig extends Omit<OAuthProvider, 'provider'> {
    provider: OAuthProviderType.GOOGLE;
    /** Google-specific hosted domain restriction */
    hostedDomain?: string;
    /** Access type (online or offline) */
    accessType?: 'online' | 'offline';
    /** Approval prompt behavior */
    approvalPrompt?: 'force' | 'auto';
}
export interface GitHubOAuthConfig extends Omit<OAuthProvider, 'provider'> {
    provider: OAuthProviderType.GITHUB;
    /** GitHub-specific allow signup option */
    allowSignup?: boolean;
}
/**
 * Environment-specific OAuth Configuration
 */
export interface OAuthEnvironmentConfig {
    /** AWS Secrets Manager configuration */
    secretsManager: {
        region: string;
        secretPrefix: string;
        cacheEnabled: boolean;
        cacheTtl: number;
    };
    /** CORS configuration for OAuth endpoints */
    cors: {
        allowedOrigins: string[];
        allowCredentials: boolean;
    };
    /** Security settings */
    security: {
        /** Enable CSRF protection */
        csrfProtection: boolean;
        /** Secure cookie settings */
        secureCookies: boolean;
        /** Cookie domain */
        cookieDomain?: string;
        /** Rate limiting for OAuth endpoints */
        rateLimiting: {
            windowMs: number;
            maxRequests: number;
        };
    };
}
//# sourceMappingURL=types.d.ts.map