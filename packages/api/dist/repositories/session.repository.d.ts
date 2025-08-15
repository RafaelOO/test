import { Repository, EntityManager } from 'typeorm';
import { UserSession } from '../database/entities/UserSession';
export interface CreateSessionDto {
    userId: string;
    accessTokenJti?: string;
    refreshTokenHash?: string;
    expiresAt: Date;
    ipAddress?: string;
    userAgent?: string;
    metadata?: Record<string, any>;
}
export interface UpdateSessionDto {
    refreshTokenHash?: string;
    expiresAt?: Date;
    metadata?: Record<string, any>;
}
export interface SessionQueryOptions {
    limit?: number;
    offset?: number;
    includeUser?: boolean;
    sortBy?: 'createdAt' | 'expiresAt' | 'lastActivity';
    sortOrder?: 'ASC' | 'DESC';
}
/**
 * Session Repository for authentication system
 * Handles all database operations related to user sessions
 */
export declare class SessionRepository {
    private sessionRepository;
    private entityManager;
    constructor(sessionRepository: Repository<UserSession>, entityManager: EntityManager);
    /**
     * Create a new session
     */
    createSession(data: CreateSessionDto): Promise<UserSession>;
    /**
     * Find session by ID
     */
    findById(id: string, includeUser?: boolean): Promise<UserSession | null>;
    /**
     * Find session by refresh token hash
     */
    findByToken(refreshTokenHash: string): Promise<UserSession | null>;
    /**
     * Find session by access token JTI
     */
    findByAccessTokenJti(jti: string): Promise<UserSession | null>;
    /**
     * Update session data
     */
    updateSession(id: string, data: UpdateSessionDto): Promise<UserSession>;
    /**
     * Delete session by ID
     */
    deleteSession(id: string): Promise<void>;
    /**
     * Find all sessions for a user
     */
    findUserSessions(userId: string, options?: SessionQueryOptions): Promise<UserSession[]>;
    /**
     * Find active sessions for a user
     */
    findActiveUserSessions(userId: string): Promise<UserSession[]>;
    /**
     * Invalidate all sessions for a user
     */
    invalidateUserSessions(userId: string): Promise<void>;
    /**
     * Invalidate specific session
     */
    invalidateSession(sessionId: string): Promise<void>;
    /**
     * Revoke session by token hash
     */
    revokeSession(refreshTokenHash: string): Promise<void>;
    /**
     * Delete expired sessions
     */
    deleteExpiredSessions(): Promise<number>;
    /**
     * Delete old sessions before specified date
     */
    deleteOldSessions(beforeDate: Date): Promise<number>;
    /**
     * Clean up sessions older than X days
     */
    cleanupOldSessions(olderThanDays: number): Promise<number>;
    /**
     * Count active sessions for a user
     */
    countActiveSessions(userId: string): Promise<number>;
    /**
     * Get oldest active session for a user
     */
    getOldestSession(userId: string): Promise<UserSession | null>;
    /**
     * Enforce session limit by removing oldest sessions
     */
    enforceSessionLimit(userId: string, limit: number): Promise<void>;
    /**
     * Get session limit for user based on plan
     */
    getSessionLimitForUser(userId: string): Promise<number>;
    /**
     * Find sessions by device identifier
     */
    findSessionsByDevice(userId: string, deviceId: string): Promise<UserSession[]>;
    /**
     * Find sessions by IP address
     */
    findSessionsByIP(userId: string, ipAddress: string): Promise<UserSession[]>;
    /**
     * Update session activity timestamp
     */
    updateSessionActivity(sessionId: string): Promise<void>;
    /**
     * Get session statistics for a user
     */
    getSessionStats(userId: string): Promise<{
        totalSessions: number;
        activeSessions: number;
        expiredSessions: number;
        averageDuration: number;
        uniqueDevices: number;
        uniqueIPs: number;
    }>;
    /**
     * Find suspicious sessions (multiple IPs, unusual patterns)
     */
    findSuspiciousSessions(userId: string, hours?: number): Promise<UserSession[]>;
    /**
     * Detect concurrent logins from different locations
     */
    detectConcurrentLogins(userId: string): Promise<UserSession[]>;
    /**
     * Get session analytics for admin dashboard
     */
    getGlobalSessionAnalytics(days?: number): Promise<{
        totalActiveSessions: number;
        totalUsers: number;
        averageSessionsPerUser: number;
        topBrowsers: Array<{
            browser: string;
            count: number;
        }>;
        topOS: Array<{
            os: string;
            count: number;
        }>;
        sessionsByHour: Array<{
            hour: number;
            count: number;
        }>;
    }>;
}
//# sourceMappingURL=session.repository.d.ts.map