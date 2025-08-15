"use strict";
/**
 * Authentication Service for Universal Stamps Protocol
 *
 * This module provides the core authentication functionality including
 * user registration, login, token management, and session handling.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const jwt = __importStar(require("jsonwebtoken"));
const uuid_1 = require("uuid");
const jwt_config_1 = require("../../config/jwt.config");
const password_service_1 = require("./password.service");
const session_service_1 = require("./session.service");
const auth_database_service_1 = require("./auth.database.service");
const User_1 = require("../../database/entities/User");
const auth_types_1 = require("./auth.types");
/**
 * Core authentication service
 */
class AuthService {
    constructor(passwordService, sessionService, databaseService) {
        this.passwordService = passwordService || new password_service_1.PasswordService();
        this.sessionService = sessionService || new session_service_1.SessionService();
        this.databaseService = databaseService || new auth_database_service_1.AuthDatabaseService();
    }
    /**
     * Register a new user
     * @param request Registration request data
     * @param authContext Authentication context
     * @returns Authentication result with user data and tokens
     */
    async register(request, authContext) {
        try {
            // Validate password strength
            const passwordValidation = this.passwordService.validatePassword(request.password);
            if (!passwordValidation.isValid) {
                return {
                    success: false,
                    error: passwordValidation.errors.join(', '),
                    errorCode: auth_types_1.AuthErrorCode.INVALID_PASSWORD_FORMAT,
                };
            }
            // Check if user already exists
            const existingUser = await this.databaseService.getUserByEmail(request.email);
            if (existingUser) {
                return {
                    success: false,
                    error: 'User already exists with this email',
                    errorCode: auth_types_1.AuthErrorCode.USER_ALREADY_EXISTS,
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
            const emailVerificationToken = this.generateEmailVerificationToken(request.email, user.id);
            // TODO: Send email verification email
            // await this.emailService.sendEmailVerification(user.email, emailVerificationToken);
            // Create session and tokens
            // For JWT-only users, cognitoSub may be optional, but we ensure the user object is properly typed
            const userForAuth = Object.assign(Object.create(User_1.User.prototype), {
                ...user,
                cognitoSub: user.cognitoSub || `jwt_${user.id}` // Provide fallback for JWT-only users
            });
            const authResponse = await this.createAuthResponse(userForAuth, authContext);
            // Log audit event
            await this.databaseService.logAuditEvent(user.id, auth_types_1.AuthAuditEvent.USER_REGISTERED, 'User registered successfully', authContext);
            return {
                success: true,
                ...authResponse,
            };
        }
        catch (error) {
            console.error('Registration error:', error);
            return {
                success: false,
                error: 'Internal server error during registration',
                errorCode: auth_types_1.AuthErrorCode.INTERNAL_ERROR,
            };
        }
    }
    /**
     * Authenticate user login
     * @param request Login request data
     * @param authContext Authentication context
     * @returns Authentication result with user data and tokens
     */
    async login(request, authContext) {
        try {
            // Find user by email
            const user = await this.databaseService.getUserByEmail(request.email);
            if (!user) {
                // Log failed attempt
                await this.databaseService.logAuditEvent(null, auth_types_1.AuthAuditEvent.USER_LOGIN_FAILED, `Login failed: user not found for email ${request.email}`, authContext);
                return {
                    success: false,
                    error: 'Invalid email or password',
                    errorCode: auth_types_1.AuthErrorCode.INVALID_CREDENTIALS,
                };
            }
            // Check if account is locked
            if (await this.databaseService.isAccountLocked(user.id)) {
                await this.databaseService.logAuditEvent(user.id, auth_types_1.AuthAuditEvent.USER_LOGIN_FAILED, 'Login failed: account is locked', authContext);
                return {
                    success: false,
                    error: 'Account is locked due to too many failed attempts',
                    errorCode: auth_types_1.AuthErrorCode.ACCOUNT_LOCKED,
                };
            }
            // Verify password
            const userWithPassword = user;
            if (!userWithPassword.password ||
                !await this.passwordService.verifyPassword(request.password, userWithPassword.password)) {
                // Increment failed login attempts
                await this.databaseService.incrementLoginAttempts(user.id);
                await this.databaseService.logAuditEvent(user.id, auth_types_1.AuthAuditEvent.USER_LOGIN_FAILED, 'Login failed: invalid password', authContext);
                return {
                    success: false,
                    error: 'Invalid email or password',
                    errorCode: auth_types_1.AuthErrorCode.INVALID_CREDENTIALS,
                };
            }
            // Check if email is verified (optional)
            if (userWithPassword.emailVerified === false) {
                return {
                    success: false,
                    error: 'Please verify your email address before logging in',
                    errorCode: auth_types_1.AuthErrorCode.EMAIL_NOT_VERIFIED,
                };
            }
            // Reset login attempts on successful login
            await this.databaseService.resetLoginAttempts(user.id);
            // Update last login time
            await this.databaseService.updateLastLogin(user.id);
            // Create session and tokens
            // For JWT-only users, cognitoSub may be optional, but we ensure the user object is properly typed
            const userForAuth = Object.assign(Object.create(User_1.User.prototype), {
                ...user,
                cognitoSub: user.cognitoSub || `jwt_${user.id}` // Provide fallback for JWT-only users
            });
            const authResponse = await this.createAuthResponse(userForAuth, authContext);
            // Log successful login
            await this.databaseService.logAuditEvent(user.id, auth_types_1.AuthAuditEvent.USER_LOGIN_SUCCESS, 'User logged in successfully', authContext);
            return {
                success: true,
                ...authResponse,
            };
        }
        catch (error) {
            console.error('Login error:', error);
            return {
                success: false,
                error: 'Internal server error during login',
                errorCode: auth_types_1.AuthErrorCode.INTERNAL_ERROR,
            };
        }
    }
    /**
     * Refresh access token using refresh token
     * @param refreshToken Refresh token
     * @param authContext Authentication context
     * @returns New authentication response
     */
    async refreshToken(refreshToken, authContext) {
        try {
            // Verify refresh token
            const tokenPayload = this.verifyRefreshToken(refreshToken);
            // Validate session
            const isValidSession = await this.sessionService.validateSession(tokenPayload.sessionId, refreshToken);
            if (!isValidSession) {
                throw new Error('Invalid session');
            }
            // Get user
            const user = await this.databaseService.getUserById(tokenPayload.userId);
            if (!user) {
                throw new Error('User not found');
            }
            // Generate new tokens
            const jti = (0, uuid_1.v4)();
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
            await this.databaseService.logAuditEvent(user.id, auth_types_1.AuthAuditEvent.TOKEN_REFRESHED, 'Access token refreshed', authContext);
            return {
                user,
                accessToken: newAccessToken,
                refreshToken: newRefreshToken,
                expiresIn: accessTokenExpiresIn,
            };
        }
        catch (error) {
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
    async logout(userId, sessionId, authContext) {
        try {
            // Revoke session
            await this.sessionService.revokeSession(sessionId);
            // Log logout
            await this.databaseService.logAuditEvent(userId, auth_types_1.AuthAuditEvent.USER_LOGOUT, 'User logged out', authContext);
        }
        catch (error) {
            console.error('Logout error:', error);
            // Don't throw error for logout failures
        }
    }
    /**
     * Validate access token
     * @param token Access token to validate
     * @returns Token payload if valid
     */
    async validateAccessToken(token) {
        try {
            const payload = jwt.verify(token, jwt_config_1.jwtConfig.accessToken.secret);
            // Additional validation - check if session exists
            const sessionExists = await this.sessionService.getSession(payload.sessionId);
            if (!sessionExists) {
                throw new Error('Session not found');
            }
            return payload;
        }
        catch (error) {
            throw new Error('Invalid or expired token');
        }
    }
    /**
     * Get user by ID
     * @param userId User identifier
     * @returns User data
     */
    async getUserById(userId) {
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
    async requestPasswordReset(email, authContext) {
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
            await this.databaseService.logAuditEvent(user.id, auth_types_1.AuthAuditEvent.PASSWORD_RESET_REQUESTED, 'Password reset requested', authContext);
        }
        catch (error) {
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
    async resetPassword(token, newPassword, authContext) {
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
            await this.databaseService.logAuditEvent(user.id, auth_types_1.AuthAuditEvent.PASSWORD_RESET_COMPLETED, 'Password reset completed', authContext);
        }
        catch (error) {
            console.error('Password reset error:', error);
            throw error;
        }
    }
    /**
     * Verify email address
     * @param token Email verification token
     * @param authContext Authentication context
     */
    async verifyEmail(token, authContext) {
        try {
            // Verify email token
            const tokenPayload = this.verifyEmailVerificationToken(token);
            // Update user email verification status
            await this.databaseService.markEmailAsVerified(tokenPayload.userId);
            // Log email verification
            await this.databaseService.logAuditEvent(tokenPayload.userId, auth_types_1.AuthAuditEvent.EMAIL_VERIFIED, 'Email address verified', authContext);
        }
        catch (error) {
            console.error('Email verification error:', error);
            throw error;
        }
    }
    // Token generation methods
    generateAccessToken(payload) {
        const tokenPayload = { ...payload };
        return jwt.sign(tokenPayload, jwt_config_1.jwtConfig.accessToken.secret, {
            expiresIn: jwt_config_1.jwtConfig.accessToken.expiresIn
        });
    }
    generateRefreshToken(payload) {
        const tokenPayload = { ...payload };
        return jwt.sign(tokenPayload, jwt_config_1.jwtConfig.refreshToken.secret, {
            expiresIn: jwt_config_1.jwtConfig.refreshToken.expiresIn
        });
    }
    generateEmailVerificationToken(email, userId) {
        const payload = {
            email,
            userId,
            iat: Math.floor(Date.now() / 1000),
            exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60), // 24 hours
        };
        return jwt.sign(payload, jwt_config_1.jwtConfig.emailVerification.secret, {
            expiresIn: jwt_config_1.jwtConfig.emailVerification.expiresIn
        });
    }
    generatePasswordResetToken(email, userId) {
        const payload = {
            email,
            userId,
            iat: Math.floor(Date.now() / 1000),
            exp: Math.floor(Date.now() / 1000) + (60 * 60), // 1 hour
        };
        return jwt.sign(payload, jwt_config_1.jwtConfig.passwordReset.secret, {
            expiresIn: jwt_config_1.jwtConfig.passwordReset.expiresIn
        });
    }
    // Token verification methods
    verifyRefreshToken(token) {
        return jwt.verify(token, jwt_config_1.jwtConfig.refreshToken.secret);
    }
    verifyEmailVerificationToken(token) {
        return jwt.verify(token, jwt_config_1.jwtConfig.emailVerification.secret);
    }
    verifyPasswordResetToken(token) {
        return jwt.verify(token, jwt_config_1.jwtConfig.passwordReset.secret);
    }
    // Helper methods
    async createAuthResponse(user, authContext) {
        const sessionId = (0, uuid_1.v4)();
        const jti = (0, uuid_1.v4)();
        const accessTokenExpiresIn = 15 * 60; // 15 minutes
        const refreshTokenExpiresIn = 7 * 24 * 60 * 60; // 7 days
        const tokenPayload = {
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
        await this.sessionService.createSession(user.id, authContext, refreshToken, refreshTokenExpiresIn);
        return {
            user,
            accessToken,
            refreshToken,
            expiresIn: accessTokenExpiresIn,
        };
    }
}
exports.AuthService = AuthService;
//# sourceMappingURL=auth.service.js.map