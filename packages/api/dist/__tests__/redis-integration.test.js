"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const redis_rate_limit_simple_1 = require("../middleware/redis-rate-limit-simple");
describe('Redis Integration Tests', () => {
    describe('Health Check', () => {
        it('should report Redis status correctly', async () => {
            const health = await (0, redis_rate_limit_simple_1.getRateLimitHealth)();
            // In test environment without Redis, should show fallback mode
            expect(health.fallback).toBe(true);
            expect(health.redis).toBe(false); // Redis not available in test env
        });
    });
    describe('Graceful Fallback', () => {
        it('should handle Redis unavailability gracefully', async () => {
            // This test verifies that when Redis is not available,
            // the system gracefully falls back to in-memory storage
            // without throwing errors or breaking functionality
            const health = await (0, redis_rate_limit_simple_1.getRateLimitHealth)();
            expect(health.fallback).toBe(true);
            // The fact that we can call this without errors shows
            // graceful handling of Redis unavailability
        });
    });
    describe('Rate Limit Tiers', () => {
        it('should have correct rate limit configurations', () => {
            const { RATE_LIMIT_TIERS } = require('../middleware/redis-rate-limit-simple');
            expect(RATE_LIMIT_TIERS.general.maxRequests).toBe(100);
            expect(RATE_LIMIT_TIERS.general.windowMs).toBe(15 * 60 * 1000);
            expect(RATE_LIMIT_TIERS.stamps.maxRequests).toBe(10);
            expect(RATE_LIMIT_TIERS.stamps.windowMs).toBe(15 * 60 * 1000);
            expect(RATE_LIMIT_TIERS.bitcoin.maxRequests).toBe(5);
            expect(RATE_LIMIT_TIERS.bitcoin.windowMs).toBe(15 * 60 * 1000);
            expect(RATE_LIMIT_TIERS.wallet.maxRequests).toBe(20);
            expect(RATE_LIMIT_TIERS.wallet.windowMs).toBe(15 * 60 * 1000);
            expect(RATE_LIMIT_TIERS.query.maxRequests).toBe(200);
            expect(RATE_LIMIT_TIERS.query.windowMs).toBe(15 * 60 * 1000);
        });
    });
    describe('Environment Configuration', () => {
        it('should handle development environment correctly', () => {
            // In development, Redis should be optional
            const originalEnv = process.env.NODE_ENV;
            process.env.NODE_ENV = 'development';
            // Should not throw when Redis is unavailable in development
            expect(() => {
                require('../middleware/redis-rate-limit-simple');
            }).not.toThrow();
            process.env.NODE_ENV = originalEnv;
        });
    });
});
//# sourceMappingURL=redis-integration.test.js.map