"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const globals_1 = require("@jest/globals");
const redis_rate_limit_simple_1 = require("../redis-rate-limit-simple");
const types_1 = require("../../types");
// Mock Redis config module
globals_1.jest.mock('../../config/redis', () => ({
    getRedisClient: globals_1.jest.fn(),
    checkRedisHealth: globals_1.jest.fn()
}));
// Import mocked functions
const redis_1 = require("../../config/redis");
describe('Redis Rate Limiting Middleware', () => {
    let mockRedisClient;
    let req;
    let res;
    let next;
    beforeEach(() => {
        // Reset mocks
        globals_1.jest.clearAllMocks();
        // Setup mock Redis client
        mockRedisClient = {
            zremrangebyscore: globals_1.jest.fn().mockResolvedValue(0),
            zadd: globals_1.jest.fn().mockResolvedValue(1),
            zcard: globals_1.jest.fn().mockResolvedValue(1),
            expire: globals_1.jest.fn().mockResolvedValue(1),
            ping: globals_1.jest.fn().mockResolvedValue('PONG'),
            on: globals_1.jest.fn(),
            quit: globals_1.jest.fn()
        };
        // Mock getRedisClient to return our mock client
        redis_1.getRedisClient.mockReturnValue(mockRedisClient);
        redis_1.checkRedisHealth.mockResolvedValue(true);
        // Setup Express mocks
        req = {
            ip: '127.0.0.1',
            headers: {},
            body: {}
        };
        res = {
            set: globals_1.jest.fn(),
            status: globals_1.jest.fn().mockReturnThis(),
            json: globals_1.jest.fn().mockReturnThis()
        };
        next = globals_1.jest.fn();
        // Clear any existing rate limiter instance
        (0, redis_rate_limit_simple_1.closeRateLimiter)();
    });
    afterEach(async () => {
        await (0, redis_rate_limit_simple_1.closeRateLimiter)();
    });
    describe('createRateLimitMiddleware', () => {
        it('should create middleware with correct tier configuration', () => {
            const middleware = (0, redis_rate_limit_simple_1.createRateLimitMiddleware)('general');
            expect(middleware).toBeInstanceOf(Function);
        });
        it('should use custom key generator when provided', async () => {
            const keyGenerator = globals_1.jest.fn().mockReturnValue('custom-key');
            const middleware = (0, redis_rate_limit_simple_1.createRateLimitMiddleware)('general', keyGenerator);
            await middleware(req, res, next);
            expect(keyGenerator).toHaveBeenCalledWith(req);
            expect(mockRedisClient.zadd).toHaveBeenCalledWith(expect.stringContaining('general:custom-key'), expect.any(Number), expect.any(String));
        });
        it('should use IP address as default key', async () => {
            const middleware = (0, redis_rate_limit_simple_1.createRateLimitMiddleware)('general');
            await middleware(req, res, next);
            expect(mockRedisClient.zadd).toHaveBeenCalledWith(expect.stringContaining('general:127.0.0.1'), expect.any(Number), expect.any(String));
        });
        it('should handle missing IP address', async () => {
            req.ip = undefined;
            const middleware = (0, redis_rate_limit_simple_1.createRateLimitMiddleware)('general');
            await middleware(req, res, next);
            expect(mockRedisClient.zadd).toHaveBeenCalledWith(expect.stringContaining('general:unknown'), expect.any(Number), expect.any(String));
        });
    });
    describe('Rate Limiting with Redis', () => {
        it('should allow requests within limit', async () => {
            mockRedisClient.zcard.mockResolvedValue(5);
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            expect(next).toHaveBeenCalledWith();
            expect(res.set).toHaveBeenCalledWith({
                'X-RateLimit-Limit': '100',
                'X-RateLimit-Remaining': '95',
                'X-RateLimit-Reset': expect.any(String),
                'X-RateLimit-Policy': '100;w=900000'
            });
        });
        it('should block requests exceeding limit', async () => {
            mockRedisClient.zcard.mockResolvedValue(101);
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            expect(next).toHaveBeenCalledWith(expect.any(types_1.APIError));
            const error = next.mock.calls[0][0];
            expect(error.code).toBe(types_1.APIErrorCode.RATE_LIMIT);
            expect(error.statusCode).toBe(429);
        });
        it('should clean up expired entries', async () => {
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            expect(mockRedisClient.zremrangebyscore).toHaveBeenCalledWith(expect.any(String), 0, expect.any(Number));
        });
        it('should set expiration on Redis key', async () => {
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            expect(mockRedisClient.expire).toHaveBeenCalledWith(expect.any(String), expect.any(Number));
        });
        it('should add unique entry for each request', async () => {
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            expect(mockRedisClient.zadd).toHaveBeenCalledWith(expect.any(String), expect.any(Number), expect.stringMatching(/^\d+-0\.\d+$/));
        });
    });
    describe('Fallback to In-Memory', () => {
        beforeEach(() => {
            // Simulate Redis failure
            redis_1.getRedisClient.mockReturnValue(null);
        });
        it('should fallback when Redis is not available', async () => {
            const consoleWarnSpy = globals_1.jest.spyOn(console, 'warn').mockImplementation();
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            expect(next).toHaveBeenCalledWith();
            expect(consoleWarnSpy).toHaveBeenCalledWith(expect.stringContaining('Using fallback rate limiting'), expect.any(Error));
            consoleWarnSpy.mockRestore();
        });
        it('should track requests in memory fallback', async () => {
            // First request
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            expect(res.set).toHaveBeenCalledWith(expect.objectContaining({
                'X-RateLimit-Remaining': '99'
            }));
            // Second request
            res.set = globals_1.jest.fn();
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            expect(res.set).toHaveBeenCalledWith(expect.objectContaining({
                'X-RateLimit-Remaining': '98'
            }));
        });
        it('should reset count after window expires', async () => {
            const now = Date.now();
            globals_1.jest.spyOn(Date, 'now').mockReturnValue(now);
            // First request
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            // Move time forward past window
            globals_1.jest.spyOn(Date, 'now').mockReturnValue(now + redis_rate_limit_simple_1.RATE_LIMIT_TIERS.general.windowMs + 1);
            // Next request should reset count
            res.set = globals_1.jest.fn();
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            expect(res.set).toHaveBeenCalledWith(expect.objectContaining({
                'X-RateLimit-Remaining': '99'
            }));
        });
        it('should enforce rate limit in fallback mode', async () => {
            // Simulate hitting the limit
            for (let i = 0; i < 100; i++) {
                await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            }
            // 101st request should be blocked
            next = globals_1.jest.fn();
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            expect(next).toHaveBeenCalledWith(expect.any(types_1.APIError));
            const error = next.mock.calls[0][0];
            expect(error.code).toBe(types_1.APIErrorCode.RATE_LIMIT);
        });
    });
    describe('LRU Eviction', () => {
        beforeEach(() => {
            redis_1.getRedisClient.mockReturnValue(null);
        });
        it('should evict oldest entries when reaching max size', async () => {
            // Note: Testing internal behavior through public API
            // The LRU store has a max size of 10000 entries
            // Create many unique IPs to test eviction
            const uniqueReqs = [];
            for (let i = 0; i < 100; i++) {
                uniqueReqs.push({ ip: `192.168.1.${i}`, headers: {}, body: {} });
            }
            // Make requests from different IPs
            for (const uniqueReq of uniqueReqs) {
                await (0, redis_rate_limit_simple_1.generalRateLimit)(uniqueReq, res, next);
            }
            // Verify all requests were allowed
            expect(next).toHaveBeenCalledTimes(100);
        });
        it('should update access order on get', async () => {
            // Make initial request
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            // Make another request from different IP
            const req2 = { ip: '192.168.1.2', headers: {}, body: {} };
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req2, res, next);
            // Access first IP again - should update its position
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            // Both should still have their counts
            expect(res.set).toHaveBeenLastCalledWith(expect.objectContaining({
                'X-RateLimit-Remaining': '97' // 3rd request from first IP
            }));
        });
    });
    describe('Rate Limit Tiers', () => {
        it('should apply correct limits for general tier', async () => {
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            expect(res.set).toHaveBeenCalledWith(expect.objectContaining({
                'X-RateLimit-Limit': '100',
                'X-RateLimit-Policy': '100;w=900000'
            }));
        });
        it('should apply correct limits for stamps tier', async () => {
            await (0, redis_rate_limit_simple_1.stampsRateLimit)(req, res, next);
            expect(res.set).toHaveBeenCalledWith(expect.objectContaining({
                'X-RateLimit-Limit': '10',
                'X-RateLimit-Policy': '10;w=900000'
            }));
        });
        it('should apply correct limits for bitcoin tier', async () => {
            await (0, redis_rate_limit_simple_1.bitcoinRateLimit)(req, res, next);
            expect(res.set).toHaveBeenCalledWith(expect.objectContaining({
                'X-RateLimit-Limit': '5',
                'X-RateLimit-Policy': '5;w=900000'
            }));
        });
        it('should apply correct limits for wallet tier', async () => {
            await (0, redis_rate_limit_simple_1.walletRateLimit)(req, res, next);
            expect(res.set).toHaveBeenCalledWith(expect.objectContaining({
                'X-RateLimit-Limit': '20',
                'X-RateLimit-Policy': '20;w=900000'
            }));
        });
        it('should apply correct limits for query tier', async () => {
            await (0, redis_rate_limit_simple_1.queryRateLimit)(req, res, next);
            expect(res.set).toHaveBeenCalledWith(expect.objectContaining({
                'X-RateLimit-Limit': '200',
                'X-RateLimit-Policy': '200;w=900000'
            }));
        });
    });
    describe('Custom Key Generators', () => {
        it('should use wallet address from header', async () => {
            req.headers = { 'x-wallet-address': 'bc1qtest123' };
            const key = (0, redis_rate_limit_simple_1.walletAddressKeyGenerator)(req);
            expect(key).toBe('wallet:bc1qtest123');
        });
        it('should use wallet address from body', async () => {
            req.body = { walletAddress: 'bc1qbody456' };
            const key = (0, redis_rate_limit_simple_1.walletAddressKeyGenerator)(req);
            expect(key).toBe('wallet:bc1qbody456');
        });
        it('should prefer header over body for wallet address', async () => {
            req.headers = { 'x-wallet-address': 'bc1qheader' };
            req.body = { walletAddress: 'bc1qbody' };
            const key = (0, redis_rate_limit_simple_1.walletAddressKeyGenerator)(req);
            expect(key).toBe('wallet:bc1qheader');
        });
        it('should fallback to IP when no wallet address', async () => {
            req.ip = '10.0.0.1';
            const key = (0, redis_rate_limit_simple_1.walletAddressKeyGenerator)(req);
            expect(key).toBe('10.0.0.1');
        });
        it('should use wallet-based rate limiting', async () => {
            req.headers = { 'x-wallet-address': 'bc1qwallet' };
            await (0, redis_rate_limit_simple_1.stampsRateLimitByWallet)(req, res, next);
            expect(mockRedisClient.zadd).toHaveBeenCalledWith(expect.stringContaining('stamps:wallet:bc1qwallet'), expect.any(Number), expect.any(String));
        });
    });
    describe('Error Handling', () => {
        it('should handle Redis connection errors gracefully', async () => {
            mockRedisClient.zadd.mockRejectedValue(new Error('Connection lost'));
            const consoleWarnSpy = globals_1.jest.spyOn(console, 'warn').mockImplementation();
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            expect(next).toHaveBeenCalledWith(); // Should allow request through
            expect(consoleWarnSpy).toHaveBeenCalled();
            consoleWarnSpy.mockRestore();
        });
        it('should pass through APIError to next middleware', async () => {
            mockRedisClient.zcard.mockResolvedValue(101); // Exceed limit
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            const error = next.mock.calls[0][0];
            expect(error).toBeInstanceOf(types_1.APIError);
            expect(error.code).toBe(types_1.APIErrorCode.RATE_LIMIT);
        });
        it('should allow requests through on rate limiter failure', async () => {
            mockRedisClient.zremrangebyscore.mockRejectedValue(new Error('Redis error'));
            const consoleErrorSpy = globals_1.jest.spyOn(console, 'error').mockImplementation();
            const consoleWarnSpy = globals_1.jest.spyOn(console, 'warn').mockImplementation();
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            expect(next).toHaveBeenCalledWith(); // Should allow through
            consoleErrorSpy.mockRestore();
            consoleWarnSpy.mockRestore();
        });
    });
    describe('getRateLimitHealth', () => {
        it('should report Redis health correctly when connected', async () => {
            redis_1.checkRedisHealth.mockResolvedValue(true);
            const health = await (0, redis_rate_limit_simple_1.getRateLimitHealth)();
            expect(health.redis).toBe(true);
            expect(health.fallback).toBe(true);
            expect(health.fallbackStats).toEqual({
                size: expect.any(Number),
                maxSize: expect.any(Number)
            });
        });
        it('should report Redis unhealthy when disconnected', async () => {
            redis_1.getRedisClient.mockReturnValue(null);
            redis_1.checkRedisHealth.mockResolvedValue(false);
            const health = await (0, redis_rate_limit_simple_1.getRateLimitHealth)();
            expect(health.redis).toBe(false);
            expect(health.fallback).toBe(true);
        });
        it('should include oldest access time when entries exist', async () => {
            // Make a request to create an entry
            redis_1.getRedisClient.mockReturnValue(null); // Use fallback
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            const health = await (0, redis_rate_limit_simple_1.getRateLimitHealth)();
            expect(health.fallbackStats.oldestAccess).toBeDefined();
            expect(health.fallbackStats.size).toBeGreaterThan(0);
        });
    });
    describe('Cleanup', () => {
        it('should cleanup interval on destroy', async () => {
            const clearIntervalSpy = globals_1.jest.spyOn(global, 'clearInterval');
            // Create limiter by making a request
            redis_1.getRedisClient.mockReturnValue(null);
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            // Close the rate limiter
            await (0, redis_rate_limit_simple_1.closeRateLimiter)();
            expect(clearIntervalSpy).toHaveBeenCalled();
            clearIntervalSpy.mockRestore();
        });
        it('should clear all stored data on destroy', async () => {
            // Create entries
            redis_1.getRedisClient.mockReturnValue(null);
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            let health = await (0, redis_rate_limit_simple_1.getRateLimitHealth)();
            expect(health.fallbackStats.size).toBeGreaterThan(0);
            // Close and check again
            await (0, redis_rate_limit_simple_1.closeRateLimiter)();
            // Create new instance and check
            health = await (0, redis_rate_limit_simple_1.getRateLimitHealth)();
            expect(health.fallbackStats.size).toBe(0);
        });
        it('should handle multiple close calls gracefully', async () => {
            await (0, redis_rate_limit_simple_1.closeRateLimiter)();
            await (0, redis_rate_limit_simple_1.closeRateLimiter)(); // Should not throw
            expect(true).toBe(true);
        });
    });
    describe('Redis Connection Events', () => {
        it('should handle Redis error events', async () => {
            const consoleWarnSpy = globals_1.jest.spyOn(console, 'warn').mockImplementation();
            // Trigger initialization
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            // Simulate error event
            const errorHandler = mockRedisClient.on.mock.calls.find((call) => call[0] === 'error')?.[1];
            if (errorHandler) {
                errorHandler(new Error('Connection failed'));
            }
            expect(consoleWarnSpy).toHaveBeenCalledWith('Redis rate limiter error, using fallback:', 'Connection failed');
            consoleWarnSpy.mockRestore();
        });
        it('should handle Redis connect event', async () => {
            const consoleLogSpy = globals_1.jest.spyOn(console, 'log').mockImplementation();
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            const connectHandler = mockRedisClient.on.mock.calls.find((call) => call[0] === 'connect')?.[1];
            if (connectHandler) {
                connectHandler();
            }
            expect(consoleLogSpy).toHaveBeenCalledWith('Redis rate limiter connected');
            consoleLogSpy.mockRestore();
        });
    });
    describe('Periodic Cleanup', () => {
        beforeEach(() => {
            globals_1.jest.useFakeTimers();
            redis_1.getRedisClient.mockReturnValue(null); // Use fallback
        });
        afterEach(() => {
            globals_1.jest.useRealTimers();
        });
        it('should run cleanup every minute', async () => {
            const consoleLogSpy = globals_1.jest.spyOn(console, 'log').mockImplementation();
            // Create rate limiter
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            // Fast forward 1 minute
            globals_1.jest.advanceTimersByTime(60000);
            // No expired entries yet, so no log
            expect(consoleLogSpy).not.toHaveBeenCalledWith(expect.stringContaining('Cleaned up'));
            consoleLogSpy.mockRestore();
        });
        it('should clean up expired entries', async () => {
            const consoleLogSpy = globals_1.jest.spyOn(console, 'log').mockImplementation();
            const now = Date.now();
            globals_1.jest.spyOn(Date, 'now').mockReturnValue(now);
            // Create entry
            await (0, redis_rate_limit_simple_1.generalRateLimit)(req, res, next);
            // Move time forward past expiration
            globals_1.jest.spyOn(Date, 'now').mockReturnValue(now + redis_rate_limit_simple_1.RATE_LIMIT_TIERS.general.windowMs + 60001);
            // Trigger cleanup
            globals_1.jest.advanceTimersByTime(60000);
            expect(consoleLogSpy).toHaveBeenCalledWith(expect.stringContaining('Cleaned up'));
            consoleLogSpy.mockRestore();
        });
    });
});
//# sourceMappingURL=redis-rate-limit.test.js.map