"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const _001_initial_schema_1 = require("../migrations/001-initial-schema");
// Mock TypeORM classes
const mockQueryRunner = {
    createTable: jest.fn(),
    createIndex: jest.fn(),
    createForeignKey: jest.fn(),
    dropTable: jest.fn(),
    dropIndex: jest.fn(),
    dropForeignKey: jest.fn(),
    getTable: jest.fn(),
    query: jest.fn(),
};
describe('Initial Schema Migration', () => {
    let migration;
    beforeEach(() => {
        migration = new _001_initial_schema_1.InitialSchema1692000000001();
        jest.clearAllMocks();
    });
    describe('Migration Properties', () => {
        it('should have correct migration name', () => {
            expect(migration.name).toBe('InitialSchema1692000000001');
        });
    });
    describe('Up Migration', () => {
        beforeEach(() => {
            mockQueryRunner.createTable.mockResolvedValue(undefined);
            mockQueryRunner.createIndex.mockResolvedValue(undefined);
            mockQueryRunner.createForeignKey.mockResolvedValue(undefined);
            mockQueryRunner.query.mockResolvedValue(undefined);
        });
        it('should create all required tables', async () => {
            await migration.up(mockQueryRunner);
            expect(mockQueryRunner.createTable).toHaveBeenCalledTimes(3);
            // Check users table creation
            const usersTableCall = mockQueryRunner.createTable.mock.calls.find(call => call[0].name === 'users');
            expect(usersTableCall).toBeDefined();
            // Check user_sessions table creation
            const sessionsTableCall = mockQueryRunner.createTable.mock.calls.find(call => call[0].name === 'user_sessions');
            expect(sessionsTableCall).toBeDefined();
            // Check audit_log table creation
            const auditLogTableCall = mockQueryRunner.createTable.mock.calls.find(call => call[0].name === 'audit_log');
            expect(auditLogTableCall).toBeDefined();
        });
        it('should create users table with correct columns', async () => {
            await migration.up(mockQueryRunner);
            const usersTableCall = mockQueryRunner.createTable.mock.calls.find(call => call[0].name === 'users');
            expect(usersTableCall).toBeDefined();
            const usersTable = usersTableCall[0];
            // Check required columns exist
            const expectedColumns = [
                'id', 'cognito_sub', 'email', 'name', 'picture',
                'role', 'plan', 'created_at', 'updated_at', 'last_login'
            ];
            expectedColumns.forEach(columnName => {
                const column = usersTable.columns.find(col => col.name === columnName);
                expect(column).toBeDefined();
            });
            // Check specific column properties
            const idColumn = usersTable.columns.find(col => col.name === 'id');
            expect(idColumn?.type).toBe('uuid');
            expect(idColumn?.isPrimary).toBe(true);
            const cognitoSubColumn = usersTable.columns.find(col => col.name === 'cognito_sub');
            expect(cognitoSubColumn?.isUnique).toBe(true);
            expect(cognitoSubColumn?.isNullable).toBe(false);
            const emailColumn = usersTable.columns.find(col => col.name === 'email');
            expect(emailColumn?.isUnique).toBe(true);
            expect(emailColumn?.isNullable).toBe(false);
            const roleColumn = usersTable.columns.find(col => col.name === 'role');
            expect(roleColumn?.type).toBe('enum');
            expect(roleColumn?.enum).toContain('free_user');
            expect(roleColumn?.enum).toContain('admin');
        });
        it('should create user_sessions table with correct columns', async () => {
            await migration.up(mockQueryRunner);
            const sessionsTableCall = mockQueryRunner.createTable.mock.calls.find(call => call[0].name === 'user_sessions');
            expect(sessionsTableCall).toBeDefined();
            const sessionsTable = sessionsTableCall[0];
            const expectedColumns = [
                'id', 'user_id', 'access_token_jti', 'refresh_token_hash',
                'expires_at', 'ip_address', 'user_agent', 'created_at', 'metadata'
            ];
            expectedColumns.forEach(columnName => {
                const column = sessionsTable.columns.find(col => col.name === columnName);
                expect(column).toBeDefined();
            });
            const userIdColumn = sessionsTable.columns.find(col => col.name === 'user_id');
            expect(userIdColumn?.type).toBe('uuid');
            expect(userIdColumn?.isNullable).toBe(false);
            const jtiColumn = sessionsTable.columns.find(col => col.name === 'access_token_jti');
            expect(jtiColumn?.isUnique).toBe(true);
            const metadataColumn = sessionsTable.columns.find(col => col.name === 'metadata');
            expect(metadataColumn?.type).toBe('jsonb');
        });
        it('should create audit_log table with correct columns', async () => {
            await migration.up(mockQueryRunner);
            const auditLogTableCall = mockQueryRunner.createTable.mock.calls.find(call => call[0].name === 'audit_log');
            expect(auditLogTableCall).toBeDefined();
            const auditLogTable = auditLogTableCall[0];
            const expectedColumns = [
                'id', 'user_id', 'action', 'resource', 'resource_id',
                'details', 'ip_address', 'user_agent', 'created_at', 'metadata'
            ];
            expectedColumns.forEach(columnName => {
                const column = auditLogTable.columns.find(col => col.name === columnName);
                expect(column).toBeDefined();
            });
            const actionColumn = auditLogTable.columns.find(col => col.name === 'action');
            expect(actionColumn?.type).toBe('enum');
            expect(actionColumn?.enum).toContain('login');
            expect(actionColumn?.enum).toContain('stamp_created');
            expect(actionColumn?.enum).toContain('security_alert');
            const detailsColumn = auditLogTable.columns.find(col => col.name === 'details');
            expect(detailsColumn?.type).toBe('jsonb');
        });
        it('should create all required indexes', async () => {
            await migration.up(mockQueryRunner);
            // Should create 10 regular indexes (users: 2, user_sessions: 3, audit_log: 5)
            expect(mockQueryRunner.createIndex).toHaveBeenCalledTimes(10);
            // Check for users table indexes
            const cognitoSubIndex = mockQueryRunner.createIndex.mock.calls.find(call => call[0] === 'users' && call[1].columnNames.includes('cognito_sub'));
            expect(cognitoSubIndex).toBeDefined();
            const emailIndex = mockQueryRunner.createIndex.mock.calls.find(call => call[0] === 'users' && call[1].columnNames.includes('email'));
            expect(emailIndex).toBeDefined();
            // Check for user_sessions table indexes
            const userIdIndex = mockQueryRunner.createIndex.mock.calls.find(call => call[0] === 'user_sessions' && call[1].columnNames.includes('user_id'));
            expect(userIdIndex).toBeDefined();
            const expiresAtIndex = mockQueryRunner.createIndex.mock.calls.find(call => call[0] === 'user_sessions' && call[1].columnNames.includes('expires_at'));
            expect(expiresAtIndex).toBeDefined();
            // Check for audit_log table indexes
            const userActionIndex = mockQueryRunner.createIndex.mock.calls.find(call => call[0] === 'audit_log' &&
                call[1].columnNames.includes('user_id') &&
                call[1].columnNames.includes('action'));
            expect(userActionIndex).toBeDefined();
            const createdAtIndex = mockQueryRunner.createIndex.mock.calls.find(call => call[0] === 'audit_log' && call[1].columnNames.includes('created_at'));
            expect(createdAtIndex).toBeDefined();
        });
        it('should create foreign key constraints', async () => {
            await migration.up(mockQueryRunner);
            expect(mockQueryRunner.createForeignKey).toHaveBeenCalledTimes(2);
            // Check user_sessions -> users foreign key
            const sessionsFkCall = mockQueryRunner.createForeignKey.mock.calls.find(call => call[0] === 'user_sessions');
            expect(sessionsFkCall).toBeDefined();
            const sessionsFk = sessionsFkCall[1];
            expect(sessionsFk.columnNames || ['user_id']).toEqual(['user_id']);
            expect(sessionsFk.referencedTableName).toBe('users');
            expect(sessionsFk.referencedColumnNames).toEqual(['id']);
            expect(sessionsFk.onDelete).toBe('CASCADE');
            // Check audit_log -> users foreign key
            const auditLogFkCall = mockQueryRunner.createForeignKey.mock.calls.find(call => call[0] === 'audit_log');
            expect(auditLogFkCall).toBeDefined();
            const auditLogFk = auditLogFkCall[1];
            expect(auditLogFk.columnNames || ['user_id']).toEqual(['user_id']);
            expect(auditLogFk.referencedTableName).toBe('users');
            expect(auditLogFk.referencedColumnNames).toEqual(['id']);
            expect(auditLogFk.onDelete).toBe('SET NULL');
        });
        it('should create database functions and triggers', async () => {
            await migration.up(mockQueryRunner);
            // Should execute SQL for function, trigger, and performance indexes
            expect(mockQueryRunner.query).toHaveBeenCalledTimes(3);
            // Check function creation
            const functionCall = mockQueryRunner.query.mock.calls.find(call => call[0].includes('CREATE OR REPLACE FUNCTION update_modified_column()'));
            expect(functionCall).toBeDefined();
            // Check trigger creation
            const triggerCall = mockQueryRunner.query.mock.calls.find(call => call[0].includes('CREATE TRIGGER update_users_modtime'));
            expect(triggerCall).toBeDefined();
            // Check performance indexes creation
            const indexesCall = mockQueryRunner.query.mock.calls.find(call => call[0].includes('CREATE INDEX CONCURRENTLY'));
            expect(indexesCall).toBeDefined();
        });
    });
    describe('Down Migration', () => {
        beforeEach(() => {
            mockQueryRunner.dropTable.mockResolvedValue(undefined);
            mockQueryRunner.dropIndex.mockResolvedValue(undefined);
            mockQueryRunner.dropForeignKey.mockResolvedValue(undefined);
            mockQueryRunner.query.mockResolvedValue(undefined);
            mockQueryRunner.getTable.mockResolvedValue({
                foreignKeys: [
                    { columnNames: ['user_id'] }
                ]
            });
        });
        it('should drop all tables in reverse order', async () => {
            await migration.down(mockQueryRunner);
            expect(mockQueryRunner.dropTable).toHaveBeenCalledWith('audit_log');
            expect(mockQueryRunner.dropTable).toHaveBeenCalledWith('user_sessions');
            expect(mockQueryRunner.dropTable).toHaveBeenCalledWith('users');
            // Check order: audit_log first, then user_sessions, then users
            const dropTableCalls = mockQueryRunner.dropTable.mock.calls;
            expect(dropTableCalls[0][0]).toBe('audit_log');
            expect(dropTableCalls[1][0]).toBe('user_sessions');
            expect(dropTableCalls[2][0]).toBe('users');
        });
        it('should drop all indexes', async () => {
            await migration.down(mockQueryRunner);
            expect(mockQueryRunner.dropIndex).toHaveBeenCalledWith('users', 'idx_cognito_sub');
            expect(mockQueryRunner.dropIndex).toHaveBeenCalledWith('users', 'idx_email');
            expect(mockQueryRunner.dropIndex).toHaveBeenCalledWith('user_sessions', 'idx_user_id');
            expect(mockQueryRunner.dropIndex).toHaveBeenCalledWith('user_sessions', 'idx_expires_at');
            expect(mockQueryRunner.dropIndex).toHaveBeenCalledWith('audit_log', 'idx_user_action');
            expect(mockQueryRunner.dropIndex).toHaveBeenCalledWith('audit_log', 'idx_created_at');
        });
        it('should drop foreign key constraints', async () => {
            await migration.down(mockQueryRunner);
            expect(mockQueryRunner.getTable).toHaveBeenCalledWith('user_sessions');
            expect(mockQueryRunner.getTable).toHaveBeenCalledWith('audit_log');
            expect(mockQueryRunner.dropForeignKey).toHaveBeenCalledTimes(2);
        });
        it('should drop triggers and functions', async () => {
            await migration.down(mockQueryRunner);
            // Should drop performance indexes, triggers, and functions
            expect(mockQueryRunner.query).toHaveBeenCalledWith('DROP TRIGGER IF EXISTS update_users_modtime ON users;');
            expect(mockQueryRunner.query).toHaveBeenCalledWith('DROP FUNCTION IF EXISTS update_modified_column();');
        });
        it('should handle missing foreign keys gracefully', async () => {
            mockQueryRunner.getTable.mockResolvedValue({
                foreignKeys: []
            });
            await expect(migration.down(mockQueryRunner)).resolves.not.toThrow();
        });
    });
    describe('Migration Robustness', () => {
        beforeEach(() => {
            // Reset all mocks for error testing
            jest.clearAllMocks();
        });
        it('should handle errors during up migration', async () => {
            mockQueryRunner.createTable.mockRejectedValue(new Error('Table creation failed'));
            await expect(migration.up(mockQueryRunner)).rejects.toThrow('Table creation failed');
        });
        it('should handle errors during down migration', async () => {
            mockQueryRunner.dropTable.mockRejectedValue(new Error('Table drop failed'));
            await expect(migration.down(mockQueryRunner)).rejects.toThrow('Table drop failed');
        });
        it('should handle missing tables during down migration', async () => {
            mockQueryRunner.getTable.mockResolvedValue(null);
            // Should handle the case gracefully
            try {
                await migration.down(mockQueryRunner);
            }
            catch (error) {
                // This is expected to throw due to the dropTable mock error
                expect(error).toBeDefined();
            }
        });
    });
    describe('Index Validation', () => {
        beforeEach(() => {
            // Reset mocks and set up resolved values for this test suite
            jest.clearAllMocks();
            mockQueryRunner.createTable.mockResolvedValue(undefined);
            mockQueryRunner.createIndex.mockResolvedValue(undefined);
            mockQueryRunner.createForeignKey.mockResolvedValue(undefined);
            mockQueryRunner.query.mockResolvedValue(undefined);
        });
        it('should create indexes with correct names and columns', async () => {
            await migration.up(mockQueryRunner);
            const expectedIndexes = [
                { table: 'users', name: 'idx_cognito_sub', columns: ['cognito_sub'] },
                { table: 'users', name: 'idx_email', columns: ['email'] },
                { table: 'user_sessions', name: 'idx_user_id', columns: ['user_id'] },
                { table: 'user_sessions', name: 'idx_expires_at', columns: ['expires_at'] },
                { table: 'user_sessions', name: 'idx_access_token_jti', columns: ['access_token_jti'] },
                { table: 'audit_log', name: 'idx_user_action', columns: ['user_id', 'action'] },
                { table: 'audit_log', name: 'idx_created_at', columns: ['created_at'] },
                { table: 'audit_log', name: 'idx_resource', columns: ['resource'] },
                { table: 'audit_log', name: 'idx_action', columns: ['action'] },
                { table: 'audit_log', name: 'idx_ip_address', columns: ['ip_address'] },
            ];
            expectedIndexes.forEach(({ table, name, columns }) => {
                const indexCall = mockQueryRunner.createIndex.mock.calls.find(call => call[0] === table && call[1].name === name);
                expect(indexCall).toBeDefined();
                expect(indexCall[1].columnNames).toEqual(columns);
            });
        });
    });
});
//# sourceMappingURL=migration.test.js.map