"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuditRepository = void 0;
const typeorm_1 = require("typeorm");
const AuditLog_1 = require("../database/entities/AuditLog");
/**
 * Audit Log Repository for authentication system
 * Handles all database operations related to audit logging and security monitoring
 */
class AuditRepository {
    constructor(auditRepository, entityManager) {
        this.auditRepository = auditRepository;
        this.entityManager = entityManager;
    }
    // ========== Create audit logs ==========
    /**
     * Log authentication event
     */
    async logAuthEvent(data) {
        const auditLog = this.auditRepository.create({
            ...data,
            metadata: {
                ...data.metadata,
                eventType: 'auth',
                timestamp: new Date().toISOString(),
            },
        });
        auditLog.validate();
        return await this.auditRepository.save(auditLog);
    }
    /**
     * Log security event with enhanced details
     */
    async logSecurityEvent(data) {
        const auditLog = this.auditRepository.create({
            ...data,
            details: {
                ...data.details,
                severity: data.severity,
                alertType: data.alertType,
                riskScore: data.riskScore,
                timestamp: new Date().toISOString(),
            },
            metadata: {
                ...data.metadata,
                eventType: 'security',
                requiresReview: data.severity === 'high' || data.severity === 'critical',
            },
        });
        auditLog.validate();
        return await this.auditRepository.save(auditLog);
    }
    /**
     * Log API access event
     */
    async logAccessEvent(data) {
        const auditLog = this.auditRepository.create({
            userId: data.userId,
            action: AuditLog_1.AuditAction.API_CALL,
            resource: 'api',
            resourceId: data.endpoint,
            details: {
                method: data.method,
                endpoint: data.endpoint,
                statusCode: data.statusCode,
                responseTime: data.responseTime,
                ...data.details,
            },
            ipAddress: data.ipAddress,
            userAgent: data.userAgent,
            metadata: {
                ...data.metadata,
                eventType: 'access',
                timestamp: new Date().toISOString(),
            },
        });
        auditLog.validate();
        return await this.auditRepository.save(auditLog);
    }
    /**
     * Batch create audit logs for performance
     */
    async logBatchEvents(events) {
        const auditLogs = events.map(data => this.auditRepository.create({
            ...data,
            metadata: {
                ...data.metadata,
                timestamp: new Date().toISOString(),
            },
        }));
        // Validate all logs
        auditLogs.forEach(log => log.validate());
        return await this.auditRepository.save(auditLogs);
    }
    // ========== Query audit logs ==========
    /**
     * Find audit logs by user
     */
    async findByUser(userId, options) {
        const query = this.auditRepository.createQueryBuilder('audit');
        query.where('audit.user_id = :userId', { userId });
        if (options?.includeUser) {
            query.leftJoinAndSelect('audit.user', 'user');
        }
        if (options?.dateRange) {
            query.andWhere('audit.created_at BETWEEN :start AND :end', {
                start: options.dateRange.start,
                end: options.dateRange.end,
            });
        }
        if (options?.sortBy) {
            query.orderBy(`audit.${options.sortBy}`, options.sortOrder || 'DESC');
        }
        else {
            query.orderBy('audit.created_at', 'DESC');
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
     * Find audit logs by action type
     */
    async findByAction(action, options) {
        const query = this.auditRepository.createQueryBuilder('audit');
        query.where('audit.action = :action', { action });
        if (options?.includeUser) {
            query.leftJoinAndSelect('audit.user', 'user');
        }
        this.applyQueryOptions(query, options);
        return await query.getMany();
    }
    /**
     * Find audit logs by date range
     */
    async findByDateRange(start, end, options) {
        const query = this.auditRepository.createQueryBuilder('audit');
        query.where('audit.created_at BETWEEN :start AND :end', { start, end });
        if (options?.includeUser) {
            query.leftJoinAndSelect('audit.user', 'user');
        }
        this.applyQueryOptions(query, options);
        return await query.getMany();
    }
    /**
     * Find suspicious activities
     */
    async findSuspiciousActivity(userId) {
        const query = this.auditRepository.createQueryBuilder('audit');
        query.where('audit.action IN (:...suspiciousActions)', {
            suspiciousActions: [
                AuditLog_1.AuditAction.SUSPICIOUS_ACTIVITY,
                AuditLog_1.AuditAction.FAILED_LOGIN,
                AuditLog_1.AuditAction.RATE_LIMIT_EXCEEDED,
                AuditLog_1.AuditAction.SECURITY_ALERT,
            ],
        });
        if (userId) {
            query.andWhere('audit.user_id = :userId', { userId });
        }
        // Look for patterns in the last 24 hours
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        query.andWhere('audit.created_at >= :yesterday', { yesterday });
        query.orderBy('audit.created_at', 'DESC');
        query.leftJoinAndSelect('audit.user', 'user');
        return await query.getMany();
    }
    // ========== Analytics ==========
    /**
     * Get login attempts for user
     */
    async getLoginAttempts(userId, since) {
        return await this.auditRepository.count({
            where: {
                userId,
                action: (0, typeorm_1.In)([AuditLog_1.AuditAction.LOGIN, AuditLog_1.AuditAction.FAILED_LOGIN]),
                createdAt: (0, typeorm_1.MoreThan)(since),
            },
        });
    }
    /**
     * Get failed login attempts
     */
    async getFailedLoginAttempts(since) {
        return await this.auditRepository.find({
            where: {
                action: AuditLog_1.AuditAction.FAILED_LOGIN,
                createdAt: (0, typeorm_1.MoreThan)(since),
            },
            order: { createdAt: 'DESC' },
            relations: ['user'],
        });
    }
    /**
     * Get security events by type
     */
    async getSecurityEvents(type, since) {
        return await this.auditRepository
            .createQueryBuilder('audit')
            .where('audit.action = :action', { action: AuditLog_1.AuditAction.SECURITY_ALERT })
            .andWhere('audit.created_at >= :since', { since })
            .andWhere("audit.details->>'alertType' = :type", { type })
            .orderBy('audit.created_at', 'DESC')
            .leftJoinAndSelect('audit.user', 'user')
            .getMany();
    }
    /**
     * Get comprehensive audit analytics
     */
    async getAuditAnalytics(days = 30) {
        const since = new Date();
        since.setDate(since.getDate() - days);
        const events = await this.auditRepository.find({
            where: {
                createdAt: (0, typeorm_1.MoreThan)(since),
            },
            relations: ['user'],
        });
        // Total events
        const totalEvents = events.length;
        // Events by action
        const eventsByAction = {};
        events.forEach(event => {
            eventsByAction[event.action] = (eventsByAction[event.action] || 0) + 1;
        });
        // Events by hour
        const hourCounts = new Array(24).fill(0);
        events.forEach(event => {
            const hour = event.createdAt.getHours();
            hourCounts[hour]++;
        });
        const eventsByHour = hourCounts.map((count, hour) => ({ hour, count }));
        // Top users by activity
        const userCounts = new Map();
        events.forEach(event => {
            if (event.userId) {
                const existing = userCounts.get(event.userId) || { count: 0 };
                userCounts.set(event.userId, {
                    count: existing.count + 1,
                    userEmail: event.user?.email || existing.userEmail,
                });
            }
        });
        const topUsers = Array.from(userCounts.entries())
            .map(([userId, data]) => ({ userId, count: data.count, userEmail: data.userEmail }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 10);
        // Security events by type
        const securityEventsByType = {};
        const securityEvents = events.filter(e => e.isSecurityEvent());
        securityEvents.forEach(event => {
            const alertType = event.details?.alertType || 'unknown';
            securityEventsByType[alertType] = (securityEventsByType[alertType] || 0) + 1;
        });
        // Failed logins by IP
        const failedLoginsByIP = new Map();
        const failedLogins = events.filter(e => e.action === AuditLog_1.AuditAction.FAILED_LOGIN);
        failedLogins.forEach(event => {
            if (event.ipAddress) {
                failedLoginsByIP.set(event.ipAddress, (failedLoginsByIP.get(event.ipAddress) || 0) + 1);
            }
        });
        const failedLoginsByIPArray = Array.from(failedLoginsByIP.entries())
            .map(([ipAddress, count]) => ({ ipAddress, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 10);
        // Suspicious activities count
        const suspiciousActivities = events.filter(e => e.action === AuditLog_1.AuditAction.SUSPICIOUS_ACTIVITY).length;
        return {
            totalEvents,
            eventsByAction,
            eventsByHour,
            topUsers,
            securityEventsByType,
            failedLoginsByIP: failedLoginsByIPArray,
            suspiciousActivities,
        };
    }
    // ========== Compliance ==========
    /**
     * Export all audit logs for a user
     */
    async exportUserAuditLogs(userId) {
        return await this.auditRepository.find({
            where: { userId },
            order: { createdAt: 'ASC' },
            relations: ['user'],
        });
    }
    /**
     * Anonymize old audit logs (GDPR compliance)
     */
    async anonymizeOldLogs(beforeDate) {
        const result = await this.auditRepository
            .createQueryBuilder()
            .update(AuditLog_1.AuditLog)
            .set({
            userId: () => 'NULL',
            ipAddress: () => 'NULL',
            userAgent: () => 'NULL',
            details: () => "jsonb_set(details, '{anonymized}', 'true')",
            metadata: () => "jsonb_set(metadata, '{anonymized}', 'true')",
        })
            .where('created_at < :beforeDate', { beforeDate })
            .andWhere('user_id IS NOT NULL')
            .execute();
        return result.affected || 0;
    }
    /**
     * Delete old audit logs beyond retention period
     */
    async deleteOldLogs(beforeDate) {
        const result = await this.auditRepository.delete({
            createdAt: (0, typeorm_1.MoreThan)(beforeDate),
        });
        return result.affected || 0;
    }
    // ========== Performance ==========
    /**
     * Get recent logs with limit
     */
    async getRecentLogs(limit = 100) {
        return await this.auditRepository.find({
            order: { createdAt: 'DESC' },
            take: limit,
            relations: ['user'],
        });
    }
    /**
     * Count logs by type since date
     */
    async countLogsByType(type, since) {
        return await this.auditRepository.count({
            where: {
                action: type,
                createdAt: (0, typeorm_1.MoreThan)(since),
            },
        });
    }
    /**
     * Get audit log statistics
     */
    async getAuditStats() {
        const totalLogs = await this.auditRepository.count();
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const logsToday = await this.auditRepository.count({
            where: { createdAt: (0, typeorm_1.MoreThan)(today) },
        });
        const uniqueUsersResult = await this.auditRepository
            .createQueryBuilder('audit')
            .select('COUNT(DISTINCT audit.user_id)', 'count')
            .where('audit.user_id IS NOT NULL')
            .getRawOne();
        const uniqueUsers = parseInt(uniqueUsersResult.count) || 0;
        const securityEvents = await this.auditRepository.count({
            where: {
                action: (0, typeorm_1.In)([
                    AuditLog_1.AuditAction.SECURITY_ALERT,
                    AuditLog_1.AuditAction.SUSPICIOUS_ACTIVITY,
                    AuditLog_1.AuditAction.FAILED_LOGIN,
                ]),
            },
        });
        const avgLogsPerUser = uniqueUsers > 0 ? totalLogs / uniqueUsers : 0;
        // Top actions
        const topActionsResult = await this.auditRepository
            .createQueryBuilder('audit')
            .select('audit.action', 'action')
            .addSelect('COUNT(*)', 'count')
            .groupBy('audit.action')
            .orderBy('COUNT(*)', 'DESC')
            .limit(5)
            .getRawMany();
        const topActions = topActionsResult.map(row => ({
            action: row.action,
            count: parseInt(row.count),
        }));
        return {
            totalLogs,
            logsToday,
            uniqueUsers,
            securityEvents,
            avgLogsPerUser: Math.round(avgLogsPerUser * 100) / 100,
            topActions,
        };
    }
    // ========== Security monitoring helpers ==========
    /**
     * Detect brute force attacks
     */
    async detectBruteForceAttacks(timeWindowMinutes = 15) {
        const since = new Date();
        since.setMinutes(since.getMinutes() - timeWindowMinutes);
        const result = await this.auditRepository
            .createQueryBuilder('audit')
            .select('audit.ip_address', 'ipAddress')
            .addSelect('COUNT(*)', 'attempts')
            .addSelect('MAX(audit.created_at)', 'lastAttempt')
            .where('audit.action = :action', { action: AuditLog_1.AuditAction.FAILED_LOGIN })
            .andWhere('audit.created_at >= :since', { since })
            .andWhere('audit.ip_address IS NOT NULL')
            .groupBy('audit.ip_address')
            .having('COUNT(*) >= 5') // 5 or more failed attempts
            .orderBy('COUNT(*)', 'DESC')
            .getRawMany();
        return result.map(row => ({
            ipAddress: row.ipAddress,
            attempts: parseInt(row.attempts),
            lastAttempt: new Date(row.lastAttempt),
        }));
    }
    /**
     * Detect unusual access patterns
     */
    async detectUnusualAccessPatterns(userId, hours = 24) {
        const since = new Date();
        since.setHours(since.getHours() - hours);
        const userLogs = await this.findByUser(userId, {
            dateRange: { start: since, end: new Date() },
        });
        // Get user's typical IPs (last 30 days)
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const historicalLogs = await this.findByUser(userId, {
            dateRange: { start: thirtyDaysAgo, end: since },
        });
        const typicalIPs = new Set(historicalLogs.filter(log => log.ipAddress).map(log => log.ipAddress));
        const recentIPs = new Set(userLogs.filter(log => log.ipAddress).map(log => log.ipAddress));
        const unusualIPs = Array.from(recentIPs).filter(ip => !typicalIPs.has(ip));
        // Check for rapid location changes (simplified)
        const rapidLocationChanges = recentIPs.size > 3;
        // Check for off-hours access (weekends or outside 9-17)
        const offHoursAccess = userLogs.filter(log => {
            const hour = log.createdAt.getHours();
            const day = log.createdAt.getDay();
            return day === 0 || day === 6 || hour < 9 || hour > 17;
        }).length;
        return {
            unusualIPs,
            rapidLocationChanges,
            offHoursAccess,
        };
    }
    // ========== Private helper methods ==========
    /**
     * Apply common query options
     */
    applyQueryOptions(query, options) {
        if (options?.dateRange) {
            query.andWhere('audit.created_at BETWEEN :start AND :end', {
                start: options.dateRange.start,
                end: options.dateRange.end,
            });
        }
        if (options?.sortBy) {
            query.orderBy(`audit.${options.sortBy}`, options.sortOrder || 'DESC');
        }
        else {
            query.orderBy('audit.created_at', 'DESC');
        }
        if (options?.limit) {
            query.limit(options.limit);
        }
        if (options?.offset) {
            query.offset(options.offset);
        }
    }
    /**
     * Create security alert for suspicious activity
     */
    async createSecurityAlert(userId, alertType, details, severity = 'medium') {
        return await this.logSecurityEvent({
            userId,
            action: AuditLog_1.AuditAction.SECURITY_ALERT,
            resource: 'security',
            details,
            severity,
            alertType,
        });
    }
}
exports.AuditRepository = AuditRepository;
//# sourceMappingURL=audit.repository.js.map