/**
 * JWT Service for Universal Stamps Protocol
 *
 * This module provides JWT token generation, validation, and management
 * with support for access tokens, refresh tokens, and specialized tokens.
 */
import { TokenPayload, EmailVerificationPayload, PasswordResetPayload, TokenService } from './auth.types';
/**
 * JWT token service implementation
 */
export declare class JWTService implements TokenService {
    /**
     * Generate access token
     * @param payload Token payload
     * @returns Signed JWT access token
     */
    generateAccessToken(payload: TokenPayload): string;
    /**
     * Generate refresh token
     * @param payload Token payload without expiry
     * @returns Signed JWT refresh token
     */
    generateRefreshToken(payload: Omit<TokenPayload, 'exp' | 'iat'>): string;
    /**
     * Generate email verification token
     * @param email User email
     * @param userId User ID
     * @returns Signed JWT email verification token
     */
    generateEmailVerificationToken(email: string, userId: string): string;
    /**
     * Generate password reset token
     * @param email User email
     * @param userId User ID
     * @returns Signed JWT password reset token
     */
    generatePasswordResetToken(email: string, userId: string): string;
    /**
     * Verify access token
     * @param token JWT access token
     * @returns Decoded token payload
     */
    verifyAccessToken(token: string): TokenPayload;
    /**
     * Verify refresh token
     * @param token JWT refresh token
     * @returns Decoded token payload
     */
    verifyRefreshToken(token: string): TokenPayload;
    /**
     * Verify email verification token
     * @param token JWT email verification token
     * @returns Decoded email verification payload
     */
    verifyEmailVerificationToken(token: string): EmailVerificationPayload;
    /**
     * Verify password reset token
     * @param token JWT password reset token
     * @returns Decoded password reset payload
     */
    verifyPasswordResetToken(token: string): PasswordResetPayload;
    /**
     * Decode token without verification (for debugging/inspection)
     * @param token JWT token
     * @returns Decoded payload or null
     */
    decodeToken(token: string): any;
    /**
     * Check if token is expired without full verification
     * @param token JWT token
     * @returns True if token is expired
     */
    isTokenExpired(token: string): boolean;
    /**
     * Get token expiry time
     * @param token JWT token
     * @returns Expiry timestamp or null
     */
    getTokenExpiry(token: string): number | null;
    /**
     * Generate token pair (access + refresh)
     * @param userId User ID
     * @param email User email
     * @param role User role
     * @param sessionId Session ID
     * @returns Object with access and refresh tokens
     */
    generateTokenPair(userId: string, email: string, role: string, sessionId: string): {
        accessToken: string;
        refreshToken: string;
        expiresIn: number;
    };
    /**
     * Revoke token by storing in blacklist (if implemented)
     * @param token JWT token to revoke
     * @param reason Revocation reason
     */
    revokeToken(token: string, reason?: string): Promise<void>;
    /**
     * Check if token is blacklisted
     * @param token JWT token to check
     * @returns True if token is blacklisted
     */
    isTokenBlacklisted(token: string): Promise<boolean>;
}
/**
 * Default JWT service instance
 */
export declare const jwtService: JWTService;
//# sourceMappingURL=jwt.service.d.ts.map