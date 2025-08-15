/**
 * Authentication Service for Universal Stamps Protocol
 * 
 * This module provides the core authentication functionality including
 * user registration, login, token management, and session handling.
 */

import * as jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { jwtConfig } from '../../config/jwt.config';
import { PasswordService } from './password.service';
import { SessionService } from './session.service';
import { AuthDatabaseService } from './auth.database.service';
import { User, UserRole } from '../../database/entities/User';
import { UserSession } from '../../database/entities/UserSession';
import { AuditLog } from '../../database/entities/AuditLog';
import { 
  AuthResponse,
  TokenPayload,
  RegisterUserRequest,
  LoginRequest,
  AuthenticationResult,
  AuthErrorCode,
  AuthContext,
  EmailVerificationPayload,
  PasswordResetPayload,
  AuthAuditEvent,
  UserWithPassword
} from './auth.types';

/**
 * Core authentication service
 */
export class AuthService {
  private readonly passwordService: PasswordService;
  private readonly sessionService: SessionService;
  private readonly databaseService: AuthDatabaseService;

  constructor(
    passwordService?: PasswordService,
    sessionService?: SessionService,
    databaseService?: AuthDatabaseService
  ) {
    this.passwordService = passwordService || new PasswordService();
    this.sessionService = sessionService || new SessionService();
    this.databaseService = databaseService || new AuthDatabaseService();
  }

  /**
   * Register a new user
   * @param request Registration request data
   * @param authContext Authentication context
   * @returns Authentication result with user data and tokens
   */
  async register(
    request: RegisterUserRequest,
    authContext: AuthContext
  ): Promise<AuthenticationResult> {
    try {
      // Validate password strength
      const passwordValidation = this.passwordService.validatePassword(request.password);
      if (!passwordValidation.isValid) {
        return {
          success: false,
          error: passwordValidation.errors.join(', '),
          errorCode: AuthErrorCode.INVALID_PASSWORD_FORMAT,
        };
      }

      // Check if user already exists
      const existingUser = await this.databaseService.getUserByEmail(request.email);
      if (existingUser) {
        return {
          success: false,
          error: 'User already exists with this email',
          errorCode: AuthErrorCode.USER_ALREADY_EXISTS,
        };
      }

      // Hash password
      const hashedPassword = await this.passwordService.hashPassword(request.password);

      // Create user
      const user = await this.databaseService.createUser({
        email: request.email,
        name: request.name,
        password: hashedPassword,
      });

      // Generate email verification token if needed
      const emailVerificationToken = this.generateEmailVerificationToken(
        request.email,
        user.id
      );

      // TODO: Send email verification email
      // await this.emailService.sendEmailVerification(user.email, emailVerificationToken);

      // Create session and tokens
      // For JWT-only users, cognitoSub may be optional, but we ensure the user object is properly typed
      const userForAuth = Object.assign(Object.create(User.prototype), {
        ...user,
        cognitoSub: user.cognitoSub || `jwt_${user.id}` // Provide fallback for JWT-only users
      }) as User;
      const authResponse = await this.createAuthResponse(userForAuth, authContext);

      // Log audit event
      await this.databaseService.logAuditEvent(
        user.id,
        AuthAuditEvent.USER_REGISTERED,
        'User registered successfully',
        authContext
      );

      return {
        success: true,
        ...authResponse,
      };
    } catch (error) {
      console.error('Registration error:', error);
      return {
        success: false,
        error: 'Internal server error during registration',
        errorCode: AuthErrorCode.INTERNAL_ERROR,
      };
    }
  }

  /**
   * Authenticate user login
   * @param request Login request data
   * @param authContext Authentication context
   * @returns Authentication result with user data and tokens
   */
  async login(
    request: LoginRequest,
    authContext: AuthContext
  ): Promise<AuthenticationResult> {
    try {
      // Find user by email
      const user = await this.databaseService.getUserByEmail(request.email);
      if (!user) {
        // Log failed attempt
        await this.databaseService.logAuditEvent(
          null,
          AuthAuditEvent.USER_LOGIN_FAILED,
          `Login failed: user not found for email ${request.email}`,
          authContext
        );

        return {
          success: false,
          error: 'Invalid email or password',
          errorCode: AuthErrorCode.INVALID_CREDENTIALS,
        };
      }

      // Check if account is locked
      if (await this.databaseService.isAccountLocked(user.id)) {
        await this.databaseService.logAuditEvent(
          user.id,
          AuthAuditEvent.USER_LOGIN_FAILED,
          'Login failed: account is locked',
          authContext
        );

        return {
          success: false,
          error: 'Account is locked due to too many failed attempts',
          errorCode: AuthErrorCode.ACCOUNT_LOCKED,
        };
      }

      // Verify password
      const userWithPassword = user as UserWithPassword;
      if (!userWithPassword.password || 
          !await this.passwordService.verifyPassword(request.password, userWithPassword.password)) {
        
        // Increment failed login attempts
        await this.databaseService.incrementLoginAttempts(user.id);

        await this.databaseService.logAuditEvent(
          user.id,
          AuthAuditEvent.USER_LOGIN_FAILED,
          'Login failed: invalid password',
          authContext
        );

        return {
          success: false,
          error: 'Invalid email or password',
          errorCode: AuthErrorCode.INVALID_CREDENTIALS,
        };
      }

      // Check if email is verified (optional)
      if (userWithPassword.emailVerified === false) {
        return {
          success: false,
          error: 'Please verify your email address before logging in',
          errorCode: AuthErrorCode.EMAIL_NOT_VERIFIED,
        };
      }

      // Reset login attempts on successful login
      await this.databaseService.resetLoginAttempts(user.id);

      // Update last login time
      await this.databaseService.updateLastLogin(user.id);

      // Create session and tokens
      // For JWT-only users, cognitoSub may be optional, but we ensure the user object is properly typed
      const userForAuth = Object.assign(Object.create(User.prototype), {
        ...user,
        cognitoSub: user.cognitoSub || `jwt_${user.id}` // Provide fallback for JWT-only users
      }) as User;
      const authResponse = await this.createAuthResponse(userForAuth, authContext);

      // Log successful login
      await this.databaseService.logAuditEvent(
        user.id,
        AuthAuditEvent.USER_LOGIN_SUCCESS,
        'User logged in successfully',
        authContext
      );

      return {
        success: true,
        ...authResponse,
      };
    } catch (error) {
      console.error('Login error:', error);
      return {
        success: false,
        error: 'Internal server error during login',
        errorCode: AuthErrorCode.INTERNAL_ERROR,
      };
    }
  }

  /**
   * Refresh access token using refresh token
   * @param refreshToken Refresh token
   * @param authContext Authentication context
   * @returns New authentication response
   */
  async refreshToken(
    refreshToken: string,
    authContext: AuthContext
  ): Promise<AuthResponse> {
    try {
      // Verify refresh token
      const tokenPayload = this.verifyRefreshToken(refreshToken);
      
      // Validate session
      const isValidSession = await this.sessionService.validateSession(
        tokenPayload.sessionId,
        refreshToken
      );

      if (!isValidSession) {
        throw new Error('Invalid session');
      }

      // Get user
      const user = await this.databaseService.getUserById(tokenPayload.userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Generate new tokens
      const jti = uuidv4();
      const accessTokenExpiresIn = 15 * 60; // 15 minutes
      const refreshTokenExpiresIn = 7 * 24 * 60 * 60; // 7 days

      const newAccessToken = this.generateAccessToken({
        userId: user.id,
        email: user.email,
        role: user.role,
        sessionId: tokenPayload.sessionId,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + accessTokenExpiresIn,
        jti,
      });

      const newRefreshToken = this.generateRefreshToken({
        userId: user.id,
        email: user.email,
        role: user.role,
        sessionId: tokenPayload.sessionId,
        jti,
      });

      // Update session with new refresh token
      await this.sessionService.refreshSession(tokenPayload.sessionId, refreshTokenExpiresIn);

      // Log token refresh
      await this.databaseService.logAuditEvent(
        user.id,
        AuthAuditEvent.TOKEN_REFRESHED,
        'Access token refreshed',
        authContext
      );

      return {
        user,
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        expiresIn: accessTokenExpiresIn,
      };
    } catch (error) {
      console.error('Token refresh error:', error);
      throw new Error('Failed to refresh token');
    }
  }

  /**
   * Logout user and revoke session
   * @param userId User ID
   * @param sessionId Session ID
   * @param authContext Authentication context
   */
  async logout(
    userId: string,
    sessionId: string,
    authContext: AuthContext
  ): Promise<void> {
    try {
      // Revoke session
      await this.sessionService.revokeSession(sessionId);

      // Log logout
      await this.databaseService.logAuditEvent(
        userId,
        AuthAuditEvent.USER_LOGOUT,
        'User logged out',
        authContext
      );
    } catch (error) {
      console.error('Logout error:', error);
      // Don't throw error for logout failures
    }
  }

  /**
   * Validate access token
   * @param token Access token to validate
   * @returns Token payload if valid
   */
  async validateAccessToken(token: string): Promise<TokenPayload> {
    try {
      const payload = jwt.verify(token, jwtConfig.accessToken.secret) as TokenPayload;
      
      // Additional validation - check if session exists
      const sessionExists = await this.sessionService.getSession(payload.sessionId);
      if (!sessionExists) {
        throw new Error('Session not found');
      }

      return payload;
    } catch (error) {
      throw new Error('Invalid or expired token');
    }
  }

  /**
   * Get user by ID
   * @param userId User identifier
   * @returns User data
   */
  async getUserById(userId: string): Promise<User> {
    const user = await this.databaseService.getUserById(userId);
    if (!user) {
      throw new Error('User not found');
    }
    return user;
  }

  /**
   * Request password reset
   * @param email User email
   * @param authContext Authentication context
   */
  async requestPasswordReset(
    email: string,
    authContext: AuthContext
  ): Promise<void> {
    try {
      const user = await this.databaseService.getUserByEmail(email);
      if (!user) {
        // Don't reveal if user exists or not
        return;
      }

      // Generate password reset token
      const resetToken = this.generatePasswordResetToken(email, user.id);

      // Store reset token
      await this.databaseService.storePasswordResetToken(user.id, resetToken);

      // TODO: Send password reset email
      // await this.emailService.sendPasswordReset(user.email, resetToken);

      // Log password reset request
      await this.databaseService.logAuditEvent(
        user.id,
        AuthAuditEvent.PASSWORD_RESET_REQUESTED,
        'Password reset requested',
        authContext
      );
    } catch (error) {
      console.error('Password reset request error:', error);
      // Don't throw error to prevent user enumeration
    }
  }

  /**
   * Reset password using reset token
   * @param token Password reset token
   * @param newPassword New password
   * @param authContext Authentication context
   */
  async resetPassword(
    token: string,
    newPassword: string,
    authContext: AuthContext
  ): Promise<void> {
    try {
      // Verify reset token
      const tokenPayload = this.verifyPasswordResetToken(token);

      // Validate password
      const passwordValidation = this.passwordService.validatePassword(newPassword);
      if (!passwordValidation.isValid) {
        throw new Error(passwordValidation.errors.join(', '));
      }

      // Get user
      const user = await this.databaseService.getUserById(tokenPayload.userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Hash new password
      const hashedPassword = await this.passwordService.hashPassword(newPassword);

      // Update user password
      await this.databaseService.updateUserPassword(user.id, hashedPassword);

      // Clear reset token
      await this.databaseService.clearPasswordResetToken(user.id);

      // Revoke all user sessions for security
      await this.sessionService.revokeUserSessions(user.id);

      // Log password reset completion
      await this.databaseService.logAuditEvent(
        user.id,
        AuthAuditEvent.PASSWORD_RESET_COMPLETED,
        'Password reset completed',
        authContext
      );
    } catch (error) {
      console.error('Password reset error:', error);
      throw error;
    }
  }

  /**
   * Verify email address
   * @param token Email verification token
   * @param authContext Authentication context
   */
  async verifyEmail(
    token: string,
    authContext: AuthContext
  ): Promise<void> {
    try {
      // Verify email token
      const tokenPayload = this.verifyEmailVerificationToken(token);

      // Update user email verification status
      await this.databaseService.markEmailAsVerified(tokenPayload.userId);

      // Log email verification
      await this.databaseService.logAuditEvent(
        tokenPayload.userId,
        AuthAuditEvent.EMAIL_VERIFIED,
        'Email address verified',
        authContext
      );
    } catch (error) {
      console.error('Email verification error:', error);
      throw error;
    }
  }

  // Token generation methods

  private generateAccessToken(payload: TokenPayload): string {
    const tokenPayload = { ...payload };
    return jwt.sign(tokenPayload, jwtConfig.accessToken.secret, {
      expiresIn: jwtConfig.accessToken.expiresIn
    } as jwt.SignOptions);
  }

  private generateRefreshToken(payload: Omit<TokenPayload, 'exp' | 'iat'>): string {
    const tokenPayload = { ...payload };
    return jwt.sign(tokenPayload, jwtConfig.refreshToken.secret, {
      expiresIn: jwtConfig.refreshToken.expiresIn
    } as jwt.SignOptions);
  }

  private generateEmailVerificationToken(email: string, userId: string): string {
    const payload: EmailVerificationPayload = {
      email,
      userId,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60), // 24 hours
    };

    return jwt.sign(payload, jwtConfig.emailVerification.secret, {
      expiresIn: jwtConfig.emailVerification.expiresIn
    } as jwt.SignOptions);
  }

  private generatePasswordResetToken(email: string, userId: string): string {
    const payload: PasswordResetPayload = {
      email,
      userId,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + (60 * 60), // 1 hour
    };

    return jwt.sign(payload, jwtConfig.passwordReset.secret, {
      expiresIn: jwtConfig.passwordReset.expiresIn
    } as jwt.SignOptions);
  }

  // Token verification methods

  private verifyRefreshToken(token: string): TokenPayload {
    return jwt.verify(token, jwtConfig.refreshToken.secret) as TokenPayload;
  }

  private verifyEmailVerificationToken(token: string): EmailVerificationPayload {
    return jwt.verify(token, jwtConfig.emailVerification.secret) as EmailVerificationPayload;
  }

  private verifyPasswordResetToken(token: string): PasswordResetPayload {
    return jwt.verify(token, jwtConfig.passwordReset.secret) as PasswordResetPayload;
  }

  // Helper methods

  private async createAuthResponse(user: User, authContext: AuthContext): Promise<AuthResponse> {
    const sessionId = uuidv4();
    const jti = uuidv4();
    
    const accessTokenExpiresIn = 15 * 60; // 15 minutes
    const refreshTokenExpiresIn = 7 * 24 * 60 * 60; // 7 days

    const tokenPayload: TokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      sessionId,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + accessTokenExpiresIn,
      jti,
    };

    const accessToken = this.generateAccessToken(tokenPayload);
    const refreshToken = this.generateRefreshToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      sessionId,
      jti,
    });

    // Create session
    await this.sessionService.createSession(
      user.id,
      authContext,
      refreshToken,
      refreshTokenExpiresIn
    );

    return {
      user,
      accessToken,
      refreshToken,
      expiresIn: accessTokenExpiresIn,
    };
  }

  // Database interaction methods are now handled by AuthDatabaseService
}