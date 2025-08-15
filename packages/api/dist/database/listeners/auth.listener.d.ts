import { EntitySubscriberInterface, InsertEvent, UpdateEvent, RemoveEvent } from 'typeorm';
import { User } from '../entities/User';
import { UserSession } from '../entities/UserSession';
import { AuditLog } from '../entities/AuditLog';
/**
 * Authentication Event Listener
 * Handles automated actions on database events for auth-related entities
 */
export declare class AuthEventListener implements EntitySubscriberInterface<any> {
    /**
     * Indicates that this subscriber only listens to specific entities
     */
    listenTo(): Function | string;
    /**
     * After user insertion - welcome actions
     */
    afterUserInsert(event: InsertEvent<User>): Promise<void>;
    /**
     * After user update - profile change tracking
     */
    afterUserUpdate(event: UpdateEvent<User>): Promise<void>;
    /**
     * Before user removal - data preservation
     */
    beforeUserRemove(event: RemoveEvent<User>): Promise<void>;
    /**
     * After session creation - security monitoring
     */
    afterSessionInsert(event: InsertEvent<UserSession>): Promise<void>;
    /**
     * After session update - activity tracking
     */
    afterSessionUpdate(event: UpdateEvent<UserSession>): Promise<void>;
    /**
     * After audit log creation - security alerts
     */
    afterAuditLogInsert(event: InsertEvent<AuditLog>): Promise<void>;
    /**
     * Create audit log entry
     */
    private createAuditLog;
    /**
     * Initialize user settings
     */
    private initializeUserSettings;
    /**
     * Schedule welcome email
     */
    private scheduleWelcomeEmail;
    /**
     * Track user registration for analytics
     */
    private trackUserRegistration;
    /**
     * Handle role change events
     */
    private handleRoleChange;
    /**
     * Handle plan change events
     */
    private handlePlanChange;
    /**
     * Sync user with external systems
     */
    private syncUserWithExternalSystems;
    /**
     * Handle last login update
     */
    private handleLastLoginUpdate;
    /**
     * Archive user data before deletion
     */
    private archiveUserData;
    /**
     * Clean up user-related data
     */
    private cleanupUserRelatedData;
    /**
     * Notify external systems of user deletion
     */
    private notifyExternalSystemsOfDeletion;
    /**
     * Check session security
     */
    private checkSessionSecurity;
    /**
     * Update wallet last used timestamp
     */
    private updateWalletLastUsed;
    /**
     * Generate device fingerprint
     */
    private generateDeviceFingerprint;
    /**
     * Handle security events
     */
    private handleSecurityEvent;
    /**
     * Check for brute force attacks
     */
    private checkForBruteForceAttack;
    /**
     * Handle rate limit violations
     */
    private handleRateLimitViolation;
    /**
     * Log system errors
     */
    private logSystemError;
}
//# sourceMappingURL=auth.listener.d.ts.map