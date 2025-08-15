"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SessionRepository = void 0;
const typeorm_1 = require("typeorm");
const User_1 = require("../database/entities/User");
/**
 * Session Repository for authentication system
 * Handles all database operations related to user sessions
 */
class SessionRepository {
    constructor(sessionRepository, entityManager) {
        this.sessionRepository = sessionRepository;
        this.entityManager = entityManager;
    }
    // ========== Session CRUD ==========
    /**
     * Create a new session
     */
    async createSession(data) {
        const session = this.sessionRepository.create(data);
        // Validate session data
        session.validate();
        return await this.sessionRepository.save(session);
    }
    /**
     * Find session by ID
     */
    async findById(id, includeUser = false) {
        const options = { where: { id } };
        if (includeUser) {
            options.relations = ['user'];
        }
        return await this.sessionRepository.findOne(options);
    }
    /**
     * Find session by refresh token hash
     */
    async findByToken(refreshTokenHash) {
        return await this.sessionRepository.findOne({
            where: { refreshTokenHash },
            relations: ['user'],
        });
    }
    /**
     * Find session by access token JTI
     */
    async findByAccessTokenJti(jti) {
        return await this.sessionRepository.findOne({
            where: { accessTokenJti: jti },
            relations: ['user'],
        });
    }
    /**
     * Update session data
     */
    async updateSession(id, data) {
        const session = await this.findById(id);
        if (!session) {
            throw new Error(`Session with ID ${id} not found`);
        }
        // Update fields
        if (data.refreshTokenHash !== undefined) {
            session.refreshTokenHash = data.refreshTokenHash;
        }
        if (data.expiresAt) {
            session.expiresAt = data.expiresAt;
        }
        if (data.metadata) {
            session.metadata = { ...session.metadata, ...data.metadata };
        }
        session.validate();
        return await this.sessionRepository.save(session);
    }
    /**
     * Delete session by ID
     */
    async deleteSession(id) {
        const result = await this.sessionRepository.delete(id);
        if (result.affected === 0) {
            throw new Error(`Session with ID ${id} not found`);
        }
    }
    // ========== User sessions ==========
    /**
     * Find all sessions for a user
     */
    async findUserSessions(userId, options) {
        const query = this.sessionRepository.createQueryBuilder('session');
        query.where('session.user_id = :userId', { userId });
        if (options?.includeUser) {
            query.leftJoinAndSelect('session.user', 'user');
        }
        if (options?.sortBy) {
            const orderBy = options.sortBy === 'lastActivity'
                ? 'session.created_at'
                : `session.${options.sortBy}`;
            query.orderBy(orderBy, options.sortOrder || 'DESC');
        }
        else {
            query.orderBy('session.created_at', 'DESC');
        }
        if (options?.limit) {
            query.limit(options.limit);
        }
        if (options?.offset) {
            query.offset(options.offset);
        }
        return await query.getMany();
    }
    /**
     * Find active sessions for a user
     */
    async findActiveUserSessions(userId) {
        return await this.sessionRepository.find({
            where: {
                userId,
                expiresAt: (0, typeorm_1.MoreThan)(new Date()),
            },
            order: { createdAt: 'DESC' },
            relations: ['user'],
        });
    }
    /**
     * Invalidate all sessions for a user
     */
    async invalidateUserSessions(userId) {
        await this.sessionRepository.update({ userId }, { expiresAt: new Date() } // Set expiry to now
        );
    }
    /**
     * Invalidate specific session
     */
    async invalidateSession(sessionId) {
        await this.sessionRepository.update({ id: sessionId }, { expiresAt: new Date() });
    }
    /**
     * Revoke session by token hash
     */
    async revokeSession(refreshTokenHash) {
        await this.sessionRepository.update({ refreshTokenHash }, { expiresAt: new Date() });
    }
    // ========== Session cleanup ==========
    /**
     * Delete expired sessions
     */
    async deleteExpiredSessions() {
        const result = await this.sessionRepository.delete({
            expiresAt: (0, typeorm_1.LessThan)(new Date()),
        });
        return result.affected || 0;
    }
    /**
     * Delete old sessions before specified date
     */
    async deleteOldSessions(beforeDate) {
        const result = await this.sessionRepository.delete({
            createdAt: (0, typeorm_1.LessThan)(beforeDate),
        });
        return result.affected || 0;
    }
    /**
     * Clean up sessions older than X days
     */
    async cleanupOldSessions(olderThanDays) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
        return await this.deleteOldSessions(cutoffDate);
    }
    // ========== Concurrent session management ==========
    /**
     * Count active sessions for a user
     */
    async countActiveSessions(userId) {
        return await this.sessionRepository.count({
            where: {
                userId,
                expiresAt: (0, typeorm_1.MoreThan)(new Date()),
            },
        });
    }
    /**
     * Get oldest active session for a user
     */
    async getOldestSession(userId) {
        return await this.sessionRepository.findOne({
            where: {
                userId,
                expiresAt: (0, typeorm_1.MoreThan)(new Date()),
            },
            order: { createdAt: 'ASC' },
        });
    }
    /**
     * Enforce session limit by removing oldest sessions
     */
    async enforceSessionLimit(userId, limit) {
        const activeSessions = await this.findActiveUserSessions(userId);
        if (activeSessions.length <= limit) {
            return; // Within limit
        }
        // Sort by creation date, oldest first
        activeSessions.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
        // Remove excess sessions
        const sessionsToRemove = activeSessions.slice(0, activeSessions.length - limit);
        const sessionIds = sessionsToRemove.map(s => s.id);
        await this.sessionRepository.delete(sessionIds);
    }
    /**
     * Get session limit for user based on plan
     */
    async getSessionLimitForUser(userId) {
        const user = await this.entityManager.findOne(User_1.User, {
            where: { id: userId },
        });
        if (!user) {
            return 5; // Default limit
        }
        // Return limit based on user plan
        switch (user.plan) {
            case 'free':
                return 3;
            case 'premium':
                return 10;
            case 'enterprise':
                return 25;
            default:
                return 5;
        }
    }
    // ========== Device tracking ==========
    /**
     * Find sessions by device identifier
     */
    async findSessionsByDevice(userId, deviceId) {
        return await this.sessionRepository.find({
            where: {
                userId,
                metadata: {
                    deviceId,
                },
            },
            order: { createdAt: 'DESC' },
        });
    }
    /**
     * Find sessions by IP address
     */
    async findSessionsByIP(userId, ipAddress) {
        return await this.sessionRepository.find({
            where: {
                userId,
                ipAddress,
            },
            order: { createdAt: 'DESC' },
        });
    }
    /**
     * Update session activity timestamp
     */
    async updateSessionActivity(sessionId) {
        const session = await this.findById(sessionId);
        if (!session) {
            return;
        }
        // Update last activity in metadata
        const updatedMetadata = {
            ...session.metadata,
            lastActivity: new Date().toISOString(),
            activityCount: (session.metadata?.activityCount || 0) + 1,
        };
        await this.updateSession(sessionId, {
            metadata: updatedMetadata,
        });
    }
    /**
     * Get session statistics for a user
     */
    async getSessionStats(userId) {
        const allSessions = await this.findUserSessions(userId);
        const activeSessions = await this.findActiveUserSessions(userId);
        const totalSessions = allSessions.length;
        const activeCount = activeSessions.length;
        const expiredCount = totalSessions - activeCount;
        // Calculate average duration
        const durations = allSessions
            .filter(s => s.isExpired())
            .map(s => s.getSessionDuration());
        const averageDuration = durations.length > 0
            ? durations.reduce((a, b) => a + b, 0) / durations.length
            : 0;
        // Count unique devices and IPs
        const uniqueIPs = new Set(allSessions.filter(s => s.ipAddress).map(s => s.ipAddress)).size;
        const uniqueDevices = new Set(allSessions
            .filter(s => s.metadata?.deviceId)
            .map(s => s.metadata.deviceId)).size;
        return {
            totalSessions,
            activeSessions: activeCount,
            expiredSessions: expiredCount,
            averageDuration: Math.round(averageDuration * 100) / 100,
            uniqueDevices,
            uniqueIPs,
        };
    }
    // ========== Security monitoring ==========
    /**
     * Find suspicious sessions (multiple IPs, unusual patterns)
     */
    async findSuspiciousSessions(userId, hours = 24) {
        const since = new Date();
        since.setHours(since.getHours() - hours);
        // Find sessions with different IPs in short time
        const recentSessions = await this.sessionRepository.find({
            where: {
                userId,
                createdAt: (0, typeorm_1.MoreThan)(since),
            },
            order: { createdAt: 'DESC' },
        });
        // Group by IP and check for rapid IP changes
        const ipGroups = new Map();
        recentSessions.forEach(session => {
            if (session.ipAddress) {
                if (!ipGroups.has(session.ipAddress)) {
                    ipGroups.set(session.ipAddress, []);
                }
                ipGroups.get(session.ipAddress).push(session);
            }
        });
        // Flag as suspicious if more than 3 different IPs in the time period
        if (ipGroups.size > 3) {
            return recentSessions;
        }
        return [];
    }
    /**
     * Detect concurrent logins from different locations
     */
    async detectConcurrentLogins(userId) {
        const activeSessions = await this.findActiveUserSessions(userId);
        // Check if there are active sessions from different IPs
        const uniqueIPs = new Set(activeSessions.filter(s => s.ipAddress).map(s => s.ipAddress));
        if (uniqueIPs.size > 1) {
            return activeSessions;
        }
        return [];
    }
    /**
     * Get session analytics for admin dashboard
     */
    async getGlobalSessionAnalytics(days = 30) {
        const since = new Date();
        since.setDate(since.getDate() - days);
        const sessions = await this.sessionRepository.find({
            where: {
                createdAt: (0, typeorm_1.MoreThan)(since),
            },
        });
        const activeSessions = sessions.filter(s => !s.isExpired());
        const uniqueUsers = new Set(sessions.map(s => s.userId)).size;
        // Browser statistics
        const browsers = new Map();
        const operatingSystems = new Map();
        sessions.forEach(session => {
            const browser = session.getBrowserName();
            const os = session.getOperatingSystem();
            browsers.set(browser, (browsers.get(browser) || 0) + 1);
            operatingSystems.set(os, (operatingSystems.get(os) || 0) + 1);
        });
        const topBrowsers = Array.from(browsers.entries())
            .map(([browser, count]) => ({ browser, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 5);
        const topOS = Array.from(operatingSystems.entries())
            .map(([os, count]) => ({ os, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 5);
        // Sessions by hour
        const hourCounts = new Array(24).fill(0);
        sessions.forEach(session => {
            const hour = session.createdAt.getHours();
            hourCounts[hour]++;
        });
        const sessionsByHour = hourCounts.map((count, hour) => ({ hour, count }));
        return {
            totalActiveSessions: activeSessions.length,
            totalUsers: uniqueUsers,
            averageSessionsPerUser: uniqueUsers > 0 ? sessions.length / uniqueUsers : 0,
            topBrowsers,
            topOS,
            sessionsByHour,
        };
    }
}
exports.SessionRepository = SessionRepository;
//# sourceMappingURL=session.repository.js.map