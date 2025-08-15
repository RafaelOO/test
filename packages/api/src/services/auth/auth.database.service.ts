/**
 * Authentication Database Service for Universal Stamps Protocol
 * 
 * This module handles all database operations for the authentication system.
 */

import { Repository } from 'typeorm';
import { AppDataSource } from '../../database/config/database.config';
import { User } from '../../database/entities/User';
import { UserSession } from '../../database/entities/UserSession';
import { AuditLog, AuditAction } from '../../database/entities/AuditLog';
import { UserWithPassword, AuthAuditEvent, AuthContext } from './auth.types';

/**
 * Database service for authentication operations
 */
export class AuthDatabaseService {
  private userRepository: Repository<User>;
  private userSessionRepository: Repository<UserSession>;
  private auditLogRepository: Repository<AuditLog>;

  /**
   * Map AuthAuditEvent to AuditAction
   */
  private mapAuthEventToAuditAction(event: AuthAuditEvent): AuditAction {
    const mapping: Record<AuthAuditEvent, AuditAction> = {
      [AuthAuditEvent.USER_REGISTERED]: AuditAction.USER_CREATED,
      [AuthAuditEvent.USER_LOGIN_SUCCESS]: AuditAction.LOGIN,
      [AuthAuditEvent.USER_LOGIN_FAILED]: AuditAction.FAILED_LOGIN,
      [AuthAuditEvent.USER_LOGOUT]: AuditAction.LOGOUT,
      [AuthAuditEvent.PASSWORD_CHANGED]: AuditAction.PROFILE_UPDATED,
      [AuthAuditEvent.PASSWORD_RESET_REQUESTED]: AuditAction.SECURITY_ALERT,
      [AuthAuditEvent.PASSWORD_RESET_COMPLETED]: AuditAction.PROFILE_UPDATED,
      [AuthAuditEvent.EMAIL_VERIFICATION_SENT]: AuditAction.SECURITY_ALERT,
      [AuthAuditEvent.EMAIL_VERIFIED]: AuditAction.PROFILE_UPDATED,
      [AuthAuditEvent.TOKEN_REFRESHED]: AuditAction.TOKEN_REFRESH,
      [AuthAuditEvent.SESSION_CREATED]: AuditAction.LOGIN,
      [AuthAuditEvent.SESSION_EXPIRED]: AuditAction.LOGOUT,
      [AuthAuditEvent.SESSION_REVOKED]: AuditAction.TOKEN_REVOKE,
      [AuthAuditEvent.ACCOUNT_LOCKED]: AuditAction.SECURITY_ALERT,
      [AuthAuditEvent.ACCOUNT_UNLOCKED]: AuditAction.SECURITY_ALERT
    };
    return mapping[event] || AuditAction.SECURITY_ALERT;
  }

  constructor() {
    this.userRepository = AppDataSource.getRepository(User);
    this.userSessionRepository = AppDataSource.getRepository(UserSession);
    this.auditLogRepository = AppDataSource.getRepository(AuditLog);
  }

  /**
   * Get user by ID
   * @param userId User identifier
   * @returns User entity or null if not found
   */
  async getUserById(userId: string): Promise<User | null> {
    try {
      return await this.userRepository.findOneBy({ id: userId });
    } catch (error) {
      console.error('Error getting user by ID:', error);
      throw new Error('Database error retrieving user');
    }
  }

  /**
   * Get user by email (with password field for JWT auth)
   * @param email User email
   * @returns UserWithPassword or null if not found
   */
  async getUserByEmail(email: string): Promise<UserWithPassword | null> {
    try {
      // For Cognito users, we don't have a password field
      const user = await this.userRepository.findOneBy({ email });
      if (!user) {
        return null;
      }
      
      // For now, return the user as-is. In a full implementation with JWT-only users,
      // we would add a password field to the User entity
      return user as UserWithPassword;
    } catch (error) {
      console.error('Error getting user by email:', error);
      throw new Error('Database error retrieving user');
    }
  }

  /**
   * Create a new user
   * @param userData User data to create
   * @returns Created user
   */
  async createUser(userData: Partial<UserWithPassword>): Promise<User> {
    try {
      const user = this.userRepository.create({
        cognitoSub: userData.cognitoSub || '', // For JWT-only users, we can use a placeholder
        email: userData.email!,
        name: userData.name,
        picture: userData.picture,
        role: userData.role,
        plan: userData.plan,
      });

      return await this.userRepository.save(user);
    } catch (error) {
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
  async updateLastLogin(userId: string): Promise<void> {
    try {
      await this.userRepository.update(userId, {
        lastLogin: new Date(),
      });
    } catch (error) {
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
  async updateUserPassword(userId: string, hashedPassword: string): Promise<void> {
    try {
      // For now, this is a placeholder since the current User entity is designed for Cognito
      // In a full implementation, we would either:
      // 1. Add password field to User entity for hybrid auth
      // 2. Create a separate UserCredentials table
      console.log('Password update requested for user:', userId);
      // TODO: Implement when password field is added to entity
    } catch (error) {
      console.error('Error updating password:', error);
      throw new Error('Database error updating password');
    }
  }

  /**
   * Mark user's email as verified
   * @param userId User ID
   */
  async markEmailAsVerified(userId: string): Promise<void> {
    try {
      // For now, this is a placeholder since the current User entity doesn't have emailVerified field
      // TODO: Add emailVerified field to User entity
      console.log('Email verification requested for user:', userId);
    } catch (error) {
      console.error('Error marking email as verified:', error);
      throw new Error('Database error updating email verification');
    }
  }

  /**
   * Check if account is locked
   * @param userId User ID
   * @returns True if account is locked
   */
  async isAccountLocked(userId: string): Promise<boolean> {
    try {
      // For now, return false since we don't have account locking implemented
      // TODO: Add account locking fields to User entity
      return false;
    } catch (error) {
      console.error('Error checking account lock status:', error);
      return false;
    }
  }

  /**
   * Increment failed login attempts
   * @param userId User ID
   */
  async incrementLoginAttempts(userId: string): Promise<void> {
    try {
      // TODO: Implement when account locking fields are added
      console.log('Login attempt increment requested for user:', userId);
    } catch (error) {
      console.error('Error incrementing login attempts:', error);
      // Don't throw error for this operation
    }
  }

  /**
   * Reset failed login attempts
   * @param userId User ID
   */
  async resetLoginAttempts(userId: string): Promise<void> {
    try {
      // TODO: Implement when account locking fields are added
      console.log('Login attempts reset requested for user:', userId);
    } catch (error) {
      console.error('Error resetting login attempts:', error);
      // Don't throw error for this operation
    }
  }

  /**
   * Store password reset token
   * @param userId User ID
   * @param token Reset token
   */
  async storePasswordResetToken(userId: string, token: string): Promise<void> {
    try {
      // TODO: Implement when password reset fields are added to User entity
      console.log('Password reset token store requested for user:', userId);
    } catch (error) {
      console.error('Error storing password reset token:', error);
      throw new Error('Database error storing reset token');
    }
  }

  /**
   * Clear password reset token
   * @param userId User ID
   */
  async clearPasswordResetToken(userId: string): Promise<void> {
    try {
      // TODO: Implement when password reset fields are added to User entity
      console.log('Password reset token clear requested for user:', userId);
    } catch (error) {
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
  async logAuditEvent(
    userId: string | null,
    event: AuthAuditEvent,
    message: string,
    authContext: AuthContext
  ): Promise<void> {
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
    } catch (error) {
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
  async createUserSession(
    userId: string,
    sessionId: string,
    authContext: AuthContext,
    expiresAt: Date
  ): Promise<UserSession> {
    try {
      const session = this.userSessionRepository.create({
        id: sessionId,
        userId: userId,
        ipAddress: authContext.ipAddress,
        userAgent: authContext.userAgent,
        expiresAt: expiresAt,
      });

      return await this.userSessionRepository.save(session);
    } catch (error) {
      console.error('Error creating user session:', error);
      throw new Error('Database error creating session');
    }
  }

  /**
   * Update session as inactive
   * @param sessionId Session ID
   */
  async deactivateUserSession(sessionId: string): Promise<void> {
    try {
      // Instead of isActive, set expiry to now to deactivate
      await this.userSessionRepository.update(sessionId, {
        expiresAt: new Date(),
      });
    } catch (error) {
      console.error('Error deactivating user session:', error);
      // Don't throw error for this operation
    }
  }

  /**
   * Deactivate all sessions for a user
   * @param userId User ID
   */
  async deactivateAllUserSessions(userId: string): Promise<void> {
    try {
      // Instead of isActive, set expiry to now to deactivate all sessions
      await this.userSessionRepository.update(
        { userId: userId },
        { expiresAt: new Date() }
      );
    } catch (error) {
      console.error('Error deactivating all user sessions:', error);
      // Don't throw error for this operation
    }
  }

  /**
   * Check if database connection is healthy
   * @returns True if database is connected
   */
  async checkConnection(): Promise<boolean> {
    try {
      await this.userRepository.query('SELECT 1');
      return true;
    } catch (error) {
      console.error('Database connection check failed:', error);
      return false;
    }
  }
}