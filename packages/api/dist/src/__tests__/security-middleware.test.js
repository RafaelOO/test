"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const supertest_1 = __importDefault(require("supertest"));
const express_1 = __importDefault(require("express"));
const security_1 = require("../middleware/security");
const redis_security_1 = require("../config/redis-security");
// Mock the Redis security module
jest.mock('../config/redis-security', () => ({
    securityMonitor: {
        logEvent: jest.fn(),
        getRecentEvents: jest.fn(() => []),
        isSuspiciousIP: jest.fn(() => false),
        getSecurityStats: jest.fn(() => ({
            totalEvents: 0,
            recentEvents: 0,
            authFailures: [],
            suspiciousIPs: [],
            eventsByType: {}
        }))
    },
    checkSuspiciousActivity: jest.fn(() => false),
    getSecurityHeaders: jest.fn(() => ({
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'X-XSS-Protection': '1; mode=block'
    })),
    getSecurityStatus: jest.fn(() => ({
        overall: { status: 'healthy', score: 95 },
        monitoring: { totalEvents: 0, recentEvents: 0, eventsByType: {} },
        alerts: { criticalEvents: 0, authFailures: 0, suspiciousIPs: 0 },
        recommendations: []
    }))
}));
describe('Security Middleware', () => {
    let app;
    beforeEach(() => {
        app = (0, express_1.default)();
        app.use(express_1.default.json());
        jest.clearAllMocks();
    });
    describe('securityHeaders middleware', () => {
        it('should add security headers to responses', async () => {
            app.use(security_1.securityHeaders);
            app.get('/test', (req, res) => res.json({ success: true }));
            const response = await (0, supertest_1.default)(app).get('/test');
            expect(response.headers['x-content-type-options']).toBe('nosniff');
            expect(response.headers['x-frame-options']).toBe('DENY');
            expect(response.headers['x-xss-protection']).toBe('1; mode=block');
        });
        it('should not interfere with response data', async () => {
            app.use(security_1.securityHeaders);
            app.get('/test', (req, res) => res.json({ message: 'test' }));
            const response = await (0, supertest_1.default)(app).get('/test');
            expect(response.status).toBe(200);
            expect(response.body).toEqual({ message: 'test' });
        });
    });
    describe('suspiciousActivityCheck middleware', () => {
        it('should check for suspicious activity', async () => {
            const checkSuspiciousActivity = require('../config/redis-security').checkSuspiciousActivity;
            app.use(security_1.suspiciousActivityCheck);
            app.get('/test', (req, res) => res.json({ success: true }));
            await (0, supertest_1.default)(app)
                .get('/test')
                .set('User-Agent', 'Mozilla/5.0');
            expect(checkSuspiciousActivity).toHaveBeenCalledWith({
                ip: expect.any(String),
                userAgent: 'Mozilla/5.0'
            });
        });
        it('should add warning header for suspicious activity', async () => {
            const checkSuspiciousActivity = require('../config/redis-security').checkSuspiciousActivity;
            checkSuspiciousActivity.mockReturnValueOnce(true);
            app.use(security_1.suspiciousActivityCheck);
            app.get('/test', (req, res) => res.json({ success: true }));
            const response = await (0, supertest_1.default)(app)
                .get('/test')
                .set('User-Agent', 'bot-scanner');
            expect(response.headers['x-security-warning']).toBe('Suspicious activity detected');
            expect(redis_security_1.securityMonitor.logEvent).toHaveBeenCalled();
        });
    });
    describe('securityRateLimit middleware', () => {
        it('should allow normal requests', async () => {
            app.use(security_1.securityRateLimit);
            app.get('/test', (req, res) => res.json({ success: true }));
            const response = await (0, supertest_1.default)(app).get('/test');
            expect(response.status).toBe(200);
            expect(response.body).toEqual({ success: true });
        });
        it('should block IPs with excessive suspicious activity', async () => {
            // Mock recent events to simulate excessive suspicious activity
            redis_security_1.securityMonitor.getRecentEvents = jest.fn(() => Array(15).fill(null).map(() => ({
                type: 'suspicious_activity',
                metadata: { ip: '127.0.0.1' },
                timestamp: new Date(),
                severity: 'warning',
                message: 'Suspicious activity'
            })));
            app.use(security_1.securityRateLimit);
            app.get('/test', (req, res) => res.json({ success: true }));
            const response = await (0, supertest_1.default)(app).get('/test');
            expect(response.status).toBe(429);
            expect(response.body).toHaveProperty('error', 'Too Many Requests');
            expect(redis_security_1.securityMonitor.logEvent).toHaveBeenCalledWith(expect.objectContaining({
                type: 'suspicious_activity',
                severity: 'error'
            }));
        });
    });
    describe('auditLog middleware', () => {
        it('should log audit events for operations', async () => {
            app.use('/api/sensitive', (0, security_1.auditLog)('sensitive-operation'));
            app.get('/api/sensitive/test', (req, res) => res.json({ success: true }));
            await (0, supertest_1.default)(app)
                .get('/api/sensitive/test')
                .set('User-Agent', 'test-client');
            expect(redis_security_1.securityMonitor.logEvent).toHaveBeenCalledWith(expect.objectContaining({
                type: 'connection_attempt',
                severity: 'info',
                message: 'Audit: sensitive-operation operation attempted',
                metadata: expect.objectContaining({
                    operation: 'sensitive-operation',
                    path: '/api/sensitive/test',
                    method: 'GET'
                })
            }));
        });
        it('should log completion events with status code', async () => {
            app.use('/api/test', (0, security_1.auditLog)('test-operation'));
            app.get('/api/test/success', (req, res) => res.status(201).json({ created: true }));
            const response = await (0, supertest_1.default)(app).get('/api/test/success');
            expect(response.status).toBe(201);
            // Need to wait a tick for the 'finish' event to fire
            await new Promise(resolve => setTimeout(resolve, 10));
            expect(redis_security_1.securityMonitor.logEvent).toHaveBeenCalledWith(expect.objectContaining({
                message: 'Audit: test-operation operation completed with status 201',
                metadata: expect.objectContaining({
                    operation: 'test-operation',
                    statusCode: 201
                })
            }));
        });
    });
    describe('enhancedHealthCheck endpoint', () => {
        it('should return health check with security information', async () => {
            app.get('/health', security_1.enhancedHealthCheck);
            const response = await (0, supertest_1.default)(app).get('/health');
            expect(response.status).toBe(200);
            expect(response.body).toHaveProperty('status', 'ok');
            expect(response.body).toHaveProperty('security');
            expect(response.body).toHaveProperty('monitoring');
            expect(response.body.security).toHaveProperty('status', 'healthy');
            expect(response.body.security).toHaveProperty('score', 95);
        });
        it('should return 503 for critical security status', async () => {
            const getSecurityStatus = require('../config/redis-security').getSecurityStatus;
            getSecurityStatus.mockReturnValueOnce({
                overall: { status: 'critical', score: 20 },
                monitoring: { totalEvents: 100, recentEvents: 50, eventsByType: {} },
                alerts: { criticalEvents: 5, authFailures: 10, suspiciousIPs: 3 },
                recommendations: ['Fix critical security issues']
            });
            app.get('/health', security_1.enhancedHealthCheck);
            const response = await (0, supertest_1.default)(app).get('/health');
            expect(response.status).toBe(503);
            expect(response.body.security.status).toBe('critical');
            expect(response.body.security.score).toBe(20);
        });
        it('should log health check access', async () => {
            app.get('/health', security_1.enhancedHealthCheck);
            await (0, supertest_1.default)(app)
                .get('/health')
                .set('User-Agent', 'health-checker');
            expect(redis_security_1.securityMonitor.logEvent).toHaveBeenCalledWith(expect.objectContaining({
                type: 'connection_attempt',
                severity: 'info',
                message: 'Health check endpoint accessed',
                metadata: expect.objectContaining({
                    userAgent: 'health-checker'
                })
            }));
        });
        it('should handle errors gracefully', async () => {
            const getSecurityStatus = require('../config/redis-security').getSecurityStatus;
            getSecurityStatus.mockImplementationOnce(() => {
                throw new Error('Security system failure');
            });
            app.get('/health', security_1.enhancedHealthCheck);
            const response = await (0, supertest_1.default)(app).get('/health');
            expect(response.status).toBe(500);
            expect(response.body).toHaveProperty('status', 'error');
            expect(response.body).toHaveProperty('message', 'Health check failed');
        });
    });
    describe('getSecurityDashboard endpoint', () => {
        it('should return comprehensive security dashboard', async () => {
            app.get('/dashboard', security_1.getSecurityDashboard);
            const response = await (0, supertest_1.default)(app).get('/dashboard');
            expect(response.status).toBe(200);
            expect(response.body).toHaveProperty('overview');
            expect(response.body).toHaveProperty('alerts');
            expect(response.body).toHaveProperty('recentActivity');
            expect(response.body).toHaveProperty('statistics');
            expect(response.body).toHaveProperty('recommendations');
            expect(response.body).toHaveProperty('environment');
            expect(response.body.overview).toHaveProperty('status');
            expect(response.body.overview).toHaveProperty('score');
            expect(response.body.environment).toHaveProperty('nodeEnv');
        });
        it('should handle dashboard errors', async () => {
            const getSecurityStatus = require('../config/redis-security').getSecurityStatus;
            getSecurityStatus.mockImplementationOnce(() => {
                throw new Error('Dashboard error');
            });
            app.get('/dashboard', security_1.getSecurityDashboard);
            const response = await (0, supertest_1.default)(app).get('/dashboard');
            expect(response.status).toBe(500);
            expect(response.body).toHaveProperty('error');
            expect(response.body.error).toBe('Failed to generate security dashboard');
        });
    });
    describe('Integration with Express app', () => {
        it('should work with multiple middleware in sequence', async () => {
            app.use(security_1.securityHeaders);
            app.use(security_1.suspiciousActivityCheck);
            app.use(security_1.securityRateLimit);
            app.use('/api/test', (0, security_1.auditLog)('integration-test'));
            app.get('/api/test/endpoint', (req, res) => {
                res.json({ message: 'Integration test successful' });
            });
            const response = await (0, supertest_1.default)(app)
                .get('/api/test/endpoint')
                .set('User-Agent', 'integration-tester');
            expect(response.status).toBe(200);
            expect(response.body.message).toBe('Integration test successful');
            expect(response.headers['x-content-type-options']).toBe('nosniff');
        });
        it('should handle high load scenarios', async () => {
            app.use(security_1.securityHeaders);
            app.use(security_1.suspiciousActivityCheck);
            app.use(security_1.securityRateLimit);
            app.get('/load-test', (req, res) => {
                res.json({ timestamp: Date.now() });
            });
            // Simulate multiple concurrent requests
            const requests = Array(10).fill(null).map(() => (0, supertest_1.default)(app).get('/load-test'));
            const responses = await Promise.all(requests);
            responses.forEach(response => {
                expect(response.status).toBe(200);
                expect(response.body).toHaveProperty('timestamp');
            });
        });
    });
});
//# sourceMappingURL=security-middleware.test.js.map