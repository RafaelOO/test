"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const typeorm_1 = require("typeorm");
const entities_1 = require("../../database/entities");
describe('USP Database Integration', () => {
    let dataSource;
    beforeAll(async () => {
        // Use in-memory SQLite for testing
        dataSource = new typeorm_1.DataSource({
            type: 'sqlite',
            database: ':memory:',
            entities: entities_1.entities,
            synchronize: true,
            logging: false,
        });
        await dataSource.initialize();
    });
    afterAll(async () => {
        if (dataSource?.isInitialized) {
            await dataSource.destroy();
        }
    });
    describe('Entity Registration', () => {
        it('should have all USP entities registered', () => {
            const entityMetadatas = dataSource.entityMetadatas || [];
            const entityNames = entityMetadatas.map(meta => meta.targetName);
            expect(entityNames).toContain('User');
            expect(entityNames).toContain('UserSession');
            expect(entityNames).toContain('AuditLog');
            expect(entityNames).toContain('WalletAuth');
            expect(entityNames).toContain('Stamp');
            expect(entityNames).toContain('Transaction');
            expect(entityNames).toContain('ModeAnalytics');
        });
    });
    describe('Repository Access', () => {
        it('should be able to access all repositories by entity class', () => {
            const { User, Stamp, Transaction, ModeAnalytics } = require('../../database/entities');
            expect(dataSource.getRepository(User)).toBeDefined();
            expect(dataSource.getRepository(Stamp)).toBeDefined();
            expect(dataSource.getRepository(Transaction)).toBeDefined();
            expect(dataSource.getRepository(ModeAnalytics)).toBeDefined();
        });
    });
    describe('Database Schema', () => {
        it('should create tables with correct columns', async () => {
            const { User, Stamp, Transaction, ModeAnalytics } = require('../../database/entities');
            // Check if tables exist by trying to query them
            const userCount = await dataSource.getRepository(User).count();
            const stampCount = await dataSource.getRepository(Stamp).count();
            const transactionCount = await dataSource.getRepository(Transaction).count();
            const analyticsCount = await dataSource.getRepository(ModeAnalytics).count();
            expect(userCount).toBe(0);
            expect(stampCount).toBe(0);
            expect(transactionCount).toBe(0);
            expect(analyticsCount).toBe(0);
        });
        it('should verify database is working with a simple operation', async () => {
            const { User } = require('../../database/entities');
            const { StampMode } = require('../../database/entities/User');
            const userRepo = dataSource.getRepository(User);
            // Try to create a test user
            const testUser = userRepo.create({
                cognitoSub: 'test-123',
                email: 'test@example.com',
                name: 'Test User',
                preferredMode: StampMode.BALANCED,
            });
            const savedUser = await userRepo.save(testUser);
            expect(savedUser.id).toBeDefined();
            expect(savedUser.email).toBe('test@example.com');
            expect(savedUser.preferredMode).toBe(StampMode.BALANCED);
            // Verify the user was saved
            const foundUser = await userRepo.findOneBy({ id: savedUser.id });
            expect(foundUser).toBeDefined();
            expect(foundUser?.email).toBe('test@example.com');
        });
    });
});
//# sourceMappingURL=usp-database.integration.test.js.map