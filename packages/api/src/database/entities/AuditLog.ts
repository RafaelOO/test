import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from './User';

export enum AuditAction {
  // Authentication actions
  LOGIN = 'login',
  LOGOUT = 'logout',
  TOKEN_REFRESH = 'token_refresh',
  TOKEN_REVOKE = 'token_revoke',
  
  // User management actions
  USER_CREATED = 'user_created',
  USER_UPDATED = 'user_updated',
  USER_DELETED = 'user_deleted',
  PROFILE_UPDATED = 'profile_updated',
  ROLE_CHANGED = 'role_changed',
  PLAN_CHANGED = 'plan_changed',
  
  // Stamp actions
  STAMP_CREATED = 'stamp_created',
  STAMP_VIEWED = 'stamp_viewed',
  STAMP_UPDATED = 'stamp_updated',
  STAMP_DELETED = 'stamp_deleted',
  STAMP_BATCH_CREATED = 'stamp_batch_created',
  
  // Wallet actions
  WALLET_CONNECTED = 'wallet_connected',
  WALLET_DISCONNECTED = 'wallet_disconnected',
  TRANSACTION_SIGNED = 'transaction_signed',
  TRANSACTION_BROADCAST = 'transaction_broadcast',
  
  // API actions
  API_KEY_CREATED = 'api_key_created',
  API_KEY_REVOKED = 'api_key_revoked',
  API_CALL = 'api_call',
  
  // Security actions
  SUSPICIOUS_ACTIVITY = 'suspicious_activity',
  RATE_LIMIT_EXCEEDED = 'rate_limit_exceeded',
  FAILED_LOGIN = 'failed_login',
  SECURITY_ALERT = 'security_alert',
  
  // System actions
  SYSTEM_ERROR = 'system_error',
  DATA_EXPORT = 'data_export',
  ACCOUNT_DELETED = 'account_deleted',
}

/**
 * AuditLog entity for the Universal Stamps Protocol
 * Immutable audit trail for compliance and security monitoring
 * Schema based on Requirements 4.2.3
 */
@Entity('audit_log')
@Index('idx_user_action', ['userId', 'action'])
@Index('idx_created_at', ['createdAt'])
@Index('idx_resource', ['resource'])
@Index('idx_action', ['action'])
@Index('idx_ip_address', ['ipAddress'])
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /**
   * Reference to the user who performed the action
   * Can be null for system-generated events
   */
  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId?: string;

  /**
   * The action that was performed
   * Uses enum for consistency
   */
  @Column({
    type: 'enum',
    enum: AuditAction,
  })
  action!: AuditAction;

  /**
   * The type of resource affected
   * e.g., 'user', 'stamp', 'session', 'wallet'
   */
  @Column({ type: 'varchar', length: 255, nullable: true })
  resource?: string;

  /**
   * The ID of the specific resource affected
   * e.g., user ID, stamp ID, session ID
   */
  @Column({ name: 'resource_id', type: 'varchar', length: 255, nullable: true })
  resourceId?: string;

  /**
   * Additional details about the action
   * Structured data stored as JSON
   */
  @Column({ type: 'jsonb', nullable: true })
  details?: Record<string, any>;

  /**
   * IP address where the action originated
   * Used for security analysis
   */
  @Column({ name: 'ip_address', type: 'inet', nullable: true })
  ipAddress?: string;

  /**
   * User agent string from the request
   * Used for device/browser tracking
   */
  @Column({ name: 'user_agent', type: 'text', nullable: true })
  userAgent?: string;

  /**
   * When the action occurred
   * Immutable timestamp for audit trail
   */
  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  /**
   * Additional metadata about the action
   * Can include request headers, session info, etc.
   */
  @Column({ type: 'jsonb', nullable: true })
  metadata?: Record<string, any>;

  // Relationships
  @ManyToOne(() => User, (user) => user.auditLogs, {
    onDelete: 'SET NULL', // Preserve audit logs even if user is deleted
  })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  // Helper methods

  /**
   * Check if this is a security-related event
   */
  isSecurityEvent(): boolean {
    const securityActions = [
      AuditAction.FAILED_LOGIN,
      AuditAction.SUSPICIOUS_ACTIVITY,
      AuditAction.RATE_LIMIT_EXCEEDED,
      AuditAction.SECURITY_ALERT,
      AuditAction.TOKEN_REVOKE,
    ];
    return securityActions.includes(this.action);
  }

  /**
   * Check if this is an authentication event
   */
  isAuthEvent(): boolean {
    const authActions = [
      AuditAction.LOGIN,
      AuditAction.LOGOUT,
      AuditAction.TOKEN_REFRESH,
      AuditAction.TOKEN_REVOKE,
      AuditAction.FAILED_LOGIN,
    ];
    return authActions.includes(this.action);
  }

  /**
   * Get a human-readable description of the action
   */
  getDescription(): string {
    const descriptions: Record<AuditAction, string> = {
      [AuditAction.LOGIN]: 'User logged in',
      [AuditAction.LOGOUT]: 'User logged out',
      [AuditAction.TOKEN_REFRESH]: 'Access token refreshed',
      [AuditAction.TOKEN_REVOKE]: 'Token revoked',
      [AuditAction.USER_CREATED]: 'User account created',
      [AuditAction.USER_UPDATED]: 'User profile updated',
      [AuditAction.USER_DELETED]: 'User account deleted',
      [AuditAction.PROFILE_UPDATED]: 'User profile information updated',
      [AuditAction.ROLE_CHANGED]: 'User role changed',
      [AuditAction.PLAN_CHANGED]: 'User subscription plan changed',
      [AuditAction.STAMP_CREATED]: 'Stamp created',
      [AuditAction.STAMP_VIEWED]: 'Stamp viewed',
      [AuditAction.STAMP_UPDATED]: 'Stamp updated',
      [AuditAction.STAMP_DELETED]: 'Stamp deleted',
      [AuditAction.STAMP_BATCH_CREATED]: 'Batch of stamps created',
      [AuditAction.WALLET_CONNECTED]: 'Wallet connected',
      [AuditAction.WALLET_DISCONNECTED]: 'Wallet disconnected',
      [AuditAction.TRANSACTION_SIGNED]: 'Transaction signed',
      [AuditAction.TRANSACTION_BROADCAST]: 'Transaction broadcast',
      [AuditAction.API_KEY_CREATED]: 'API key created',
      [AuditAction.API_KEY_REVOKED]: 'API key revoked',
      [AuditAction.API_CALL]: 'API endpoint called',
      [AuditAction.SUSPICIOUS_ACTIVITY]: 'Suspicious activity detected',
      [AuditAction.RATE_LIMIT_EXCEEDED]: 'Rate limit exceeded',
      [AuditAction.FAILED_LOGIN]: 'Login attempt failed',
      [AuditAction.SECURITY_ALERT]: 'Security alert triggered',
      [AuditAction.SYSTEM_ERROR]: 'System error occurred',
      [AuditAction.DATA_EXPORT]: 'User data exported',
      [AuditAction.ACCOUNT_DELETED]: 'Account permanently deleted',
    };

    return descriptions[this.action] || 'Unknown action';
  }

  /**
   * Create audit log entry from request context
   */
  static createFromRequest(
    action: AuditAction,
    req: any,
    userId?: string,
    resource?: string,
    resourceId?: string,
    details?: Record<string, any>
  ): Partial<AuditLog> {
    return {
      action,
      userId,
      resource,
      resourceId,
      details,
      ipAddress: req.ip || req.connection?.remoteAddress,
      userAgent: req.headers['user-agent'],
      metadata: {
        method: req.method,
        url: req.url,
        headers: {
          origin: req.headers.origin,
          referer: req.headers.referer,
          acceptLanguage: req.headers['accept-language'],
        },
        timestamp: new Date().toISOString(),
      },
    };
  }

  /**
   * Create security alert entry
   */
  static createSecurityAlert(
    userId: string | undefined,
    alertType: string,
    details: Record<string, any>,
    ipAddress?: string,
    userAgent?: string
  ): Partial<AuditLog> {
    return {
      action: AuditAction.SECURITY_ALERT,
      userId,
      resource: 'security',
      details: {
        alertType,
        ...details,
        severity: details.severity || 'medium',
        timestamp: new Date().toISOString(),
      },
      ipAddress,
      userAgent,
    };
  }

  /**
   * Create system error entry
   */
  static createSystemError(
    error: Error,
    context: Record<string, any> = {},
    userId?: string
  ): Partial<AuditLog> {
    return {
      action: AuditAction.SYSTEM_ERROR,
      userId,
      resource: 'system',
      details: {
        error: {
          name: error.name,
          message: error.message,
          stack: error.stack,
        },
        context,
        timestamp: new Date().toISOString(),
      },
    };
  }

  /**
   * Validate audit log data before saving
   */
  validate(): void {
    if (!this.action) {
      throw new Error('Action is required');
    }
    if (this.resource && this.resource.length > 255) {
      throw new Error('Resource name too long');
    }
    if (this.resourceId && this.resourceId.length > 255) {
      throw new Error('Resource ID too long');
    }
  }
}