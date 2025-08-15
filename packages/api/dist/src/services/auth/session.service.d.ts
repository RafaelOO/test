/**
 * Session Service for Universal Stamps Protocol
 *
 * This module handles session management using Redis for storage
 * with device tracking, expiration, and security features.
 */
import { RedisClient } from '../../config/redis';
import { SessionData, AuthContext, SessionStorage } from './auth.types';
/**
 * Session storage implementation using Redis
 */
export declare class RedisSessionStorage implements SessionStorage {
    private readonly redis;
    private readonly keyPrefix;
    private readonly userSessionsPrefix;
    constructor(redisClient?: RedisClient | null);
    /**
     * Get session data from Redis
     * @param sessionId Session identifier
     * @returns Session data or null if not found
     */
    get(sessionId: string): Promise<SessionData | null>;
    /**
     * Store session data in Redis
     * @param sessionId Session identifier
     * @param sessionData Session data to store
     * @param ttlSeconds TTL in seconds
     */
    set(sessionId: string, sessionData: SessionData, ttlSeconds: number): Promise<void>;
    /**
     * Delete session from Redis
     * @param sessionId Session identifier
     */
    delete(sessionId: string): Promise<void>;
    /**
     * Check if session exists
     * @param sessionId Session identifier
     * @returns True if session exists and is valid
     */
    exists(sessionId: string): Promise<boolean>;
    /**
     * Get all session IDs for a user
     * @param userId User identifier
     * @returns Array of session IDs
     */
    getUserSessions(userId: string): Promise<string[]>;
    /**
     * Delete all sessions for a user
     * @param userId User identifier
     */
    deleteUserSessions(userId: string): Promise<void>;
    /**
     * Clean up expired sessions (maintenance operation)
     * @returns Number of sessions cleaned up
     */
    cleanupExpiredSessions(): Promise<number>;
    private getSessionKey;
    private getUserSessionsKey;
}
/**
 * Session management service
 */
export declare class SessionService {
    private readonly storage;
    private readonly maxSessionsPerUser;
    constructor(sessionStorage?: SessionStorage, maxSessionsPerUser?: number);
    /**
     * Create a new session
     * @param userId User ID
     * @param authContext Authentication context (IP, user agent, etc.)
     * @param refreshToken Refresh token for this session
     * @param expiresIn Session expiration time in seconds
     * @returns Session ID
     */
    createSession(userId: string, authContext: AuthContext, refreshToken: string, expiresIn: number): Promise<string>;
    /**
     * Get session by ID
     * @param sessionId Session identifier
     * @returns Session data or null if not found/expired
     */
    getSession(sessionId: string): Promise<SessionData | null>;
    /**
     * Validate session and refresh token
     * @param sessionId Session identifier
     * @param refreshToken Refresh token to validate
     * @returns True if session is valid and tokens match
     */
    validateSession(sessionId: string, refreshToken: string): Promise<boolean>;
    /**
     * Update session expiration
     * @param sessionId Session identifier
     * @param expiresIn New expiration time in seconds
     */
    refreshSession(sessionId: string, expiresIn: number): Promise<void>;
    /**
     * Revoke a specific session
     * @param sessionId Session identifier
     */
    revokeSession(sessionId: string): Promise<void>;
    /**
     * Revoke all sessions for a user
     * @param userId User identifier
     */
    revokeUserSessions(userId: string): Promise<void>;
    /**
     * Get all active sessions for a user
     * @param userId User identifier
     * @returns Array of session IDs
     */
    getUserSessions(userId: string): Promise<string[]>;
    /**
     * Get session information for display to user
     * @param userId User identifier
     * @returns Array of session info for display
     */
    getUserSessionsInfo(userId: string): Promise<Array<{
        id: string;
        ipAddress?: string;
        userAgent?: string;
        createdAt?: Date;
        expiresAt: Date;
        isCurrent: boolean;
    }>>;
    /**
     * Enforce session limit per user
     * @param userId User identifier
     */
    private enforceSessionLimit;
    /**
     * Hash a token for secure storage
     * @param token Token to hash
     * @returns Hashed token
     */
    private hashToken;
    /**
     * Generate session metadata from request
     * @param req Express request object
     * @returns Auth context
     */
    static createAuthContext(req: any): AuthContext;
    /**
     * Clean up expired sessions (maintenance operation)
     * Should be called periodically
     */
    cleanupExpiredSessions(): Promise<number>;
}
//# sourceMappingURL=session.service.d.ts.map