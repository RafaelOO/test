/**
 * Authentication Types for Universal Stamps Protocol
 *
 * This module defines TypeScript interfaces and types for the authentication system.
 * Supports both Cognito and direct JWT authentication flows.
 */
import { User, UserRole } from '../../database/entities/User';
/**
 * Standard response format for authentication operations
 */
export interface AuthResponse {
    user: User;
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
}
/**
 * JWT Token payload structure
 */
export interface TokenPayload {
    userId: string;
    email: string;
    role: UserRole;
    sessionId: string;
    iat: number;
    exp: number;
    jti?: string;
}
/**
 * Session data stored in Redis
 */
export interface SessionData {
    userId: string;
    refreshToken: string;
    refreshTokenHash: string;
    userAgent?: string;
    ipAddress?: string;
    expiresAt: Date;
    metadata?: Record<string, any>;
}
/**
 * User registration request data
 */
export interface RegisterUserRequest {
    email: string;
    password: string;
    name?: string;
}
/**
 * User login request data
 */
export interface LoginRequest {
    email: string;
    password: string;
}
/**
 * Password reset request data
 */
export interface PasswordResetRequest {
    email: string;
}
/**
 * Password reset confirmation data
 */
export interface PasswordResetConfirmation {
    token: string;
    newPassword: string;
}
/**
 * Email verification request data
 */
export interface EmailVerificationRequest {
    token: string;
}
/**
 * Token refresh request data
 */
export interface RefreshTokenRequest {
    refreshToken: string;
}
/**
 * User profile update request
 */
export interface UpdateProfileRequest {
    name?: string;
    picture?: string;
}
/**
 * Authentication result with additional metadata
 */
export interface AuthenticationResult {
    success: boolean;
    user?: User;
    accessToken?: string;
    refreshToken?: string;
    expiresIn?: number;
    error?: string;
    errorCode?: AuthErrorCode;
}
/**
 * Standard authentication error codes
 */
export declare enum AuthErrorCode {
    INVALID_CREDENTIALS = "INVALID_CREDENTIALS",
    USER_NOT_FOUND = "USER_NOT_FOUND",
    USER_ALREADY_EXISTS = "USER_ALREADY_EXISTS",
    EMAIL_NOT_VERIFIED = "EMAIL_NOT_VERIFIED",
    ACCOUNT_LOCKED = "ACCOUNT_LOCKED",
    INVALID_TOKEN = "INVALID_TOKEN",
    EXPIRED_TOKEN = "EXPIRED_TOKEN",
    INVALID_PASSWORD_FORMAT = "INVALID_PASSWORD_FORMAT",
    SESSION_EXPIRED = "SESSION_EXPIRED",
    RATE_LIMIT_EXCEEDED = "RATE_LIMIT_EXCEEDED",
    INTERNAL_ERROR = "INTERNAL_ERROR"
}
/**
 * Password validation requirements
 */
export interface PasswordRequirements {
    minLength: number;
    requireUppercase: boolean;
    requireLowercase: boolean;
    requireNumbers: boolean;
    requireSpecialChars: boolean;
    maxLength?: number;
}
/**
 * Password validation result
 */
export interface PasswordValidationResult {
    isValid: boolean;
    errors: string[];
    score: number;
}
/**
 * Email verification token payload
 */
export interface EmailVerificationPayload {
    email: string;
    userId: string;
    iat: number;
    exp: number;
}
/**
 * Password reset token payload
 */
export interface PasswordResetPayload {
    email: string;
    userId: string;
    iat: number;
    exp: number;
}
/**
 * Session context for authentication operations
 */
export interface AuthContext {
    ipAddress?: string;
    userAgent?: string;
    origin?: string;
    referer?: string;
    acceptLanguage?: string;
}
/**
 * Audit log event types for authentication
 */
export declare enum AuthAuditEvent {
    USER_REGISTERED = "USER_REGISTERED",
    USER_LOGIN_SUCCESS = "USER_LOGIN_SUCCESS",
    USER_LOGIN_FAILED = "USER_LOGIN_FAILED",
    USER_LOGOUT = "USER_LOGOUT",
    PASSWORD_CHANGED = "PASSWORD_CHANGED",
    PASSWORD_RESET_REQUESTED = "PASSWORD_RESET_REQUESTED",
    PASSWORD_RESET_COMPLETED = "PASSWORD_RESET_COMPLETED",
    EMAIL_VERIFICATION_SENT = "EMAIL_VERIFICATION_SENT",
    EMAIL_VERIFIED = "EMAIL_VERIFIED",
    TOKEN_REFRESHED = "TOKEN_REFRESHED",
    SESSION_CREATED = "SESSION_CREATED",
    SESSION_EXPIRED = "SESSION_EXPIRED",
    SESSION_REVOKED = "SESSION_REVOKED",
    ACCOUNT_LOCKED = "ACCOUNT_LOCKED",
    ACCOUNT_UNLOCKED = "ACCOUNT_UNLOCKED"
}
/**
 * Rate limiting configuration
 */
export interface RateLimitConfig {
    windowMs: number;
    maxAttempts: number;
    blockDurationMs: number;
}
/**
 * Authentication service configuration
 */
export interface AuthServiceConfig {
    passwordRequirements: PasswordRequirements;
    rateLimiting: {
        login: RateLimitConfig;
        passwordReset: RateLimitConfig;
        emailVerification: RateLimitConfig;
    };
    sessionSettings: {
        maxSessionsPerUser: number;
        sessionTimeoutMs: number;
        refreshTokenRotation: boolean;
    };
}
/**
 * Extended User entity with password field for JWT auth
 * Note: This is used internally and password field will be added to entity if needed
 */
export interface UserWithPassword extends Omit<User, 'cognitoSub'> {
    password?: string;
    emailVerified?: boolean;
    emailVerificationToken?: string;
    passwordResetToken?: string;
    passwordResetExpires?: Date;
    loginAttempts?: number;
    accountLockedUntil?: Date;
    cognitoSub?: string;
}
/**
 * Session storage interface for Redis operations
 */
export interface SessionStorage {
    get(key: string): Promise<SessionData | null>;
    set(key: string, value: SessionData, ttlSeconds: number): Promise<void>;
    delete(key: string): Promise<void>;
    exists(key: string): Promise<boolean>;
    getUserSessions(userId: string): Promise<string[]>;
    deleteUserSessions(userId: string): Promise<void>;
}
/**
 * Token service interface
 */
export interface TokenService {
    generateAccessToken(payload: TokenPayload): string;
    generateRefreshToken(payload: Omit<TokenPayload, 'exp' | 'iat'>): string;
    generateEmailVerificationToken(email: string, userId: string): string;
    generatePasswordResetToken(email: string, userId: string): string;
    verifyAccessToken(token: string): TokenPayload;
    verifyRefreshToken(token: string): TokenPayload;
    verifyEmailVerificationToken(token: string): EmailVerificationPayload;
    verifyPasswordResetToken(token: string): PasswordResetPayload;
}
//# sourceMappingURL=auth.types.d.ts.map