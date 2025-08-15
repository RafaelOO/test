"use strict";
/**
 * Session Service Tests for Universal Stamps Protocol
 *
 * Comprehensive unit tests for the SessionService and RedisSessionStorage classes.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const session_service_1 = require("../session.service");
// Mock Redis client
const mockRedisClient = {
    get: jest.fn(),
    setex: jest.fn(),
    del: jest.fn(),
    sadd: jest.fn(),
    srem: jest.fn(),
    smembers: jest.fn(),
    expire: jest.fn(),
    pipeline: jest.fn(),
    exec: jest.fn(),
    query: jest.fn()
};
// Mock pipeline
const mockPipeline = {
    setex: jest.fn(),
    sadd: jest.fn(),
    expire: jest.fn(),
    del: jest.fn(),
    srem: jest.fn(),
    exec: jest.fn()
};
// Mock the Redis config
jest.mock('../../../config/redis', () => ({
    getRedisClient: () => mockRedisClient
}));
describe('RedisSessionStorage', () => {
    let sessionStorage;
    const mockSessionData = {
        userId: 'user-123',
        refreshToken: 'hashed-refresh-token',
        refreshTokenHash: 'hashed-refresh-token',
        userAgent: 'Test User Agent',
        ipAddress: '127.0.0.1',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        metadata: {
            origin: 'http://localhost:3000',
            createdAt: new Date().toISOString()
        }
    };
    beforeEach(() => {
        sessionStorage = new session_service_1.RedisSessionStorage(mockRedisClient);
        jest.clearAllMocks();
        // Setup pipeline mock
        mockRedisClient.pipeline.mockReturnValue(mockPipeline);
        mockPipeline.exec.mockResolvedValue([]);
    });
    describe('get', () => {
        it('should retrieve valid session from Redis', async () => {
            // Arrange
            const sessionId = 'session-123';
            mockRedisClient.get.mockResolvedValue(JSON.stringify(mockSessionData));
            // Act
            const result = await sessionStorage.get(sessionId);
            // Assert
            expect(result).toEqual({
                ...mockSessionData,
                expiresAt: new Date(mockSessionData.expiresAt)
            });
            expect(mockRedisClient.get).toHaveBeenCalledWith('usp:session:session-123');
        });
        it('should return null for non-existent session', async () => {
            // Arrange
            const sessionId = 'non-existent';
            mockRedisClient.get.mockResolvedValue(null);
            // Act
            const result = await sessionStorage.get(sessionId);
            // Assert
            expect(result).toBeNull();
        });
        it('should return null and delete expired session', async () => {
            // Arrange
            const sessionId = 'expired-session';
            const expiredSessionData = {
                ...mockSessionData,
                expiresAt: new Date(Date.now() - 1000) // 1 second ago
            };
            mockRedisClient.get.mockResolvedValue(JSON.stringify(expiredSessionData));
            mockPipeline.del.mockReturnValue(mockPipeline);
            // Act
            const result = await sessionStorage.get(sessionId);
            // Assert
            expect(result).toBeNull();
        });
        it('should handle Redis errors', async () => {
            // Arrange
            const sessionId = 'session-123';
            mockRedisClient.get.mockRejectedValue(new Error('Redis error'));
            // Act & Assert
            await expect(sessionStorage.get(sessionId))
                .rejects.toThrow('Failed to retrieve session');
        });
    });
    describe('set', () => {
        it('should store session in Redis', async () => {
            // Arrange
            const sessionId = 'session-123';
            const ttl = 3600;
            // Act
            await sessionStorage.set(sessionId, mockSessionData, ttl);
            // Assert
            expect(mockRedisClient.pipeline).toHaveBeenCalled();
            expect(mockPipeline.setex).toHaveBeenCalledWith('usp:session:session-123', ttl, JSON.stringify(mockSessionData));
            expect(mockPipeline.sadd).toHaveBeenCalledWith('usp:user_sessions:user-123', sessionId);
            expect(mockPipeline.expire).toHaveBeenCalledWith('usp:user_sessions:user-123', ttl);
            expect(mockPipeline.exec).toHaveBeenCalled();
        });
        it('should handle Redis errors', async () => {
            // Arrange
            const sessionId = 'session-123';
            const ttl = 3600;
            mockPipeline.exec.mockRejectedValue(new Error('Redis error'));
            // Act & Assert
            await expect(sessionStorage.set(sessionId, mockSessionData, ttl))
                .rejects.toThrow('Failed to store session');
        });
    });
    describe('delete', () => {
        it('should delete session from Redis', async () => {
            // Arrange
            const sessionId = 'session-123';
            mockRedisClient.get.mockResolvedValue(JSON.stringify(mockSessionData));
            // Act
            await sessionStorage.delete(sessionId);
            // Assert
            expect(mockRedisClient.pipeline).toHaveBeenCalled();
            expect(mockPipeline.del).toHaveBeenCalledWith('usp:session:session-123');
            expect(mockPipeline.srem).toHaveBeenCalledWith('usp:user_sessions:user-123', sessionId);
            expect(mockPipeline.exec).toHaveBeenCalled();
        });
        it('should handle errors gracefully', async () => {
            // Arrange
            const sessionId = 'session-123';
            mockRedisClient.get.mockRejectedValue(new Error('Redis error'));
            // Act & Assert - should not throw
            await expect(sessionStorage.delete(sessionId)).resolves.toBeUndefined();
        });
    });
    describe('exists', () => {
        it('should return true for existing valid session', async () => {
            // Arrange
            const sessionId = 'session-123';
            mockRedisClient.get.mockResolvedValue(JSON.stringify(mockSessionData));
            // Act
            const result = await sessionStorage.exists(sessionId);
            // Assert
            expect(result).toBe(true);
        });
        it('should return false for non-existent session', async () => {
            // Arrange
            const sessionId = 'non-existent';
            mockRedisClient.get.mockResolvedValue(null);
            // Act
            const result = await sessionStorage.exists(sessionId);
            // Assert
            expect(result).toBe(false);
        });
    });
    describe('getUserSessions', () => {
        it('should return user session IDs', async () => {
            // Arrange
            const userId = 'user-123';
            const sessionIds = ['session-1', 'session-2', 'session-3'];
            mockRedisClient.smembers.mockResolvedValue(sessionIds);
            // Mock that all sessions exist
            mockRedisClient.get.mockResolvedValue(JSON.stringify(mockSessionData));
            // Act
            const result = await sessionStorage.getUserSessions(userId);
            // Assert
            expect(result).toEqual(sessionIds);
            expect(mockRedisClient.smembers).toHaveBeenCalledWith('usp:user_sessions:user-123');
        });
        it('should filter out expired sessions', async () => {
            // Arrange
            const userId = 'user-123';
            const sessionIds = ['session-1', 'session-2'];
            mockRedisClient.smembers.mockResolvedValue(sessionIds);
            // First session exists, second is expired
            mockRedisClient.get
                .mockResolvedValueOnce(JSON.stringify(mockSessionData))
                .mockResolvedValueOnce(null);
            mockRedisClient.srem.mockResolvedValue(1);
            // Act
            const result = await sessionStorage.getUserSessions(userId);
            // Assert
            expect(result).toEqual(['session-1']);
            expect(mockRedisClient.srem).toHaveBeenCalledWith('usp:user_sessions:user-123', 'session-2');
        });
        it('should handle Redis errors gracefully', async () => {
            // Arrange
            const userId = 'user-123';
            mockRedisClient.smembers.mockRejectedValue(new Error('Redis error'));
            // Act
            const result = await sessionStorage.getUserSessions(userId);
            // Assert
            expect(result).toEqual([]);
        });
    });
    describe('deleteUserSessions', () => {
        it('should delete all user sessions', async () => {
            // Arrange
            const userId = 'user-123';
            const sessionIds = ['session-1', 'session-2'];
            // Mock getUserSessions
            jest.spyOn(sessionStorage, 'getUserSessions').mockResolvedValue(sessionIds);
            jest.spyOn(sessionStorage, 'delete').mockResolvedValue();
            // Act
            await sessionStorage.deleteUserSessions(userId);
            // Assert
            expect(sessionStorage.delete).toHaveBeenCalledWith('session-1');
            expect(sessionStorage.delete).toHaveBeenCalledWith('session-2');
            expect(mockRedisClient.del).toHaveBeenCalledWith('usp:user_sessions:user-123');
        });
    });
});
describe('SessionService', () => {
    let sessionService;
    let mockStorage;
    const mockAuthContext = {
        ipAddress: '127.0.0.1',
        userAgent: 'Test User Agent',
        origin: 'http://localhost:3000',
        referer: 'http://localhost:3000/',
        acceptLanguage: 'en-US'
    };
    beforeEach(() => {
        mockStorage = {
            get: jest.fn(),
            set: jest.fn(),
            delete: jest.fn(),
            exists: jest.fn(),
            getUserSessions: jest.fn(),
            deleteUserSessions: jest.fn(),
            cleanupExpiredSessions: jest.fn()
        };
        sessionService = new session_service_1.SessionService(mockStorage, 5); // max 5 sessions per user
    });
    describe('createSession', () => {
        it('should create a new session', async () => {
            // Arrange
            const userId = 'user-123';
            const refreshToken = 'refresh-token';
            const expiresIn = 3600;
            mockStorage.getUserSessions.mockResolvedValue(['existing-session']);
            mockStorage.set.mockResolvedValue();
            // Act
            const sessionId = await sessionService.createSession(userId, mockAuthContext, refreshToken, expiresIn);
            // Assert
            expect(sessionId).toBeDefined();
            expect(typeof sessionId).toBe('string');
            expect(mockStorage.set).toHaveBeenCalledWith(sessionId, expect.objectContaining({
                userId,
                userAgent: mockAuthContext.userAgent,
                ipAddress: mockAuthContext.ipAddress
            }), expiresIn);
        });
        it('should enforce session limit', async () => {
            // Arrange
            const userId = 'user-123';
            const refreshToken = 'refresh-token';
            const expiresIn = 3600;
            // Mock 5 existing sessions (at limit)
            const existingSessions = ['session-1', 'session-2', 'session-3', 'session-4', 'session-5'];
            mockStorage.getUserSessions.mockResolvedValue(existingSessions);
            // Mock session data for sorting
            const oldSession = {
                userId,
                refreshToken: 'hashed',
                refreshTokenHash: 'hashed',
                expiresAt: new Date(),
                metadata: { createdAt: '2023-01-01T00:00:00Z' }
            };
            mockStorage.get.mockResolvedValue(oldSession);
            mockStorage.delete.mockResolvedValue();
            mockStorage.set.mockResolvedValue();
            // Act
            const sessionId = await sessionService.createSession(userId, mockAuthContext, refreshToken, expiresIn);
            // Assert
            expect(sessionId).toBeDefined();
            expect(mockStorage.delete).toHaveBeenCalledWith('session-1'); // Oldest session removed
        });
    });
    describe('getSession', () => {
        it('should retrieve session by ID', async () => {
            // Arrange
            const sessionId = 'session-123';
            const sessionData = {
                userId: 'user-123',
                refreshToken: 'hashed-token',
                refreshTokenHash: 'hashed-token',
                expiresAt: new Date()
            };
            mockStorage.get.mockResolvedValue(sessionData);
            // Act
            const result = await sessionService.getSession(sessionId);
            // Assert
            expect(result).toEqual(sessionData);
            expect(mockStorage.get).toHaveBeenCalledWith(sessionId);
        });
    });
    describe('validateSession', () => {
        it('should validate session with matching refresh token', async () => {
            // Arrange
            const sessionId = 'session-123';
            const refreshToken = 'refresh-token';
            const sessionData = {
                userId: 'user-123',
                refreshToken: 'different-token',
                refreshTokenHash: expect.any(String),
                expiresAt: new Date()
            };
            mockStorage.get.mockResolvedValue(sessionData);
            // Act
            const result = await sessionService.validateSession(sessionId, refreshToken);
            // Assert
            expect(result).toBeDefined();
            expect(mockStorage.get).toHaveBeenCalledWith(sessionId);
        });
        it('should return false for non-existent session', async () => {
            // Arrange
            const sessionId = 'non-existent';
            const refreshToken = 'refresh-token';
            mockStorage.get.mockResolvedValue(null);
            // Act
            const result = await sessionService.validateSession(sessionId, refreshToken);
            // Assert
            expect(result).toBe(false);
        });
    });
    describe('refreshSession', () => {
        it('should update session expiration', async () => {
            // Arrange
            const sessionId = 'session-123';
            const expiresIn = 3600;
            const sessionData = {
                userId: 'user-123',
                refreshToken: 'hashed-token',
                refreshTokenHash: 'hashed-token',
                expiresAt: new Date()
            };
            mockStorage.get.mockResolvedValue(sessionData);
            mockStorage.set.mockResolvedValue();
            // Act
            await sessionService.refreshSession(sessionId, expiresIn);
            // Assert
            expect(mockStorage.set).toHaveBeenCalledWith(sessionId, expect.objectContaining({
                expiresAt: expect.any(Date)
            }), expiresIn);
        });
        it('should throw error for non-existent session', async () => {
            // Arrange
            const sessionId = 'non-existent';
            const expiresIn = 3600;
            mockStorage.get.mockResolvedValue(null);
            // Act & Assert
            await expect(sessionService.refreshSession(sessionId, expiresIn))
                .rejects.toThrow('Session not found');
        });
    });
    describe('revokeSession', () => {
        it('should revoke a specific session', async () => {
            // Arrange
            const sessionId = 'session-123';
            mockStorage.delete.mockResolvedValue();
            // Act
            await sessionService.revokeSession(sessionId);
            // Assert
            expect(mockStorage.delete).toHaveBeenCalledWith(sessionId);
        });
    });
    describe('revokeUserSessions', () => {
        it('should revoke all user sessions', async () => {
            // Arrange
            const userId = 'user-123';
            mockStorage.deleteUserSessions.mockResolvedValue();
            // Act
            await sessionService.revokeUserSessions(userId);
            // Assert
            expect(mockStorage.deleteUserSessions).toHaveBeenCalledWith(userId);
        });
    });
    describe('getUserSessions', () => {
        it('should return user session IDs', async () => {
            // Arrange
            const userId = 'user-123';
            const sessionIds = ['session-1', 'session-2'];
            mockStorage.getUserSessions.mockResolvedValue(sessionIds);
            // Act
            const result = await sessionService.getUserSessions(userId);
            // Assert
            expect(result).toEqual(sessionIds);
            expect(mockStorage.getUserSessions).toHaveBeenCalledWith(userId);
        });
    });
    describe('getUserSessionsInfo', () => {
        it('should return detailed session information', async () => {
            // Arrange
            const userId = 'user-123';
            const sessionIds = ['session-1', 'session-2'];
            const sessionData = {
                userId,
                refreshToken: 'hashed',
                refreshTokenHash: 'hashed',
                ipAddress: '127.0.0.1',
                userAgent: 'Test Agent',
                expiresAt: new Date(),
                metadata: { createdAt: new Date().toISOString() }
            };
            mockStorage.getUserSessions.mockResolvedValue(sessionIds);
            mockStorage.get.mockResolvedValue(sessionData);
            // Act
            const result = await sessionService.getUserSessionsInfo(userId);
            // Assert
            expect(result).toHaveLength(2);
            expect(result[0]).toEqual(expect.objectContaining({
                id: 'session-1',
                ipAddress: '127.0.0.1',
                userAgent: 'Test Agent',
                isCurrent: false
            }));
        });
        it('should handle missing sessions gracefully', async () => {
            // Arrange
            const userId = 'user-123';
            const sessionIds = ['session-1', 'session-2'];
            mockStorage.getUserSessions.mockResolvedValue(sessionIds);
            mockStorage.get
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce({
                userId,
                refreshToken: 'hashed',
                refreshTokenHash: 'hashed',
                expiresAt: new Date(),
                metadata: { createdAt: new Date().toISOString() }
            });
            // Act
            const result = await sessionService.getUserSessionsInfo(userId);
            // Assert
            expect(result).toHaveLength(1);
            expect(result[0].id).toBe('session-2');
        });
    });
    describe('static createAuthContext', () => {
        it('should create auth context from request object', () => {
            // Arrange
            const mockReq = {
                ip: '127.0.0.1',
                headers: {
                    'user-agent': 'Test User Agent',
                    'origin': 'http://localhost:3000',
                    'referer': 'http://localhost:3000/',
                    'accept-language': 'en-US'
                }
            };
            // Act
            const result = session_service_1.SessionService.createAuthContext(mockReq);
            // Assert
            expect(result).toEqual({
                ipAddress: '127.0.0.1',
                userAgent: 'Test User Agent',
                origin: 'http://localhost:3000',
                referer: 'http://localhost:3000/',
                acceptLanguage: 'en-US'
            });
        });
        it('should handle missing headers gracefully', () => {
            // Arrange
            const mockReq = {
                headers: {}
            };
            // Act
            const result = session_service_1.SessionService.createAuthContext(mockReq);
            // Assert
            expect(result).toEqual({
                ipAddress: undefined,
                userAgent: undefined,
                origin: undefined,
                referer: undefined,
                acceptLanguage: undefined
            });
        });
    });
});
//# sourceMappingURL=session.service.test.js.map