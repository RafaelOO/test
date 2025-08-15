"use strict";
/**
 * Authentication Database Service for Universal Stamps Protocol
 *
 * This module handles all database operations for the authentication system.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthDatabaseService = void 0;
const database_config_1 = require("../../database/config/database.config");
const User_1 = require("../../database/entities/User");
const UserSession_1 = require("../../database/entities/UserSession");
const AuditLog_1 = require("../../database/entities/AuditLog");
const auth_types_1 = require("./auth.types");
/**
 * Database service for authentication operations
 */
class AuthDatabaseService {
    /**
     * Map AuthAuditEvent to AuditAction
     */
    mapAuthEventToAuditAction(event) {
        const mapping = {
            [auth_types_1.AuthAuditEvent.USER_REGISTERED]: AuditLog_1.AuditAction.USER_CREATED,
            [auth_types_1.AuthAuditEvent.USER_LOGIN_SUCCESS]: AuditLog_1.AuditAction.LOGIN,
            [auth_types_1.AuthAuditEvent.USER_LOGIN_FAILED]: AuditLog_1.AuditAction.FAILED_LOGIN,
            [auth_types_1.AuthAuditEvent.USER_LOGOUT]: AuditLog_1.AuditAction.LOGOUT,
            [auth_types_1.AuthAuditEvent.PASSWORD_CHANGED]: AuditLog_1.AuditAction.PROFILE_UPDATED,
            [auth_types_1.AuthAuditEvent.PASSWORD_RESET_REQUESTED]: AuditLog_1.AuditAction.SECURITY_ALERT,
            [auth_types_1.AuthAuditEvent.PASSWORD_RESET_COMPLETED]: AuditLog_1.AuditAction.PROFILE_UPDATED,
            [auth_types_1.AuthAuditEvent.EMAIL_VERIFICATION_SENT]: AuditLog_1.AuditAction.SECURITY_ALERT,
            [auth_types_1.AuthAuditEvent.EMAIL_VERIFIED]: AuditLog_1.AuditAction.PROFILE_UPDATED,
            [auth_types_1.AuthAuditEvent.TOKEN_REFRESHED]: AuditLog_1.AuditAction.TOKEN_REFRESH,
            [auth_types_1.AuthAuditEvent.SESSION_CREATED]: AuditLog_1.AuditAction.LOGIN,
            [auth_types_1.AuthAuditEvent.SESSION_EXPIRED]: AuditLog_1.AuditAction.LOGOUT,
            [auth_types_1.AuthAuditEvent.SESSION_REVOKED]: AuditLog_1.AuditAction.TOKEN_REVOKE,
            [auth_types_1.AuthAuditEvent.ACCOUNT_LOCKED]: AuditLog_1.AuditAction.SECURITY_ALERT,
            [auth_types_1.AuthAuditEvent.ACCOUNT_UNLOCKED]: AuditLog_1.AuditAction.SECURITY_ALERT
        };
        return mapping[event] || AuditLog_1.AuditAction.SECURITY_ALERT;
    }
    constructor() {
        this.userRepository = database_config_1.AppDataSource.getRepository(User_1.User);
        this.userSessionRepository = database_config_1.AppDataSource.getRepository(UserSession_1.UserSession);
        this.auditLogRepository = database_config_1.AppDataSource.getRepository(AuditLog_1.AuditLog);
    }
    /**
     * Get user by ID
     * @param userId User identifier
     * @returns User entity or null if not found
     */
    async getUserById(userId) {
        try {
            return await this.userRepository.findOneBy({ id: userId });
        }
        catch (error) {
            console.error('Error getting user by ID:', error);
            throw new Error('Database error retrieving user');
        }
    }
    /**
     * Get user by email (with password field for JWT auth)
     * @param email User email
     * @returns UserWithPassword or null if not found
     */
    async getUserByEmail(email) {
        try {
            // For Cognito users, we don't have a password field
            const user = await this.userRepository.findOneBy({ email });
            if (!user) {
                return null;
            }
            // For now, return the user as-is. In a full implementation with JWT-only users,
            // we would add a password field to the User entity
            return user;
        }
        catch (error) {
            console.error('Error getting user by email:', error);
            throw new Error('Database error retrieving user');
        }
    }
    /**
     * Create a new user
     * @param userData User data to create
     * @returns Created user
     */
    async createUser(userData) {
        try {
            const user = this.userRepository.create({
                cognitoSub: userData.cognitoSub || '', // For JWT-only users, we can use a placeholder
                email: userData.email,
                name: userData.name,
                picture: userData.picture,
                role: userData.role,
                plan: userData.plan,
            });
            return await this.userRepository.save(user);
        }
        catch (error) {
            console.error('Error creating user:', error);
            if (error && typeof error === 'object' && 'code' in error && error.code === '23505') { // Unique violation
                throw new Error('User already exists with this email');
            }
            throw new Error('Database error creating user');
        }
    }
    /**
     * Update user's last login timestamp
     * @param userId User ID
     */
    async updateLastLogin(userId) {
        try {
            await this.userRepository.update(userId, {
                lastLogin: new Date(),
            });
        }
        catch (error) {
            console.error('Error updating last login:', error);
            // Don't throw error for this non-critical operation
        }
    }
    /**
     * Update user's password (for JWT-only users)
     * Note: This would require adding password field to User entity
     * @param userId User ID
     * @param hashedPassword New hashed password
     */
    async updateUserPassword(userId, hashedPassword) {
        try {
            // For now, this is a placeholder since the current User entity is designed for Cognito
            // In a full implementation, we would either:
            // 1. Add password field to User entity for hybrid auth
            // 2. Create a separate UserCredentials table
            console.log('Password update requested for user:', userId);
            // TODO: Implement when password field is added to entity
        }
        catch (error) {
            console.error('Error updating password:', error);
            throw new Error('Database error updating password');
        }
    }
    /**
     * Mark user's email as verified
     * @param userId User ID
     */
    async markEmailAsVerified(userId) {
        try {
            // For now, this is a placeholder since the current User entity doesn't have emailVerified field
            // TODO: Add emailVerified field to User entity
            console.log('Email verification requested for user:', userId);
        }
        catch (error) {
            console.error('Error marking email as verified:', error);
            throw new Error('Database error updating email verification');
        }
    }
    /**
     * Check if account is locked
     * @param userId User ID
     * @returns True if account is locked
     */
    async isAccountLocked(userId) {
        try {
            // For now, return false since we don't have account locking implemented
            // TODO: Add account locking fields to User entity
            return false;
        }
        catch (error) {
            console.error('Error checking account lock status:', error);
            return false;
        }
    }
    /**
     * Increment failed login attempts
     * @param userId User ID
     */
    async incrementLoginAttempts(userId) {
        try {
            // TODO: Implement when account locking fields are added
            console.log('Login attempt increment requested for user:', userId);
        }
        catch (error) {
            console.error('Error incrementing login attempts:', error);
            // Don't throw error for this operation
        }
    }
    /**
     * Reset failed login attempts
     * @param userId User ID
     */
    async resetLoginAttempts(userId) {
        try {
            // TODO: Implement when account locking fields are added
            console.log('Login attempts reset requested for user:', userId);
        }
        catch (error) {
            console.error('Error resetting login attempts:', error);
            // Don't throw error for this operation
        }
    }
    /**
     * Store password reset token
     * @param userId User ID
     * @param token Reset token
     */
    async storePasswordResetToken(userId, token) {
        try {
            // TODO: Implement when password reset fields are added to User entity
            console.log('Password reset token store requested for user:', userId);
        }
        catch (error) {
            console.error('Error storing password reset token:', error);
            throw new Error('Database error storing reset token');
        }
    }
    /**
     * Clear password reset token
     * @param userId User ID
     */
    async clearPasswordResetToken(userId) {
        try {
            // TODO: Implement when password reset fields are added to User entity
            console.log('Password reset token clear requested for user:', userId);
        }
        catch (error) {
            console.error('Error clearing password reset token:', error);
            // Don't throw error for this operation
        }
    }
    /**
     * Log audit event
     * @param userId User ID (null for anonymous events)
     * @param event Audit event type
     * @param message Event message
     * @param authContext Authentication context
     */
    async logAuditEvent(userId, event, message, authContext) {
        try {
            const auditLog = this.auditLogRepository.create({
                userId: userId || undefined,
                action: this.mapAuthEventToAuditAction(event),
                resource: 'authentication',
                details: {
                    message,
                    context: authContext,
                    timestamp: new Date().toISOString(),
                },
                ipAddress: authContext.ipAddress,
                userAgent: authContext.userAgent,
            });
            await this.auditLogRepository.save(auditLog);
        }
        catch (error) {
            console.error('Error logging audit event:', error);
            // Don't throw error for audit logging failures
            console.log(`AUDIT FALLBACK: ${event} - ${message}`, { userId, authContext });
        }
    }
    /**
     * Create user session record in database
     * @param userId User ID
     * @param sessionId Session ID from Redis
     * @param authContext Authentication context
     * @param expiresAt Session expiration time
     * @returns Created session
     */
    async createUserSession(userId, sessionId, authContext, expiresAt) {
        try {
            const session = this.userSessionRepository.create({
                id: sessionId,
                userId: userId,
                ipAddress: authContext.ipAddress,
                userAgent: authContext.userAgent,
                expiresAt: expiresAt,
            });
            return await this.userSessionRepository.save(session);
        }
        catch (error) {
            console.error('Error creating user session:', error);
            throw new Error('Database error creating session');
        }
    }
    /**
     * Update session as inactive
     * @param sessionId Session ID
     */
    async deactivateUserSession(sessionId) {
        try {
            // Instead of isActive, set expiry to now to deactivate
            await this.userSessionRepository.update(sessionId, {
                expiresAt: new Date(),
            });
        }
        catch (error) {
            console.error('Error deactivating user session:', error);
            // Don't throw error for this operation
        }
    }
    /**
     * Deactivate all sessions for a user
     * @param userId User ID
     */
    async deactivateAllUserSessions(userId) {
        try {
            // Instead of isActive, set expiry to now to deactivate all sessions
            await this.userSessionRepository.update({ userId: userId }, { expiresAt: new Date() });
        }
        catch (error) {
            console.error('Error deactivating all user sessions:', error);
            // Don't throw error for this operation
        }
    }
    /**
     * Check if database connection is healthy
     * @returns True if database is connected
     */
    async checkConnection() {
        try {
            await this.userRepository.query('SELECT 1');
            return true;
        }
        catch (error) {
            console.error('Database connection check failed:', error);
            return false;
        }
    }
}
exports.AuthDatabaseService = AuthDatabaseService;
//# sourceMappingURL=auth.database.service.js.map