/**
 * Authentication Service for Universal Stamps Protocol
 *
 * This module provides the core authentication functionality including
 * user registration, login, token management, and session handling.
 */
import { PasswordService } from './password.service';
import { SessionService } from './session.service';
import { AuthDatabaseService } from './auth.database.service';
import { User } from '../../database/entities/User';
import { AuthResponse, TokenPayload, RegisterUserRequest, LoginRequest, AuthenticationResult, AuthContext } from './auth.types';
/**
 * Core authentication service
 */
export declare class AuthService {
    private readonly passwordService;
    private readonly sessionService;
    private readonly databaseService;
    constructor(passwordService?: PasswordService, sessionService?: SessionService, databaseService?: AuthDatabaseService);
    /**
     * Register a new user
     * @param request Registration request data
     * @param authContext Authentication context
     * @returns Authentication result with user data and tokens
     */
    register(request: RegisterUserRequest, authContext: AuthContext): Promise<AuthenticationResult>;
    /**
     * Authenticate user login
     * @param request Login request data
     * @param authContext Authentication context
     * @returns Authentication result with user data and tokens
     */
    login(request: LoginRequest, authContext: AuthContext): Promise<AuthenticationResult>;
    /**
     * Refresh access token using refresh token
     * @param refreshToken Refresh token
     * @param authContext Authentication context
     * @returns New authentication response
     */
    refreshToken(refreshToken: string, authContext: AuthContext): Promise<AuthResponse>;
    /**
     * Logout user and revoke session
     * @param userId User ID
     * @param sessionId Session ID
     * @param authContext Authentication context
     */
    logout(userId: string, sessionId: string, authContext: AuthContext): Promise<void>;
    /**
     * Validate access token
     * @param token Access token to validate
     * @returns Token payload if valid
     */
    validateAccessToken(token: string): Promise<TokenPayload>;
    /**
     * Get user by ID
     * @param userId User identifier
     * @returns User data
     */
    getUserById(userId: string): Promise<User>;
    /**
     * Request password reset
     * @param email User email
     * @param authContext Authentication context
     */
    requestPasswordReset(email: string, authContext: AuthContext): Promise<void>;
    /**
     * Reset password using reset token
     * @param token Password reset token
     * @param newPassword New password
     * @param authContext Authentication context
     */
    resetPassword(token: string, newPassword: string, authContext: AuthContext): Promise<void>;
    /**
     * Verify email address
     * @param token Email verification token
     * @param authContext Authentication context
     */
    verifyEmail(token: string, authContext: AuthContext): Promise<void>;
    private generateAccessToken;
    private generateRefreshToken;
    private generateEmailVerificationToken;
    private generatePasswordResetToken;
    private verifyRefreshToken;
    private verifyEmailVerificationToken;
    private verifyPasswordResetToken;
    private createAuthResponse;
}
//# sourceMappingURL=auth.service.d.ts.map