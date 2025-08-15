/**
 * AWS Cognito Configuration for Universal Stamps Protocol
 *
 * This module provides configuration and utilities for AWS Cognito integration
 * according to requirements 4.1.1 and 4.1.2.
 */
export interface CognitoConfig {
    /** AWS Region for Cognito resources */
    region: string;
    /** Cognito User Pool ID */
    userPoolId: string;
    /** Cognito User Pool Client ID */
    clientId: string;
    /** Cognito Identity Pool ID */
    identityPoolId?: string;
    /** Cognito Hosted UI domain */
    domain: string;
    /** OAuth configuration */
    oauth: {
        /** Callback URLs for successful authentication */
        callbackUrls: string[];
        /** Logout URLs for sign out */
        logoutUrls: string[];
        /** OAuth scopes */
        scopes: string[];
        /** Response type */
        responseType: 'code' | 'token';
    };
    /** MFA configuration */
    mfa: {
        /** Whether MFA is required, optional, or disabled */
        mode: 'REQUIRED' | 'OPTIONAL' | 'DISABLED';
        /** MFA methods available */
        methods: ('SOFTWARE_TOKEN_MFA' | 'SMS_MFA')[];
    };
    /** Password policy settings */
    passwordPolicy: {
        minLength: number;
        requireUppercase: boolean;
        requireLowercase: boolean;
        requireNumbers: boolean;
        requireSymbols: boolean;
    };
    /** Custom attributes configuration */
    customAttributes: {
        role: {
            name: 'custom:role';
            mutable: false;
            description: 'User role in the USP system';
        };
        plan: {
            name: 'custom:plan';
            mutable: true;
            description: 'User subscription plan';
        };
    };
}
/**
 * Get Cognito configuration based on environment
 */
export declare function getCognitoConfig(): CognitoConfig;
/**
 * Validate Cognito configuration
 */
export declare function validateCognitoConfig(config: CognitoConfig): boolean;
/**
 * Generate Cognito URLs for different operations
 */
export declare function getCognitoUrls(config: CognitoConfig): {
    /** Login URL */
    login: string;
    /** Logout URL */
    logout: string;
    /** Token endpoint */
    token: string;
    /** User info endpoint */
    userInfo: string;
    /** JWKS endpoint */
    jwks: string;
    /** OpenID configuration */
    openidConfiguration: string;
};
/**
 * User roles supported by USP
 */
export declare enum UserRole {
    ADMIN = "admin",
    ARTIST = "artist",
    COLLECTOR = "collector",
    VIEWER = "viewer"
}
/**
 * User plans supported by USP
 */
export declare enum UserPlan {
    FREE = "free",
    BASIC = "basic",
    PREMIUM = "premium",
    ENTERPRISE = "enterprise"
}
/**
 * Default configuration for development
 */
export declare const DEFAULT_COGNITO_CONFIG: Partial<CognitoConfig>;
export default getCognitoConfig;
//# sourceMappingURL=cognito.config.d.ts.map