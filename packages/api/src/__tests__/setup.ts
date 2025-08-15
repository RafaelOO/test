// Jest test setup - minimal version to avoid Jest globals issue
/// <reference types="jest" />

// Global test configuration
process.env.NODE_ENV = 'test';
process.env.PORT = '0'; // Use random port for tests

// Disable Redis for tests
process.env.REDIS_DISABLED = 'true';
delete process.env.REDIS_URL; // Remove Redis URL completely
delete process.env.REDIS_HOST; // Remove to use default localhost
delete process.env.REDIS_PORT; // Remove to use default 6379
delete process.env.REDIS_PASSWORD; // Remove to be undefined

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
    Entity: () => (target: any) => target,
    PrimaryGeneratedColumn: () => (target: any, key: string) => {},
    Column: () => (target: any, key: string) => {},
    CreateDateColumn: () => (target: any, key: string) => {},
    UpdateDateColumn: () => (target: any, key: string) => {},
    Index: () => (target: any) => target,
    ManyToOne: () => (target: any, key: string) => {},
    OneToMany: () => (target: any, key: string) => {},
    JoinColumn: () => (target: any, key: string) => {},
    Unique: () => (target: any) => target,
    BeforeInsert: () => (target: any, key: string) => {},
    BeforeUpdate: () => (target: any, key: string) => {},
    DataSource: jest.fn().mockImplementation(() => ({
      initialize: jest.fn().mockResolvedValue(undefined),
      destroy: jest.fn().mockResolvedValue(undefined),
      getRepository: jest.fn(),
    })),
  };
});

// Mock Redis to prevent real connections during tests
jest.mock('ioredis', () => {
  const MockRedis = require('./mocks/redis.mock').default;
  return {
    __esModule: true,
    default: MockRedis,
    Redis: MockRedis,
    Cluster: MockRedis,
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