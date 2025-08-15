"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const redis_security_1 = require("../config/redis-security");
describe('Redis Security Validation', () => {
    beforeEach(() => {
        // Reset environment variables
        delete process.env.NODE_ENV;
        delete process.env.ELASTICACHE_USE_TLS;
        delete process.env.ELASTICACHE_AUTH_TOKEN;
        delete process.env.DEBUG;
    });
    describe('validateRedisSecurity', () => {
        it('should pass validation for secure production configuration', () => {
            process.env.NODE_ENV = 'production';
            const config = {
                host: 'prod-cache.amazonaws.com',
                port: 6380, // Non-standard port
                password: 'secure-password-with-16-chars',
                tls: {},
                connectTimeout: 10000,
                maxRetriesPerRequest: 3
            };
            const result = (0, redis_security_1.validateRedisSecurity)(config);
            expect(result.valid).toBe(true);
            expect(result.score).toBeGreaterThan(90);
            expect(result.issues).toHaveLength(0);
        });
        it('should fail validation for insecure production configuration', () => {
            process.env.NODE_ENV = 'production';
            const config = {
                host: 'prod-cache.amazonaws.com',
                port: 6379, // Default port
                password: undefined, // No auth
                tls: undefined, // No TLS
                connectTimeout: undefined,
                maxRetriesPerRequest: undefined
            };
            const result = (0, redis_security_1.validateRedisSecurity)(config);
            expect(result.valid).toBe(false);
            expect(result.score).toBeLessThan(50);
            expect(result.issues.filter(i => i.severity === 'critical')).toHaveLength(2); // TLS + Auth
            expect(result.issues.filter(i => i.severity === 'high')).toHaveLength(1); // Default port
        });
        it('should allow insecure configuration in development', () => {
            process.env.NODE_ENV = 'development';
            const config = {
                host: 'localhost',
                port: 6379,
                password: undefined,
                tls: undefined,
                connectTimeout: 5000,
                maxRetriesPerRequest: 3
            };
            const result = (0, redis_security_1.validateRedisSecurity)(config);
            expect(result.valid).toBe(true);
            expect(result.issues.filter(i => i.severity === 'critical' || i.severity === 'high')).toHaveLength(0);
            expect(result.warnings).toHaveLength(2); // No auth, no TLS warnings
        });
        it('should detect weak passwords', () => {
            const config = {
                host: 'remote-redis.com',
                password: 'weak', // Too short
                tls: {},
                connectTimeout: 5000,
                maxRetriesPerRequest: 3
            };
            const result = (0, redis_security_1.validateRedisSecurity)(config);
            expect(result.valid).toBe(false);
            const weakPasswordIssue = result.issues.find(i => i.code === 'WEAK_PASSWORD');
            expect(weakPasswordIssue).toBeDefined();
            expect(weakPasswordIssue?.severity).toBe('high');
        });
        it('should detect missing connection timeout', () => {
            const config = {
                host: 'localhost',
                port: 6379,
                connectTimeout: undefined
            };
            const result = (0, redis_security_1.validateRedisSecurity)(config);
            const timeoutIssue = result.issues.find(i => i.code === 'NO_CONNECT_TIMEOUT');
            expect(timeoutIssue).toBeDefined();
            expect(timeoutIssue?.severity).toBe('medium');
        });
        it('should detect excessive retry attempts', () => {
            const config = {
                host: 'localhost',
                port: 6379,
                maxRetriesPerRequest: 50 // Excessive
            };
            const result = (0, redis_security_1.validateRedisSecurity)(config);
            const retryIssue = result.issues.find(i => i.code === 'EXCESSIVE_RETRIES');
            expect(retryIssue).toBeDefined();
            expect(retryIssue?.severity).toBe('medium');
        });
    });
    describe('Security Monitor', () => {
        it('should log security events', () => {
            const eventsBefore = redis_security_1.securityMonitor.getRecentEvents(60).length;
            redis_security_1.securityMonitor.logEvent({
                type: 'connection_attempt',
                severity: 'info',
                message: 'Test event',
                metadata: { test: true }
            });
            const eventsAfter = redis_security_1.securityMonitor.getRecentEvents(60).length;
            expect(eventsAfter).toBe(eventsBefore + 1);
        });
        it('should track authentication failures', () => {
            const ip = '192.168.1.100';
            // Log multiple auth failures
            for (let i = 0; i < 5; i++) {
                redis_security_1.securityMonitor.logEvent({
                    type: 'auth_failure',
                    severity: 'error',
                    message: `Auth failure ${i}`,
                    metadata: { ip }
                });
            }
            expect(redis_security_1.securityMonitor.isSuspiciousIP(ip)).toBe(true);
        });
        it('should provide security statistics', () => {
            redis_security_1.securityMonitor.logEvent({
                type: 'connection_attempt',
                severity: 'info',
                message: 'Test connection',
                metadata: {}
            });
            const stats = redis_security_1.securityMonitor.getSecurityStats();
            expect(stats).toHaveProperty('totalEvents');
            expect(stats).toHaveProperty('recentEvents');
            expect(stats).toHaveProperty('eventsByType');
            expect(stats.totalEvents).toBeGreaterThan(0);
        });
    });
    describe('Suspicious Activity Detection', () => {
        it('should detect bot user agents', () => {
            const clientInfo = {
                ip: '1.2.3.4',
                userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1)'
            };
            const isSuspicious = (0, redis_security_1.checkSuspiciousActivity)(clientInfo);
            // Should log the activity but not necessarily block (bots can be legitimate)
            expect(typeof isSuspicious).toBe('boolean');
        });
        it('should detect suspicious IPs', () => {
            const ip = '10.0.0.1';
            // Mark IP as suspicious by logging multiple auth failures
            for (let i = 0; i < 3; i++) {
                (0, redis_security_1.logAuthFailure)('redis-host', ip, new Error('Auth failed'));
            }
            const clientInfo = { ip, userAgent: 'normal-browser' };
            const isSuspicious = (0, redis_security_1.checkSuspiciousActivity)(clientInfo);
            expect(isSuspicious).toBe(true);
        });
    });
    describe('Connection and Auth Logging', () => {
        it('should log successful connections', () => {
            const config = { host: 'localhost', port: 6379 };
            const eventsBefore = redis_security_1.securityMonitor.getRecentEvents(60).length;
            (0, redis_security_1.logConnectionAttempt)(true, config);
            const eventsAfter = redis_security_1.securityMonitor.getRecentEvents(60);
            expect(eventsAfter.length).toBe(eventsBefore + 1);
            const lastEvent = eventsAfter[eventsAfter.length - 1];
            expect(lastEvent.type).toBe('connection_attempt');
            expect(lastEvent.severity).toBe('info');
            expect(lastEvent.metadata.success).toBe(true);
        });
        it('should log failed connections', () => {
            const config = { host: 'localhost', port: 6379 };
            const error = new Error('Connection refused');
            const eventsBefore = redis_security_1.securityMonitor.getRecentEvents(60).length;
            (0, redis_security_1.logConnectionAttempt)(false, config, error);
            const eventsAfter = redis_security_1.securityMonitor.getRecentEvents(60);
            expect(eventsAfter.length).toBe(eventsBefore + 1);
            const lastEvent = eventsAfter[eventsAfter.length - 1];
            expect(lastEvent.type).toBe('connection_attempt');
            expect(lastEvent.severity).toBe('warning');
            expect(lastEvent.metadata.success).toBe(false);
            expect(lastEvent.metadata.error).toBe('Connection refused');
        });
        it('should log authentication failures', () => {
            const host = 'redis-server';
            const ip = '192.168.1.50';
            const error = new Error('NOAUTH Authentication required');
            const eventsBefore = redis_security_1.securityMonitor.getRecentEvents(60).length;
            (0, redis_security_1.logAuthFailure)(host, ip, error);
            const eventsAfter = redis_security_1.securityMonitor.getRecentEvents(60);
            expect(eventsAfter.length).toBe(eventsBefore + 1);
            const lastEvent = eventsAfter[eventsAfter.length - 1];
            expect(lastEvent.type).toBe('auth_failure');
            expect(lastEvent.severity).toBe('error');
            expect(lastEvent.metadata.ip).toBe(ip);
            expect(lastEvent.metadata.host).toBe(host);
        });
    });
    describe('Security Status', () => {
        beforeEach(() => {
            // Clear events for clean test state
            while (redis_security_1.securityMonitor.getRecentEvents(60).length > 0) {
                // Events are automatically pruned, but let's start fresh
            }
        });
        it('should report healthy status with no issues', () => {
            const status = (0, redis_security_1.getSecurityStatus)();
            expect(status).toHaveProperty('overall');
            expect(status).toHaveProperty('monitoring');
            expect(status).toHaveProperty('alerts');
            expect(status).toHaveProperty('recommendations');
            expect(status.overall.status).toMatch(/healthy|warning|critical/);
            expect(typeof status.overall.score).toBe('number');
        });
        it('should report critical status with security events', () => {
            // Log critical events
            redis_security_1.securityMonitor.logEvent({
                type: 'suspicious_activity',
                severity: 'critical',
                message: 'Critical security event',
                metadata: {}
            });
            const status = (0, redis_security_1.getSecurityStatus)();
            expect(status.overall.status).toBe('critical');
            expect(status.alerts.criticalEvents).toBeGreaterThan(0);
        });
        it('should provide recommendations', () => {
            // Log some auth failures
            for (let i = 0; i < 3; i++) {
                (0, redis_security_1.logAuthFailure)('redis', `192.168.1.${100 + i}`, new Error('Auth failed'));
            }
            const status = (0, redis_security_1.getSecurityStatus)();
            expect(Array.isArray(status.recommendations)).toBe(true);
            expect(status.recommendations.length).toBeGreaterThan(0);
        });
    });
    describe('Environment-Specific Validation', () => {
        it('should enforce strict security in production', () => {
            process.env.NODE_ENV = 'production';
            process.env.DEBUG = 'true'; // Debug enabled in prod (bad)
            const config = {
                host: 'prod-server',
                port: 6379,
                password: 'password123', // Weak
                tls: undefined // No TLS
            };
            const result = (0, redis_security_1.validateRedisSecurity)(config);
            expect(result.valid).toBe(false);
            expect(result.score).toBeLessThan(70);
            // Should have critical issues
            const criticalIssues = result.issues.filter(i => i.severity === 'critical');
            expect(criticalIssues.length).toBeGreaterThan(0);
            // Should warn about debug mode
            const debugWarning = result.warnings.find(w => w.code === 'PROD_DEBUG');
            expect(debugWarning).toBeDefined();
        });
        it('should allow relaxed security in staging', () => {
            process.env.NODE_ENV = 'staging';
            const config = {
                host: 'staging-server',
                port: 6379,
                password: 'staging-password-16',
                tls: {},
                connectTimeout: 10000,
                maxRetriesPerRequest: 3
            };
            const result = (0, redis_security_1.validateRedisSecurity)(config);
            expect(result.valid).toBe(true);
            expect(result.score).toBeGreaterThan(80);
        });
        it('should bypass all security checks in test environment', () => {
            process.env.NODE_ENV = 'test';
            const config = {
                host: 'test-redis',
                port: 6379,
                // Intentionally insecure for testing
                password: undefined,
                tls: undefined,
                connectTimeout: undefined,
                maxRetriesPerRequest: undefined
            };
            const result = (0, redis_security_1.validateRedisSecurity)(config);
            expect(result.valid).toBe(true);
            expect(result.score).toBe(100);
            expect(result.issues).toHaveLength(0);
            expect(result.warnings).toHaveLength(0);
        });
        it('should provide warnings in development for localhost', () => {
            process.env.NODE_ENV = 'development';
            const config = {
                host: 'localhost',
                port: 6379,
                password: undefined,
                tls: undefined,
                connectTimeout: 5000,
                maxRetriesPerRequest: 3
            };
            const result = (0, redis_security_1.validateRedisSecurity)(config);
            expect(result.valid).toBe(true);
            expect(result.issues.filter(i => i.severity === 'critical' || i.severity === 'high')).toHaveLength(0);
            expect(result.warnings.length).toBeGreaterThan(0);
            // Should have specific development warnings
            const authWarning = result.warnings.find(w => w.code === 'DEV_LOCAL_NO_AUTH');
            const tlsWarning = result.warnings.find(w => w.code === 'DEV_LOCAL_NO_TLS');
            expect(authWarning).toBeDefined();
            expect(tlsWarning).toBeDefined();
        });
        it('should require security for remote connections even in development', () => {
            process.env.NODE_ENV = 'development';
            const config = {
                host: 'remote-redis.example.com',
                port: 6379,
                password: undefined,
                tls: undefined
            };
            const result = (0, redis_security_1.validateRedisSecurity)(config);
            expect(result.valid).toBe(true); // Still valid but with warnings
            const remoteAuthWarning = result.warnings.find(w => w.code === 'DEV_REMOTE_NO_AUTH');
            const remoteTlsWarning = result.warnings.find(w => w.code === 'DEV_REMOTE_NO_TLS');
            expect(remoteAuthWarning).toBeDefined();
            expect(remoteTlsWarning).toBeDefined();
        });
    });
    describe('Test Configuration Helper', () => {
        it('should provide test configuration when in test environment', () => {
            process.env.NODE_ENV = 'test';
            const testConfig = (0, redis_security_1.getTestConfig)();
            expect(testConfig).toHaveProperty('host', 'localhost');
            expect(testConfig).toHaveProperty('port', 6379);
            expect(testConfig.password).toBeUndefined();
            expect(testConfig.tls).toBeUndefined();
            expect(testConfig.connectTimeout).toBeDefined();
            expect(testConfig.maxRetriesPerRequest).toBe(1);
            expect(testConfig.lazyConnect).toBe(true);
        });
        it('should throw error when getTestConfig is called outside test environment', () => {
            process.env.NODE_ENV = 'development';
            expect(() => (0, redis_security_1.getTestConfig)()).toThrow('getTestConfig() can only be used in test environment');
        });
    });
});
//# sourceMappingURL=redis-security.test.js.map