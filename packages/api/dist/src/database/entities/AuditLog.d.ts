import { User } from './User';
export declare enum AuditAction {
    LOGIN = "login",
    LOGOUT = "logout",
    TOKEN_REFRESH = "token_refresh",
    TOKEN_REVOKE = "token_revoke",
    USER_CREATED = "user_created",
    USER_UPDATED = "user_updated",
    USER_DELETED = "user_deleted",
    PROFILE_UPDATED = "profile_updated",
    ROLE_CHANGED = "role_changed",
    PLAN_CHANGED = "plan_changed",
    STAMP_CREATED = "stamp_created",
    STAMP_VIEWED = "stamp_viewed",
    STAMP_UPDATED = "stamp_updated",
    STAMP_DELETED = "stamp_deleted",
    STAMP_BATCH_CREATED = "stamp_batch_created",
    WALLET_CONNECTED = "wallet_connected",
    WALLET_DISCONNECTED = "wallet_disconnected",
    TRANSACTION_SIGNED = "transaction_signed",
    TRANSACTION_BROADCAST = "transaction_broadcast",
    API_KEY_CREATED = "api_key_created",
    API_KEY_REVOKED = "api_key_revoked",
    API_CALL = "api_call",
    SUSPICIOUS_ACTIVITY = "suspicious_activity",
    RATE_LIMIT_EXCEEDED = "rate_limit_exceeded",
    FAILED_LOGIN = "failed_login",
    SECURITY_ALERT = "security_alert",
    SYSTEM_ERROR = "system_error",
    DATA_EXPORT = "data_export",
    ACCOUNT_DELETED = "account_deleted"
}
/**
 * AuditLog entity for the Universal Stamps Protocol
 * Immutable audit trail for compliance and security monitoring
 * Schema based on Requirements 4.2.3
 */
export declare class AuditLog {
    id: string;
    /**
     * Reference to the user who performed the action
     * Can be null for system-generated events
     */
    userId?: string;
    /**
     * The action that was performed
     * Uses enum for consistency
     */
    action: AuditAction;
    /**
     * The type of resource affected
     * e.g., 'user', 'stamp', 'session', 'wallet'
     */
    resource?: string;
    /**
     * The ID of the specific resource affected
     * e.g., user ID, stamp ID, session ID
     */
    resourceId?: string;
    /**
     * Additional details about the action
     * Structured data stored as JSON
     */
    details?: Record<string, any>;
    /**
     * IP address where the action originated
     * Used for security analysis
     */
    ipAddress?: string;
    /**
     * User agent string from the request
     * Used for device/browser tracking
     */
    userAgent?: string;
    /**
     * When the action occurred
     * Immutable timestamp for audit trail
     */
    createdAt: Date;
    /**
     * Additional metadata about the action
     * Can include request headers, session info, etc.
     */
    metadata?: Record<string, any>;
    user?: User;
    /**
     * Check if this is a security-related event
     */
    isSecurityEvent(): boolean;
    /**
     * Check if this is an authentication event
     */
    isAuthEvent(): boolean;
    /**
     * Get a human-readable description of the action
     */
    getDescription(): string;
    /**
     * Create audit log entry from request context
     */
    static createFromRequest(action: AuditAction, req: any, userId?: string, resource?: string, resourceId?: string, details?: Record<string, any>): Partial<AuditLog>;
    /**
     * Create security alert entry
     */
    static createSecurityAlert(userId: string | undefined, alertType: string, details: Record<string, any>, ipAddress?: string, userAgent?: string): Partial<AuditLog>;
    /**
     * Create system error entry
     */
    static createSystemError(error: Error, context?: Record<string, any>, userId?: string): Partial<AuditLog>;
    /**
     * Validate audit log data before saving
     */
    validate(): void;
}
//# sourceMappingURL=AuditLog.d.ts.map