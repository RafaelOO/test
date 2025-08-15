"use strict";
// Jest test setup
// Mock ioredis before any imports
jest.mock('ioredis', () => {
    const mockRedisInstance = {
        status: 'ready',
        data: new Map(),
        sortedSets: new Map(),
        connect: jest.fn().mockResolvedValue(undefined),
        disconnect: jest.fn().mockResolvedValue(undefined),
        quit: jest.fn().mockResolvedValue(undefined),
        ping: jest.fn().mockResolvedValue('PONG'),
        get: jest.fn(function (key) {
            return Promise.resolve(this.data.get(key) || null);
        }),
        set: jest.fn(function (key, value) {
            this.data.set(key, value);
            return Promise.resolve('OK');
        }),
        del: jest.fn(function (key) {
            const deleted = this.data.has(key) ? 1 : 0;
            this.data.delete(key);
            this.sortedSets.delete(key);
            return Promise.resolve(deleted);
        }),
        exists: jest.fn(function (key) {
            return Promise.resolve(this.data.has(key) ? 1 : 0);
        }),
        expire: jest.fn().mockResolvedValue(1),
        incr: jest.fn(function (key) {
            const current = Number(this.data.get(key)) || 0;
            const newValue = current + 1;
            this.data.set(key, newValue);
            return Promise.resolve(newValue);
        }),
        // Sorted set operations for rate limiting
        zadd: jest.fn(function (key, score, member) {
            if (!this.sortedSets.has(key)) {
                this.sortedSets.set(key, []);
            }
            const set = this.sortedSets.get(key);
            const existingIndex = set.findIndex((item) => item.member === member);
            if (existingIndex >= 0) {
                set.splice(existingIndex, 1);
            }
            set.push({ score, member });
            set.sort((a, b) => a.score - b.score);
            return Promise.resolve(1);
        }),
        zcard: jest.fn(function (key) {
            const set = this.sortedSets.get(key) || [];
            return Promise.resolve(set.length);
        }),
        zremrangebyscore: jest.fn(function (key, min, max) {
            const set = this.sortedSets.get(key) || [];
            const removed = set.filter((item) => item.score >= min && item.score <= max).length;
            const remaining = set.filter((item) => item.score < min || item.score > max);
            this.sortedSets.set(key, remaining);
            return Promise.resolve(removed);
        }),
        zcount: jest.fn(function (key, min, max) {
            const set = this.sortedSets.get(key) || [];
            const count = set.filter((item) => item.score >= min && item.score <= max).length;
            return Promise.resolve(count);
        }),
        on: jest.fn().mockReturnThis(),
        off: jest.fn().mockReturnThis(),
        emit: jest.fn().mockReturnThis(),
        nodes: jest.fn().mockReturnValue([])
    };
    const MockRedis = jest.fn().mockImplementation(() => mockRedisInstance);
    // Add static Cluster class
    MockRedis.Cluster = jest.fn().mockImplementation(() => ({
        ...mockRedisInstance,
        nodes: jest.fn().mockReturnValue([mockRedisInstance])
    }));
    return {
        default: MockRedis,
        Redis: MockRedis
    };
});
// Mock redis module as well
jest.mock('redis', () => ({
    createClient: jest.fn().mockReturnValue({
        connect: jest.fn().mockResolvedValue(undefined),
        disconnect: jest.fn().mockResolvedValue(undefined),
        quit: jest.fn().mockResolvedValue(undefined),
        ping: jest.fn().mockResolvedValue('PONG'),
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn().mockResolvedValue('OK'),
        del: jest.fn().mockResolvedValue(1),
        exists: jest.fn().mockResolvedValue(0),
        expire: jest.fn().mockResolvedValue(1),
        on: jest.fn().mockReturnThis(),
        off: jest.fn().mockReturnThis()
    })
}));
// Global test configuration
process.env.NODE_ENV = 'test';
process.env.PORT = '0'; // Use random port for tests
// Disable Redis for tests
process.env.REDIS_DISABLED = 'true';
process.env.REDIS_URL = ''; // Clear Redis URL
process.env.REDIS_HOST = '';
process.env.REDIS_PORT = '';
process.env.REDIS_PASSWORD = '';
// Set test-friendly environment variables
process.env.JWT_SECRET = 'test-secret-key-for-testing-only';
process.env.RATE_LIMIT_DISABLED = 'true';
// Mock console methods to reduce noise
const originalConsoleWarn = console.warn;
const originalConsoleError = console.error;
const originalConsoleLog = console.log;
beforeAll(() => {
    // Suppress Redis connection warnings in tests
    console.warn = (message, ...args) => {
        if (typeof message === 'string' &&
            (message.includes('Redis') ||
                message.includes('fallback rate limiting') ||
                message.includes('Configuration warnings'))) {
            return; // Skip Redis and rate limiting warnings
        }
        originalConsoleWarn(message, ...args);
    };
    console.error = (message, ...args) => {
        if (typeof message === 'string' &&
            (message.includes('Redis') ||
                message.includes('rate limit'))) {
            return; // Skip Redis and rate limiting errors
        }
        originalConsoleError(message, ...args);
    };
    // Optionally suppress server startup logs
    console.log = (message, ...args) => {
        if (typeof message === 'string' &&
            (message.includes('Universal Stamps Protocol API') ||
                message.includes('WebSocket server') ||
                message.includes('Health check') ||
                message.includes('API docs') ||
                message.includes('Environment:') ||
                message.includes('Configuration') ||
                message.includes('Rate Limiting'))) {
            return; // Skip server startup logs
        }
        originalConsoleLog(message, ...args);
    };
});
// Cleanup after all tests
afterAll(async () => {
    // Restore console methods
    console.warn = originalConsoleWarn;
    console.error = originalConsoleError;
    console.log = originalConsoleLog;
    // Close any open handles
    await new Promise(resolve => setTimeout(resolve, 100));
});
//# sourceMappingURL=setup.js.map