"use strict";
// Jest test setup - minimal version to avoid Jest globals issue
/// <reference types="jest" />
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
// Disable server startup during tests
process.env.DISABLE_SERVER_START = 'true';
// Mock database connection for tests
process.env.DB_HOST = 'localhost';
process.env.DB_PORT = '5432';
process.env.DB_NAME = 'test_db';
process.env.DB_USER = 'test_user';
process.env.DB_PASS = 'test_pass';
process.env.DB_SSL = 'false';
// Mock TypeORM decorators to prevent decorator errors
jest.mock('typeorm', () => {
    const actual = jest.requireActual('typeorm');
    return {
        ...actual,
        Entity: () => (target) => target,
        PrimaryGeneratedColumn: () => (target, key) => { },
        Column: () => (target, key) => { },
        CreateDateColumn: () => (target, key) => { },
        UpdateDateColumn: () => (target, key) => { },
        Index: () => (target) => target,
        ManyToOne: () => (target, key) => { },
        OneToMany: () => (target, key) => { },
        JoinColumn: () => (target, key) => { },
        Unique: () => (target) => target,
        BeforeInsert: () => (target, key) => { },
        BeforeUpdate: () => (target, key) => { },
        DataSource: jest.fn().mockImplementation(() => ({
            initialize: jest.fn().mockResolvedValue(undefined),
            destroy: jest.fn().mockResolvedValue(undefined),
            getRepository: jest.fn(),
        })),
    };
});
// Mock database connection
jest.mock('../database/config/database.config', () => ({
    AppDataSource: {
        initialize: jest.fn().mockResolvedValue(undefined),
        destroy: jest.fn().mockResolvedValue(undefined),
        getRepository: jest.fn(),
        isInitialized: true,
    }
}));
//# sourceMappingURL=setup.js.map