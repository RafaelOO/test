import { Repository, EntityManager } from 'typeorm';
import { AuditLog, AuditAction } from '../database/entities/AuditLog';
export interface AuthEventDto {
    userId?: string;
    action: AuditAction;
    resource?: string;
    resourceId?: string;
    details?: Record<string, any>;
    ipAddress?: string;
    userAgent?: string;
    metadata?: Record<string, any>;
}
export interface SecurityEventDto extends AuthEventDto {
    severity: 'low' | 'medium' | 'high' | 'critical';
    alertType: string;
    riskScore?: number;
}
export interface AccessEventDto extends AuthEventDto {
    method: string;
    endpoint: string;
    statusCode: number;
    responseTime: number;
}
export interface QueryOptions {
    limit?: number;
    offset?: number;
    sortBy?: 'createdAt' | 'action' | 'userId';
    sortOrder?: 'ASC' | 'DESC';
    includeUser?: boolean;
    dateRange?: {
        start: Date;
        end: Date;
    };
}
export interface AuditAnalytics {
    totalEvents: number;
    eventsByAction: Record<string, number>;
    eventsByHour: Array<{
        hour: number;
        count: number;
    }>;
    topUsers: Array<{
        userId: string;
        count: number;
        userEmail?: string;
    }>;
    securityEventsByType: Record<string, number>;
    failedLoginsByIP: Array<{
        ipAddress: string;
        count: number;
    }>;
    suspiciousActivities: number;
}
/**
 * Audit Log Repository for authentication system
 * Handles all database operations related to audit logging and security monitoring
 */
export declare class AuditRepository {
    private auditRepository;
    private entityManager;
    constructor(auditRepository: Repository<AuditLog>, entityManager: EntityManager);
    /**
     * Log authentication event
     */
    logAuthEvent(data: AuthEventDto): Promise<AuditLog>;
    /**
     * Log security event with enhanced details
     */
    logSecurityEvent(data: SecurityEventDto): Promise<AuditLog>;
    /**
     * Log API access event
     */
    logAccessEvent(data: AccessEventDto): Promise<AuditLog>;
    /**
     * Batch create audit logs for performance
     */
    logBatchEvents(events: AuthEventDto[]): Promise<AuditLog[]>;
    /**
     * Find audit logs by user
     */
    findByUser(userId: string, options?: QueryOptions): Promise<AuditLog[]>;
    /**
     * Find audit logs by action type
     */
    findByAction(action: AuditAction, options?: QueryOptions): Promise<AuditLog[]>;
    /**
     * Find audit logs by date range
     */
    findByDateRange(start: Date, end: Date, options?: QueryOptions): Promise<AuditLog[]>;
    /**
     * Find suspicious activities
     */
    findSuspiciousActivity(userId?: string): Promise<AuditLog[]>;
    /**
     * Get login attempts for user
     */
    getLoginAttempts(userId: string, since: Date): Promise<number>;
    /**
     * Get failed login attempts
     */
    getFailedLoginAttempts(since: Date): Promise<AuditLog[]>;
    /**
     * Get security events by type
     */
    getSecurityEvents(type: string, since: Date): Promise<AuditLog[]>;
    /**
     * Get comprehensive audit analytics
     */
    getAuditAnalytics(days?: number): Promise<AuditAnalytics>;
    /**
     * Export all audit logs for a user
     */
    exportUserAuditLogs(userId: string): Promise<AuditLog[]>;
    /**
     * Anonymize old audit logs (GDPR compliance)
     */
    anonymizeOldLogs(beforeDate: Date): Promise<number>;
    /**
     * Delete old audit logs beyond retention period
     */
    deleteOldLogs(beforeDate: Date): Promise<number>;
    /**
     * Get recent logs with limit
     */
    getRecentLogs(limit?: number): Promise<AuditLog[]>;
    /**
     * Count logs by type since date
     */
    countLogsByType(type: string, since: Date): Promise<number>;
    /**
     * Get audit log statistics
     */
    getAuditStats(): Promise<{
        totalLogs: number;
        logsToday: number;
        uniqueUsers: number;
        securityEvents: number;
        avgLogsPerUser: number;
        topActions: Array<{
            action: string;
            count: number;
        }>;
    }>;
    /**
     * Detect brute force attacks
     */
    detectBruteForceAttacks(timeWindowMinutes?: number): Promise<Array<{
        ipAddress: string;
        attempts: number;
        lastAttempt: Date;
    }>>;
    /**
     * Detect unusual access patterns
     */
    detectUnusualAccessPatterns(userId: string, hours?: number): Promise<{
        unusualIPs: string[];
        rapidLocationChanges: boolean;
        offHoursAccess: number;
    }>;
    /**
     * Apply common query options
     */
    private applyQueryOptions;
    /**
     * Create security alert for suspicious activity
     */
    createSecurityAlert(userId: string | undefined, alertType: string, details: Record<string, any>, severity?: 'low' | 'medium' | 'high' | 'critical'): Promise<AuditLog>;
}
//# sourceMappingURL=audit.repository.d.ts.map