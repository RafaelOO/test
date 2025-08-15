"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const stamp_repository_1 = require("../../repositories/stamp.repository");
const Stamp_1 = require("../../database/entities/Stamp");
const User_1 = require("../../database/entities/User");
// Mock TypeORM
jest.mock('typeorm', () => ({
    ...jest.requireActual('typeorm'),
    DataSource: jest.fn(),
    Repository: jest.fn(),
}));
describe('TypeORMStampRepository', () => {
    let repository;
    let mockDataSource;
    let mockRepository;
    let mockQueryBuilder;
    beforeEach(() => {
        // Create mock query builder
        mockQueryBuilder = {
            leftJoinAndSelect: jest.fn().mockReturnThis(),
            where: jest.fn().mockReturnThis(),
            andWhere: jest.fn().mockReturnThis(),
            orderBy: jest.fn().mockReturnThis(),
            skip: jest.fn().mockReturnThis(),
            take: jest.fn().mockReturnThis(),
            getMany: jest.fn(),
            getManyAndCount: jest.fn(),
            select: jest.fn().mockReturnThis(),
            addSelect: jest.fn().mockReturnThis(),
            groupBy: jest.fn().mockReturnThis(),
            getRawMany: jest.fn(),
            getRawOne: jest.fn(),
        };
        // Create mock repository
        mockRepository = {
            create: jest.fn(),
            save: jest.fn(),
            findOne: jest.fn(),
            find: jest.fn(),
            delete: jest.fn(),
            update: jest.fn(),
            createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
        };
        // Create mock data source
        mockDataSource = {
            getRepository: jest.fn().mockReturnValue(mockRepository),
        };
        repository = new stamp_repository_1.TypeORMStampRepository(mockDataSource);
    });
    describe('create', () => {
        it('should create and save a stamp', async () => {
            const stampData = {
                artworkHash: '1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
                title: 'Test Artwork',
                artist: 'Test Artist',
                contentType: 'image/png',
                fileSize: '1024',
                fileHash: 'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
                userId: '550e8400-e29b-41d4-a716-446655440000',
            };
            const mockStamp = { ...stampData, id: 'stamp-id', validate: jest.fn() };
            mockRepository.create.mockReturnValue(mockStamp);
            mockRepository.save.mockResolvedValue(mockStamp);
            const result = await repository.create(stampData);
            expect(mockRepository.create).toHaveBeenCalledWith(stampData);
            expect(mockStamp.validate).toHaveBeenCalled();
            expect(mockRepository.save).toHaveBeenCalledWith(mockStamp);
            expect(result).toEqual(mockStamp);
        });
        it('should throw validation error for invalid data', async () => {
            const invalidData = { title: 'Test' };
            const mockStamp = {
                ...invalidData,
                validate: jest.fn(() => { throw new Error('Validation failed'); })
            };
            mockRepository.create.mockReturnValue(mockStamp);
            await expect(repository.create(invalidData)).rejects.toThrow('Validation failed');
        });
    });
    describe('findById', () => {
        it('should find stamp by id with relations', async () => {
            const mockStamp = { id: 'stamp-id', title: 'Test' };
            mockRepository.findOne.mockResolvedValue(mockStamp);
            const result = await repository.findById('stamp-id');
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { id: 'stamp-id' },
                relations: ['user', 'transactions'],
            });
            expect(result).toEqual(mockStamp);
        });
    });
    describe('findByArtworkHash', () => {
        it('should find stamp by artwork hash', async () => {
            const artworkHash = '1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';
            const mockStamp = { artworkHash, title: 'Test' };
            mockRepository.findOne.mockResolvedValue(mockStamp);
            const result = await repository.findByArtworkHash(artworkHash);
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { artworkHash },
                relations: ['user', 'transactions'],
            });
            expect(result).toEqual(mockStamp);
        });
    });
    describe('findByUserId', () => {
        it('should find stamps by user id with filters', async () => {
            const userId = 'user-123';
            const filters = { status: Stamp_1.StampStatus.CONFIRMED };
            const mockStamps = [{ id: 'stamp1' }, { id: 'stamp2' }];
            mockQueryBuilder.getMany.mockResolvedValue(mockStamps);
            const result = await repository.findByUserId(userId, filters);
            expect(mockRepository.createQueryBuilder).toHaveBeenCalledWith('stamp');
            expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith('stamp.user', 'user');
            expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith('stamp.transactions', 'transactions');
            expect(mockQueryBuilder.where).toHaveBeenCalledWith('stamp.userId = :userId', { userId });
            expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith('stamp.createdAt', 'DESC');
            expect(result).toEqual(mockStamps);
        });
    });
    describe('update', () => {
        it('should update existing stamp', async () => {
            const stampId = 'stamp-123';
            const updateData = { title: 'Updated Title' };
            const existingStamp = {
                id: stampId,
                title: 'Old Title',
                validate: jest.fn()
            };
            const updatedStamp = { ...existingStamp, ...updateData };
            // Mock findById
            jest.spyOn(repository, 'findById').mockResolvedValue(existingStamp);
            mockRepository.save.mockResolvedValue(updatedStamp);
            const result = await repository.update(stampId, updateData);
            expect(repository.findById).toHaveBeenCalledWith(stampId);
            expect(existingStamp.validate).toHaveBeenCalled();
            expect(mockRepository.save).toHaveBeenCalledWith(existingStamp);
            expect(result).toEqual(updatedStamp);
        });
        it('should throw error if stamp not found', async () => {
            jest.spyOn(repository, 'findById').mockResolvedValue(null);
            await expect(repository.update('nonexistent', {})).rejects.toThrow('Stamp not found');
        });
    });
    describe('delete', () => {
        it('should delete stamp and return true', async () => {
            mockRepository.delete.mockResolvedValue({ affected: 1 });
            const result = await repository.delete('stamp-123');
            expect(mockRepository.delete).toHaveBeenCalledWith('stamp-123');
            expect(result).toBe(true);
        });
        it('should return false if no rows affected', async () => {
            mockRepository.delete.mockResolvedValue({ affected: 0 });
            const result = await repository.delete('nonexistent');
            expect(result).toBe(false);
        });
    });
    describe('searchWithPagination', () => {
        it('should return paginated results', async () => {
            const filters = { status: Stamp_1.StampStatus.CONFIRMED };
            const mockStamps = [{ id: 'stamp1' }, { id: 'stamp2' }];
            const totalCount = 10;
            mockQueryBuilder.getManyAndCount.mockResolvedValue([mockStamps, totalCount]);
            const result = await repository.searchWithPagination(filters, 2, 5);
            expect(mockQueryBuilder.skip).toHaveBeenCalledWith(5); // (page 2 - 1) * limit 5
            expect(mockQueryBuilder.take).toHaveBeenCalledWith(5);
            expect(result).toEqual({
                stamps: mockStamps,
                total: totalCount,
                page: 2,
                limit: 5,
            });
        });
    });
    describe('updateStatus', () => {
        it('should update stamp status', async () => {
            const stamp = {
                id: 'stamp-123',
                status: Stamp_1.StampStatus.PENDING,
                retryCount: 0
            };
            jest.spyOn(repository, 'findById').mockResolvedValue(stamp);
            mockRepository.save.mockResolvedValue(stamp);
            const result = await repository.updateStatus('stamp-123', Stamp_1.StampStatus.FAILED, 'Network error');
            expect(stamp.status).toBe(Stamp_1.StampStatus.FAILED);
            expect(stamp.errorMessage).toBe('Network error');
            expect(stamp.retryCount).toBe(1);
            expect(mockRepository.save).toHaveBeenCalledWith(stamp);
        });
    });
    describe('findPendingStamps', () => {
        it('should find pending stamps', async () => {
            const mockStamps = [{ id: 'stamp1', status: Stamp_1.StampStatus.PENDING }];
            mockRepository.find.mockResolvedValue(mockStamps);
            const result = await repository.findPendingStamps(50);
            expect(mockRepository.find).toHaveBeenCalledWith({
                where: [
                    { status: Stamp_1.StampStatus.PENDING },
                    { status: Stamp_1.StampStatus.PROCESSING }
                ],
                order: { createdAt: 'ASC' },
                take: 50,
            });
            expect(result).toEqual(mockStamps);
        });
    });
    describe('getUserStats', () => {
        it('should return user statistics', async () => {
            const userId = 'user-123';
            const mockStamps = [
                {
                    status: Stamp_1.StampStatus.CONFIRMED,
                    modeUsed: User_1.StampMode.BALANCED,
                    feePaidSats: '1000',
                    processingTimeMs: 5000
                },
                {
                    status: Stamp_1.StampStatus.PENDING,
                    modeUsed: User_1.StampMode.INSTANT,
                    feePaidSats: '2000',
                    processingTimeMs: 3000
                },
            ];
            mockQueryBuilder.getMany.mockResolvedValue(mockStamps);
            const result = await repository.getUserStats(userId);
            expect(result.total).toBe(2);
            expect(result.byStatus[Stamp_1.StampStatus.CONFIRMED]).toBe(1);
            expect(result.byStatus[Stamp_1.StampStatus.PENDING]).toBe(1);
            expect(result.byMode[User_1.StampMode.BALANCED]).toBe(1);
            expect(result.byMode[User_1.StampMode.INSTANT]).toBe(1);
            expect(result.totalFeesSpent).toBe('3000');
            expect(result.averageProcessingTime).toBe(4000); // (5000 + 3000) / 2
        });
    });
    describe('validateStampData', () => {
        it('should return no errors for valid data', async () => {
            const validData = {
                artworkHash: '1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
                title: 'Test',
                artist: 'Artist',
                contentType: 'image/png',
                fileSize: '1024',
                fileHash: 'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
                userId: 'user-123',
            };
            jest.spyOn(repository, 'findByArtworkHash').mockResolvedValue(null);
            const errors = await repository.validateStampData(validData);
            expect(errors).toEqual([]);
        });
        it('should return errors for invalid data', async () => {
            const invalidData = {
                artworkHash: 'short',
                title: '',
                fileHash: 'invalid',
            };
            const errors = await repository.validateStampData(invalidData);
            expect(errors).toContain('Artist is required');
            expect(errors).toContain('Content type is required');
            expect(errors).toContain('File size is required');
            expect(errors).toContain('User ID is required');
            expect(errors).toContain('Artwork hash must be 64 characters');
            expect(errors).toContain('File hash must be 64 characters');
        });
        it('should detect duplicate artwork hash', async () => {
            const duplicateData = {
                artworkHash: '1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
                title: 'Test',
                artist: 'Artist',
                contentType: 'image/png',
                fileSize: '1024',
                fileHash: 'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
                userId: 'user-123',
            };
            jest.spyOn(repository, 'findByArtworkHash').mockResolvedValue({});
            const errors = await repository.validateStampData(duplicateData);
            expect(errors).toContain('Stamp with this artwork hash already exists');
        });
    });
    describe('createBatch', () => {
        it('should create multiple stamps', async () => {
            const stampsData = [
                { title: 'Stamp 1', validate: jest.fn() },
                { title: 'Stamp 2', validate: jest.fn() },
            ];
            mockRepository.create
                .mockReturnValueOnce(stampsData[0])
                .mockReturnValueOnce(stampsData[1]);
            mockRepository.save.mockResolvedValue(stampsData);
            const result = await repository.createBatch(stampsData);
            expect(mockRepository.create).toHaveBeenCalledTimes(2);
            expect(stampsData[0].validate).toHaveBeenCalled();
            expect(stampsData[1].validate).toHaveBeenCalled();
            expect(mockRepository.save).toHaveBeenCalledWith(stampsData);
            expect(result).toEqual(stampsData);
        });
    });
    describe('cleanupOldFailedStamps', () => {
        it('should delete old failed stamps', async () => {
            mockRepository.delete.mockResolvedValue({ affected: 5 });
            const result = await repository.cleanupOldFailedStamps(30);
            expect(mockRepository.delete).toHaveBeenCalledWith({
                status: Stamp_1.StampStatus.FAILED,
                createdAt: expect.any(Date),
            });
            expect(result).toBe(5);
        });
    });
});
//# sourceMappingURL=stamp.repository.test.js.map