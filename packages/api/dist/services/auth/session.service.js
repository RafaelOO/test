"use strict";
/**
 * Session Service for Universal Stamps Protocol
 *
 * This module handles session management using Redis for storage
 * with device tracking, expiration, and security features.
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
exports.SessionService = exports.RedisSessionStorage = void 0;
const uuid_1 = require("uuid");
const crypto = __importStar(require("crypto"));
const redis_1 = require("../../config/redis");
/**
 * Session storage implementation using Redis
 */
class RedisSessionStorage {
    constructor(redisClient) {
        this.keyPrefix = 'usp:session:';
        this.userSessionsPrefix = 'usp:user_sessions:';
        this.redis = redisClient || (0, redis_1.getRedisClient)();
        if (!this.redis) {
            console.warn('Redis client not available - sessions will not be persistent');
        }
    }
    /**
     * Get session data from Redis
     * @param sessionId Session identifier
     * @returns Session data or null if not found
     */
    async get(sessionId) {
        if (!this.redis) {
            throw new Error('Redis client not available');
        }
        try {
            const key = this.getSessionKey(sessionId);
            const data = await this.redis.get(key);
            if (!data) {
                return null;
            }
            const sessionData = JSON.parse(data);
            // Check if session is expired
            if (new Date(sessionData.expiresAt) <= new Date()) {
                await this.delete(sessionId);
                return null;
            }
            return {
                ...sessionData,
                expiresAt: new Date(sessionData.expiresAt),
            };
        }
        catch (error) {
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
    async set(sessionId, sessionData, ttlSeconds) {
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
        }
        catch (error) {
            console.error(`Error setting session ${sessionId}:`, error);
            throw new Error('Failed to store session');
        }
    }
    /**
     * Delete session from Redis
     * @param sessionId Session identifier
     */
    async delete(sessionId) {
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
        }
        catch (error) {
            console.error(`Error deleting session ${sessionId}:`, error);
            // Don't throw error for deletion failures
        }
    }
    /**
     * Check if session exists
     * @param sessionId Session identifier
     * @returns True if session exists and is valid
     */
    async exists(sessionId) {
        const session = await this.get(sessionId);
        return session !== null;
    }
    /**
     * Get all session IDs for a user
     * @param userId User identifier
     * @returns Array of session IDs
     */
    async getUserSessions(userId) {
        if (!this.redis) {
            return [];
        }
        try {
            const userSessionsKey = this.getUserSessionsKey(userId);
            const sessionIds = await this.redis.smembers(userSessionsKey);
            // Filter out expired sessions
            const validSessionIds = [];
            for (const sessionId of sessionIds) {
                if (await this.exists(sessionId)) {
                    validSessionIds.push(sessionId);
                }
                else {
                    // Clean up expired session from set
                    await this.redis.srem(userSessionsKey, sessionId);
                }
            }
            return validSessionIds;
        }
        catch (error) {
            console.error(`Error getting user sessions for ${userId}:`, error);
            return [];
        }
    }
    /**
     * Delete all sessions for a user
     * @param userId User identifier
     */
    async deleteUserSessions(userId) {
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
    async cleanupExpiredSessions() {
        if (!this.redis) {
            return 0;
        }
        try {
            // This is a maintenance operation that should be run periodically
            // For now, we rely on Redis TTL to handle expiration automatically
            // In the future, we could scan for expired sessions and clean them up
            return 0;
        }
        catch (error) {
            console.error('Error cleaning up expired sessions:', error);
            return 0;
        }
    }
    getSessionKey(sessionId) {
        return `${this.keyPrefix}${sessionId}`;
    }
    getUserSessionsKey(userId) {
        return `${this.userSessionsPrefix}${userId}`;
    }
}
exports.RedisSessionStorage = RedisSessionStorage;
/**
 * Session management service
 */
class SessionService {
    constructor(sessionStorage, maxSessionsPerUser = 10) {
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
    async createSession(userId, authContext, refreshToken, expiresIn) {
        const sessionId = (0, uuid_1.v4)();
        const refreshTokenHash = this.hashToken(refreshToken);
        const expiresAt = new Date(Date.now() + expiresIn * 1000);
        const sessionData = {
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
    async getSession(sessionId) {
        return await this.storage.get(sessionId);
    }
    /**
     * Validate session and refresh token
     * @param sessionId Session identifier
     * @param refreshToken Refresh token to validate
     * @returns True if session is valid and tokens match
     */
    async validateSession(sessionId, refreshToken) {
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
    async refreshSession(sessionId, expiresIn) {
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
    async revokeSession(sessionId) {
        await this.storage.delete(sessionId);
    }
    /**
     * Revoke all sessions for a user
     * @param userId User identifier
     */
    async revokeUserSessions(userId) {
        await this.storage.deleteUserSessions(userId);
    }
    /**
     * Get all active sessions for a user
     * @param userId User identifier
     * @returns Array of session IDs
     */
    async getUserSessions(userId) {
        return await this.storage.getUserSessions(userId);
    }
    /**
     * Get session information for display to user
     * @param userId User identifier
     * @returns Array of session info for display
     */
    async getUserSessionsInfo(userId) {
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
    async enforceSessionLimit(userId) {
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
    hashToken(token) {
        return crypto.createHash('sha256').update(token).digest('hex');
    }
    /**
     * Generate session metadata from request
     * @param req Express request object
     * @returns Auth context
     */
    static createAuthContext(req) {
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
    async cleanupExpiredSessions() {
        if (this.storage instanceof RedisSessionStorage) {
            return await this.storage.cleanupExpiredSessions();
        }
        return 0;
    }
}
exports.SessionService = SessionService;
//# sourceMappingURL=session.service.js.map