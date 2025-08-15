import { Repository, EntityManager, Between, MoreThan, In, Not, IsNull } from 'typeorm';
import { AuditLog, AuditAction } from '../database/entities/AuditLog';
import { User } from '../database/entities/User';

// DTOs for type safety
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
  eventsByHour: Array<{ hour: number; count: number }>;
  topUsers: Array<{ userId: string; count: number; userEmail?: string }>;
  securityEventsByType: Record<string, number>;
  failedLoginsByIP: Array<{ ipAddress: string; count: number }>;
  suspiciousActivities: number;
}

/**
 * Audit Log Repository for authentication system
 * Handles all database operations related to audit logging and security monitoring
 */
export class AuditRepository {
  constructor(
    private auditRepository: Repository<AuditLog>,
    private entityManager: EntityManager
  ) {}

  // ========== Create audit logs ==========

  /**
   * Log authentication event
   */
  async logAuthEvent(data: AuthEventDto): Promise<AuditLog> {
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
  async logSecurityEvent(data: SecurityEventDto): Promise<AuditLog> {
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
  async logAccessEvent(data: AccessEventDto): Promise<AuditLog> {
    const auditLog = this.auditRepository.create({
      userId: data.userId,
      action: AuditAction.API_CALL,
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
  async logBatchEvents(events: AuthEventDto[]): Promise<AuditLog[]> {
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
  async findByUser(userId: string, options?: QueryOptions): Promise<AuditLog[]> {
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
    } else {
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
  async findByAction(action: AuditAction, options?: QueryOptions): Promise<AuditLog[]> {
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
  async findByDateRange(start: Date, end: Date, options?: QueryOptions): Promise<AuditLog[]> {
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
  async findSuspiciousActivity(userId?: string): Promise<AuditLog[]> {
    const query = this.auditRepository.createQueryBuilder('audit');
    
    query.where('audit.action IN (:...suspiciousActions)', {
      suspiciousActions: [
        AuditAction.SUSPICIOUS_ACTIVITY,
        AuditAction.FAILED_LOGIN,
        AuditAction.RATE_LIMIT_EXCEEDED,
        AuditAction.SECURITY_ALERT,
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
  async getLoginAttempts(userId: string, since: Date): Promise<number> {
    return await this.auditRepository.count({
      where: {
        userId,
        action: In([AuditAction.LOGIN, AuditAction.FAILED_LOGIN]),
        createdAt: MoreThan(since),
      },
    });
  }

  /**
   * Get failed login attempts
   */
  async getFailedLoginAttempts(since: Date): Promise<AuditLog[]> {
    return await this.auditRepository.find({
      where: {
        action: AuditAction.FAILED_LOGIN,
        createdAt: MoreThan(since),
      },
      order: { createdAt: 'DESC' },
      relations: ['user'],
    });
  }

  /**
   * Get security events by type
   */
  async getSecurityEvents(type: string, since: Date): Promise<AuditLog[]> {
    return await this.auditRepository
      .createQueryBuilder('audit')
      .where('audit.action = :action', { action: AuditAction.SECURITY_ALERT })
      .andWhere('audit.created_at >= :since', { since })
      .andWhere("audit.details->>'alertType' = :type", { type })
      .orderBy('audit.created_at', 'DESC')
      .leftJoinAndSelect('audit.user', 'user')
      .getMany();
  }

  /**
   * Get comprehensive audit analytics
   */
  async getAuditAnalytics(days = 30): Promise<AuditAnalytics> {
    const since = new Date();
    since.setDate(since.getDate() - days);

    const events = await this.auditRepository.find({
      where: {
        createdAt: MoreThan(since),
      },
      relations: ['user'],
    });

    // Total events
    const totalEvents = events.length;

    // Events by action
    const eventsByAction: Record<string, number> = {};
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
    const userCounts = new Map<string, { count: number; userEmail?: string }>();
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
    const securityEventsByType: Record<string, number> = {};
    const securityEvents = events.filter(e => e.isSecurityEvent());
    securityEvents.forEach(event => {
      const alertType = event.details?.alertType || 'unknown';
      securityEventsByType[alertType] = (securityEventsByType[alertType] || 0) + 1;
    });

    // Failed logins by IP
    const failedLoginsByIP = new Map<string, number>();
    const failedLogins = events.filter(e => e.action === AuditAction.FAILED_LOGIN);
    failedLogins.forEach(event => {
      if (event.ipAddress) {
        failedLoginsByIP.set(
          event.ipAddress,
          (failedLoginsByIP.get(event.ipAddress) || 0) + 1
        );
      }
    });

    const failedLoginsByIPArray = Array.from(failedLoginsByIP.entries())
      .map(([ipAddress, count]) => ({ ipAddress, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Suspicious activities count
    const suspiciousActivities = events.filter(e => 
      e.action === AuditAction.SUSPICIOUS_ACTIVITY
    ).length;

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
  async exportUserAuditLogs(userId: string): Promise<AuditLog[]> {
    return await this.auditRepository.find({
      where: { userId },
      order: { createdAt: 'ASC' },
      relations: ['user'],
    });
  }

  /**
   * Anonymize old audit logs (GDPR compliance)
   */
  async anonymizeOldLogs(beforeDate: Date): Promise<number> {
    const result = await this.auditRepository
      .createQueryBuilder()
      .update(AuditLog)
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
  async deleteOldLogs(beforeDate: Date): Promise<number> {
    const result = await this.auditRepository.delete({
      createdAt: MoreThan(beforeDate),
    });
    return result.affected || 0;
  }

  // ========== Performance ==========

  /**
   * Get recent logs with limit
   */
  async getRecentLogs(limit: number = 100): Promise<AuditLog[]> {
    return await this.auditRepository.find({
      order: { createdAt: 'DESC' },
      take: limit,
      relations: ['user'],
    });
  }

  /**
   * Count logs by type since date
   */
  async countLogsByType(type: string, since: Date): Promise<number> {
    return await this.auditRepository.count({
      where: {
        action: type as AuditAction,
        createdAt: MoreThan(since),
      },
    });
  }

  /**
   * Get audit log statistics
   */
  async getAuditStats(): Promise<{
    totalLogs: number;
    logsToday: number;
    uniqueUsers: number;
    securityEvents: number;
    avgLogsPerUser: number;
    topActions: Array<{ action: string; count: number }>;
  }> {
    const totalLogs = await this.auditRepository.count();

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const logsToday = await this.auditRepository.count({
      where: { createdAt: MoreThan(today) },
    });

    const uniqueUsersResult = await this.auditRepository
      .createQueryBuilder('audit')
      .select('COUNT(DISTINCT audit.user_id)', 'count')
      .where('audit.user_id IS NOT NULL')
      .getRawOne();
    const uniqueUsers = parseInt(uniqueUsersResult.count) || 0;

    const securityEvents = await this.auditRepository.count({
      where: {
        action: In([
          AuditAction.SECURITY_ALERT,
          AuditAction.SUSPICIOUS_ACTIVITY,
          AuditAction.FAILED_LOGIN,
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
  async detectBruteForceAttacks(timeWindowMinutes = 15): Promise<Array<{
    ipAddress: string;
    attempts: number;
    lastAttempt: Date;
  }>> {
    const since = new Date();
    since.setMinutes(since.getMinutes() - timeWindowMinutes);

    const result = await this.auditRepository
      .createQueryBuilder('audit')
      .select('audit.ip_address', 'ipAddress')
      .addSelect('COUNT(*)', 'attempts')
      .addSelect('MAX(audit.created_at)', 'lastAttempt')
      .where('audit.action = :action', { action: AuditAction.FAILED_LOGIN })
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
  async detectUnusualAccessPatterns(userId: string, hours = 24): Promise<{
    unusualIPs: string[];
    rapidLocationChanges: boolean;
    offHoursAccess: number;
  }> {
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

    const typicalIPs = new Set(
      historicalLogs.filter(log => log.ipAddress).map(log => log.ipAddress!)
    );

    const recentIPs = new Set(
      userLogs.filter(log => log.ipAddress).map(log => log.ipAddress!)
    );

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
  private applyQueryOptions(query: any, options?: QueryOptions): void {
    if (options?.dateRange) {
      query.andWhere('audit.created_at BETWEEN :start AND :end', {
        start: options.dateRange.start,
        end: options.dateRange.end,
      });
    }

    if (options?.sortBy) {
      query.orderBy(`audit.${options.sortBy}`, options.sortOrder || 'DESC');
    } else {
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
  async createSecurityAlert(
    userId: string | undefined,
    alertType: string,
    details: Record<string, any>,
    severity: 'low' | 'medium' | 'high' | 'critical' = 'medium'
  ): Promise<AuditLog> {
    return await this.logSecurityEvent({
      userId,
      action: AuditAction.SECURITY_ALERT,
      resource: 'security',
      details,
      severity,
      alertType,
    });
  }
}