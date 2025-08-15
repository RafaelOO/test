"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const typeorm_1 = require("typeorm");
const session_repository_1 = require("../../repositories/session.repository");
const User_1 = require("../../database/entities/User");
// Mock TypeORM
jest.mock('typeorm');
describe('SessionRepository', () => {
    let sessionRepository;
    let mockRepository;
    let mockEntityManager;
    const mockSession = {
        id: 'session-123',
        userId: 'user-123',
        accessTokenJti: 'jti-123',
        refreshTokenHash: 'hash-123',
        expiresAt: new Date(Date.now() + 3600000), // 1 hour from now
        ipAddress: '192.168.1.1',
        userAgent: 'test-agent',
        createdAt: new Date(),
        metadata: { device: 'test' },
        user: {},
        isExpired: jest.fn().mockReturnValue(false),
        isValid: jest.fn().mockReturnValue(true),
        getBrowserName: jest.fn().mockReturnValue('Chrome'),
        getOperatingSystem: jest.fn().mockReturnValue('Windows'),
        isMobile: jest.fn().mockReturnValue(false),
        getSessionDuration: jest.fn().mockReturnValue(60),
        toPublicJSON: jest.fn().mockReturnValue({}),
        validate: jest.fn(),
    };
    beforeEach(() => {
        // Create mocked repository
        mockRepository = {
            create: jest.fn(),
            save: jest.fn(),
            findOne: jest.fn(),
            find: jest.fn(),
            count: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
            createQueryBuilder: jest.fn(),
        };
        // Create mocked entity manager
        mockEntityManager = {
            create: jest.fn(),
            save: jest.fn(),
            findOne: jest.fn(),
            query: jest.fn(),
        };
        sessionRepository = new session_repository_1.SessionRepository(mockRepository, mockEntityManager);
        // Reset all mocks
        jest.clearAllMocks();
    });
    describe('createSession', () => {
        it('should create a new session successfully', async () => {
            const createSessionDto = {
                userId: 'user-123',
                accessTokenJti: 'jti-123',
                refreshTokenHash: 'hash-123',
                expiresAt: new Date(Date.now() + 3600000),
                ipAddress: '192.168.1.1',
                userAgent: 'test-agent',
            };
            const createdSession = { ...mockSession, validate: jest.fn() };
            mockRepository.create.mockReturnValue(createdSession);
            mockRepository.save.mockResolvedValue(createdSession);
            const result = await sessionRepository.createSession(createSessionDto);
            expect(mockRepository.create).toHaveBeenCalledWith(createSessionDto);
            expect(createdSession.validate).toHaveBeenCalled();
            expect(mockRepository.save).toHaveBeenCalledWith(createdSession);
            expect(result).toEqual(createdSession);
        });
        it('should throw error if validation fails', async () => {
            const createSessionDto = {
                userId: 'user-123',
                expiresAt: new Date(Date.now() + 3600000),
            };
            const createdSession = {
                ...mockSession,
                validate: jest.fn().mockImplementation(() => {
                    throw new Error('Validation failed');
                })
            };
            mockRepository.create.mockReturnValue(createdSession);
            await expect(sessionRepository.createSession(createSessionDto)).rejects.toThrow('Validation failed');
        });
    });
    describe('findById', () => {
        it('should find session by ID without user relation', async () => {
            mockRepository.findOne.mockResolvedValue(mockSession);
            const result = await sessionRepository.findById('session-123');
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { id: 'session-123' },
            });
            expect(result).toEqual(mockSession);
        });
        it('should find session by ID with user relation', async () => {
            mockRepository.findOne.mockResolvedValue(mockSession);
            const result = await sessionRepository.findById('session-123', true);
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { id: 'session-123' },
                relations: ['user'],
            });
            expect(result).toEqual(mockSession);
        });
        it('should return null if session not found', async () => {
            mockRepository.findOne.mockResolvedValue(null);
            const result = await sessionRepository.findById('non-existent');
            expect(result).toBeNull();
        });
    });
    describe('findByToken', () => {
        it('should find session by refresh token hash', async () => {
            mockRepository.findOne.mockResolvedValue(mockSession);
            const result = await sessionRepository.findByToken('hash-123');
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { refreshTokenHash: 'hash-123' },
                relations: ['user'],
            });
            expect(result).toEqual(mockSession);
        });
    });
    describe('findByAccessTokenJti', () => {
        it('should find session by access token JTI', async () => {
            mockRepository.findOne.mockResolvedValue(mockSession);
            const result = await sessionRepository.findByAccessTokenJti('jti-123');
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { accessTokenJti: 'jti-123' },
                relations: ['user'],
            });
            expect(result).toEqual(mockSession);
        });
    });
    describe('updateSession', () => {
        it('should update session successfully', async () => {
            const updateData = {
                refreshTokenHash: 'new-hash',
                metadata: { newField: 'value' },
            };
            const existingSession = {
                ...mockSession,
                validate: jest.fn(),
                metadata: { oldField: 'old' },
            };
            mockRepository.findOne.mockResolvedValue(existingSession);
            mockRepository.save.mockResolvedValue({
                ...existingSession,
                ...updateData,
                metadata: { ...existingSession.metadata, ...updateData.metadata },
            });
            const result = await sessionRepository.updateSession('session-123', updateData);
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { id: 'session-123' },
            });
            expect(existingSession.validate).toHaveBeenCalled();
            expect(mockRepository.save).toHaveBeenCalled();
            expect(result.refreshTokenHash).toBe('new-hash');
        });
        it('should throw error if session not found', async () => {
            mockRepository.findOne.mockResolvedValue(null);
            await expect(sessionRepository.updateSession('non-existent', { refreshTokenHash: 'new-hash' })).rejects.toThrow('Session with ID non-existent not found');
        });
    });
    describe('deleteSession', () => {
        it('should delete session successfully', async () => {
            mockRepository.delete.mockResolvedValue({ affected: 1 });
            await sessionRepository.deleteSession('session-123');
            expect(mockRepository.delete).toHaveBeenCalledWith('session-123');
        });
        it('should throw error if session not found', async () => {
            mockRepository.delete.mockResolvedValue({ affected: 0 });
            await expect(sessionRepository.deleteSession('non-existent')).rejects.toThrow('Session with ID non-existent not found');
        });
    });
    describe('findUserSessions', () => {
        it('should find user sessions with default options', async () => {
            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([mockSession]),
            };
            mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
            const result = await sessionRepository.findUserSessions('user-123');
            expect(mockRepository.createQueryBuilder).toHaveBeenCalledWith('session');
            expect(mockQueryBuilder.where).toHaveBeenCalledWith('session.user_id = :userId', {
                userId: 'user-123',
            });
            expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith('session.created_at', 'DESC');
            expect(result).toEqual([mockSession]);
        });
        it('should find user sessions with custom options', async () => {
            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                leftJoinAndSelect: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockReturnThis(),
                limit: jest.fn().mockReturnThis(),
                offset: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([mockSession]),
            };
            mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
            const options = {
                includeUser: true,
                sortBy: 'expiresAt',
                sortOrder: 'ASC',
                limit: 10,
                offset: 5,
            };
            await sessionRepository.findUserSessions('user-123', options);
            expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith('session.user', 'user');
            expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith('session.expiresAt', 'ASC');
            expect(mockQueryBuilder.limit).toHaveBeenCalledWith(10);
            expect(mockQueryBuilder.offset).toHaveBeenCalledWith(5);
        });
    });
    describe('findActiveUserSessions', () => {
        it('should find active sessions for user', async () => {
            mockRepository.find.mockResolvedValue([mockSession]);
            const result = await sessionRepository.findActiveUserSessions('user-123');
            expect(mockRepository.find).toHaveBeenCalledWith({
                where: {
                    userId: 'user-123',
                    expiresAt: (0, typeorm_1.MoreThan)(expect.any(Date)),
                },
                order: { createdAt: 'DESC' },
                relations: ['user'],
            });
            expect(result).toEqual([mockSession]);
        });
    });
    describe('invalidateUserSessions', () => {
        it('should invalidate all user sessions', async () => {
            mockRepository.update.mockResolvedValue({ affected: 3 });
            await sessionRepository.invalidateUserSessions('user-123');
            expect(mockRepository.update).toHaveBeenCalledWith({ userId: 'user-123' }, { expiresAt: expect.any(Date) });
        });
    });
    describe('invalidateSession', () => {
        it('should invalidate specific session', async () => {
            mockRepository.update.mockResolvedValue({ affected: 1 });
            await sessionRepository.invalidateSession('session-123');
            expect(mockRepository.update).toHaveBeenCalledWith({ id: 'session-123' }, { expiresAt: expect.any(Date) });
        });
    });
    describe('revokeSession', () => {
        it('should revoke session by token hash', async () => {
            mockRepository.update.mockResolvedValue({ affected: 1 });
            await sessionRepository.revokeSession('hash-123');
            expect(mockRepository.update).toHaveBeenCalledWith({ refreshTokenHash: 'hash-123' }, { expiresAt: expect.any(Date) });
        });
    });
    describe('deleteExpiredSessions', () => {
        it('should delete expired sessions', async () => {
            mockRepository.delete.mockResolvedValue({ affected: 5 });
            const result = await sessionRepository.deleteExpiredSessions();
            expect(mockRepository.delete).toHaveBeenCalledWith({
                expiresAt: (0, typeorm_1.LessThan)(expect.any(Date)),
            });
            expect(result).toBe(5);
        });
    });
    describe('deleteOldSessions', () => {
        it('should delete old sessions before date', async () => {
            const beforeDate = new Date('2023-01-01');
            mockRepository.delete.mockResolvedValue({ affected: 10 });
            const result = await sessionRepository.deleteOldSessions(beforeDate);
            expect(mockRepository.delete).toHaveBeenCalledWith({
                createdAt: (0, typeorm_1.LessThan)(beforeDate),
            });
            expect(result).toBe(10);
        });
    });
    describe('cleanupOldSessions', () => {
        it('should cleanup sessions older than specified days', async () => {
            mockRepository.delete.mockResolvedValue({ affected: 7 });
            const result = await sessionRepository.cleanupOldSessions(30);
            expect(mockRepository.delete).toHaveBeenCalledWith({
                createdAt: (0, typeorm_1.LessThan)(expect.any(Date)),
            });
            expect(result).toBe(7);
        });
    });
    describe('countActiveSessions', () => {
        it('should count active sessions for user', async () => {
            mockRepository.count.mockResolvedValue(3);
            const result = await sessionRepository.countActiveSessions('user-123');
            expect(mockRepository.count).toHaveBeenCalledWith({
                where: {
                    userId: 'user-123',
                    expiresAt: (0, typeorm_1.MoreThan)(expect.any(Date)),
                },
            });
            expect(result).toBe(3);
        });
    });
    describe('getOldestSession', () => {
        it('should get oldest active session', async () => {
            mockRepository.findOne.mockResolvedValue(mockSession);
            const result = await sessionRepository.getOldestSession('user-123');
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: {
                    userId: 'user-123',
                    expiresAt: (0, typeorm_1.MoreThan)(expect.any(Date)),
                },
                order: { createdAt: 'ASC' },
            });
            expect(result).toEqual(mockSession);
        });
    });
    describe('enforceSessionLimit', () => {
        it('should not remove sessions if within limit', async () => {
            const sessions = [mockSession];
            mockRepository.find.mockResolvedValue(sessions);
            await sessionRepository.enforceSessionLimit('user-123', 5);
            expect(mockRepository.delete).not.toHaveBeenCalled();
        });
        it('should remove excess sessions', async () => {
            const sessions = Array(6).fill(null).map((_, i) => ({
                ...mockSession,
                id: `session-${i}`,
                createdAt: new Date(Date.now() - i * 1000),
            }));
            mockRepository.find.mockResolvedValue(sessions);
            mockRepository.delete.mockResolvedValue({ affected: 1 });
            await sessionRepository.enforceSessionLimit('user-123', 3);
            expect(mockRepository.delete).toHaveBeenCalledWith(['session-0', 'session-1', 'session-2']);
        });
    });
    describe('getSessionLimitForUser', () => {
        it('should return limit based on user plan', async () => {
            const mockUser = {
                plan: 'premium',
            };
            mockEntityManager.findOne.mockResolvedValue(mockUser);
            const result = await sessionRepository.getSessionLimitForUser('user-123');
            expect(mockEntityManager.findOne).toHaveBeenCalledWith(User_1.User, {
                where: { id: 'user-123' },
            });
            expect(result).toBe(10);
        });
        it('should return default limit if user not found', async () => {
            mockEntityManager.findOne.mockResolvedValue(null);
            const result = await sessionRepository.getSessionLimitForUser('user-123');
            expect(result).toBe(5);
        });
        it('should handle different user plans', async () => {
            const plans = [
                { plan: 'free', expected: 3 },
                { plan: 'premium', expected: 10 },
                { plan: 'enterprise', expected: 25 },
                { plan: 'unknown', expected: 5 },
            ];
            for (const { plan, expected } of plans) {
                mockEntityManager.findOne.mockResolvedValue({ plan });
                const result = await sessionRepository.getSessionLimitForUser('user-123');
                expect(result).toBe(expected);
            }
        });
    });
    describe('findSessionsByDevice', () => {
        it('should find sessions by device ID', async () => {
            mockRepository.find.mockResolvedValue([mockSession]);
            const result = await sessionRepository.findSessionsByDevice('user-123', 'device-123');
            expect(mockRepository.find).toHaveBeenCalledWith({
                where: {
                    userId: 'user-123',
                    metadata: {
                        deviceId: 'device-123',
                    },
                },
                order: { createdAt: 'DESC' },
            });
            expect(result).toEqual([mockSession]);
        });
    });
    describe('findSessionsByIP', () => {
        it('should find sessions by IP address', async () => {
            mockRepository.find.mockResolvedValue([mockSession]);
            const result = await sessionRepository.findSessionsByIP('user-123', '192.168.1.1');
            expect(mockRepository.find).toHaveBeenCalledWith({
                where: {
                    userId: 'user-123',
                    ipAddress: '192.168.1.1',
                },
                order: { createdAt: 'DESC' },
            });
            expect(result).toEqual([mockSession]);
        });
    });
    describe('updateSessionActivity', () => {
        it('should update session activity metadata', async () => {
            const existingSession = {
                ...mockSession,
                metadata: { oldField: 'value' },
            };
            mockRepository.findOne.mockResolvedValue(existingSession);
            mockRepository.save.mockResolvedValue(existingSession);
            await sessionRepository.updateSessionActivity('session-123');
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { id: 'session-123' },
            });
            expect(mockRepository.save).toHaveBeenCalledWith(expect.objectContaining({
                metadata: expect.objectContaining({
                    lastActivity: expect.any(String),
                    activityCount: 1,
                    oldField: 'value',
                }),
            }));
        });
        it('should not throw if session not found', async () => {
            mockRepository.findOne.mockResolvedValue(null);
            await expect(sessionRepository.updateSessionActivity('non-existent')).resolves.not.toThrow();
        });
    });
    describe('getSessionStats', () => {
        it('should return session statistics for user', async () => {
            const allSessions = [
                { ...mockSession, id: 'session-1', isExpired: () => false, getSessionDuration: () => 30 },
                { ...mockSession, id: 'session-2', isExpired: () => true, getSessionDuration: () => 60 },
                { ...mockSession, id: 'session-3', isExpired: () => true, getSessionDuration: () => 45 },
            ];
            const activeSessions = [allSessions[0]];
            mockRepository.createQueryBuilder.mockReturnValue({
                where: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue(allSessions),
            });
            mockRepository.find.mockResolvedValue(activeSessions);
            const result = await sessionRepository.getSessionStats('user-123');
            expect(result).toEqual({
                totalSessions: 3,
                activeSessions: 1,
                expiredSessions: 2,
                averageDuration: 52.5, // (60 + 45) / 2
                uniqueDevices: 0, // No deviceId in metadata
                uniqueIPs: 1, // All have same IP
            });
        });
    });
    describe('findSuspiciousSessions', () => {
        it('should detect suspicious sessions with multiple IPs', async () => {
            const suspiciousSessions = [
                { ...mockSession, ipAddress: '192.168.1.1' },
                { ...mockSession, ipAddress: '192.168.1.2' },
                { ...mockSession, ipAddress: '192.168.1.3' },
                { ...mockSession, ipAddress: '192.168.1.4' },
            ];
            mockRepository.find.mockResolvedValue(suspiciousSessions);
            const result = await sessionRepository.findSuspiciousSessions('user-123', 24);
            expect(mockRepository.find).toHaveBeenCalledWith({
                where: {
                    userId: 'user-123',
                    createdAt: (0, typeorm_1.MoreThan)(expect.any(Date)),
                },
                order: { createdAt: 'DESC' },
            });
            expect(result).toEqual(suspiciousSessions);
        });
        it('should not flag sessions with few IPs as suspicious', async () => {
            const normalSessions = [
                { ...mockSession, ipAddress: '192.168.1.1' },
                { ...mockSession, ipAddress: '192.168.1.1' },
            ];
            mockRepository.find.mockResolvedValue(normalSessions);
            const result = await sessionRepository.findSuspiciousSessions('user-123', 24);
            expect(result).toEqual([]);
        });
    });
    describe('detectConcurrentLogins', () => {
        it('should detect concurrent logins from different IPs', async () => {
            const concurrentSessions = [
                { ...mockSession, ipAddress: '192.168.1.1' },
                { ...mockSession, ipAddress: '192.168.1.2' },
            ];
            mockRepository.find.mockResolvedValue(concurrentSessions);
            const result = await sessionRepository.detectConcurrentLogins('user-123');
            expect(result).toEqual(concurrentSessions);
        });
        it('should not flag sessions from same IP', async () => {
            const sameSessions = [
                { ...mockSession, ipAddress: '192.168.1.1' },
                { ...mockSession, ipAddress: '192.168.1.1' },
            ];
            mockRepository.find.mockResolvedValue(sameSessions);
            const result = await sessionRepository.detectConcurrentLogins('user-123');
            expect(result).toEqual([]);
        });
    });
    describe('getGlobalSessionAnalytics', () => {
        it('should return global session analytics', async () => {
            const sessions = Array(5).fill(null).map((_, i) => ({
                ...mockSession,
                id: `session-${i}`,
                userId: `user-${i % 2}`, // 2 unique users
                createdAt: new Date(2023, 0, 1, i * 2), // Different hours
                isExpired: () => i < 2, // First 2 are active
                getBrowserName: () => i < 3 ? 'Chrome' : 'Firefox',
                getOperatingSystem: () => i < 2 ? 'Windows' : 'macOS',
            }));
            mockRepository.find.mockResolvedValue(sessions);
            const result = await sessionRepository.getGlobalSessionAnalytics(30);
            expect(result).toEqual({
                totalActiveSessions: 2,
                totalUsers: 2,
                averageSessionsPerUser: 2.5,
                topBrowsers: [
                    { browser: 'Chrome', count: 3 },
                    { browser: 'Firefox', count: 2 },
                ],
                topOS: [
                    { os: 'macOS', count: 3 },
                    { os: 'Windows', count: 2 },
                ],
                sessionsByHour: expect.any(Array),
            });
        });
    });
});
//# sourceMappingURL=session.repository.test.js.map