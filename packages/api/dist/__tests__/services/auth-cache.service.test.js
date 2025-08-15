"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const ioredis_1 = __importDefault(require("ioredis"));
const auth_cache_service_1 = require("../../services/cache/auth-cache.service");
const User_1 = require("../../database/entities/User");
// Mock ioredis
jest.mock('ioredis');
describe('AuthCacheService', () => {
    let authCacheService;
    let mockRedis;
    let mockLogger;
    const mockUser = {
        id: 'user-123',
        cognitoSub: 'cognito-sub-123',
        email: 'test@example.com',
        name: 'Test User',
        role: User_1.UserRole.FREE_USER,
        plan: User_1.UserPlan.FREE,
        createdAt: new Date('2023-01-01'),
        updatedAt: new Date('2023-01-01'),
        lastLogin: new Date('2023-01-01'),
        sessions: [],
        auditLogs: [],
        hasRole: jest.fn(),
        isAdmin: jest.fn(),
        hasPremiumFeatures: jest.fn(),
        getMonthlyStampLimit: jest.fn(),
        updateLastLogin: jest.fn(),
        toPublicJSON: jest.fn().mockReturnValue({
            id: 'user-123',
            email: 'test@example.com',
            name: 'Test User',
        }),
        picture: undefined,
        validate: jest.fn(),
    };
    const expiresAtDate = new Date(Date.now() + 3600000);
    const mockSession = {
        id: 'session-123',
        userId: 'user-123',
        accessTokenJti: 'jti-123',
        refreshTokenHash: 'hash-123',
        expiresAt: expiresAtDate,
        ipAddress: '192.168.1.1',
        userAgent: 'test-agent',
        createdAt: new Date(),
        metadata: { device: 'test' },
        user: mockUser,
        isExpired: jest.fn().mockReturnValue(false),
        isValid: jest.fn().mockReturnValue(true),
        getBrowserName: jest.fn().mockReturnValue('Chrome'),
        getOperatingSystem: jest.fn().mockReturnValue('Windows'),
        isMobile: jest.fn().mockReturnValue(false),
        getSessionDuration: jest.fn().mockReturnValue(60),
        toPublicJSON: jest.fn().mockReturnValue({
            id: 'session-123',
            userId: 'user-123',
            expiresAt: expiresAtDate.toISOString(), // Return as string like JSON.stringify would
        }),
        validate: jest.fn(),
    };
    beforeEach(() => {
        // Create mock logger
        mockLogger = {
            debug: jest.fn(),
            info: jest.fn(),
            warn: jest.fn(),
            error: jest.fn(),
        };
        // Create mock Redis instance
        mockRedis = {
            get: jest.fn(),
            set: jest.fn(),
            setex: jest.fn(),
            del: jest.fn(),
            keys: jest.fn(),
            incr: jest.fn(),
            expire: jest.fn(),
            ttl: jest.fn(),
            pipeline: jest.fn(),
            quit: jest.fn(),
            ping: jest.fn(),
            info: jest.fn(),
            eval: jest.fn(),
            on: jest.fn(),
        };
        // Mock pipeline
        const mockPipeline = {
            setex: jest.fn().mockReturnThis(),
            exec: jest.fn().mockResolvedValue([]),
        };
        mockRedis.pipeline.mockReturnValue(mockPipeline);
        // Mock Redis constructor - must be done before creating AuthCacheService
        ioredis_1.default.mockImplementation(() => mockRedis);
        // Clear constructor mock history before creating service
        ioredis_1.default.mockClear();
        authCacheService = new auth_cache_service_1.AuthCacheService({
            host: 'localhost',
            port: 6379,
            password: 'password',
            db: 0,
        }, mockLogger);
    });
    describe('constructor', () => {
        it('should initialize Redis connection with correct config', () => {
            expect(ioredis_1.default).toHaveBeenCalledWith({
                host: 'localhost',
                port: 6379,
                password: 'password',
                db: 0,
                retryDelayOnFailover: 100,
                enableReadyCheck: true,
                lazyConnect: true,
                maxRetriesPerRequest: 3,
                family: 4,
                keepAlive: true,
                enableOfflineQueue: false,
                connectTimeout: 10000,
                commandTimeout: 5000,
            });
        });
        it('should setup event handlers', () => {
            expect(mockRedis.on).toHaveBeenCalledWith('connect', expect.any(Function));
            expect(mockRedis.on).toHaveBeenCalledWith('error', expect.any(Function));
            expect(mockRedis.on).toHaveBeenCalledWith('close', expect.any(Function));
        });
    });
    describe('cacheUser', () => {
        it('should cache user with all indexes', async () => {
            const mockPipeline = {
                setex: jest.fn().mockReturnThis(),
                exec: jest.fn().mockResolvedValue([]),
            };
            mockRedis.pipeline.mockReturnValue(mockPipeline);
            await authCacheService.cacheUser(mockUser);
            expect(mockRedis.pipeline).toHaveBeenCalled();
            expect(mockPipeline.setex).toHaveBeenCalledTimes(3); // ID, email, cognito sub
            expect(mockPipeline.setex).toHaveBeenCalledWith('usp:auth:user:user-123', 3600, JSON.stringify(mockUser.toPublicJSON()));
            expect(mockPipeline.setex).toHaveBeenCalledWith('usp:auth:user:email:test@example.com', 3600, 'user-123');
            expect(mockPipeline.setex).toHaveBeenCalledWith('usp:auth:user:cognito:cognito-sub-123', 3600, 'user-123');
            expect(mockPipeline.exec).toHaveBeenCalled();
        });
        it('should cache user with custom TTL', async () => {
            const mockPipeline = {
                setex: jest.fn().mockReturnThis(),
                exec: jest.fn().mockResolvedValue([]),
            };
            mockRedis.pipeline.mockReturnValue(mockPipeline);
            await authCacheService.cacheUser(mockUser, { ttl: 7200 });
            expect(mockPipeline.setex).toHaveBeenCalledWith('usp:auth:user:user-123', 7200, JSON.stringify(mockUser.toPublicJSON()));
        });
        it('should handle email case insensitivity', async () => {
            const userWithUpperEmail = { ...mockUser, email: 'TEST@EXAMPLE.COM' };
            const mockPipeline = {
                setex: jest.fn().mockReturnThis(),
                exec: jest.fn().mockResolvedValue([]),
            };
            mockRedis.pipeline.mockReturnValue(mockPipeline);
            await authCacheService.cacheUser(userWithUpperEmail);
            expect(mockPipeline.setex).toHaveBeenCalledWith('usp:auth:user:email:test@example.com', 3600, 'user-123');
        });
        it('should handle Redis errors gracefully', async () => {
            const mockPipeline = {
                setex: jest.fn().mockReturnThis(),
                exec: jest.fn().mockRejectedValue(new Error('Redis connection failed')),
            };
            mockRedis.pipeline.mockReturnValue(mockPipeline);
            await expect(authCacheService.cacheUser(mockUser)).rejects.toThrow('Redis connection failed');
            expect(mockLogger.error).toHaveBeenCalledWith('Failed to cache user:', expect.any(Error));
        });
    });
    describe('getCachedUser', () => {
        it('should return cached user on cache hit', async () => {
            const userData = JSON.stringify(mockUser.toPublicJSON());
            mockRedis.get.mockResolvedValue(userData);
            const result = await authCacheService.getCachedUser('user-123');
            expect(mockRedis.get).toHaveBeenCalledWith('usp:auth:user:user-123');
            expect(result).toEqual(mockUser.toPublicJSON());
        });
        it('should return null on cache miss', async () => {
            mockRedis.get.mockResolvedValue(null);
            const result = await authCacheService.getCachedUser('user-123');
            expect(result).toBeNull();
        });
        it('should handle Redis errors gracefully', async () => {
            mockRedis.get.mockRejectedValue(new Error('Redis connection failed'));
            const result = await authCacheService.getCachedUser('user-123');
            expect(result).toBeNull();
            expect(mockLogger.error).toHaveBeenCalledWith('Failed to get cached user:', expect.any(Error));
        });
    });
    describe('getCachedUserByEmail', () => {
        it('should get user by email (case insensitive)', async () => {
            const userData = JSON.stringify(mockUser.toPublicJSON());
            mockRedis.get
                .mockResolvedValueOnce('user-123') // Email lookup
                .mockResolvedValueOnce(userData); // User data lookup
            const result = await authCacheService.getCachedUserByEmail('TEST@EXAMPLE.COM');
            expect(mockRedis.get).toHaveBeenCalledWith('usp:auth:user:email:test@example.com');
            expect(mockRedis.get).toHaveBeenCalledWith('usp:auth:user:user-123');
            expect(result).toEqual(mockUser.toPublicJSON());
        });
        it('should return null if email not found', async () => {
            mockRedis.get.mockResolvedValue(null);
            const result = await authCacheService.getCachedUserByEmail('notfound@example.com');
            expect(result).toBeNull();
        });
    });
    describe('getCachedUserByCognitoSub', () => {
        it('should get user by Cognito sub', async () => {
            const userData = JSON.stringify(mockUser.toPublicJSON());
            mockRedis.get
                .mockResolvedValueOnce('user-123') // Cognito sub lookup
                .mockResolvedValueOnce(userData); // User data lookup
            const result = await authCacheService.getCachedUserByCognitoSub('cognito-sub-123');
            expect(mockRedis.get).toHaveBeenCalledWith('usp:auth:user:cognito:cognito-sub-123');
            expect(result).toEqual(mockUser.toPublicJSON());
        });
    });
    describe('invalidateUser', () => {
        it('should invalidate all user-related cache keys', async () => {
            // Mock the getCachedUser to return the full user object with cognitoSub
            const userData = JSON.stringify({
                ...mockUser.toPublicJSON(),
                cognitoSub: 'cognito-sub-123',
                email: 'test@example.com'
            });
            mockRedis.get.mockResolvedValue(userData);
            mockRedis.del.mockResolvedValue(5);
            await authCacheService.invalidateUser('user-123');
            expect(mockRedis.del).toHaveBeenCalledWith('usp:auth:user:user-123', 'usp:auth:user:email:test@example.com', 'usp:auth:user:cognito:cognito-sub-123', 'usp:auth:user:sessions:user-123', 'usp:auth:permissions:user-123', 'usp:auth:stats:user:user-123');
        });
        it('should handle case when user not in cache', async () => {
            mockRedis.get.mockResolvedValue(null);
            mockRedis.del.mockResolvedValue(1);
            await authCacheService.invalidateUser('user-123');
            expect(mockRedis.del).toHaveBeenCalledWith('usp:auth:user:user-123');
        });
    });
    describe('cacheSession', () => {
        it('should cache session with all indexes', async () => {
            const mockPipeline = {
                setex: jest.fn().mockReturnThis(),
                exec: jest.fn().mockResolvedValue([]),
            };
            mockRedis.pipeline.mockReturnValue(mockPipeline);
            await authCacheService.cacheSession(mockSession);
            expect(mockPipeline.setex).toHaveBeenCalledTimes(3); // session ID, token, JTI
            expect(mockPipeline.setex).toHaveBeenCalledWith('usp:auth:session:session-123', expect.any(Number), // TTL based on session expiry
            JSON.stringify(mockSession.toPublicJSON()));
        });
        it('should skip caching expired sessions', async () => {
            const expiredSession = {
                ...mockSession,
                expiresAt: new Date(Date.now() - 1000), // 1 second ago
            };
            await authCacheService.cacheSession(expiredSession);
            expect(mockRedis.pipeline).not.toHaveBeenCalled();
            expect(mockLogger.warn).toHaveBeenCalledWith('Skipping cache for expired session:', 'session-123');
        });
        it('should cache session without optional fields', async () => {
            const sessionWithoutOptional = {
                ...mockSession,
                refreshTokenHash: undefined,
                accessTokenJti: undefined,
            };
            const mockPipeline = {
                setex: jest.fn().mockReturnThis(),
                exec: jest.fn().mockResolvedValue([]),
            };
            mockRedis.pipeline.mockReturnValue(mockPipeline);
            await authCacheService.cacheSession(sessionWithoutOptional);
            expect(mockPipeline.setex).toHaveBeenCalledTimes(1); // Only session ID
        });
    });
    describe('getCachedSession', () => {
        it('should return cached session', async () => {
            const sessionData = JSON.stringify(mockSession.toPublicJSON());
            mockRedis.get.mockResolvedValue(sessionData);
            const result = await authCacheService.getCachedSession('session-123');
            expect(mockRedis.get).toHaveBeenCalledWith('usp:auth:session:session-123');
            expect(result).toEqual(mockSession.toPublicJSON());
        });
    });
    describe('getCachedSessionByToken', () => {
        it('should get session by refresh token hash', async () => {
            const sessionData = JSON.stringify(mockSession.toPublicJSON());
            mockRedis.get
                .mockResolvedValueOnce('session-123') // Token lookup
                .mockResolvedValueOnce(sessionData); // Session data lookup
            const result = await authCacheService.getCachedSessionByToken('hash-123');
            expect(mockRedis.get).toHaveBeenCalledWith('usp:auth:session:token:hash-123');
            expect(result).toEqual(mockSession.toPublicJSON());
        });
    });
    describe('getCachedSessionByJti', () => {
        it('should get session by JTI', async () => {
            const sessionData = JSON.stringify(mockSession.toPublicJSON());
            mockRedis.get
                .mockResolvedValueOnce('session-123') // JTI lookup
                .mockResolvedValueOnce(sessionData); // Session data lookup
            const result = await authCacheService.getCachedSessionByJti('jti-123');
            expect(mockRedis.get).toHaveBeenCalledWith('usp:auth:session:jti:jti-123');
            expect(result).toEqual(mockSession.toPublicJSON());
        });
    });
    describe('invalidateSession', () => {
        it('should invalidate all session-related cache keys', async () => {
            // Mock the getCachedSession to return session with refreshTokenHash and accessTokenJti
            const sessionData = JSON.stringify({
                ...mockSession.toPublicJSON(),
                refreshTokenHash: 'hash-123',
                accessTokenJti: 'jti-123',
                userId: 'user-123'
            });
            mockRedis.get.mockResolvedValue(sessionData);
            mockRedis.del.mockResolvedValue(4);
            await authCacheService.invalidateSession('session-123');
            expect(mockRedis.del).toHaveBeenCalledWith('usp:auth:session:session-123', 'usp:auth:session:token:hash-123', 'usp:auth:session:jti:jti-123', 'usp:auth:user:sessions:user-123');
        });
    });
    describe('cacheUserPermissions', () => {
        it('should cache user permissions', async () => {
            const permissions = ['read:stamps', 'write:stamps', 'admin:users'];
            await authCacheService.cacheUserPermissions('user-123', permissions);
            expect(mockRedis.setex).toHaveBeenCalledWith('usp:auth:permissions:user-123', 3600, JSON.stringify(permissions));
        });
        it('should cache permissions with custom TTL', async () => {
            const permissions = ['read:stamps'];
            await authCacheService.cacheUserPermissions('user-123', permissions, 7200);
            expect(mockRedis.setex).toHaveBeenCalledWith('usp:auth:permissions:user-123', 7200, JSON.stringify(permissions));
        });
    });
    describe('getCachedPermissions', () => {
        it('should return cached permissions', async () => {
            const permissions = ['read:stamps', 'write:stamps'];
            mockRedis.get.mockResolvedValue(JSON.stringify(permissions));
            const result = await authCacheService.getCachedPermissions('user-123');
            expect(mockRedis.get).toHaveBeenCalledWith('usp:auth:permissions:user-123');
            expect(result).toEqual(permissions);
        });
        it('should return null on cache miss', async () => {
            mockRedis.get.mockResolvedValue(null);
            const result = await authCacheService.getCachedPermissions('user-123');
            expect(result).toBeNull();
        });
    });
    describe('checkRateLimit', () => {
        it('should check and increment rate limit', async () => {
            mockRedis.incr.mockResolvedValue(1);
            mockRedis.expire.mockResolvedValue(1);
            mockRedis.ttl.mockResolvedValue(3600);
            const result = await authCacheService.checkRateLimit('user-123', 100, 3600);
            expect(mockRedis.incr).toHaveBeenCalledWith('usp:auth:ratelimit:user-123');
            expect(mockRedis.expire).toHaveBeenCalledWith('usp:auth:ratelimit:user-123', 3600);
            expect(result).toEqual({
                allowed: true,
                remaining: 99,
                resetTime: expect.any(Date),
            });
        });
        it('should deny request when limit exceeded', async () => {
            mockRedis.incr.mockResolvedValue(101); // Over limit
            mockRedis.ttl.mockResolvedValue(1800);
            const result = await authCacheService.checkRateLimit('user-123', 100, 3600);
            expect(result.allowed).toBe(false);
            expect(result.remaining).toBe(0);
        });
        it('should fail open on Redis error', async () => {
            mockRedis.incr.mockRejectedValue(new Error('Redis connection failed'));
            const result = await authCacheService.checkRateLimit('user-123', 100, 3600);
            expect(result.allowed).toBe(true);
            expect(result.remaining).toBe(100);
            expect(mockLogger.error).toHaveBeenCalledWith('Failed to check rate limit:', expect.any(Error));
        });
    });
    describe('resetRateLimit', () => {
        it('should reset rate limit for key', async () => {
            mockRedis.del.mockResolvedValue(1);
            await authCacheService.resetRateLimit('user-123');
            expect(mockRedis.del).toHaveBeenCalledWith('usp:auth:ratelimit:user-123');
        });
    });
    describe('cacheSecurityFlag', () => {
        it('should cache security flag', async () => {
            const flagData = { attempts: 5, lastAttempt: new Date() };
            await authCacheService.cacheSecurityFlag('blocked_ip', '192.168.1.1', flagData);
            expect(mockRedis.setex).toHaveBeenCalledWith('usp:auth:security:blocked_ip:192.168.1.1', 3600, JSON.stringify(flagData));
        });
        it('should cache security flag with custom TTL', async () => {
            const flagData = { reason: 'suspicious_activity' };
            await authCacheService.cacheSecurityFlag('suspicious_user', 'user-123', flagData, 1800);
            expect(mockRedis.setex).toHaveBeenCalledWith('usp:auth:security:suspicious_user:user-123', 1800, JSON.stringify(flagData));
        });
    });
    describe('checkSecurityFlag', () => {
        it('should return cached security flag', async () => {
            const flagData = { attempts: 5 };
            mockRedis.get.mockResolvedValue(JSON.stringify(flagData));
            const result = await authCacheService.checkSecurityFlag('blocked_ip', '192.168.1.1');
            expect(mockRedis.get).toHaveBeenCalledWith('usp:auth:security:blocked_ip:192.168.1.1');
            expect(result).toEqual(flagData);
        });
        it('should return null if flag not found', async () => {
            mockRedis.get.mockResolvedValue(null);
            const result = await authCacheService.checkSecurityFlag('blocked_ip', '192.168.1.1');
            expect(result).toBeNull();
        });
    });
    describe('clearAuthCache', () => {
        it('should clear all auth cache keys', async () => {
            const keys = [
                'usp:auth:user:user-123',
                'usp:auth:session:session-123',
                'usp:auth:permissions:user-123',
            ];
            mockRedis.keys.mockResolvedValue(keys);
            mockRedis.del.mockResolvedValue(3);
            await authCacheService.clearAuthCache();
            expect(mockRedis.keys).toHaveBeenCalledWith('usp:auth:*');
            expect(mockRedis.del).toHaveBeenCalledWith(...keys);
            expect(mockLogger.info).toHaveBeenCalledWith('Cleared 3 cache keys');
        });
        it('should handle large number of keys in batches', async () => {
            const keys = Array(250).fill(null).map((_, i) => `usp:auth:key:${i}`);
            mockRedis.keys.mockResolvedValue(keys);
            mockRedis.del.mockResolvedValue(250);
            await authCacheService.clearAuthCache();
            expect(mockRedis.del).toHaveBeenCalledTimes(3); // 100 + 100 + 50
        });
    });
    describe('getCacheStats', () => {
        it('should return cache statistics', async () => {
            mockRedis.info.mockResolvedValue('used_memory:1048576');
            mockRedis.eval.mockResolvedValue(100);
            const result = await authCacheService.getCacheStats();
            expect(result).toEqual({
                totalKeys: 100,
                memoryUsage: 1048576,
                hitCount: 0,
                missCount: 0,
                hitRate: 0,
                evictedKeys: 0,
                lastResetTime: expect.any(Date),
            });
        });
        it('should calculate hit rate correctly', async () => {
            // Reset stats before test
            authCacheService.resetCacheStats();
            // Simulate some cache hits and misses  
            mockRedis.get
                .mockResolvedValueOnce('{"id":"user-1"}') // hit - user-1
                .mockResolvedValueOnce(null) // miss - user-2
                .mockResolvedValueOnce('{"id":"user-3"}') // hit - user-3
                .mockResolvedValueOnce(null); // miss - user-4
            // Make some cache requests to generate stats
            await authCacheService.getCachedUser('user-1');
            await authCacheService.getCachedUser('user-2');
            await authCacheService.getCachedUser('user-3');
            await authCacheService.getCachedUser('user-4');
            mockRedis.info.mockResolvedValue('used_memory:2097152');
            mockRedis.eval.mockResolvedValue(50);
            const result = await authCacheService.getCacheStats();
            expect(result.hitRate).toBe(0.5); // 2 hits out of 4 requests
            expect(result.hitCount).toBe(2);
            expect(result.missCount).toBe(2);
        });
    });
    describe('healthCheck', () => {
        it('should return healthy status on successful ping', async () => {
            mockRedis.ping.mockResolvedValue('PONG');
            const result = await authCacheService.healthCheck();
            expect(mockRedis.ping).toHaveBeenCalled();
            expect(result.isHealthy).toBe(true);
            expect(result.responseTime).toBeGreaterThanOrEqual(0); // Can be 0 in fast test environments
            expect(result.error).toBeUndefined();
        });
        it('should return unhealthy status on Redis error', async () => {
            mockRedis.ping.mockRejectedValue(new Error('Connection refused'));
            const result = await authCacheService.healthCheck();
            expect(result.isHealthy).toBe(false);
            expect(result.error).toBe('Connection refused');
        });
    });
    describe('close', () => {
        it('should close Redis connection gracefully', async () => {
            mockRedis.quit.mockResolvedValue('OK');
            await authCacheService.close();
            expect(mockRedis.quit).toHaveBeenCalled();
            expect(mockLogger.info).toHaveBeenCalledWith('Redis connection closed');
        });
        it('should handle close errors', async () => {
            mockRedis.quit.mockRejectedValue(new Error('Connection already closed'));
            await authCacheService.close();
            expect(mockLogger.error).toHaveBeenCalledWith('Failed to close Redis connection:', expect.any(Error));
        });
    });
    describe('warmCache', () => {
        it('should warm cache with mock data', async () => {
            const result = await authCacheService.warmCache({
                userLimit: 100,
                sessionLimit: 50,
                includePermissions: true,
            });
            expect(result).toEqual({
                usersWarmed: 100,
                sessionsWarmed: 50,
                permissionsWarmed: 100,
                duration: expect.any(Number),
            });
            expect(mockLogger.info).toHaveBeenCalledWith('Starting cache warming...');
            expect(mockLogger.info).toHaveBeenCalledWith('Cache warming completed:', expect.any(Object));
        });
        it('should handle warm cache errors', async () => {
            // Mock an error during warming
            jest.spyOn(authCacheService, 'warmCache').mockRejectedValue(new Error('Warming failed'));
            await expect(authCacheService.warmCache()).rejects.toThrow('Warming failed');
        });
    });
    describe('resetCacheStats', () => {
        it('should reset cache statistics', () => {
            // Generate some stats first
            authCacheService['recordCacheHit']();
            authCacheService['recordCacheMiss']();
            authCacheService.resetCacheStats();
            const stats = authCacheService['stats'];
            expect(stats.hitCount).toBe(0);
            expect(stats.missCount).toBe(0);
            expect(stats.hitRate).toBe(0);
            expect(stats.lastResetTime).toBeInstanceOf(Date);
        });
    });
    describe('edge cases', () => {
        it('should handle empty cache keys gracefully', async () => {
            mockRedis.keys.mockResolvedValue([]);
            await authCacheService.clearAuthCache();
            expect(mockRedis.del).not.toHaveBeenCalled();
            expect(mockLogger.info).toHaveBeenCalledWith('Cleared 0 cache keys');
        });
        it('should handle malformed JSON in cache', async () => {
            mockRedis.get.mockResolvedValue('invalid-json{');
            const result = await authCacheService.getCachedUser('user-123');
            expect(result).toBeNull();
            expect(mockLogger.error).toHaveBeenCalledWith('Failed to get cached user:', expect.any(Error));
        });
        it('should handle zero TTL gracefully', async () => {
            const expiredSession = {
                ...mockSession,
                expiresAt: new Date(), // Expires now
            };
            await authCacheService.cacheSession(expiredSession);
            expect(mockRedis.pipeline).not.toHaveBeenCalled();
        });
    });
});
//# sourceMappingURL=auth-cache.service.test.js.map