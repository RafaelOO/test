/**
 * Authentication Database Service for Universal Stamps Protocol
 *
 * This module handles all database operations for the authentication system.
 */
import { User } from '../../database/entities/User';
import { UserSession } from '../../database/entities/UserSession';
import { UserWithPassword, AuthAuditEvent, AuthContext } from './auth.types';
/**
 * Database service for authentication operations
 */
export declare class AuthDatabaseService {
    private userRepository;
    private userSessionRepository;
    private auditLogRepository;
    /**
     * Map AuthAuditEvent to AuditAction
     */
    private mapAuthEventToAuditAction;
    constructor();
    /**
     * Get user by ID
     * @param userId User identifier
     * @returns User entity or null if not found
     */
    getUserById(userId: string): Promise<User | null>;
    /**
     * Get user by email (with password field for JWT auth)
     * @param email User email
     * @returns UserWithPassword or null if not found
     */
    getUserByEmail(email: string): Promise<UserWithPassword | null>;
    /**
     * Create a new user
     * @param userData User data to create
     * @returns Created user
     */
    createUser(userData: Partial<UserWithPassword>): Promise<User>;
    /**
     * Update user's last login timestamp
     * @param userId User ID
     */
    updateLastLogin(userId: string): Promise<void>;
    /**
     * Update user's password (for JWT-only users)
     * Note: This would require adding password field to User entity
     * @param userId User ID
     * @param hashedPassword New hashed password
     */
    updateUserPassword(userId: string, hashedPassword: string): Promise<void>;
    /**
     * Mark user's email as verified
     * @param userId User ID
     */
    markEmailAsVerified(userId: string): Promise<void>;
    /**
     * Check if account is locked
     * @param userId User ID
     * @returns True if account is locked
     */
    isAccountLocked(userId: string): Promise<boolean>;
    /**
     * Increment failed login attempts
     * @param userId User ID
     */
    incrementLoginAttempts(userId: string): Promise<void>;
    /**
     * Reset failed login attempts
     * @param userId User ID
     */
    resetLoginAttempts(userId: string): Promise<void>;
    /**
     * Store password reset token
     * @param userId User ID
     * @param token Reset token
     */
    storePasswordResetToken(userId: string, token: string): Promise<void>;
    /**
     * Clear password reset token
     * @param userId User ID
     */
    clearPasswordResetToken(userId: string): Promise<void>;
    /**
     * Log audit event
     * @param userId User ID (null for anonymous events)
     * @param event Audit event type
     * @param message Event message
     * @param authContext Authentication context
     */
    logAuditEvent(userId: string | null, event: AuthAuditEvent, message: string, authContext: AuthContext): Promise<void>;
    /**
     * Create user session record in database
     * @param userId User ID
     * @param sessionId Session ID from Redis
     * @param authContext Authentication context
     * @param expiresAt Session expiration time
     * @returns Created session
     */
    createUserSession(userId: string, sessionId: string, authContext: AuthContext, expiresAt: Date): Promise<UserSession>;
    /**
     * Update session as inactive
     * @param sessionId Session ID
     */
    deactivateUserSession(sessionId: string): Promise<void>;
    /**
     * Deactivate all sessions for a user
     * @param userId User ID
     */
    deactivateAllUserSessions(userId: string): Promise<void>;
    /**
     * Check if database connection is healthy
     * @returns True if database is connected
     */
    checkConnection(): Promise<boolean>;
}
//# sourceMappingURL=auth.database.service.d.ts.map