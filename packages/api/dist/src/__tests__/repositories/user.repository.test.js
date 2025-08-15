"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const user_repository_1 = require("../../repositories/user.repository");
const User_1 = require("../../database/entities/User");
// Mock TypeORM
jest.mock('typeorm');
describe('UserRepository', () => {
    let userRepository;
    let mockRepository;
    let mockEntityManager;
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
        toPublicJSON: jest.fn(),
        picture: undefined,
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
            createQueryBuilder: jest.fn(),
        };
        userRepository = new user_repository_1.UserRepository(mockRepository, mockEntityManager);
        // Reset all mocks
        jest.clearAllMocks();
    });
    describe('createUser', () => {
        it('should create a new user successfully', async () => {
            const createUserDto = {
                cognitoSub: 'cognito-sub-123',
                email: 'test@example.com',
                name: 'Test User',
            };
            const createdUser = { ...mockUser, validate: jest.fn() };
            mockRepository.create.mockReturnValue(createdUser);
            mockRepository.save.mockResolvedValue(createdUser);
            const result = await userRepository.createUser(createUserDto);
            expect(mockRepository.create).toHaveBeenCalledWith({
                ...createUserDto,
                role: User_1.UserRole.FREE_USER,
                plan: User_1.UserPlan.FREE,
            });
            expect(mockRepository.save).toHaveBeenCalledWith(createdUser);
            expect(result).toEqual(createdUser);
        });
        it('should create user with specified role and plan', async () => {
            const createUserDto = {
                cognitoSub: 'cognito-sub-123',
                email: 'admin@example.com',
                role: User_1.UserRole.ADMIN,
                plan: User_1.UserPlan.ENTERPRISE,
            };
            const createdUser = { ...mockUser, validate: jest.fn() };
            mockRepository.create.mockReturnValue(createdUser);
            mockRepository.save.mockResolvedValue(createdUser);
            await userRepository.createUser(createUserDto);
            expect(mockRepository.create).toHaveBeenCalledWith(createUserDto);
        });
        it('should call validate on created user', async () => {
            const createUserDto = {
                cognitoSub: 'cognito-sub-123',
                email: 'test@example.com',
            };
            const createdUser = { ...mockUser, validate: jest.fn() };
            mockRepository.create.mockReturnValue(createdUser);
            mockRepository.save.mockResolvedValue(createdUser);
            await userRepository.createUser(createUserDto);
            expect(createdUser.validate).toHaveBeenCalled();
        });
    });
    describe('findById', () => {
        it('should find user by ID', async () => {
            mockRepository.findOne.mockResolvedValue(mockUser);
            const result = await userRepository.findById('user-123');
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { id: 'user-123' },
            });
            expect(result).toEqual(mockUser);
        });
        it('should return null if user not found', async () => {
            mockRepository.findOne.mockResolvedValue(null);
            const result = await userRepository.findById('non-existent');
            expect(result).toBeNull();
        });
    });
    describe('findByEmail', () => {
        it('should find user by email (case insensitive)', async () => {
            mockRepository.findOne.mockResolvedValue(mockUser);
            const result = await userRepository.findByEmail('TEST@EXAMPLE.COM');
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { email: 'test@example.com' },
            });
            expect(result).toEqual(mockUser);
        });
        it('should return null if user not found', async () => {
            mockRepository.findOne.mockResolvedValue(null);
            const result = await userRepository.findByEmail('nonexistent@example.com');
            expect(result).toBeNull();
        });
    });
    describe('findByCognitoSub', () => {
        it('should find user by Cognito sub', async () => {
            mockRepository.findOne.mockResolvedValue(mockUser);
            const result = await userRepository.findByCognitoSub('cognito-sub-123');
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { cognitoSub: 'cognito-sub-123' },
            });
            expect(result).toEqual(mockUser);
        });
    });
    describe('updateUser', () => {
        it('should update user successfully', async () => {
            const updateData = {
                name: 'Updated Name',
                email: 'updated@example.com',
            };
            const existingUser = {
                ...mockUser,
                validate: jest.fn(),
                name: 'Old Name',
                email: 'old@example.com',
            };
            mockRepository.findOne.mockResolvedValue(existingUser);
            mockRepository.save.mockResolvedValue({
                ...existingUser,
                ...updateData,
                email: updateData.email.toLowerCase(),
            });
            const result = await userRepository.updateUser('user-123', updateData);
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { id: 'user-123' },
            });
            expect(existingUser.validate).toHaveBeenCalled();
            expect(mockRepository.save).toHaveBeenCalled();
            expect(result.name).toBe('Updated Name');
            expect(result.email).toBe('updated@example.com');
        });
        it('should throw error if user not found', async () => {
            mockRepository.findOne.mockResolvedValue(null);
            await expect(userRepository.updateUser('non-existent', { name: 'New Name' })).rejects.toThrow('User with ID non-existent not found');
        });
        it('should handle undefined fields correctly', async () => {
            const existingUser = {
                ...mockUser,
                validate: jest.fn(),
                name: 'Original Name',
            };
            mockRepository.findOne.mockResolvedValue(existingUser);
            mockRepository.save.mockResolvedValue(existingUser);
            await userRepository.updateUser('user-123', { name: undefined });
            expect(existingUser.name).toBeUndefined();
        });
    });
    describe('deleteUser', () => {
        it('should soft delete user by updating email', async () => {
            const existingUser = { ...mockUser };
            mockRepository.findOne.mockResolvedValue(existingUser);
            mockRepository.update.mockResolvedValue({ affected: 1 });
            await userRepository.deleteUser('user-123');
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { id: 'user-123' },
            });
            expect(mockRepository.update).toHaveBeenCalledWith('user-123', expect.objectContaining({
                email: expect.stringMatching(/^deleted_\d+_test@example\.com$/),
                name: null,
                picture: null,
            }));
        });
        it('should throw error if user not found', async () => {
            mockRepository.findOne.mockResolvedValue(null);
            await expect(userRepository.deleteUser('non-existent')).rejects.toThrow('User with ID non-existent not found');
        });
    });
    describe('findByEmailWithSessions', () => {
        it('should find user with sessions', async () => {
            const userWithSessions = { ...mockUser, sessions: [] };
            mockRepository.findOne.mockResolvedValue(userWithSessions);
            const result = await userRepository.findByEmailWithSessions('test@example.com');
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { email: 'test@example.com' },
                relations: ['sessions'],
            });
            expect(result).toEqual(userWithSessions);
        });
    });
    describe('updateLastLogin', () => {
        it('should update last login timestamp', async () => {
            mockRepository.update.mockResolvedValue({ affected: 1 });
            await userRepository.updateLastLogin('user-123');
            expect(mockRepository.update).toHaveBeenCalledWith('user-123', expect.objectContaining({
                lastLogin: expect.any(Date),
            }));
        });
    });
    describe('findByWalletAddress', () => {
        it('should find user by wallet address', async () => {
            const mockQueryBuilder = {
                leftJoin: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                getOne: jest.fn().mockResolvedValue(mockUser),
            };
            mockEntityManager.createQueryBuilder.mockReturnValue(mockQueryBuilder);
            const result = await userRepository.findByWalletAddress('bc1q123...');
            expect(mockEntityManager.createQueryBuilder).toHaveBeenCalledWith(User_1.User, 'user');
            expect(mockQueryBuilder.leftJoin).toHaveBeenCalledWith('wallet_auth', 'wallet', 'wallet.user_id = user.id');
            expect(mockQueryBuilder.where).toHaveBeenCalledWith('wallet.address = :address', {
                address: 'bc1q123...',
            });
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('wallet.is_active = true');
            expect(result).toEqual(mockUser);
        });
    });
    describe('linkWalletToUser', () => {
        it('should link wallet to user successfully', async () => {
            mockRepository.findOne.mockResolvedValue(mockUser);
            mockEntityManager.query.mockResolvedValue([]);
            const walletData = {
                address: 'bc1q123...',
                walletProvider: 'xverse',
                publicKey: 'pubkey123',
            };
            await userRepository.linkWalletToUser('user-123', walletData);
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { id: 'user-123' },
            });
            expect(mockEntityManager.query).toHaveBeenCalledWith('SELECT user_id FROM wallet_auth WHERE address = $1 AND is_active = true', ['bc1q123...']);
            expect(mockEntityManager.query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO wallet_auth'), expect.arrayContaining(['user-123', 'bc1q123...', 'xverse', 'pubkey123']));
        });
        it('should throw error if user not found', async () => {
            mockRepository.findOne.mockResolvedValue(null);
            await expect(userRepository.linkWalletToUser('non-existent', {
                address: 'bc1q123...',
                walletProvider: 'xverse',
            })).rejects.toThrow('User with ID non-existent not found');
        });
        it('should throw error if wallet already linked to another user', async () => {
            mockRepository.findOne.mockResolvedValue(mockUser);
            mockEntityManager.query.mockResolvedValue([{ user_id: 'other-user' }]);
            await expect(userRepository.linkWalletToUser('user-123', {
                address: 'bc1q123...',
                walletProvider: 'xverse',
            })).rejects.toThrow('Wallet is already linked to another user');
        });
    });
    describe('unlinkWallet', () => {
        it('should unlink wallet from user', async () => {
            mockEntityManager.query.mockResolvedValue({ affectedRows: 1 });
            await userRepository.unlinkWallet('user-123', 'bc1q123...');
            expect(mockEntityManager.query).toHaveBeenCalledWith('UPDATE wallet_auth SET is_active = false WHERE user_id = $1 AND address = $2', ['user-123', 'bc1q123...']);
        });
    });
    describe('getUserStats', () => {
        it('should return user statistics', async () => {
            // Mock counts
            mockRepository.count
                .mockResolvedValueOnce(100) // totalUsers
                .mockResolvedValueOnce(75) // activeUsers
                .mockResolvedValueOnce(25) // premiumUsers
                .mockResolvedValueOnce(5) // adminUsers
                .mockResolvedValueOnce(10); // newUsersThisMonth
            // Mock average session duration
            mockEntityManager.query.mockResolvedValue([{ avg_duration_hours: 2.5 }]);
            const result = await userRepository.getUserStats();
            expect(result).toEqual({
                totalUsers: 100,
                activeUsers: 75,
                premiumUsers: 25,
                adminUsers: 5,
                newUsersThisMonth: 10,
                averageSessionDuration: 2.5,
            });
            expect(mockRepository.count).toHaveBeenCalledTimes(5);
            expect(mockEntityManager.query).toHaveBeenCalled();
        });
    });
    describe('getActiveUserCount', () => {
        it('should return active user count since date', async () => {
            const since = new Date('2023-01-01');
            mockRepository.count.mockResolvedValue(50);
            const result = await userRepository.getActiveUserCount(since);
            expect(mockRepository.count).toHaveBeenCalledWith({
                where: { lastLogin: since },
            });
            expect(result).toBe(50);
        });
    });
    describe('findUsersWithExpiredSessions', () => {
        it('should find users with expired sessions', async () => {
            const mockQueryBuilder = {
                leftJoinAndSelect: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([mockUser]),
            };
            mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
            const result = await userRepository.findUsersWithExpiredSessions();
            expect(mockRepository.createQueryBuilder).toHaveBeenCalledWith('user');
            expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith('user.sessions', 'session');
            expect(mockQueryBuilder.where).toHaveBeenCalledWith('session.expires_at < NOW()');
            expect(result).toEqual([mockUser]);
        });
    });
    describe('deactivateInactiveUsers', () => {
        it('should deactivate inactive users', async () => {
            const mockQueryBuilder = {
                update: jest.fn().mockReturnThis(),
                set: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                orWhere: jest.fn().mockReturnThis(),
                execute: jest.fn().mockResolvedValue({ affected: 5 }),
            };
            mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
            const result = await userRepository.deactivateInactiveUsers(30);
            expect(result).toBe(5);
            expect(mockQueryBuilder.update).toHaveBeenCalledWith(User_1.User);
            expect(mockQueryBuilder.set).toHaveBeenCalledWith({ lastLogin: null });
            expect(mockQueryBuilder.execute).toHaveBeenCalled();
        });
    });
    describe('findUsersWithFilters', () => {
        it('should find users with complex filters', async () => {
            const mockQueryBuilder = {
                limit: jest.fn().mockReturnThis(),
                offset: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                leftJoin: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([mockUser]),
            };
            mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
            const filters = {
                role: User_1.UserRole.PREMIUM_USER,
                plan: User_1.UserPlan.PREMIUM,
                isActive: true,
                hasWallet: true,
            };
            const options = {
                limit: 10,
                offset: 0,
                sortBy: 'createdAt',
                sortOrder: 'DESC',
            };
            const result = await userRepository.findUsersWithFilters(filters, options);
            expect(mockRepository.createQueryBuilder).toHaveBeenCalled();
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledTimes(4); // role, plan, isActive, hasWallet
            expect(mockQueryBuilder.limit).toHaveBeenCalledWith(10);
            expect(mockQueryBuilder.offset).toHaveBeenCalledWith(0);
            expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith('user.createdAt', 'DESC');
            expect(result).toEqual([mockUser]);
        });
        it('should handle filters with default sorting', async () => {
            const mockQueryBuilder = {
                andWhere: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([mockUser]),
            };
            mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
            await userRepository.findUsersWithFilters({});
            expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith('user.createdAt', 'DESC');
        });
    });
    describe('error handling', () => {
        it('should handle database errors gracefully', async () => {
            mockRepository.findOne.mockRejectedValue(new Error('Database connection failed'));
            await expect(userRepository.findById('user-123')).rejects.toThrow('Database connection failed');
        });
        it('should handle validation errors during creation', async () => {
            const createUserDto = {
                cognitoSub: '',
                email: 'invalid-email',
            };
            const createdUser = {
                ...mockUser,
                validate: jest.fn().mockImplementation(() => {
                    throw new Error('Invalid user data');
                })
            };
            mockRepository.create.mockReturnValue(createdUser);
            await expect(userRepository.createUser(createUserDto)).rejects.toThrow('Invalid user data');
        });
    });
    describe('edge cases', () => {
        it('should handle empty email gracefully', async () => {
            mockRepository.findOne.mockResolvedValue(null);
            const result = await userRepository.findByEmail('');
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { email: '' },
            });
            expect(result).toBeNull();
        });
        it('should handle null lastLogin in stats calculation', async () => {
            mockRepository.count.mockResolvedValue(0);
            mockEntityManager.query.mockResolvedValue([{ avg_duration_hours: null }]);
            const result = await userRepository.getUserStats();
            expect(result.averageSessionDuration).toBe(0);
        });
    });
});
//# sourceMappingURL=user.repository.test.js.map