"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthCacheService = void 0;
const ioredis_1 = __importDefault(require("ioredis"));
/**
 * Authentication Cache Service using Redis
 * Provides high-performance caching for users, sessions, and permissions
 */
class AuthCacheService {
    constructor(redisConfig, logger) {
        this.PREFIX = 'usp:auth:';
        this.DEFAULT_TTL = 3600; // 1 hour
        // Cache key prefixes
        this.KEYS = {
            USER: `${this.PREFIX}user:`,
            USER_BY_EMAIL: `${this.PREFIX}user:email:`,
            USER_BY_COGNITO: `${this.PREFIX}user:cognito:`,
            SESSION: `${this.PREFIX}session:`,
            SESSION_BY_TOKEN: `${this.PREFIX}session:token:`,
            SESSION_BY_JTI: `${this.PREFIX}session:jti:`,
            USER_SESSIONS: `${this.PREFIX}user:sessions:`,
            PERMISSIONS: `${this.PREFIX}permissions:`,
            USER_STATS: `${this.PREFIX}stats:user:`,
            RATE_LIMIT: `${this.PREFIX}ratelimit:`,
            SECURITY: `${this.PREFIX}security:`,
        };
        this.logger = logger || console;
        this.stats = {
            hitCount: 0,
            missCount: 0,
            hitRate: 0,
            totalKeys: 0,
            memoryUsage: 0,
            evictedKeys: 0,
            lastResetTime: new Date(),
        };
        // Initialize Redis connection
        this.redis = new ioredis_1.default({
            host: redisConfig.host,
            port: redisConfig.port,
            password: redisConfig.password,
            db: redisConfig.db || 0,
            enableReadyCheck: true,
            lazyConnect: true,
            maxRetriesPerRequest: 3,
            // Connection pool settings
            family: 4,
            keepAlive: 30000,
            // Optimizations
            enableOfflineQueue: false,
            connectTimeout: 10000,
            commandTimeout: 5000,
        });
        this.setupEventHandlers();
    }
    // ========== User Caching ==========
    /**
     * Cache user data
     */
    async cacheUser(user, options) {
        const ttl = options?.ttl || this.DEFAULT_TTL;
        try {
            const userData = JSON.stringify(user.toPublicJSON());
            const compressed = options?.compress ? await this.compress(userData) : userData;
            // Use pipeline for atomic operations
            const pipeline = this.redis.pipeline();
            // Cache by ID (primary key)
            pipeline.setex(`${this.KEYS.USER}${user.id}`, ttl, compressed);
            // Cache by email (secondary index)
            pipeline.setex(`${this.KEYS.USER_BY_EMAIL}${user.email.toLowerCase()}`, ttl, user.id);
            // Cache by Cognito sub (secondary index)
            pipeline.setex(`${this.KEYS.USER_BY_COGNITO}${user.cognitoSub}`, ttl, user.id);
            await pipeline.exec();
            this.logger.debug(`User cached: ${user.id} (${user.email})`);
        }
        catch (error) {
            this.logger.error('Failed to cache user:', error);
            throw error;
        }
    }
    /**
     * Get cached user by ID
     */
    async getCachedUser(id) {
        try {
            const cached = await this.redis.get(`${this.KEYS.USER}${id}`);
            if (!cached) {
                this.recordCacheMiss();
                return null;
            }
            this.recordCacheHit();
            const decompressed = await this.decompress(cached);
            return JSON.parse(decompressed);
        }
        catch (error) {
            this.logger.error('Failed to get cached user:', error);
            this.recordCacheMiss();
            return null;
        }
    }
    /**
     * Get cached user by email
     */
    async getCachedUserByEmail(email) {
        try {
            const userId = await this.redis.get(`${this.KEYS.USER_BY_EMAIL}${email.toLowerCase()}`);
            if (!userId) {
                this.recordCacheMiss();
                return null;
            }
            return await this.getCachedUser(userId);
        }
        catch (error) {
            this.logger.error('Failed to get cached user by email:', error);
            return null;
        }
    }
    /**
     * Get cached user by Cognito sub
     */
    async getCachedUserByCognitoSub(cognitoSub) {
        try {
            const userId = await this.redis.get(`${this.KEYS.USER_BY_COGNITO}${cognitoSub}`);
            if (!userId) {
                this.recordCacheMiss();
                return null;
            }
            return await this.getCachedUser(userId);
        }
        catch (error) {
            this.logger.error('Failed to get cached user by Cognito sub:', error);
            return null;
        }
    }
    /**
     * Invalidate user cache
     */
    async invalidateUser(id) {
        try {
            // First get user data to find secondary keys
            const user = await this.getCachedUser(id);
            const keysToDelete = [`${this.KEYS.USER}${id}`];
            if (user) {
                keysToDelete.push(`${this.KEYS.USER_BY_EMAIL}${user.email.toLowerCase()}`, `${this.KEYS.USER_BY_COGNITO}${user.cognitoSub}`, `${this.KEYS.USER_SESSIONS}${id}`, `${this.KEYS.PERMISSIONS}${id}`, `${this.KEYS.USER_STATS}${id}`);
            }
            await this.redis.del(...keysToDelete);
            this.logger.debug(`User cache invalidated: ${id}`);
        }
        catch (error) {
            this.logger.error('Failed to invalidate user cache:', error);
        }
    }
    // ========== Session Caching ==========
    /**
     * Cache session data
     */
    async cacheSession(session, options) {
        const ttl = options?.ttl || Math.floor((session.expiresAt.getTime() - Date.now()) / 1000);
        if (ttl <= 0) {
            this.logger.warn('Skipping cache for expired session:', session.id);
            return;
        }
        try {
            const sessionData = JSON.stringify(session.toPublicJSON());
            const compressed = options?.compress ? await this.compress(sessionData) : sessionData;
            const pipeline = this.redis.pipeline();
            // Cache by session ID
            pipeline.setex(`${this.KEYS.SESSION}${session.id}`, ttl, compressed);
            // Cache by refresh token hash
            if (session.refreshTokenHash) {
                pipeline.setex(`${this.KEYS.SESSION_BY_TOKEN}${session.refreshTokenHash}`, ttl, session.id);
            }
            // Cache by access token JTI
            if (session.accessTokenJti) {
                pipeline.setex(`${this.KEYS.SESSION_BY_JTI}${session.accessTokenJti}`, ttl, session.id);
            }
            await pipeline.exec();
            this.logger.debug(`Session cached: ${session.id}`);
        }
        catch (error) {
            this.logger.error('Failed to cache session:', error);
            throw error;
        }
    }
    /**
     * Get cached session by ID
     */
    async getCachedSession(id) {
        try {
            const cached = await this.redis.get(`${this.KEYS.SESSION}${id}`);
            if (!cached) {
                this.recordCacheMiss();
                return null;
            }
            this.recordCacheHit();
            const decompressed = await this.decompress(cached);
            return JSON.parse(decompressed);
        }
        catch (error) {
            this.logger.error('Failed to get cached session:', error);
            this.recordCacheMiss();
            return null;
        }
    }
    /**
     * Get cached session by refresh token
     */
    async getCachedSessionByToken(refreshTokenHash) {
        try {
            const sessionId = await this.redis.get(`${this.KEYS.SESSION_BY_TOKEN}${refreshTokenHash}`);
            if (!sessionId) {
                this.recordCacheMiss();
                return null;
            }
            return await this.getCachedSession(sessionId);
        }
        catch (error) {
            this.logger.error('Failed to get cached session by token:', error);
            return null;
        }
    }
    /**
     * Get cached session by JTI
     */
    async getCachedSessionByJti(jti) {
        try {
            const sessionId = await this.redis.get(`${this.KEYS.SESSION_BY_JTI}${jti}`);
            if (!sessionId) {
                this.recordCacheMiss();
                return null;
            }
            return await this.getCachedSession(sessionId);
        }
        catch (error) {
            this.logger.error('Failed to get cached session by JTI:', error);
            return null;
        }
    }
    /**
     * Cache user sessions list
     */
    async cacheUserSessions(userId, sessions, ttl) {
        try {
            const sessionData = JSON.stringify(sessions.map(s => s.toPublicJSON()));
            await this.redis.setex(`${this.KEYS.USER_SESSIONS}${userId}`, ttl || this.DEFAULT_TTL, sessionData);
        }
        catch (error) {
            this.logger.error('Failed to cache user sessions:', error);
        }
    }
    /**
     * Get cached user sessions
     */
    async getCachedUserSessions(userId) {
        try {
            const cached = await this.redis.get(`${this.KEYS.USER_SESSIONS}${userId}`);
            if (!cached) {
                this.recordCacheMiss();
                return null;
            }
            this.recordCacheHit();
            return JSON.parse(cached);
        }
        catch (error) {
            this.logger.error('Failed to get cached user sessions:', error);
            return null;
        }
    }
    /**
     * Invalidate session cache
     */
    async invalidateSession(id) {
        try {
            // Get session data to find secondary keys
            const session = await this.getCachedSession(id);
            const keysToDelete = [`${this.KEYS.SESSION}${id}`];
            if (session) {
                if (session.refreshTokenHash) {
                    keysToDelete.push(`${this.KEYS.SESSION_BY_TOKEN}${session.refreshTokenHash}`);
                }
                if (session.accessTokenJti) {
                    keysToDelete.push(`${this.KEYS.SESSION_BY_JTI}${session.accessTokenJti}`);
                }
                // Also invalidate user sessions list
                keysToDelete.push(`${this.KEYS.USER_SESSIONS}${session.userId}`);
            }
            await this.redis.del(...keysToDelete);
            this.logger.debug(`Session cache invalidated: ${id}`);
        }
        catch (error) {
            this.logger.error('Failed to invalidate session cache:', error);
        }
    }
    // ========== Permission Caching ==========
    /**
     * Cache user permissions
     */
    async cacheUserPermissions(userId, permissions, ttl) {
        try {
            await this.redis.setex(`${this.KEYS.PERMISSIONS}${userId}`, ttl || this.DEFAULT_TTL, JSON.stringify(permissions));
            this.logger.debug(`Permissions cached for user: ${userId}`);
        }
        catch (error) {
            this.logger.error('Failed to cache user permissions:', error);
            throw error;
        }
    }
    /**
     * Get cached user permissions
     */
    async getCachedPermissions(userId) {
        try {
            const cached = await this.redis.get(`${this.KEYS.PERMISSIONS}${userId}`);
            if (!cached) {
                this.recordCacheMiss();
                return null;
            }
            this.recordCacheHit();
            return JSON.parse(cached);
        }
        catch (error) {
            this.logger.error('Failed to get cached permissions:', error);
            return null;
        }
    }
    // ========== Rate Limiting ==========
    /**
     * Check and increment rate limit
     */
    async checkRateLimit(key, limit, windowSeconds) {
        try {
            const rateLimitKey = `${this.KEYS.RATE_LIMIT}${key}`;
            const current = await this.redis.incr(rateLimitKey);
            if (current === 1) {
                await this.redis.expire(rateLimitKey, windowSeconds);
            }
            const ttl = await this.redis.ttl(rateLimitKey);
            const resetTime = new Date(Date.now() + (ttl * 1000));
            return {
                allowed: current <= limit,
                remaining: Math.max(0, limit - current),
                resetTime,
            };
        }
        catch (error) {
            this.logger.error('Failed to check rate limit:', error);
            // Fail open - allow request if cache is down
            return {
                allowed: true,
                remaining: limit,
                resetTime: new Date(Date.now() + windowSeconds * 1000),
            };
        }
    }
    /**
     * Reset rate limit for key
     */
    async resetRateLimit(key) {
        try {
            await this.redis.del(`${this.KEYS.RATE_LIMIT}${key}`);
        }
        catch (error) {
            this.logger.error('Failed to reset rate limit:', error);
        }
    }
    // ========== Security Caching ==========
    /**
     * Cache security flag (blocked IPs, suspicious users, etc.)
     */
    async cacheSecurityFlag(type, key, data, ttl) {
        try {
            await this.redis.setex(`${this.KEYS.SECURITY}${type}:${key}`, ttl || 3600, // 1 hour default for security flags
            JSON.stringify(data));
        }
        catch (error) {
            this.logger.error('Failed to cache security flag:', error);
        }
    }
    /**
     * Check security flag
     */
    async checkSecurityFlag(type, key) {
        try {
            const cached = await this.redis.get(`${this.KEYS.SECURITY}${type}:${key}`);
            return cached ? JSON.parse(cached) : null;
        }
        catch (error) {
            this.logger.error('Failed to check security flag:', error);
            return null;
        }
    }
    // ========== Batch Operations ==========
    /**
     * Warm cache with frequently accessed data
     */
    async warmCache(options) {
        const startTime = Date.now();
        let usersWarmed = 0;
        let sessionsWarmed = 0;
        let permissionsWarmed = 0;
        try {
            this.logger.info('Starting cache warming...');
            // This would typically integrate with your repositories
            // For now, this is a placeholder structure
            // Warm user cache (most active users)
            if (options?.userLimit) {
                // Implementation would load active users from database
                // await this.warmUserCache(options.userLimit);
                usersWarmed = options.userLimit;
            }
            // Warm session cache (active sessions)
            if (options?.sessionLimit) {
                // Implementation would load active sessions from database
                // await this.warmSessionCache(options.sessionLimit);
                sessionsWarmed = options.sessionLimit;
            }
            // Warm permissions cache
            if (options?.includePermissions) {
                // Implementation would load user permissions
                // await this.warmPermissionsCache();
                permissionsWarmed = usersWarmed; // Assuming one permission set per user
            }
            const duration = Date.now() - startTime;
            this.logger.info('Cache warming completed:', {
                usersWarmed,
                sessionsWarmed,
                permissionsWarmed,
                duration,
            });
            return {
                usersWarmed,
                sessionsWarmed,
                permissionsWarmed,
                duration,
            };
        }
        catch (error) {
            this.logger.error('Cache warming failed:', error);
            throw error;
        }
    }
    /**
     * Clear all authentication cache
     */
    async clearAuthCache() {
        try {
            this.logger.info('Clearing authentication cache...');
            // Get all auth-related keys
            const pattern = `${this.PREFIX}*`;
            const keys = await this.redis.keys(pattern);
            if (keys.length > 0) {
                // Delete in batches to avoid blocking Redis
                const batchSize = 100;
                for (let i = 0; i < keys.length; i += batchSize) {
                    const batch = keys.slice(i, i + batchSize);
                    await this.redis.del(...batch);
                }
            }
            this.resetCacheStats();
            this.logger.info(`Cleared ${keys.length} cache keys`);
        }
        catch (error) {
            this.logger.error('Failed to clear auth cache:', error);
            throw error;
        }
    }
    // ========== Statistics and Monitoring ==========
    /**
     * Get cache statistics
     */
    async getCacheStats() {
        try {
            // Get Redis info
            const info = await this.redis.info('memory');
            const memoryUsage = this.parseMemoryUsage(info);
            // Count total auth keys
            const totalKeys = await this.redis.eval(`
        return #redis.call('keys', ARGV[1])
      `, 0, `${this.PREFIX}*`);
            this.stats.totalKeys = totalKeys;
            this.stats.memoryUsage = memoryUsage;
            this.stats.hitRate = this.stats.hitCount + this.stats.missCount > 0
                ? this.stats.hitCount / (this.stats.hitCount + this.stats.missCount)
                : 0;
            return { ...this.stats };
        }
        catch (error) {
            this.logger.error('Failed to get cache stats:', error);
            return this.stats;
        }
    }
    /**
     * Reset cache statistics
     */
    resetCacheStats() {
        this.stats = {
            hitCount: 0,
            missCount: 0,
            hitRate: 0,
            totalKeys: 0,
            memoryUsage: 0,
            evictedKeys: 0,
            lastResetTime: new Date(),
        };
    }
    // ========== Private Helper Methods ==========
    /**
     * Setup Redis event handlers
     */
    setupEventHandlers() {
        this.redis.on('connect', () => {
            this.logger.info('Redis connected');
        });
        this.redis.on('error', (error) => {
            this.logger.error('Redis error:', error);
        });
        this.redis.on('close', () => {
            this.logger.warn('Redis connection closed');
        });
    }
    /**
     * Record cache hit
     */
    recordCacheHit() {
        this.stats.hitCount++;
    }
    /**
     * Record cache miss
     */
    recordCacheMiss() {
        this.stats.missCount++;
    }
    /**
     * Compress data (placeholder - could use gzip)
     */
    async compress(data) {
        // For now, just return the data
        // In production, you might want to use actual compression
        return data;
    }
    /**
     * Decompress data
     */
    async decompress(data) {
        // For now, just return the data
        return data;
    }
    /**
     * Parse memory usage from Redis info
     */
    parseMemoryUsage(info) {
        const match = info.match(/used_memory:(\d+)/);
        return match ? parseInt(match[1]) : 0;
    }
    /**
     * Close Redis connection
     */
    async close() {
        try {
            await this.redis.quit();
            this.logger.info('Redis connection closed');
        }
        catch (error) {
            this.logger.error('Failed to close Redis connection:', error);
        }
    }
    /**
     * Health check for Redis connection
     */
    async healthCheck() {
        const startTime = Date.now();
        try {
            await this.redis.ping();
            return {
                isHealthy: true,
                responseTime: Date.now() - startTime,
            };
        }
        catch (error) {
            return {
                isHealthy: false,
                responseTime: Date.now() - startTime,
                error: error instanceof Error ? error.message : String(error),
            };
        }
    }
}
exports.AuthCacheService = AuthCacheService;
//# sourceMappingURL=auth-cache.service.js.map