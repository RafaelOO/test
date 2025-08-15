/**
 * Session Service for Universal Stamps Protocol
 * 
 * This module handles session management using Redis for storage
 * with device tracking, expiration, and security features.
 */

import { v4 as uuidv4 } from 'uuid';
import * as crypto from 'crypto';
import { getRedisClient, RedisClient } from '../../config/redis';
import { 
  SessionData, 
  AuthContext, 
  SessionStorage,
  AuthAuditEvent 
} from './auth.types';

/**
 * Session storage implementation using Redis
 */
export class RedisSessionStorage implements SessionStorage {
  private readonly redis: RedisClient | null;
  private readonly keyPrefix = 'usp:session:';
  private readonly userSessionsPrefix = 'usp:user_sessions:';
  
  constructor(redisClient?: RedisClient | null) {
    this.redis = redisClient || getRedisClient();
    
    if (!this.redis) {
      console.warn('Redis client not available - sessions will not be persistent');
    }
  }

  /**
   * Get session data from Redis
   * @param sessionId Session identifier
   * @returns Session data or null if not found
   */
  async get(sessionId: string): Promise<SessionData | null> {
    if (!this.redis) {
      throw new Error('Redis client not available');
    }

    try {
      const key = this.getSessionKey(sessionId);
      const data = await this.redis.get(key);
      
      if (!data) {
        return null;
      }

      const sessionData = JSON.parse(data) as SessionData;
      
      // Check if session is expired
      if (new Date(sessionData.expiresAt) <= new Date()) {
        await this.delete(sessionId);
        return null;
      }

      return {
        ...sessionData,
        expiresAt: new Date(sessionData.expiresAt),
      };
    } catch (error) {
      console.error(`Error getting session ${sessionId}:`, error);
      throw new Error('Failed to retrieve session');
    }
  }

  /**
   * Store session data in Redis
   * @param sessionId Session identifier
   * @param sessionData Session data to store
   * @param ttlSeconds TTL in seconds
   */
  async set(sessionId: string, sessionData: SessionData, ttlSeconds: number): Promise<void> {
    if (!this.redis) {
      throw new Error('Redis client not available');
    }

    try {
      const key = this.getSessionKey(sessionId);
      const data = JSON.stringify(sessionData);
      
      // Use pipeline for atomic operations
      const pipeline = this.redis.pipeline();
      pipeline.setex(key, ttlSeconds, data);
      
      // Add to user sessions set
      const userSessionsKey = this.getUserSessionsKey(sessionData.userId);
      pipeline.sadd(userSessionsKey, sessionId);
      pipeline.expire(userSessionsKey, ttlSeconds);
      
      await pipeline.exec();
    } catch (error) {
      console.error(`Error setting session ${sessionId}:`, error);
      throw new Error('Failed to store session');
    }
  }

  /**
   * Delete session from Redis
   * @param sessionId Session identifier
   */
  async delete(sessionId: string): Promise<void> {
    if (!this.redis) {
      return;
    }

    try {
      const key = this.getSessionKey(sessionId);
      
      // Get session data to find userId before deletion
      const sessionData = await this.get(sessionId);
      
      const pipeline = this.redis.pipeline();
      pipeline.del(key);
      
      // Remove from user sessions set if we have the userId
      if (sessionData?.userId) {
        const userSessionsKey = this.getUserSessionsKey(sessionData.userId);
        pipeline.srem(userSessionsKey, sessionId);
      }
      
      await pipeline.exec();
    } catch (error) {
      console.error(`Error deleting session ${sessionId}:`, error);
      // Don't throw error for deletion failures
    }
  }

  /**
   * Check if session exists
   * @param sessionId Session identifier
   * @returns True if session exists and is valid
   */
  async exists(sessionId: string): Promise<boolean> {
    const session = await this.get(sessionId);
    return session !== null;
  }

  /**
   * Get all session IDs for a user
   * @param userId User identifier
   * @returns Array of session IDs
   */
  async getUserSessions(userId: string): Promise<string[]> {
    if (!this.redis) {
      return [];
    }

    try {
      const userSessionsKey = this.getUserSessionsKey(userId);
      const sessionIds = await this.redis.smembers(userSessionsKey);
      
      // Filter out expired sessions
      const validSessionIds: string[] = [];
      for (const sessionId of sessionIds) {
        if (await this.exists(sessionId)) {
          validSessionIds.push(sessionId);
        } else {
          // Clean up expired session from set
          await this.redis.srem(userSessionsKey, sessionId);
        }
      }
      
      return validSessionIds;
    } catch (error) {
      console.error(`Error getting user sessions for ${userId}:`, error);
      return [];
    }
  }

  /**
   * Delete all sessions for a user
   * @param userId User identifier
   */
  async deleteUserSessions(userId: string): Promise<void> {
    const sessionIds = await this.getUserSessions(userId);
    
    if (sessionIds.length === 0) {
      return;
    }

    // Delete all sessions
    await Promise.all(sessionIds.map(sessionId => this.delete(sessionId)));
    
    // Clear user sessions set
    if (this.redis) {
      const userSessionsKey = this.getUserSessionsKey(userId);
      await this.redis.del(userSessionsKey);
    }
  }

  /**
   * Clean up expired sessions (maintenance operation)
   * @returns Number of sessions cleaned up
   */
  async cleanupExpiredSessions(): Promise<number> {
    if (!this.redis) {
      return 0;
    }

    try {
      // This is a maintenance operation that should be run periodically
      // For now, we rely on Redis TTL to handle expiration automatically
      // In the future, we could scan for expired sessions and clean them up
      return 0;
    } catch (error) {
      console.error('Error cleaning up expired sessions:', error);
      return 0;
    }
  }

  private getSessionKey(sessionId: string): string {
    return `${this.keyPrefix}${sessionId}`;
  }

  private getUserSessionsKey(userId: string): string {
    return `${this.userSessionsPrefix}${userId}`;
  }
}

/**
 * Session management service
 */
export class SessionService {
  private readonly storage: SessionStorage;
  private readonly maxSessionsPerUser: number;

  constructor(
    sessionStorage?: SessionStorage,
    maxSessionsPerUser: number = 10
  ) {
    this.storage = sessionStorage || new RedisSessionStorage();
    this.maxSessionsPerUser = maxSessionsPerUser;
  }

  /**
   * Create a new session
   * @param userId User ID
   * @param authContext Authentication context (IP, user agent, etc.)
   * @param refreshToken Refresh token for this session
   * @param expiresIn Session expiration time in seconds
   * @returns Session ID
   */
  async createSession(
    userId: string,
    authContext: AuthContext,
    refreshToken: string,
    expiresIn: number
  ): Promise<string> {
    const sessionId = uuidv4();
    const refreshTokenHash = this.hashToken(refreshToken);
    const expiresAt = new Date(Date.now() + expiresIn * 1000);

    const sessionData: SessionData = {
      userId,
      refreshToken: refreshTokenHash,
      refreshTokenHash,
      userAgent: authContext.userAgent,
      ipAddress: authContext.ipAddress,
      expiresAt,
      metadata: {
        origin: authContext.origin,
        referer: authContext.referer,
        acceptLanguage: authContext.acceptLanguage,
        createdAt: new Date().toISOString(),
      },
    };

    // Check and enforce session limit
    await this.enforceSessionLimit(userId);

    // Store session
    await this.storage.set(sessionId, sessionData, expiresIn);

    return sessionId;
  }

  /**
   * Get session by ID
   * @param sessionId Session identifier
   * @returns Session data or null if not found/expired
   */
  async getSession(sessionId: string): Promise<SessionData | null> {
    return await this.storage.get(sessionId);
  }

  /**
   * Validate session and refresh token
   * @param sessionId Session identifier
   * @param refreshToken Refresh token to validate
   * @returns True if session is valid and tokens match
   */
  async validateSession(sessionId: string, refreshToken: string): Promise<boolean> {
    const session = await this.storage.get(sessionId);
    
    if (!session) {
      return false;
    }

    // Check if refresh token matches
    const refreshTokenHash = this.hashToken(refreshToken);
    return session.refreshTokenHash === refreshTokenHash;
  }

  /**
   * Update session expiration
   * @param sessionId Session identifier
   * @param expiresIn New expiration time in seconds
   */
  async refreshSession(sessionId: string, expiresIn: number): Promise<void> {
    const session = await this.storage.get(sessionId);
    
    if (!session) {
      throw new Error('Session not found');
    }

    session.expiresAt = new Date(Date.now() + expiresIn * 1000);
    await this.storage.set(sessionId, session, expiresIn);
  }

  /**
   * Revoke a specific session
   * @param sessionId Session identifier
   */
  async revokeSession(sessionId: string): Promise<void> {
    await this.storage.delete(sessionId);
  }

  /**
   * Revoke all sessions for a user
   * @param userId User identifier
   */
  async revokeUserSessions(userId: string): Promise<void> {
    await this.storage.deleteUserSessions(userId);
  }

  /**
   * Get all active sessions for a user
   * @param userId User identifier
   * @returns Array of session IDs
   */
  async getUserSessions(userId: string): Promise<string[]> {
    return await this.storage.getUserSessions(userId);
  }

  /**
   * Get session information for display to user
   * @param userId User identifier
   * @returns Array of session info for display
   */
  async getUserSessionsInfo(userId: string): Promise<Array<{
    id: string;
    ipAddress?: string;
    userAgent?: string;
    createdAt?: Date;
    expiresAt: Date;
    isCurrent: boolean;
  }>> {
    const sessionIds = await this.getUserSessions(userId);
    const sessionInfos = [];

    for (const sessionId of sessionIds) {
      const session = await this.storage.get(sessionId);
      if (session) {
        sessionInfos.push({
          id: sessionId,
          ipAddress: session.ipAddress,
          userAgent: session.userAgent,
          createdAt: session.metadata?.createdAt ? new Date(session.metadata.createdAt) : undefined,
          expiresAt: session.expiresAt,
          isCurrent: false, // Will be set by caller if needed
        });
      }
    }

    return sessionInfos.sort((a, b) => b.expiresAt.getTime() - a.expiresAt.getTime());
  }

  /**
   * Enforce session limit per user
   * @param userId User identifier
   */
  private async enforceSessionLimit(userId: string): Promise<void> {
    const sessionIds = await this.getUserSessions(userId);
    
    if (sessionIds.length >= this.maxSessionsPerUser) {
      // Remove oldest sessions to make room
      const sessionsToRemove = sessionIds.length - this.maxSessionsPerUser + 1;
      
      // Get session data to sort by creation time
      const sessionsWithData = [];
      for (const sessionId of sessionIds) {
        const session = await this.storage.get(sessionId);
        if (session) {
          sessionsWithData.push({ sessionId, session });
        }
      }

      // Sort by creation time (oldest first)
      sessionsWithData.sort((a, b) => {
        const aTime = a.session.metadata?.createdAt || '0';
        const bTime = b.session.metadata?.createdAt || '0';
        return aTime.localeCompare(bTime);
      });

      // Remove oldest sessions
      for (let i = 0; i < sessionsToRemove; i++) {
        if (sessionsWithData[i]) {
          await this.storage.delete(sessionsWithData[i].sessionId);
        }
      }
    }
  }

  /**
   * Hash a token for secure storage
   * @param token Token to hash
   * @returns Hashed token
   */
  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  /**
   * Generate session metadata from request
   * @param req Express request object
   * @returns Auth context
   */
  static createAuthContext(req: any): AuthContext {
    return {
      ipAddress: req.ip || req.connection?.remoteAddress,
      userAgent: req.headers['user-agent'],
      origin: req.headers.origin,
      referer: req.headers.referer,
      acceptLanguage: req.headers['accept-language'],
    };
  }

  /**
   * Clean up expired sessions (maintenance operation)
   * Should be called periodically
   */
  async cleanupExpiredSessions(): Promise<number> {
    if (this.storage instanceof RedisSessionStorage) {
      return await this.storage.cleanupExpiredSessions();
    }
    return 0;
  }
}