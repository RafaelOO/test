"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MockAuditLog = exports.MockUserSession = exports.MockUser = void 0;
// Import reflect-metadata for TypeORM decorators
require("reflect-metadata");
// Mock TypeORM decorators to prevent initialization issues in tests
jest.mock('typeorm', () => ({
    Entity: () => () => { },
    Column: () => () => { },
    PrimaryGeneratedColumn: () => () => { },
    CreateDateColumn: () => () => { },
    UpdateDateColumn: () => () => { },
    Index: () => () => { },
    OneToMany: () => () => { },
    ManyToOne: () => () => { },
    JoinColumn: () => () => { },
    DataSource: jest.fn(),
    Table: jest.fn(),
    Index: jest.fn(),
    ForeignKey: jest.fn(),
}));
// Export mock classes for use in tests
class MockUser {
    constructor() {
        this.id = 'test-user-id';
        this.cognitoSub = 'cognito-sub-123';
        this.email = 'test@example.com';
        this.name = 'Test User';
        this.picture = 'https://example.com/avatar.jpg';
        this.role = 'free_user';
        this.plan = 'free';
        this.createdAt = new Date('2023-01-01');
        this.updatedAt = new Date('2023-01-01');
        this.lastLogin = new Date('2023-01-02');
        this.sessions = [];
        this.auditLogs = [];
    }
    hasRole(role) { return this.role === role; }
    isAdmin() { return this.role === 'admin'; }
    hasPremiumFeatures() { return this.plan === 'premium' || this.plan === 'enterprise'; }
    getMonthlyStampLimit() { return this.plan === 'free' ? 10 : null; }
    updateLastLogin() { this.lastLogin = new Date(); }
    toPublicJSON() {
        return {
            id: this.id,
            email: this.email,
            name: this.name,
            picture: this.picture,
            role: this.role,
            plan: this.plan,
            createdAt: this.createdAt,
            lastLogin: this.lastLogin,
        };
    }
}
exports.MockUser = MockUser;
class MockUserSession {
    constructor() {
        this.id = 'test-session-id';
        this.userId = 'test-user-id';
        this.accessTokenJti = 'test-jti-123';
        this.refreshTokenHash = 'hashed-refresh-token';
        this.expiresAt = new Date(Date.now() + 60 * 60 * 1000);
        this.ipAddress = '192.168.1.100';
        this.userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36';
        this.createdAt = new Date();
        this.metadata = { device: 'desktop', location: 'US' };
        this.user = new MockUser();
    }
    isExpired() { return new Date() > this.expiresAt; }
    isValid() { return !this.isExpired(); }
    getBrowserName() {
        if (!this.userAgent)
            return 'Unknown';
        const ua = this.userAgent.toLowerCase();
        if (ua.includes('chrome'))
            return 'Chrome';
        if (ua.includes('firefox'))
            return 'Firefox';
        if (ua.includes('safari'))
            return 'Safari';
        if (ua.includes('edge'))
            return 'Edge';
        if (ua.includes('opera'))
            return 'Opera';
        return 'Unknown';
    }
    getOperatingSystem() {
        if (!this.userAgent)
            return 'Unknown';
        const ua = this.userAgent.toLowerCase();
        if (ua.includes('android'))
            return 'Android';
        if (ua.includes('iphone') || ua.includes('ios'))
            return 'iOS';
        if (ua.includes('windows'))
            return 'Windows';
        if (ua.includes('mac'))
            return 'macOS';
        if (ua.includes('linux'))
            return 'Linux';
        return 'Unknown';
    }
    isMobile() {
        if (!this.userAgent)
            return false;
        const ua = this.userAgent.toLowerCase();
        return ua.includes('mobile') || ua.includes('android') || ua.includes('ios');
    }
    getSessionDuration() {
        const now = new Date();
        const durationMs = now.getTime() - this.createdAt.getTime();
        return Math.floor(durationMs / (1000 * 60));
    }
    toPublicJSON() {
        return {
            id: this.id,
            expiresAt: this.expiresAt,
            ipAddress: this.ipAddress,
            createdAt: this.createdAt,
            metadata: {
                browser: this.getBrowserName(),
                os: this.getOperatingSystem(),
                mobile: this.isMobile(),
                duration: this.getSessionDuration(),
            },
        };
    }
    static createMetadata(req) {
        return {
            acceptLanguage: req.headers['accept-language'],
            acceptEncoding: req.headers['accept-encoding'],
            connection: req.headers.connection,
            referer: req.headers.referer,
            origin: req.headers.origin,
        };
    }
    validate() {
        if (!this.userId)
            throw new Error('User ID is required');
        if (!this.expiresAt)
            throw new Error('Expiry date is required');
        if (this.expiresAt <= new Date())
            throw new Error('Expiry date must be in the future');
    }
}
exports.MockUserSession = MockUserSession;
class MockAuditLog {
    constructor() {
        this.id = 'test-audit-id';
        this.userId = 'test-user-id';
        this.action = 'login';
        this.resource = 'user';
        this.resourceId = 'test-user-id';
        this.details = { loginMethod: 'google', success: true };
        this.ipAddress = '192.168.1.100';
        this.userAgent = 'Mozilla/5.0 (Test Browser)';
        this.createdAt = new Date();
        this.metadata = { environment: 'test' };
        this.user = new MockUser();
    }
    isSecurityEvent() {
        const securityActions = ['failed_login', 'suspicious_activity', 'rate_limit_exceeded', 'security_alert', 'token_revoke'];
        return securityActions.includes(this.action);
    }
    isAuthEvent() {
        const authActions = ['login', 'logout', 'token_refresh', 'token_revoke', 'failed_login'];
        return authActions.includes(this.action);
    }
    getDescription() {
        const descriptions = {
            'login': 'User logged in',
            'logout': 'User logged out',
            'user_created': 'User account created',
            'stamp_created': 'Stamp created',
            'security_alert': 'Security alert triggered',
            'system_error': 'System error occurred',
        };
        return descriptions[this.action] || 'Unknown action';
    }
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
    static createSecurityAlert(userId, alertType, details, ipAddress, userAgent) {
        return {
            action: 'security_alert',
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
    static createSystemError(error, context = {}, userId) {
        return {
            action: 'system_error',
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
    validate() {
        if (!this.action)
            throw new Error('Action is required');
        if (this.resource && this.resource.length > 255)
            throw new Error('Resource name too long');
        if (this.resourceId && this.resourceId.length > 255)
            throw new Error('Resource ID too long');
    }
}
exports.MockAuditLog = MockAuditLog;
//# sourceMappingURL=jest.setup.js.map