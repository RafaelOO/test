/**
 * JWT Configuration for Universal Stamps Protocol
 *
 * This module defines the JWT token configuration for different types of tokens
 * used in the authentication system.
 */
export declare const jwtConfig: {
    accessToken: {
        secret: string;
        expiresIn: string;
    };
    refreshToken: {
        secret: string;
        expiresIn: string;
    };
    emailVerification: {
        secret: string;
        expiresIn: string;
    };
    passwordReset: {
        secret: string;
        expiresIn: string;
    };
};
/**
 * Validates that all required JWT secrets are configured for production
 * @returns Array of missing environment variables
 */
export declare const validateJwtConfig: () => string[];
//# sourceMappingURL=jwt.config.d.ts.map