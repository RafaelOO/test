"use strict";
/**
 * Test setup file for authentication services
 * This file is run before each test suite
 */
Object.defineProperty(exports, "__esModule", { value: true });
// Mock bcrypt to avoid performance issues in tests
jest.mock('bcrypt', () => ({
    hash: jest.fn(),
    compare: jest.fn()
}));
// Mock jsonwebtoken for consistent testing
jest.mock('jsonwebtoken', () => ({
    sign: jest.fn(),
    verify: jest.fn()
}));
// Mock uuid for predictable IDs in tests
jest.mock('uuid', () => ({
    v4: jest.fn(() => 'mock-uuid-v4')
}));
// Mock crypto for consistent hashing in tests
jest.mock('crypto', () => ({
    createHash: jest.fn(() => ({
        update: jest.fn().mockReturnThis(),
        digest: jest.fn(() => 'mock-hash')
    }))
}));
// Mock Redis client
const mockRedisClient = {
    get: jest.fn(),
    setex: jest.fn(),
    del: jest.fn(),
    sadd: jest.fn(),
    srem: jest.fn(),
    smembers: jest.fn(),
    expire: jest.fn(),
    pipeline: jest.fn(() => ({
        setex: jest.fn(),
        sadd: jest.fn(),
        expire: jest.fn(),
        del: jest.fn(),
        srem: jest.fn(),
        exec: jest.fn().mockResolvedValue([])
    })),
    query: jest.fn()
};
// Mock Redis configuration
jest.mock('../../config/redis', () => ({
    getRedisClient: () => mockRedisClient,
    RedisClient: jest.fn()
}));
// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.JWT_EMAIL_SECRET = 'test-email-secret';
process.env.JWT_RESET_SECRET = 'test-reset-secret';
// Global test timeout
jest.setTimeout(10000);
// Add custom matchers if needed
expect.extend({
    toBeValidJWT(received) {
        const jwtPattern = /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/;
        const pass = jwtPattern.test(received);
        return {
            message: () => `expected ${received} ${pass ? 'not ' : ''}to be a valid JWT format`,
            pass
        };
    }
});
//# sourceMappingURL=setup.js.map