"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const jest_setup_1 = require("./jest.setup");
// Test the business logic of AuditLog entities without TypeORM decorators
describe('AuditLog Entity Business Logic', () => {
    let auditLog;
    beforeEach(() => {
        auditLog = new jest_setup_1.MockAuditLog();
    });
    describe('Action Categorization', () => {
        it('should identify security events', () => {
            const securityActions = ['failed_login', 'suspicious_activity', 'rate_limit_exceeded', 'security_alert', 'token_revoke'];
            securityActions.forEach(action => {
                auditLog.action = action;
                expect(auditLog.isSecurityEvent()).toBe(true);
            });
            auditLog.action = 'login';
            expect(auditLog.isSecurityEvent()).toBe(false);
        });
        it('should identify authentication events', () => {
            const authActions = ['login', 'logout', 'token_refresh', 'token_revoke', 'failed_login'];
            authActions.forEach(action => {
                auditLog.action = action;
                expect(auditLog.isAuthEvent()).toBe(true);
            });
            auditLog.action = 'stamp_created';
            expect(auditLog.isAuthEvent()).toBe(false);
        });
    });
    describe('Action Descriptions', () => {
        it('should provide meaningful descriptions', () => {
            auditLog.action = 'login';
            expect(auditLog.getDescription()).toBe('User logged in');
            auditLog.action = 'stamp_created';
            expect(auditLog.getDescription()).toBe('Stamp created');
            auditLog.action = 'security_alert';
            expect(auditLog.getDescription()).toBe('Security alert triggered');
            auditLog.action = 'unknown_action';
            expect(auditLog.getDescription()).toBe('Unknown action');
        });
    });
    describe('Validation', () => {
        it('should validate required fields', () => {
            expect(() => auditLog.validate()).not.toThrow();
            auditLog.action = undefined;
            expect(() => auditLog.validate()).toThrow('Action is required');
            auditLog.action = 'login';
            auditLog.resource = 'a'.repeat(256);
            expect(() => auditLog.validate()).toThrow('Resource name too long');
            auditLog.resource = 'user';
            auditLog.resourceId = 'b'.repeat(256);
            expect(() => auditLog.validate()).toThrow('Resource ID too long');
        });
        it('should allow maximum length resource fields', () => {
            auditLog.resource = 'a'.repeat(255);
            auditLog.resourceId = 'b'.repeat(255);
            expect(() => auditLog.validate()).not.toThrow();
        });
    });
    describe('Static Factory Methods', () => {
        it('should create audit log from request', () => {
            const mockRequest = {
                ip: '192.168.1.50',
                method: 'POST',
                url: '/api/stamps',
                headers: {
                    'user-agent': 'Test Browser/1.0',
                    'origin': 'https://example.com',
                    'referer': 'https://example.com/dashboard',
                    'accept-language': 'en-US,en;q=0.9',
                },
                connection: {
                    remoteAddress: '192.168.1.50',
                },
            };
            const logData = jest_setup_1.MockAuditLog.createFromRequest('stamp_created', mockRequest, 'user-123', 'stamp', 'stamp-456', { fileName: 'test.png' });
            expect(logData.action).toBe('stamp_created');
            expect(logData.userId).toBe('user-123');
            expect(logData.resource).toBe('stamp');
            expect(logData.resourceId).toBe('stamp-456');
            expect(logData.details).toEqual({ fileName: 'test.png' });
            expect(logData.ipAddress).toBe('192.168.1.50');
            expect(logData.userAgent).toBe('Test Browser/1.0');
            expect(logData.metadata).toHaveProperty('method', 'POST');
            expect(logData.metadata).toHaveProperty('url', '/api/stamps');
        });
        it('should create security alert', () => {
            const alertData = jest_setup_1.MockAuditLog.createSecurityAlert('user-123', 'brute_force', {
                attempts: 5,
                timeWindow: '5 minutes',
                severity: 'high',
            }, '192.168.1.100', 'Malicious Bot/1.0');
            expect(alertData.action).toBe('security_alert');
            expect(alertData.userId).toBe('user-123');
            expect(alertData.resource).toBe('security');
            expect(alertData.details?.alertType).toBe('brute_force');
            expect(alertData.details?.severity).toBe('high');
            expect(alertData.ipAddress).toBe('192.168.1.100');
            expect(alertData.userAgent).toBe('Malicious Bot/1.0');
        });
        it('should set default severity for security alerts', () => {
            const alertData = jest_setup_1.MockAuditLog.createSecurityAlert('user-123', 'suspicious_login', { location: 'Unknown' });
            expect(alertData.details?.severity).toBe('medium');
        });
        it('should create system error log', () => {
            const error = new Error('Database connection failed');
            error.stack = 'Error: Database connection failed\n    at test';
            const errorData = jest_setup_1.MockAuditLog.createSystemError(error, { module: 'database', operation: 'connect' }, 'user-123');
            expect(errorData.action).toBe('system_error');
            expect(errorData.userId).toBe('user-123');
            expect(errorData.resource).toBe('system');
            expect(errorData.details?.error.message).toBe('Database connection failed');
            expect(errorData.details?.context.module).toBe('database');
        });
        it('should handle missing IP address in request', () => {
            const mockRequest = {
                method: 'GET',
                url: '/api/health',
                headers: {},
                connection: {},
            };
            const logData = jest_setup_1.MockAuditLog.createFromRequest('api_call', mockRequest);
            expect(logData.ipAddress).toBeUndefined();
        });
        it('should fallback to connection.remoteAddress for IP', () => {
            const mockRequest = {
                method: 'GET',
                url: '/api/health',
                headers: {},
                connection: {
                    remoteAddress: '10.0.0.1',
                },
            };
            const logData = jest_setup_1.MockAuditLog.createFromRequest('api_call', mockRequest);
            expect(logData.ipAddress).toBe('10.0.0.1');
        });
    });
    describe('Business Logic Integration', () => {
        it('should properly categorize mixed event types', () => {
            // Security event that's also auth
            auditLog.action = 'failed_login';
            expect(auditLog.isSecurityEvent()).toBe(true);
            expect(auditLog.isAuthEvent()).toBe(true);
            // Auth event that's not security
            auditLog.action = 'login';
            expect(auditLog.isSecurityEvent()).toBe(false);
            expect(auditLog.isAuthEvent()).toBe(true);
            // Neither security nor auth
            auditLog.action = 'stamp_created';
            expect(auditLog.isSecurityEvent()).toBe(false);
            expect(auditLog.isAuthEvent()).toBe(false);
        });
        it('should handle complex details objects', () => {
            const complexDetails = {
                nested: {
                    array: [1, 2, 3],
                    object: { key: 'value' },
                },
                numbers: [1.5, 2.7, 3.14],
                boolean: true,
                null: null,
            };
            auditLog.details = complexDetails;
            expect(auditLog.details).toEqual(complexDetails);
        });
    });
});
//# sourceMappingURL=AuditLog.simple.test.js.map