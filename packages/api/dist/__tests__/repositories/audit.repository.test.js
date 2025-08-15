"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const typeorm_1 = require("typeorm");
const audit_repository_1 = require("../../repositories/audit.repository");
const AuditLog_1 = require("../../database/entities/AuditLog");
// Mock TypeORM
jest.mock('typeorm');
describe('AuditRepository', () => {
    let auditRepository;
    let mockRepository;
    let mockEntityManager;
    const mockAuditLog = {
        id: 'audit-123',
        userId: 'user-123',
        action: AuditLog_1.AuditAction.LOGIN,
        resource: 'session',
        resourceId: 'session-123',
        details: { method: 'cognito' },
        ipAddress: '192.168.1.1',
        userAgent: 'test-agent',
        createdAt: new Date(),
        metadata: { source: 'test' },
        user: undefined,
        isSecurityEvent: jest.fn().mockReturnValue(false),
        isAuthEvent: jest.fn().mockReturnValue(true),
        getDescription: jest.fn().mockReturnValue('User logged in'),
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
            delete: jest.fn(),
            createQueryBuilder: jest.fn(),
        };
        // Create mocked entity manager
        mockEntityManager = {
            create: jest.fn(),
            save: jest.fn(),
            query: jest.fn(),
        };
        auditRepository = new audit_repository_1.AuditRepository(mockRepository, mockEntityManager);
        // Reset all mocks
        jest.clearAllMocks();
    });
    describe('logAuthEvent', () => {
        it('should log auth event successfully', async () => {
            const authEventDto = {
                userId: 'user-123',
                action: AuditLog_1.AuditAction.LOGIN,
                resource: 'session',
                resourceId: 'session-123',
                details: { method: 'cognito' },
                ipAddress: '192.168.1.1',
                userAgent: 'test-agent',
            };
            const createdLog = { ...mockAuditLog, validate: jest.fn() };
            mockRepository.create.mockReturnValue(createdLog);
            mockRepository.save.mockResolvedValue(createdLog);
            const result = await auditRepository.logAuthEvent(authEventDto);
            expect(mockRepository.create).toHaveBeenCalledWith({
                ...authEventDto,
                metadata: {
                    ...authEventDto.metadata,
                    eventType: 'auth',
                    timestamp: expect.any(String),
                },
            });
            expect(createdLog.validate).toHaveBeenCalled();
            expect(mockRepository.save).toHaveBeenCalledWith(createdLog);
            expect(result).toEqual(createdLog);
        });
    });
    describe('logSecurityEvent', () => {
        it('should log security event with enhanced details', async () => {
            const securityEventDto = {
                userId: 'user-123',
                action: AuditLog_1.AuditAction.FAILED_LOGIN,
                severity: 'high',
                alertType: 'brute_force',
                riskScore: 85,
                ipAddress: '192.168.1.1',
            };
            const createdLog = { ...mockAuditLog, validate: jest.fn() };
            mockRepository.create.mockReturnValue(createdLog);
            mockRepository.save.mockResolvedValue(createdLog);
            const result = await auditRepository.logSecurityEvent(securityEventDto);
            expect(mockRepository.create).toHaveBeenCalledWith({
                ...securityEventDto,
                details: {
                    ...securityEventDto.details,
                    severity: 'high',
                    alertType: 'brute_force',
                    riskScore: 85,
                    timestamp: expect.any(String),
                },
                metadata: {
                    ...securityEventDto.metadata,
                    eventType: 'security',
                    requiresReview: true, // high severity
                },
            });
            expect(result).toEqual(createdLog);
        });
        it('should not require review for low/medium severity', async () => {
            const securityEventDto = {
                action: AuditLog_1.AuditAction.RATE_LIMIT_EXCEEDED,
                severity: 'medium',
                alertType: 'rate_limit',
            };
            const createdLog = { ...mockAuditLog, validate: jest.fn() };
            mockRepository.create.mockReturnValue(createdLog);
            mockRepository.save.mockResolvedValue(createdLog);
            await auditRepository.logSecurityEvent(securityEventDto);
            expect(mockRepository.create).toHaveBeenCalledWith(expect.objectContaining({
                metadata: expect.objectContaining({
                    requiresReview: false,
                }),
            }));
        });
    });
    describe('logAccessEvent', () => {
        it('should log API access event', async () => {
            const accessEventDto = {
                userId: 'user-123',
                method: 'POST',
                endpoint: '/api/stamps',
                statusCode: 201,
                responseTime: 150,
                ipAddress: '192.168.1.1',
            };
            const createdLog = { ...mockAuditLog, validate: jest.fn() };
            mockRepository.create.mockReturnValue(createdLog);
            mockRepository.save.mockResolvedValue(createdLog);
            const result = await auditRepository.logAccessEvent(accessEventDto);
            expect(mockRepository.create).toHaveBeenCalledWith({
                userId: 'user-123',
                action: AuditLog_1.AuditAction.API_CALL,
                resource: 'api',
                resourceId: '/api/stamps',
                details: {
                    method: 'POST',
                    endpoint: '/api/stamps',
                    statusCode: 201,
                    responseTime: 150,
                },
                ipAddress: '192.168.1.1',
                userAgent: undefined,
                metadata: {
                    eventType: 'access',
                    timestamp: expect.any(String),
                },
            });
            expect(result).toEqual(createdLog);
        });
    });
    describe('logBatchEvents', () => {
        it('should log multiple events in batch', async () => {
            const events = [
                {
                    userId: 'user-1',
                    action: AuditLog_1.AuditAction.LOGIN,
                    ipAddress: '192.168.1.1',
                },
                {
                    userId: 'user-2',
                    action: AuditLog_1.AuditAction.LOGOUT,
                    ipAddress: '192.168.1.2',
                },
            ];
            const createdLogs = events.map((_, i) => ({
                ...mockAuditLog,
                id: `audit-${i}`,
                validate: jest.fn()
            }));
            mockRepository.create.mockImplementation((data) => ({
                ...mockAuditLog,
                ...data,
                validate: jest.fn()
            }));
            mockRepository.save.mockResolvedValue(createdLogs);
            const result = await auditRepository.logBatchEvents(events);
            expect(mockRepository.create).toHaveBeenCalledTimes(2);
            expect(mockRepository.save).toHaveBeenCalledWith(expect.arrayContaining([
                expect.objectContaining({
                    userId: 'user-1',
                    action: AuditLog_1.AuditAction.LOGIN,
                }),
                expect.objectContaining({
                    userId: 'user-2',
                    action: AuditLog_1.AuditAction.LOGOUT,
                }),
            ]));
            expect(result).toEqual(createdLogs);
        });
        it('should validate all logs before saving', async () => {
            const events = [
                { action: AuditLog_1.AuditAction.LOGIN },
                { action: AuditLog_1.AuditAction.LOGOUT },
            ];
            const createdLogs = events.map(() => ({
                ...mockAuditLog,
                validate: jest.fn()
            }));
            mockRepository.create.mockImplementation(() => createdLogs[0]);
            mockRepository.save.mockResolvedValue(createdLogs);
            await auditRepository.logBatchEvents(events);
            createdLogs.forEach(log => {
                expect(log.validate).toHaveBeenCalled();
            });
        });
    });
    describe('findByUser', () => {
        it('should find audit logs by user with default options', async () => {
            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([mockAuditLog]),
            };
            mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
            const result = await auditRepository.findByUser('user-123');
            expect(mockRepository.createQueryBuilder).toHaveBeenCalledWith('audit');
            expect(mockQueryBuilder.where).toHaveBeenCalledWith('audit.user_id = :userId', {
                userId: 'user-123',
            });
            expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith('audit.created_at', 'DESC');
            expect(result).toEqual([mockAuditLog]);
        });
        it('should find audit logs with custom options', async () => {
            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                leftJoinAndSelect: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockReturnThis(),
                limit: jest.fn().mockReturnThis(),
                offset: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([mockAuditLog]),
            };
            mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
            const options = {
                includeUser: true,
                dateRange: {
                    start: new Date('2023-01-01'),
                    end: new Date('2023-01-31'),
                },
                sortBy: 'action',
                sortOrder: 'ASC',
                limit: 50,
                offset: 10,
            };
            await auditRepository.findByUser('user-123', options);
            expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith('audit.user', 'user');
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('audit.created_at BETWEEN :start AND :end', {
                start: options.dateRange.start,
                end: options.dateRange.end,
            });
            expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith('audit.action', 'ASC');
            expect(mockQueryBuilder.limit).toHaveBeenCalledWith(50);
            expect(mockQueryBuilder.offset).toHaveBeenCalledWith(10);
        });
    });
    describe('findByAction', () => {
        it('should find audit logs by action', async () => {
            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([mockAuditLog]),
            };
            mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
            const result = await auditRepository.findByAction(AuditLog_1.AuditAction.LOGIN);
            expect(mockQueryBuilder.where).toHaveBeenCalledWith('audit.action = :action', {
                action: AuditLog_1.AuditAction.LOGIN,
            });
            expect(result).toEqual([mockAuditLog]);
        });
    });
    describe('findByDateRange', () => {
        it('should find audit logs by date range', async () => {
            const start = new Date('2023-01-01');
            const end = new Date('2023-01-31');
            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([mockAuditLog]),
            };
            mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
            const result = await auditRepository.findByDateRange(start, end);
            expect(mockQueryBuilder.where).toHaveBeenCalledWith('audit.created_at BETWEEN :start AND :end', { start, end });
            expect(result).toEqual([mockAuditLog]);
        });
    });
    describe('findSuspiciousActivity', () => {
        it('should find suspicious activities for all users', async () => {
            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockReturnThis(),
                leftJoinAndSelect: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([mockAuditLog]),
            };
            mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
            const result = await auditRepository.findSuspiciousActivity();
            expect(mockQueryBuilder.where).toHaveBeenCalledWith('audit.action IN (:...suspiciousActions)', {
                suspiciousActions: [
                    AuditLog_1.AuditAction.SUSPICIOUS_ACTIVITY,
                    AuditLog_1.AuditAction.FAILED_LOGIN,
                    AuditLog_1.AuditAction.RATE_LIMIT_EXCEEDED,
                    AuditLog_1.AuditAction.SECURITY_ALERT,
                ],
            });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('audit.created_at >= :yesterday', expect.objectContaining({
                yesterday: expect.any(Date),
            }));
            expect(result).toEqual([mockAuditLog]);
        });
        it('should find suspicious activities for specific user', async () => {
            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockReturnThis(),
                leftJoinAndSelect: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([mockAuditLog]),
            };
            mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
            await auditRepository.findSuspiciousActivity('user-123');
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('audit.user_id = :userId', { userId: 'user-123' });
        });
    });
    describe('getLoginAttempts', () => {
        it('should count login attempts for user since date', async () => {
            const since = new Date('2023-01-01');
            mockRepository.count.mockResolvedValue(5);
            const result = await auditRepository.getLoginAttempts('user-123', since);
            expect(mockRepository.count).toHaveBeenCalledWith({
                where: {
                    userId: 'user-123',
                    action: (0, typeorm_1.In)([AuditLog_1.AuditAction.LOGIN, AuditLog_1.AuditAction.FAILED_LOGIN]),
                    createdAt: (0, typeorm_1.MoreThan)(since),
                },
            });
            expect(result).toBe(5);
        });
    });
    describe('getFailedLoginAttempts', () => {
        it('should get failed login attempts since date', async () => {
            const since = new Date('2023-01-01');
            mockRepository.find.mockResolvedValue([mockAuditLog]);
            const result = await auditRepository.getFailedLoginAttempts(since);
            expect(mockRepository.find).toHaveBeenCalledWith({
                where: {
                    action: AuditLog_1.AuditAction.FAILED_LOGIN,
                    createdAt: (0, typeorm_1.MoreThan)(since),
                },
                order: { createdAt: 'DESC' },
                relations: ['user'],
            });
            expect(result).toEqual([mockAuditLog]);
        });
    });
    describe('getSecurityEvents', () => {
        it('should get security events by type', async () => {
            const since = new Date('2023-01-01');
            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockReturnThis(),
                leftJoinAndSelect: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([mockAuditLog]),
            };
            mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
            const result = await auditRepository.getSecurityEvents('brute_force', since);
            expect(mockQueryBuilder.where).toHaveBeenCalledWith('audit.action = :action', {
                action: AuditLog_1.AuditAction.SECURITY_ALERT,
            });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('audit.created_at >= :since', {
                since,
            });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith("audit.details->>'alertType' = :type", { type: 'brute_force' });
            expect(result).toEqual([mockAuditLog]);
        });
    });
    describe('getAuditAnalytics', () => {
        it('should return comprehensive audit analytics', async () => {
            const mockEvents = [
                {
                    ...mockAuditLog,
                    action: AuditLog_1.AuditAction.LOGIN,
                    ipAddress: '192.168.1.1',
                    createdAt: new Date(2023, 0, 1, 10), // 10 AM
                    user: { email: 'user1@test.com' },
                    isSecurityEvent: () => false,
                },
                {
                    ...mockAuditLog,
                    action: AuditLog_1.AuditAction.FAILED_LOGIN,
                    ipAddress: '192.168.1.2',
                    createdAt: new Date(2023, 0, 1, 14), // 2 PM
                    user: { email: 'user2@test.com' },
                    isSecurityEvent: () => true,
                    details: { alertType: 'brute_force' },
                },
            ];
            mockRepository.find.mockResolvedValue(mockEvents);
            const result = await auditRepository.getAuditAnalytics(30);
            expect(result).toEqual({
                totalEvents: 2,
                eventsByAction: {
                    [AuditLog_1.AuditAction.LOGIN]: 1,
                    [AuditLog_1.AuditAction.FAILED_LOGIN]: 1,
                },
                eventsByHour: expect.any(Array),
                topUsers: [
                    { userId: 'user-123', count: 2, userEmail: undefined },
                ],
                securityEventsByType: {
                    brute_force: 1,
                },
                failedLoginsByIP: [
                    { ipAddress: '192.168.1.2', count: 1 },
                ],
                suspiciousActivities: 0,
            });
            expect(result.eventsByHour).toHaveLength(24);
            expect(result.eventsByHour[10]).toEqual({ hour: 10, count: 1 });
            expect(result.eventsByHour[14]).toEqual({ hour: 14, count: 1 });
        });
    });
    describe('exportUserAuditLogs', () => {
        it('should export all audit logs for user', async () => {
            mockRepository.find.mockResolvedValue([mockAuditLog]);
            const result = await auditRepository.exportUserAuditLogs('user-123');
            expect(mockRepository.find).toHaveBeenCalledWith({
                where: { userId: 'user-123' },
                order: { createdAt: 'ASC' },
                relations: ['user'],
            });
            expect(result).toEqual([mockAuditLog]);
        });
    });
    describe('anonymizeOldLogs', () => {
        it('should anonymize old audit logs', async () => {
            const beforeDate = new Date('2023-01-01');
            const mockQueryBuilder = {
                update: jest.fn().mockReturnThis(),
                set: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                execute: jest.fn().mockResolvedValue({ affected: 10 }),
            };
            mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
            const result = await auditRepository.anonymizeOldLogs(beforeDate);
            expect(mockQueryBuilder.update).toHaveBeenCalledWith(AuditLog_1.AuditLog);
            expect(mockQueryBuilder.set).toHaveBeenCalledWith({
                userId: null,
                ipAddress: null,
                userAgent: null,
                details: expect.any(Function),
                metadata: expect.any(Function),
            });
            expect(mockQueryBuilder.where).toHaveBeenCalledWith('created_at < :beforeDate', {
                beforeDate,
            });
            expect(result).toBe(10);
        });
    });
    describe('deleteOldLogs', () => {
        it('should delete old audit logs', async () => {
            const beforeDate = new Date('2023-01-01');
            mockRepository.delete.mockResolvedValue({ affected: 5 });
            const result = await auditRepository.deleteOldLogs(beforeDate);
            expect(mockRepository.delete).toHaveBeenCalledWith({
                createdAt: (0, typeorm_1.MoreThan)(beforeDate),
            });
            expect(result).toBe(5);
        });
    });
    describe('getRecentLogs', () => {
        it('should get recent logs with default limit', async () => {
            mockRepository.find.mockResolvedValue([mockAuditLog]);
            const result = await auditRepository.getRecentLogs();
            expect(mockRepository.find).toHaveBeenCalledWith({
                order: { createdAt: 'DESC' },
                take: 100,
                relations: ['user'],
            });
            expect(result).toEqual([mockAuditLog]);
        });
        it('should get recent logs with custom limit', async () => {
            mockRepository.find.mockResolvedValue([mockAuditLog]);
            await auditRepository.getRecentLogs(50);
            expect(mockRepository.find).toHaveBeenCalledWith({
                order: { createdAt: 'DESC' },
                take: 50,
                relations: ['user'],
            });
        });
    });
    describe('countLogsByType', () => {
        it('should count logs by type since date', async () => {
            const since = new Date('2023-01-01');
            mockRepository.count.mockResolvedValue(15);
            const result = await auditRepository.countLogsByType('login', since);
            expect(mockRepository.count).toHaveBeenCalledWith({
                where: {
                    action: 'login',
                    createdAt: (0, typeorm_1.MoreThan)(since),
                },
            });
            expect(result).toBe(15);
        });
    });
    describe('getAuditStats', () => {
        it('should return audit statistics', async () => {
            // Mock total logs count
            mockRepository.count
                .mockResolvedValueOnce(1000) // totalLogs
                .mockResolvedValueOnce(50) // logsToday
                .mockResolvedValueOnce(25); // securityEvents
            // Mock unique users count
            mockRepository.createQueryBuilder.mockReturnValueOnce({
                select: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                getRawOne: jest.fn().mockResolvedValue({ count: '100' }),
            });
            // Mock top actions
            mockRepository.createQueryBuilder.mockReturnValueOnce({
                select: jest.fn().mockReturnThis(),
                addSelect: jest.fn().mockReturnThis(),
                groupBy: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockReturnThis(),
                limit: jest.fn().mockReturnThis(),
                getRawMany: jest.fn().mockResolvedValue([
                    { action: 'login', count: '500' },
                    { action: 'logout', count: '300' },
                ]),
            });
            const result = await auditRepository.getAuditStats();
            expect(result).toEqual({
                totalLogs: 1000,
                logsToday: 50,
                uniqueUsers: 100,
                securityEvents: 25,
                avgLogsPerUser: 10,
                topActions: [
                    { action: 'login', count: 500 },
                    { action: 'logout', count: 300 },
                ],
            });
        });
    });
    describe('detectBruteForceAttacks', () => {
        it('should detect brute force attacks', async () => {
            const mockQueryBuilder = {
                select: jest.fn().mockReturnThis(),
                addSelect: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                groupBy: jest.fn().mockReturnThis(),
                having: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockReturnThis(),
                getRawMany: jest.fn().mockResolvedValue([
                    {
                        ipAddress: '192.168.1.100',
                        attempts: '10',
                        lastAttempt: new Date().toISOString(),
                    },
                ]),
            };
            mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
            const result = await auditRepository.detectBruteForceAttacks(15);
            expect(mockQueryBuilder.where).toHaveBeenCalledWith('audit.action = :action', {
                action: AuditLog_1.AuditAction.FAILED_LOGIN,
            });
            expect(mockQueryBuilder.having).toHaveBeenCalledWith('COUNT(*) >= 5');
            expect(result).toEqual([
                {
                    ipAddress: '192.168.1.100',
                    attempts: 10,
                    lastAttempt: expect.any(Date),
                },
            ]);
        });
    });
    describe('detectUnusualAccessPatterns', () => {
        it('should detect unusual access patterns for user', async () => {
            // Mock recent user logs
            const recentLogs = [
                { ...mockAuditLog, ipAddress: '192.168.1.100' },
                { ...mockAuditLog, ipAddress: '192.168.1.101' },
                { ...mockAuditLog, ipAddress: '192.168.1.102' },
                { ...mockAuditLog, ipAddress: '192.168.1.103' },
            ];
            // Mock historical logs
            const historicalLogs = [
                { ...mockAuditLog, ipAddress: '192.168.1.100' },
                { ...mockAuditLog, ipAddress: '192.168.1.100' },
            ];
            // Mock off-hours logs (weekend/night)
            const offHoursLogs = [
                { ...mockAuditLog, createdAt: new Date(2023, 0, 1, 2) }, // 2 AM
                { ...mockAuditLog, createdAt: new Date(2023, 0, 7, 14) }, // Sunday
            ];
            mockRepository.createQueryBuilder
                .mockReturnValueOnce({
                where: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue(recentLogs),
            })
                .mockReturnValueOnce({
                where: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue(historicalLogs),
            });
            // Mock findByUser to return off-hours logs
            jest.spyOn(auditRepository, 'findByUser')
                .mockResolvedValueOnce(recentLogs)
                .mockResolvedValueOnce(offHoursLogs);
            const result = await auditRepository.detectUnusualAccessPatterns('user-123', 24);
            expect(result).toEqual({
                unusualIPs: ['192.168.1.101', '192.168.1.102', '192.168.1.103'],
                rapidLocationChanges: true, // 4 different IPs
                offHoursAccess: 2,
            });
        });
    });
    describe('createSecurityAlert', () => {
        it('should create security alert', async () => {
            const createdLog = { ...mockAuditLog, validate: jest.fn() };
            mockRepository.create.mockReturnValue(createdLog);
            mockRepository.save.mockResolvedValue(createdLog);
            const result = await auditRepository.createSecurityAlert('user-123', 'brute_force', { attempts: 10 }, 'high');
            expect(mockRepository.create).toHaveBeenCalledWith({
                userId: 'user-123',
                action: AuditLog_1.AuditAction.SECURITY_ALERT,
                resource: 'security',
                details: { attempts: 10 },
                severity: 'high',
                alertType: 'brute_force',
            });
            expect(result).toEqual(createdLog);
        });
    });
    describe('error handling', () => {
        it('should handle database errors gracefully', async () => {
            mockRepository.save.mockRejectedValue(new Error('Database connection failed'));
            await expect(auditRepository.logAuthEvent({
                action: AuditLog_1.AuditAction.LOGIN,
                userId: 'user-123',
            })).rejects.toThrow('Database connection failed');
        });
        it('should handle validation errors', async () => {
            const invalidLog = {
                ...mockAuditLog,
                validate: jest.fn().mockImplementation(() => {
                    throw new Error('Invalid audit log data');
                }),
            };
            mockRepository.create.mockReturnValue(invalidLog);
            await expect(auditRepository.logAuthEvent({
                action: AuditLog_1.AuditAction.LOGIN,
            })).rejects.toThrow('Invalid audit log data');
        });
    });
});
//# sourceMappingURL=audit.repository.test.js.map