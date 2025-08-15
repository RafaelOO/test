"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuditLog = exports.AuditAction = void 0;
const typeorm_1 = require("typeorm");
const User_1 = require("./User");
var AuditAction;
(function (AuditAction) {
    // Authentication actions
    AuditAction["LOGIN"] = "login";
    AuditAction["LOGOUT"] = "logout";
    AuditAction["TOKEN_REFRESH"] = "token_refresh";
    AuditAction["TOKEN_REVOKE"] = "token_revoke";
    // User management actions
    AuditAction["USER_CREATED"] = "user_created";
    AuditAction["USER_UPDATED"] = "user_updated";
    AuditAction["USER_DELETED"] = "user_deleted";
    AuditAction["PROFILE_UPDATED"] = "profile_updated";
    AuditAction["ROLE_CHANGED"] = "role_changed";
    AuditAction["PLAN_CHANGED"] = "plan_changed";
    // Stamp actions
    AuditAction["STAMP_CREATED"] = "stamp_created";
    AuditAction["STAMP_VIEWED"] = "stamp_viewed";
    AuditAction["STAMP_UPDATED"] = "stamp_updated";
    AuditAction["STAMP_DELETED"] = "stamp_deleted";
    AuditAction["STAMP_BATCH_CREATED"] = "stamp_batch_created";
    // Wallet actions
    AuditAction["WALLET_CONNECTED"] = "wallet_connected";
    AuditAction["WALLET_DISCONNECTED"] = "wallet_disconnected";
    AuditAction["TRANSACTION_SIGNED"] = "transaction_signed";
    AuditAction["TRANSACTION_BROADCAST"] = "transaction_broadcast";
    // API actions
    AuditAction["API_KEY_CREATED"] = "api_key_created";
    AuditAction["API_KEY_REVOKED"] = "api_key_revoked";
    AuditAction["API_CALL"] = "api_call";
    // Security actions
    AuditAction["SUSPICIOUS_ACTIVITY"] = "suspicious_activity";
    AuditAction["RATE_LIMIT_EXCEEDED"] = "rate_limit_exceeded";
    AuditAction["FAILED_LOGIN"] = "failed_login";
    AuditAction["SECURITY_ALERT"] = "security_alert";
    // System actions
    AuditAction["SYSTEM_ERROR"] = "system_error";
    AuditAction["DATA_EXPORT"] = "data_export";
    AuditAction["ACCOUNT_DELETED"] = "account_deleted";
})(AuditAction || (exports.AuditAction = AuditAction = {}));
/**
 * AuditLog entity for the Universal Stamps Protocol
 * Immutable audit trail for compliance and security monitoring
 * Schema based on Requirements 4.2.3
 */
let AuditLog = class AuditLog {
    // Helper methods
    /**
     * Check if this is a security-related event
     */
    isSecurityEvent() {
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
    isAuthEvent() {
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
    getDescription() {
        const descriptions = {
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
    static createFromRequest(action, req, userId, resource, resourceId, details) {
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
    static createSecurityAlert(userId, alertType, details, ipAddress, userAgent) {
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
    static createSystemError(error, context = {}, userId) {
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
    validate() {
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
};
exports.AuditLog = AuditLog;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], AuditLog.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'user_id', type: 'uuid', nullable: true }),
    __metadata("design:type", String)
], AuditLog.prototype, "userId", void 0);
__decorate([
    (0, typeorm_1.Column)({
        type: 'enum',
        enum: AuditAction,
    }),
    __metadata("design:type", String)
], AuditLog.prototype, "action", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 255, nullable: true }),
    __metadata("design:type", String)
], AuditLog.prototype, "resource", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'resource_id', type: 'varchar', length: 255, nullable: true }),
    __metadata("design:type", String)
], AuditLog.prototype, "resourceId", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], AuditLog.prototype, "details", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'ip_address', type: 'inet', nullable: true }),
    __metadata("design:type", String)
], AuditLog.prototype, "ipAddress", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'user_agent', type: 'text', nullable: true }),
    __metadata("design:type", String)
], AuditLog.prototype, "userAgent", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'created_at' }),
    __metadata("design:type", Date)
], AuditLog.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], AuditLog.prototype, "metadata", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => User_1.User, (user) => user.auditLogs, {
        onDelete: 'SET NULL', // Preserve audit logs even if user is deleted
    }),
    (0, typeorm_1.JoinColumn)({ name: 'user_id' }),
    __metadata("design:type", User_1.User)
], AuditLog.prototype, "user", void 0);
exports.AuditLog = AuditLog = __decorate([
    (0, typeorm_1.Entity)('audit_log'),
    (0, typeorm_1.Index)('idx_user_action', ['userId', 'action']),
    (0, typeorm_1.Index)('idx_created_at', ['createdAt']),
    (0, typeorm_1.Index)('idx_resource', ['resource']),
    (0, typeorm_1.Index)('idx_action', ['action']),
    (0, typeorm_1.Index)('idx_ip_address', ['ipAddress'])
], AuditLog);
//# sourceMappingURL=AuditLog.js.map