import {
  AfterInsert,
  AfterUpdate,
  BeforeRemove,
  EventSubscriber,
  EntitySubscriberInterface,
  InsertEvent,
  UpdateEvent,
  RemoveEvent,
} from 'typeorm';
import { User } from '../entities/User';
import { UserSession } from '../entities/UserSession';
import { AuditLog, AuditAction } from '../entities/AuditLog';
import { WalletAuth, WalletAuthSession } from '../entities/WalletAuth';

/**
 * Authentication Event Listener
 * Handles automated actions on database events for auth-related entities
 */
@EventSubscriber()
export class AuthEventListener implements EntitySubscriberInterface<any> {
  
  /**
   * Indicates that this subscriber only listens to specific entities
   */
  listenTo(): Function | string {
    return User; // Return one entity or all
  }
  // ========== User Entity Events ==========

  /**
   * After user insertion - welcome actions
   */
  @AfterInsert()
  async afterUserInsert(event: InsertEvent<User>): Promise<void> {
    if (!(event.entity instanceof User)) return;

    const user = event.entity;
    
    try {
      // Log user creation in audit log
      await this.createAuditLog(event, {
        userId: user.id,
        action: AuditAction.USER_CREATED,
        resource: 'user',
        resourceId: user.id,
        details: {
          email: user.email,
          role: user.role,
          plan: user.plan,
          registrationMethod: 'cognito',
          timestamp: new Date().toISOString(),
        },
        metadata: {
          eventType: 'user_lifecycle',
          source: 'auth_listener',
          welcomeEmailScheduled: true,
        },
      });

      // Initialize user settings (placeholder - would integrate with settings service)
      await this.initializeUserSettings(event, user);

      // Schedule welcome email (placeholder - would integrate with email service)
      await this.scheduleWelcomeEmail(event, user);

      // Track registration for analytics
      await this.trackUserRegistration(event, user);

      console.log(`✅ User ${user.email} created successfully with automated setup`);

    } catch (error) {
      console.error('Failed to handle user creation:', error);
      // Don't fail the transaction, just log the error
      await this.logSystemError(event, error instanceof Error ? error : new Error(String(error)), 'user_creation_handler');
    }
  }

  /**
   * After user update - profile change tracking
   */
  @AfterUpdate()
  async afterUserUpdate(event: UpdateEvent<User>): Promise<void> {
    if (!(event.entity instanceof User)) return;

    const user = event.entity;
    const changedColumns = event.updatedColumns?.map(col => col.propertyName) || [];
    
    try {
      // Track significant profile changes
      const significantChanges = ['email', 'role', 'plan', 'name'];
      const hasSignificantChange = changedColumns.some(col => significantChanges.includes(col));

      if (hasSignificantChange) {
        const oldValues: Record<string, any> = {};
        const newValues: Record<string, any> = {};

        // Extract old and new values for changed columns
        changedColumns.forEach(column => {
          if (event.databaseEntity) {
            oldValues[column] = (event.databaseEntity as any)[column];
          }
          newValues[column] = (user as any)[column];
        });

        // Log profile update
        await this.createAuditLog(event, {
          userId: user.id,
          action: AuditAction.PROFILE_UPDATED,
          resource: 'user',
          resourceId: user.id,
          details: {
            changedFields: changedColumns,
            oldValues,
            newValues,
            timestamp: new Date().toISOString(),
          },
          metadata: {
            eventType: 'user_profile_change',
            source: 'auth_listener',
            requiresNotification: true,
          },
        });

        // Handle role changes
        if (changedColumns.includes('role')) {
          await this.handleRoleChange(event, user, oldValues.role, newValues.role);
        }

        // Handle plan changes
        if (changedColumns.includes('plan')) {
          await this.handlePlanChange(event, user, oldValues.plan, newValues.plan);
        }

        // Sync with external systems (placeholder)
        await this.syncUserWithExternalSystems(event, user, changedColumns);
      }

      // Update last login if applicable
      if (changedColumns.includes('lastLogin')) {
        await this.handleLastLoginUpdate(event, user);
      }

    } catch (error) {
      console.error('Failed to handle user update:', error);
      await this.logSystemError(event, error instanceof Error ? error : new Error(String(error)), 'user_update_handler');
    }
  }

  /**
   * Before user removal - data preservation
   */
  @BeforeRemove()
  async beforeUserRemove(event: RemoveEvent<User>): Promise<void> {
    if (!(event.entity instanceof User)) return;

    const user = event.entity;
    
    try {
      // Archive user data before deletion
      await this.archiveUserData(event, user);

      // Clean up related records that should be removed
      await this.cleanupUserRelatedData(event, user);

      // Log account deletion
      await this.createAuditLog(event, {
        userId: user.id,
        action: AuditAction.ACCOUNT_DELETED,
        resource: 'user',
        resourceId: user.id,
        details: {
          email: user.email,
          role: user.role,
          plan: user.plan,
          accountAge: user.createdAt ? Date.now() - user.createdAt.getTime() : 0,
          lastLogin: user.lastLogin,
          deletionReason: 'user_initiated', // Could be extracted from context
          timestamp: new Date().toISOString(),
        },
        metadata: {
          eventType: 'user_deletion',
          source: 'auth_listener',
          dataArchived: true,
        },
      });

      // Notify external systems
      await this.notifyExternalSystemsOfDeletion(event, user);

      console.log(`🗑️  User ${user.email} deletion prepared with data archival`);

    } catch (error) {
      console.error('Failed to handle user deletion:', error);
      const errorObj = error instanceof Error ? error : new Error(String(error));
      await this.logSystemError(event, errorObj, 'user_deletion_handler');
      // This might need to fail the transaction to prevent data loss
      throw new Error(`User deletion preparation failed: ${errorObj.message}`);
    }
  }

  // ========== Session Entity Events ==========

  /**
   * After session creation - security monitoring
   */
  @AfterInsert()
  async afterSessionInsert(event: InsertEvent<UserSession>): Promise<void> {
    if (!(event.entity instanceof UserSession)) return;

    const session = event.entity;
    
    try {
      // Update user's last login
      await event.manager.query(
        'UPDATE users SET last_login = $1 WHERE id = $2',
        [session.createdAt, session.userId]
      );

      // Log login event
      await this.createAuditLog(event, {
        userId: session.userId,
        action: AuditAction.LOGIN,
        resource: 'session',
        resourceId: session.id,
        details: {
          sessionId: session.id,
          ipAddress: session.ipAddress,
          userAgent: session.userAgent,
          browser: session.getBrowserName(),
          os: session.getOperatingSystem(),
          isMobile: session.isMobile(),
          timestamp: new Date().toISOString(),
        },
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
        metadata: {
          eventType: 'authentication',
          source: 'auth_listener',
          deviceFingerprint: this.generateDeviceFingerprint(session),
        },
      });

      // Check for concurrent sessions and security issues
      await this.checkSessionSecurity(event, session);

      // Update wallet last used if applicable
      if (session.metadata?.walletAuth) {
        await this.updateWalletLastUsed(event, session.userId);
      }

    } catch (error) {
      console.error('Failed to handle session creation:', error);
      await this.logSystemError(event, error instanceof Error ? error : new Error(String(error)), 'session_creation_handler');
    }
  }

  /**
   * After session update - activity tracking
   */
  @AfterUpdate()
  async afterSessionUpdate(event: UpdateEvent<UserSession>): Promise<void> {
    if (!(event.entity instanceof UserSession)) return;

    const session = event.entity;
    const changedColumns = event.updatedColumns?.map(col => col.propertyName) || [];
    
    try {
      // Track session refresh events
      if (changedColumns.includes('refreshTokenHash')) {
        await this.createAuditLog(event, {
          userId: session.userId,
          action: AuditAction.TOKEN_REFRESH,
          resource: 'session',
          resourceId: session.id,
          details: {
            sessionId: session.id,
            previousExpiry: event.databaseEntity?.expiresAt,
            newExpiry: session.expiresAt,
            timestamp: new Date().toISOString(),
          },
          ipAddress: session.ipAddress,
          userAgent: session.userAgent,
          metadata: {
            eventType: 'token_refresh',
            source: 'auth_listener',
          },
        });
      }

      // Track session invalidation
      if (changedColumns.includes('expiresAt') && session.isExpired()) {
        await this.createAuditLog(event, {
          userId: session.userId,
          action: AuditAction.LOGOUT,
          resource: 'session',
          resourceId: session.id,
          details: {
            sessionId: session.id,
            duration: session.getSessionDuration(),
            reason: 'manual_invalidation',
            timestamp: new Date().toISOString(),
          },
          ipAddress: session.ipAddress,
          userAgent: session.userAgent,
          metadata: {
            eventType: 'session_invalidation',
            source: 'auth_listener',
          },
        });
      }

    } catch (error) {
      console.error('Failed to handle session update:', error);
      await this.logSystemError(event, error instanceof Error ? error : new Error(String(error)), 'session_update_handler');
    }
  }

  // ========== Audit Log Events ==========

  /**
   * After audit log creation - security alerts
   */
  @AfterInsert()
  async afterAuditLogInsert(event: InsertEvent<AuditLog>): Promise<void> {
    if (!(event.entity instanceof AuditLog)) return;

    const auditLog = event.entity;
    
    try {
      // Check for security events that need immediate attention
      if (auditLog.isSecurityEvent()) {
        await this.handleSecurityEvent(event, auditLog);
      }

      // Check for suspicious patterns
      if (auditLog.action === AuditAction.FAILED_LOGIN) {
        await this.checkForBruteForceAttack(event, auditLog);
      }

      // Rate limiting violations
      if (auditLog.action === AuditAction.RATE_LIMIT_EXCEEDED) {
        await this.handleRateLimitViolation(event, auditLog);
      }

    } catch (error) {
      console.error('Failed to handle audit log creation:', error);
      // Don't fail audit log creation, just log the error
    }
  }

  // ========== Private Helper Methods ==========

  /**
   * Create audit log entry
   */
  private async createAuditLog(event: any, data: Partial<AuditLog>): Promise<void> {
    try {
      const auditLog = event.manager.create(AuditLog, data);
      await event.manager.save(AuditLog, auditLog);
    } catch (error) {
      console.error('Failed to create audit log:', error);
      // Don't fail the transaction
    }
  }

  /**
   * Initialize user settings
   */
  private async initializeUserSettings(event: any, user: User): Promise<void> {
    // Placeholder for user settings initialization
    // In a real implementation, this would:
    // - Create default user preferences
    // - Set up notification preferences
    // - Initialize feature flags
    console.log(`Initializing settings for user ${user.email}`);
  }

  /**
   * Schedule welcome email
   */
  private async scheduleWelcomeEmail(event: any, user: User): Promise<void> {
    // Placeholder for email service integration
    // In a real implementation, this would:
    // - Queue welcome email in email service
    // - Schedule onboarding email series
    // - Send verification email if needed
    console.log(`Scheduling welcome email for ${user.email}`);
  }

  /**
   * Track user registration for analytics
   */
  private async trackUserRegistration(event: any, user: User): Promise<void> {
    // Placeholder for analytics tracking
    // In a real implementation, this would:
    // - Send event to analytics service
    // - Update registration metrics
    // - Track conversion funnel
    console.log(`Tracking registration for ${user.email} with plan ${user.plan}`);
  }

  /**
   * Handle role change events
   */
  private async handleRoleChange(event: any, user: User, oldRole: string, newRole: string): Promise<void> {
    await this.createAuditLog(event, {
      userId: user.id,
      action: AuditAction.ROLE_CHANGED,
      resource: 'user',
      resourceId: user.id,
      details: {
        oldRole,
        newRole,
        changedBy: 'system', // Could extract from context
        timestamp: new Date().toISOString(),
      },
      metadata: {
        eventType: 'role_change',
        source: 'auth_listener',
        requiresPermissionSync: true,
      },
    });

    // Sync permissions with external systems
    console.log(`Role changed for ${user.email}: ${oldRole} -> ${newRole}`);
  }

  /**
   * Handle plan change events
   */
  private async handlePlanChange(event: any, user: User, oldPlan: string, newPlan: string): Promise<void> {
    await this.createAuditLog(event, {
      userId: user.id,
      action: AuditAction.PLAN_CHANGED,
      resource: 'user',
      resourceId: user.id,
      details: {
        oldPlan,
        newPlan,
        changedBy: 'system',
        timestamp: new Date().toISOString(),
      },
      metadata: {
        eventType: 'plan_change',
        source: 'auth_listener',
        requiresBillingSync: true,
      },
    });

    // Sync with billing system
    console.log(`Plan changed for ${user.email}: ${oldPlan} -> ${newPlan}`);
  }

  /**
   * Sync user with external systems
   */
  private async syncUserWithExternalSystems(event: any, user: User, changedColumns: string[]): Promise<void> {
    // Placeholder for external system sync
    // In a real implementation, this would:
    // - Update user in CRM
    // - Sync with analytics platforms
    // - Update customer support systems
    console.log(`Syncing user ${user.email} changes: ${changedColumns.join(', ')}`);
  }

  /**
   * Handle last login update
   */
  private async handleLastLoginUpdate(event: any, user: User): Promise<void> {
    // Could trigger additional actions like:
    // - Update user activity metrics
    // - Check for returning user campaigns
    // - Update user engagement scores
    console.log(`Updated last login for user ${user.email}`);
  }

  /**
   * Archive user data before deletion
   */
  private async archiveUserData(event: any, user: User): Promise<void> {
    // Placeholder for data archival
    // In a real implementation, this would:
    // - Export user data to archive storage
    // - Anonymize sensitive information
    // - Store for compliance period
    console.log(`Archiving data for user ${user.email}`);
    
    // Create archive record
    await event.manager.query(`
      INSERT INTO user_archive (original_user_id, email, archived_data, archived_at)
      VALUES ($1, $2, $3, $4)
    `, [
      user.id,
      user.email,
      JSON.stringify(user.toPublicJSON()),
      new Date()
    ]);
  }

  /**
   * Clean up user-related data
   */
  private async cleanupUserRelatedData(event: any, user: User): Promise<void> {
    // Clean up data that should be removed with user
    // Sessions will be cascade deleted
    // Audit logs should be preserved but anonymized
    
    await event.manager.query(
      'UPDATE audit_log SET user_id = NULL WHERE user_id = $1',
      [user.id]
    );
    
    console.log(`Cleaned up related data for user ${user.email}`);
  }

  /**
   * Notify external systems of user deletion
   */
  private async notifyExternalSystemsOfDeletion(event: any, user: User): Promise<void> {
    // Placeholder for external notifications
    // In a real implementation, this would:
    // - Notify CRM of account deletion
    // - Update analytics platforms
    // - Cancel external subscriptions
    console.log(`Notifying external systems of deletion for ${user.email}`);
  }

  /**
   * Check session security
   */
  private async checkSessionSecurity(event: any, session: UserSession): Promise<void> {
    // Check for concurrent sessions from different IPs
    const concurrentSessions = await event.manager.query(`
      SELECT COUNT(*) as count, COUNT(DISTINCT ip_address) as unique_ips
      FROM user_sessions 
      WHERE user_id = $1 AND expires_at > NOW()
    `, [session.userId]);

    const sessionCount = parseInt(concurrentSessions[0].count);
    const uniqueIPs = parseInt(concurrentSessions[0].unique_ips);

    // Alert for suspicious concurrent sessions
    if (sessionCount > 5 || uniqueIPs > 2) {
      await this.createAuditLog(event, {
        userId: session.userId,
        action: AuditAction.SUSPICIOUS_ACTIVITY,
        resource: 'session',
        details: {
          alertType: 'concurrent_sessions',
          sessionCount,
          uniqueIPs,
          currentIP: session.ipAddress,
          riskScore: Math.min(100, sessionCount * 20 + uniqueIPs * 30),
        },
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
        metadata: {
          eventType: 'security_alert',
          source: 'auth_listener',
          requiresReview: true,
        },
      });
    }
  }

  /**
   * Update wallet last used timestamp
   */
  private async updateWalletLastUsed(event: any, userId: string): Promise<void> {
    await event.manager.query(
      'UPDATE wallet_auth SET last_used = NOW() WHERE user_id = $1 AND is_active = true',
      [userId]
    );
  }

  /**
   * Generate device fingerprint
   */
  private generateDeviceFingerprint(session: UserSession): string {
    const components = [
      session.userAgent || '',
      session.ipAddress || '',
      session.getBrowserName(),
      session.getOperatingSystem(),
    ];
    
    return Buffer.from(components.join('|')).toString('base64').substring(0, 16);
  }

  /**
   * Handle security events
   */
  private async handleSecurityEvent(event: any, auditLog: AuditLog): Promise<void> {
    // Implement real-time security alerting
    // In a real implementation, this would:
    // - Send alerts to security team
    // - Trigger automated responses
    // - Update security dashboards
    
    console.log(`🚨 Security event detected: ${auditLog.action} for user ${auditLog.userId}`);
    
    // For high-severity events, could trigger additional actions
    if (auditLog.details?.severity === 'critical') {
      console.log('Critical security event - triggering immediate response protocols');
    }
  }

  /**
   * Check for brute force attacks
   */
  private async checkForBruteForceAttack(event: any, auditLog: AuditLog): Promise<void> {
    if (!auditLog.ipAddress) return;

    // Check failed login attempts from same IP in last 15 minutes
    const failedAttempts = await event.manager.query(`
      SELECT COUNT(*) as count 
      FROM audit_log 
      WHERE action = 'failed_login' 
      AND ip_address = $1 
      AND created_at >= NOW() - INTERVAL '15 minutes'
    `, [auditLog.ipAddress]);

    const attemptCount = parseInt(failedAttempts[0].count);

    if (attemptCount >= 5) {
      await this.createAuditLog(event, {
        userId: auditLog.userId,
        action: AuditAction.SECURITY_ALERT,
        resource: 'security',
        details: {
          alertType: 'brute_force_attack',
          ipAddress: auditLog.ipAddress,
          attemptCount,
          timeWindow: '15 minutes',
          severity: 'high',
          mitigationSuggested: 'ip_block',
        },
        ipAddress: auditLog.ipAddress,
        metadata: {
          eventType: 'security_alert',
          source: 'auth_listener',
          requiresImmediateAction: true,
        },
      });
    }
  }

  /**
   * Handle rate limit violations
   */
  private async handleRateLimitViolation(event: any, auditLog: AuditLog): Promise<void> {
    // Implement rate limit violation handling
    // Could trigger additional rate limiting or blocking
    console.log(`Rate limit violation detected for IP: ${auditLog.ipAddress}`);
  }

  /**
   * Log system errors
   */
  private async logSystemError(event: any, error: Error, context: string): Promise<void> {
    try {
      await this.createAuditLog(event, {
        action: AuditAction.SYSTEM_ERROR,
        resource: 'system',
        details: {
          context,
          error: {
            name: error.name,
            message: error.message,
            stack: error.stack,
          },
          timestamp: new Date().toISOString(),
        },
        metadata: {
          eventType: 'system_error',
          source: 'auth_listener',
          severity: 'medium',
        },
      });
    } catch (logError) {
      console.error('Failed to log system error:', logError);
    }
  }
}