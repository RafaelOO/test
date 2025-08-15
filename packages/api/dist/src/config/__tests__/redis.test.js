"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const globals_1 = require("@jest/globals");
const redis_1 = require("../redis");
describe('Redis Configuration', () => {
    let originalEnv;
    beforeEach(() => {
        originalEnv = { ...process.env };
        globals_1.jest.clearAllMocks();
        // Clear singleton instance
        (0, redis_1.closeRedisConnection)();
    });
    afterEach(() => {
        process.env = originalEnv;
        (0, redis_1.closeRedisConnection)();
    });
    describe('getRedisConfig', () => {
        describe('ElastiCache Serverless Mode', () => {
            it('should return correct config for ElastiCache Serverless', () => {
                process.env.ELASTICACHE_ENDPOINT = 'cache.amazonaws.com:6379';
                process.env.ELASTICACHE_AUTH_TOKEN = 'auth-token';
                process.env.ELASTICACHE_USE_TLS = 'true';
                const config = (0, redis_1.getRedisConfig)();
                expect(config.host).toBe('cache.amazonaws.com');
                expect(config.port).toBe(6379);
                expect(config.password).toBe('auth-token');
                expect(config.tls).toBeDefined();
                expect(config.retryStrategy).toBeDefined();
                expect(config.enableReadyCheck).toBe(true);
                expect(config.maxRetriesPerRequest).toBe(3);
            });
            it('should handle ElastiCache endpoint without port', () => {
                process.env.ELASTICACHE_ENDPOINT = 'cache.amazonaws.com';
                const config = (0, redis_1.getRedisConfig)();
                expect(config.host).toBe('cache.amazonaws.com');
                expect(config.port).toBe(6379); // Default port
            });
            it('should disable TLS when not specified', () => {
                process.env.ELASTICACHE_ENDPOINT = 'cache.amazonaws.com:6379';
                process.env.ELASTICACHE_USE_TLS = 'false';
                const config = (0, redis_1.getRedisConfig)();
                expect(config.tls).toBeUndefined();
            });
            it('should handle retry strategy correctly', () => {
                process.env.ELASTICACHE_ENDPOINT = 'cache.amazonaws.com:6379';
                const config = (0, redis_1.getRedisConfig)();
                const retryStrategy = config.retryStrategy;
                expect(retryStrategy(1)).toBe(100);
                expect(retryStrategy(5)).toBe(500);
                expect(retryStrategy(10)).toBe(1000);
                expect(retryStrategy(11)).toBeUndefined(); // Stop after 10 retries
            });
        });
        describe('ElastiCache Cluster Mode', () => {
            it('should return correct config for ElastiCache Cluster', () => {
                process.env.ELASTICACHE_CLUSTER_ENDPOINTS = 'node1.cache.amazonaws.com:6379,node2.cache.amazonaws.com:6379';
                process.env.ELASTICACHE_AUTH_TOKEN = 'auth-token';
                process.env.ELASTICACHE_USE_TLS = 'true';
                const config = (0, redis_1.getRedisConfig)();
                expect(config.clusterMode).toBe(true);
                expect(config.clusterNodes).toEqual([
                    { host: 'node1.cache.amazonaws.com', port: 6379 },
                    { host: 'node2.cache.amazonaws.com', port: 6379 }
                ]);
                expect(config.password).toBe('auth-token');
                expect(config.tls).toBeDefined();
            });
            it('should handle cluster endpoints without ports', () => {
                process.env.ELASTICACHE_CLUSTER_ENDPOINTS = 'node1.cache.amazonaws.com,node2.cache.amazonaws.com';
                const config = (0, redis_1.getRedisConfig)();
                expect(config.clusterNodes).toEqual([
                    { host: 'node1.cache.amazonaws.com', port: 6379 },
                    { host: 'node2.cache.amazonaws.com', port: 6379 }
                ]);
            });
            it('should parse multiple cluster endpoints correctly', () => {
                process.env.ELASTICACHE_CLUSTER_ENDPOINTS = 'a.com:6380,b.com:6381,c.com:6382';
                const config = (0, redis_1.getRedisConfig)();
                expect(config.clusterNodes).toEqual([
                    { host: 'a.com', port: 6380 },
                    { host: 'b.com', port: 6381 },
                    { host: 'c.com', port: 6382 }
                ]);
            });
        });
        describe('Standard Redis Mode', () => {
            it('should return default config when no environment variables set', () => {
                const config = (0, redis_1.getRedisConfig)();
                expect(config.host).toBe('localhost');
                expect(config.port).toBe(6379);
                expect(config.password).toBeUndefined();
                expect(config.db).toBe(0);
                expect(config.clusterMode).toBeUndefined();
            });
            it('should use standard Redis environment variables', () => {
                process.env.REDIS_HOST = 'redis.example.com';
                process.env.REDIS_PORT = '6380';
                process.env.REDIS_PASSWORD = 'secret';
                process.env.REDIS_DB = '2';
                const config = (0, redis_1.getRedisConfig)();
                expect(config.host).toBe('redis.example.com');
                expect(config.port).toBe(6380);
                expect(config.password).toBe('secret');
                expect(config.db).toBe(2);
            });
            it('should handle invalid port numbers gracefully', () => {
                process.env.REDIS_PORT = 'invalid';
                const config = (0, redis_1.getRedisConfig)();
                expect(config.port).toBeNaN();
            });
        });
        describe('Mode Priority', () => {
            it('should prioritize ElastiCache Serverless over Cluster', () => {
                process.env.ELASTICACHE_ENDPOINT = 'serverless.cache.amazonaws.com:6379';
                process.env.ELASTICACHE_CLUSTER_ENDPOINTS = 'cluster.cache.amazonaws.com:6379';
                const config = (0, redis_1.getRedisConfig)();
                expect(config.host).toBe('serverless.cache.amazonaws.com');
                expect(config.clusterMode).toBeUndefined();
            });
            it('should prioritize ElastiCache Cluster over standard Redis', () => {
                process.env.ELASTICACHE_CLUSTER_ENDPOINTS = 'cluster.cache.amazonaws.com:6379';
                process.env.REDIS_HOST = 'redis.example.com';
                const config = (0, redis_1.getRedisConfig)();
                expect(config.clusterMode).toBe(true);
                expect(config.host).toBeUndefined();
            });
        });
    });
    describe('createRedisClient', () => {
        it('should create standard Redis client', () => {
            process.env.REDIS_HOST = 'localhost';
            const client = (0, redis_1.createRedisClient)();
            expect(client).toBeDefined();
            expect(client?.on).toHaveBeenCalledWith('error', expect.any(Function));
            expect(client?.on).toHaveBeenCalledWith('connect', expect.any(Function));
            expect(client?.on).toHaveBeenCalledWith('ready', expect.any(Function));
        });
        it('should create cluster client for ElastiCache Cluster mode', () => {
            process.env.ELASTICACHE_CLUSTER_ENDPOINTS = 'node1.cache.amazonaws.com:6379,node2.cache.amazonaws.com:6379';
            process.env.ELASTICACHE_AUTH_TOKEN = 'token';
            const client = (0, redis_1.createRedisClient)();
            expect(client).toBeDefined();
        });
        it('should handle client creation errors gracefully', () => {
            const Redis = require('ioredis').default;
            Redis.mockImplementationOnce(() => {
                throw new Error('Connection failed');
            });
            const consoleErrorSpy = globals_1.jest.spyOn(console, 'error').mockImplementation();
            const client = (0, redis_1.createRedisClient)();
            expect(client).toBeNull();
            expect(consoleErrorSpy).toHaveBeenCalledWith('Failed to create Redis client:', expect.any(Error));
            consoleErrorSpy.mockRestore();
        });
        it('should log connection events', () => {
            const consoleLogSpy = globals_1.jest.spyOn(console, 'log').mockImplementation();
            const consoleErrorSpy = globals_1.jest.spyOn(console, 'error').mockImplementation();
            const client = (0, redis_1.createRedisClient)();
            // Simulate events
            const errorHandler = (client?.on).mock.calls.find(call => call[0] === 'error')?.[1];
            const connectHandler = (client?.on).mock.calls.find(call => call[0] === 'connect')?.[1];
            const readyHandler = (client?.on).mock.calls.find(call => call[0] === 'ready')?.[1];
            if (errorHandler)
                errorHandler(new Error('Test error'));
            if (connectHandler)
                connectHandler();
            if (readyHandler)
                readyHandler();
            expect(consoleErrorSpy).toHaveBeenCalledWith('Redis connection error:', expect.any(Error));
            expect(consoleLogSpy).toHaveBeenCalledWith('Redis connected successfully');
            expect(consoleLogSpy).toHaveBeenCalledWith('Redis ready to accept commands');
            consoleLogSpy.mockRestore();
            consoleErrorSpy.mockRestore();
        });
    });
    describe('checkRedisHealth', () => {
        it('should return true when Redis responds with PONG', async () => {
            const mockClient = {
                ping: globals_1.jest.fn().mockResolvedValue('PONG')
            };
            const result = await (0, redis_1.checkRedisHealth)(mockClient);
            expect(result.healthy).toBe(true);
            expect(result).toHaveProperty('performance');
            expect(result).toHaveProperty('security');
            expect(mockClient.ping).toHaveBeenCalled();
        });
        it('should return false when Redis does not respond with PONG', async () => {
            const mockClient = {
                ping: globals_1.jest.fn().mockResolvedValue('NOT_PONG')
            };
            const result = await (0, redis_1.checkRedisHealth)(mockClient);
            expect(result.healthy).toBe(false);
        });
        it('should return false when ping throws an error', async () => {
            const mockClient = {
                ping: globals_1.jest.fn().mockRejectedValue(new Error('Connection lost'))
            };
            const consoleErrorSpy = globals_1.jest.spyOn(console, 'error').mockImplementation();
            const result = await (0, redis_1.checkRedisHealth)(mockClient);
            expect(result.healthy).toBe(false);
            expect(consoleErrorSpy).toHaveBeenCalledWith('Redis health check failed:', expect.any(Error));
            consoleErrorSpy.mockRestore();
        });
        it('should return false when client is null', async () => {
            const result = await (0, redis_1.checkRedisHealth)(null);
            expect(result.healthy).toBe(false);
        });
    });
    describe('getRedisClient', () => {
        it('should return singleton instance', () => {
            const client1 = (0, redis_1.getRedisClient)();
            const client2 = (0, redis_1.getRedisClient)();
            expect(client1).toBe(client2);
            expect(client1).toBeDefined();
        });
        it('should create new instance after close', () => {
            const client1 = (0, redis_1.getRedisClient)();
            (0, redis_1.closeRedisConnection)();
            const client2 = (0, redis_1.getRedisClient)();
            expect(client1).not.toBe(client2);
        });
    });
    describe('validateRedisConfig', () => {
        describe('ElastiCache Serverless validation', () => {
            it('should validate valid ElastiCache Serverless config', () => {
                process.env.ELASTICACHE_ENDPOINT = 'cache.amazonaws.com:6379';
                process.env.ELASTICACHE_AUTH_TOKEN = 'token';
                process.env.ELASTICACHE_USE_TLS = 'true';
                const result = (0, redis_1.validateRedisConfig)();
                expect(result.isValid).toBe(true);
                expect(result.errors).toHaveLength(0);
                expect(result.warnings).toHaveLength(0);
                expect(result.mode).toBe('elasticache-serverless');
            });
            it('should detect missing host in endpoint', () => {
                process.env.ELASTICACHE_ENDPOINT = ':6379';
                const result = (0, redis_1.validateRedisConfig)();
                expect(result.isValid).toBe(false);
                expect(result.errors).toContain('ELASTICACHE_ENDPOINT host is missing');
                expect(result.mode).toBe('elasticache-serverless');
            });
            it('should detect invalid port', () => {
                process.env.ELASTICACHE_ENDPOINT = 'cache.amazonaws.com:invalid';
                const result = (0, redis_1.validateRedisConfig)();
                expect(result.isValid).toBe(false);
                expect(result.errors).toContain('ELASTICACHE_ENDPOINT port is not a valid number');
            });
            it('should warn about TLS without auth token', () => {
                process.env.ELASTICACHE_ENDPOINT = 'cache.amazonaws.com:6379';
                process.env.ELASTICACHE_USE_TLS = 'true';
                delete process.env.ELASTICACHE_AUTH_TOKEN;
                const result = (0, redis_1.validateRedisConfig)();
                expect(result.isValid).toBe(true);
                expect(result.warnings).toContain('TLS is enabled but no auth token provided');
            });
        });
        describe('ElastiCache Cluster validation', () => {
            it('should validate valid cluster config', () => {
                process.env.ELASTICACHE_CLUSTER_ENDPOINTS = 'node1.cache.amazonaws.com:6379,node2.cache.amazonaws.com:6379';
                const result = (0, redis_1.validateRedisConfig)();
                expect(result.isValid).toBe(true);
                expect(result.errors).toHaveLength(0);
                expect(result.mode).toBe('elasticache-cluster');
            });
            it('should detect empty cluster endpoints', () => {
                process.env.ELASTICACHE_CLUSTER_ENDPOINTS = '';
                const result = (0, redis_1.validateRedisConfig)();
                expect(result.isValid).toBe(false);
                expect(result.errors).toContain('ELASTICACHE_CLUSTER_ENDPOINTS is empty');
                expect(result.mode).toBe('elasticache-cluster');
            });
            it('should detect invalid cluster endpoint format', () => {
                process.env.ELASTICACHE_CLUSTER_ENDPOINTS = ':6379,node2.cache.amazonaws.com:invalid';
                const result = (0, redis_1.validateRedisConfig)();
                expect(result.isValid).toBe(false);
                expect(result.errors).toContain('Cluster endpoint 1: host is missing');
                expect(result.errors).toContain('Cluster endpoint 2: port is not a valid number');
            });
            it('should warn about TLS without auth in cluster mode', () => {
                process.env.ELASTICACHE_CLUSTER_ENDPOINTS = 'node1.cache.amazonaws.com:6379';
                process.env.ELASTICACHE_USE_TLS = 'true';
                const result = (0, redis_1.validateRedisConfig)();
                expect(result.warnings).toContain('TLS is enabled but no auth token provided');
            });
        });
        describe('Standard Redis validation', () => {
            it('should validate standard Redis config', () => {
                process.env.REDIS_HOST = 'localhost';
                process.env.REDIS_PORT = '6379';
                process.env.REDIS_DB = '0';
                const result = (0, redis_1.validateRedisConfig)();
                expect(result.isValid).toBe(true);
                expect(result.errors).toHaveLength(0);
                expect(result.mode).toBe('redis-standard');
            });
            it('should detect invalid Redis port', () => {
                process.env.REDIS_HOST = 'localhost';
                process.env.REDIS_PORT = 'not-a-number';
                const result = (0, redis_1.validateRedisConfig)();
                expect(result.isValid).toBe(false);
                expect(result.errors).toContain('REDIS_PORT is not a valid number');
            });
            it('should detect invalid Redis DB', () => {
                process.env.REDIS_HOST = 'localhost';
                process.env.REDIS_DB = 'invalid';
                const result = (0, redis_1.validateRedisConfig)();
                expect(result.isValid).toBe(false);
                expect(result.errors).toContain('REDIS_DB is not a valid number');
            });
            it('should recognize REDIS_URL as standard config', () => {
                process.env.REDIS_URL = 'redis://localhost:6379';
                const result = (0, redis_1.validateRedisConfig)();
                expect(result.mode).toBe('redis-standard');
            });
        });
        describe('Fallback mode', () => {
            it('should warn when no Redis config is found', () => {
                // Clear all Redis-related env vars
                delete process.env.ELASTICACHE_ENDPOINT;
                delete process.env.ELASTICACHE_CLUSTER_ENDPOINTS;
                delete process.env.REDIS_HOST;
                delete process.env.REDIS_URL;
                const result = (0, redis_1.validateRedisConfig)();
                expect(result.isValid).toBe(true);
                expect(result.warnings).toContain('No Redis configuration found, will use fallback mode only');
                expect(result.mode).toBe('none');
            });
        });
    });
    describe('closeRedisConnection', () => {
        it('should close existing connection and clear singleton', () => {
            const client = (0, redis_1.getRedisClient)();
            const quitSpy = globals_1.jest.spyOn(client, 'quit');
            (0, redis_1.closeRedisConnection)();
            expect(quitSpy).toHaveBeenCalled();
            // Verify singleton is cleared
            const newClient = (0, redis_1.getRedisClient)();
            expect(newClient).not.toBe(client);
        });
        it('should handle close when no client exists', () => {
            (0, redis_1.closeRedisConnection)();
            (0, redis_1.closeRedisConnection)(); // Should not throw
            expect(true).toBe(true); // Test passes if no error thrown
        });
    });
});
//# sourceMappingURL=redis.test.js.map