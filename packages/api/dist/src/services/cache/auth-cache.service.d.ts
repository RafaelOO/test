import { User } from '../../database/entities/User';
import { UserSession } from '../../database/entities/UserSession';
import { Logger } from '../../types/logger';
export interface CacheOptions {
    ttl?: number;
    compress?: boolean;
    skipIfExists?: boolean;
}
export interface CacheStats {
    hitCount: number;
    missCount: number;
    hitRate: number;
    totalKeys: number;
    memoryUsage: number;
    evictedKeys: number;
    lastResetTime: Date;
}
export interface WarmCacheOptions {
    userLimit?: number;
    sessionLimit?: number;
    includePermissions?: boolean;
    parallel?: boolean;
}
/**
 * Authentication Cache Service using Redis
 * Provides high-performance caching for users, sessions, and permissions
 */
export declare class AuthCacheService {
    private redis;
    private logger;
    private stats;
    private readonly PREFIX;
    private readonly DEFAULT_TTL;
    private readonly KEYS;
    constructor(redisConfig: {
        host: string;
        port: number;
        password?: string;
        db?: number;
    }, logger?: Logger);
    /**
     * Cache user data
     */
    cacheUser(user: User, options?: CacheOptions): Promise<void>;
    /**
     * Get cached user by ID
     */
    getCachedUser(id: string): Promise<User | null>;
    /**
     * Get cached user by email
     */
    getCachedUserByEmail(email: string): Promise<User | null>;
    /**
     * Get cached user by Cognito sub
     */
    getCachedUserByCognitoSub(cognitoSub: string): Promise<User | null>;
    /**
     * Invalidate user cache
     */
    invalidateUser(id: string): Promise<void>;
    /**
     * Cache session data
     */
    cacheSession(session: UserSession, options?: CacheOptions): Promise<void>;
    /**
     * Get cached session by ID
     */
    getCachedSession(id: string): Promise<UserSession | null>;
    /**
     * Get cached session by refresh token
     */
    getCachedSessionByToken(refreshTokenHash: string): Promise<UserSession | null>;
    /**
     * Get cached session by JTI
     */
    getCachedSessionByJti(jti: string): Promise<UserSession | null>;
    /**
     * Cache user sessions list
     */
    cacheUserSessions(userId: string, sessions: UserSession[], ttl?: number): Promise<void>;
    /**
     * Get cached user sessions
     */
    getCachedUserSessions(userId: string): Promise<UserSession[] | null>;
    /**
     * Invalidate session cache
     */
    invalidateSession(id: string): Promise<void>;
    /**
     * Cache user permissions
     */
    cacheUserPermissions(userId: string, permissions: string[], ttl?: number): Promise<void>;
    /**
     * Get cached user permissions
     */
    getCachedPermissions(userId: string): Promise<string[] | null>;
    /**
     * Check and increment rate limit
     */
    checkRateLimit(key: string, limit: number, windowSeconds: number): Promise<{
        allowed: boolean;
        remaining: number;
        resetTime: Date;
    }>;
    /**
     * Reset rate limit for key
     */
    resetRateLimit(key: string): Promise<void>;
    /**
     * Cache security flag (blocked IPs, suspicious users, etc.)
     */
    cacheSecurityFlag(type: 'blocked_ip' | 'suspicious_user' | 'failed_login', key: string, data: any, ttl?: number): Promise<void>;
    /**
     * Check security flag
     */
    checkSecurityFlag(type: 'blocked_ip' | 'suspicious_user' | 'failed_login', key: string): Promise<any | null>;
    /**
     * Warm cache with frequently accessed data
     */
    warmCache(options?: WarmCacheOptions): Promise<{
        usersWarmed: number;
        sessionsWarmed: number;
        permissionsWarmed: number;
        duration: number;
    }>;
    /**
     * Clear all authentication cache
     */
    clearAuthCache(): Promise<void>;
    /**
     * Get cache statistics
     */
    getCacheStats(): Promise<CacheStats>;
    /**
     * Reset cache statistics
     */
    resetCacheStats(): void;
    /**
     * Setup Redis event handlers
     */
    private setupEventHandlers;
    /**
     * Record cache hit
     */
    private recordCacheHit;
    /**
     * Record cache miss
     */
    private recordCacheMiss;
    /**
     * Compress data (placeholder - could use gzip)
     */
    private compress;
    /**
     * Decompress data
     */
    private decompress;
    /**
     * Parse memory usage from Redis info
     */
    private parseMemoryUsage;
    /**
     * Close Redis connection
     */
    close(): Promise<void>;
    /**
     * Health check for Redis connection
     */
    healthCheck(): Promise<{
        isHealthy: boolean;
        responseTime: number;
        error?: string;
    }>;
}
//# sourceMappingURL=auth-cache.service.d.ts.map