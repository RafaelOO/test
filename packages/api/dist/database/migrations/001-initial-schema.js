"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InitialSchema1692000000001 = void 0;
const typeorm_1 = require("typeorm");
/**
 * Initial schema migration for Universal Stamps Protocol Authentication
 * Creates tables: users, user_sessions, audit_log
 * Based on Requirements 4.2.3 Database Schema
 */
class InitialSchema1692000000001 {
    constructor() {
        this.name = 'InitialSchema1692000000001';
    }
    async up(queryRunner) {
        // Create users table
        await queryRunner.createTable(new typeorm_1.Table({
            name: 'users',
            columns: [
                {
                    name: 'id',
                    type: 'uuid',
                    isPrimary: true,
                    generationStrategy: 'uuid',
                    default: 'gen_random_uuid()',
                },
                {
                    name: 'cognito_sub',
                    type: 'varchar',
                    length: '255',
                    isUnique: true,
                    isNullable: false,
                },
                {
                    name: 'email',
                    type: 'varchar',
                    length: '255',
                    isUnique: true,
                    isNullable: false,
                },
                {
                    name: 'name',
                    type: 'varchar',
                    length: '255',
                    isNullable: true,
                },
                {
                    name: 'picture',
                    type: 'text',
                    isNullable: true,
                },
                {
                    name: 'role',
                    type: 'enum',
                    enum: ['free_user', 'premium_user', 'enterprise_user', 'admin'],
                    default: "'free_user'",
                    isNullable: false,
                },
                {
                    name: 'plan',
                    type: 'enum',
                    enum: ['free', 'premium', 'enterprise'],
                    default: "'free'",
                    isNullable: false,
                },
                {
                    name: 'created_at',
                    type: 'timestamp',
                    default: 'CURRENT_TIMESTAMP',
                    isNullable: false,
                },
                {
                    name: 'updated_at',
                    type: 'timestamp',
                    default: 'CURRENT_TIMESTAMP',
                    onUpdate: 'CURRENT_TIMESTAMP',
                    isNullable: false,
                },
                {
                    name: 'last_login',
                    type: 'timestamp',
                    isNullable: true,
                },
            ],
        }), true);
        // Create user_sessions table
        await queryRunner.createTable(new typeorm_1.Table({
            name: 'user_sessions',
            columns: [
                {
                    name: 'id',
                    type: 'uuid',
                    isPrimary: true,
                    generationStrategy: 'uuid',
                    default: 'gen_random_uuid()',
                },
                {
                    name: 'user_id',
                    type: 'uuid',
                    isNullable: false,
                },
                {
                    name: 'access_token_jti',
                    type: 'varchar',
                    length: '255',
                    isUnique: true,
                    isNullable: true,
                },
                {
                    name: 'refresh_token_hash',
                    type: 'varchar',
                    length: '255',
                    isNullable: true,
                },
                {
                    name: 'expires_at',
                    type: 'timestamp',
                    isNullable: false,
                },
                {
                    name: 'ip_address',
                    type: 'inet',
                    isNullable: true,
                },
                {
                    name: 'user_agent',
                    type: 'text',
                    isNullable: true,
                },
                {
                    name: 'created_at',
                    type: 'timestamp',
                    default: 'CURRENT_TIMESTAMP',
                    isNullable: false,
                },
                {
                    name: 'metadata',
                    type: 'jsonb',
                    isNullable: true,
                },
            ],
        }), true);
        // Create audit_log table
        await queryRunner.createTable(new typeorm_1.Table({
            name: 'audit_log',
            columns: [
                {
                    name: 'id',
                    type: 'uuid',
                    isPrimary: true,
                    generationStrategy: 'uuid',
                    default: 'gen_random_uuid()',
                },
                {
                    name: 'user_id',
                    type: 'uuid',
                    isNullable: true,
                },
                {
                    name: 'action',
                    type: 'enum',
                    enum: [
                        'login', 'logout', 'token_refresh', 'token_revoke',
                        'user_created', 'user_updated', 'user_deleted', 'profile_updated',
                        'role_changed', 'plan_changed',
                        'stamp_created', 'stamp_viewed', 'stamp_updated', 'stamp_deleted', 'stamp_batch_created',
                        'wallet_connected', 'wallet_disconnected', 'transaction_signed', 'transaction_broadcast',
                        'api_key_created', 'api_key_revoked', 'api_call',
                        'suspicious_activity', 'rate_limit_exceeded', 'failed_login', 'security_alert',
                        'system_error', 'data_export', 'account_deleted'
                    ],
                    isNullable: false,
                },
                {
                    name: 'resource',
                    type: 'varchar',
                    length: '255',
                    isNullable: true,
                },
                {
                    name: 'resource_id',
                    type: 'varchar',
                    length: '255',
                    isNullable: true,
                },
                {
                    name: 'details',
                    type: 'jsonb',
                    isNullable: true,
                },
                {
                    name: 'ip_address',
                    type: 'inet',
                    isNullable: true,
                },
                {
                    name: 'user_agent',
                    type: 'text',
                    isNullable: true,
                },
                {
                    name: 'created_at',
                    type: 'timestamp',
                    default: 'CURRENT_TIMESTAMP',
                    isNullable: false,
                },
                {
                    name: 'metadata',
                    type: 'jsonb',
                    isNullable: true,
                },
            ],
        }), true);
        // Create indexes for users table
        await queryRunner.createIndex('users', new typeorm_1.TableIndex({ name: 'idx_cognito_sub', columnNames: ['cognito_sub'] }));
        await queryRunner.createIndex('users', new typeorm_1.TableIndex({ name: 'idx_email', columnNames: ['email'] }));
        // Create indexes for user_sessions table
        await queryRunner.createIndex('user_sessions', new typeorm_1.TableIndex({ name: 'idx_user_id', columnNames: ['user_id'] }));
        await queryRunner.createIndex('user_sessions', new typeorm_1.TableIndex({ name: 'idx_expires_at', columnNames: ['expires_at'] }));
        await queryRunner.createIndex('user_sessions', new typeorm_1.TableIndex({ name: 'idx_access_token_jti', columnNames: ['access_token_jti'] }));
        // Create indexes for audit_log table
        await queryRunner.createIndex('audit_log', new typeorm_1.TableIndex({ name: 'idx_user_action', columnNames: ['user_id', 'action'] }));
        await queryRunner.createIndex('audit_log', new typeorm_1.TableIndex({ name: 'idx_created_at', columnNames: ['created_at'] }));
        await queryRunner.createIndex('audit_log', new typeorm_1.TableIndex({ name: 'idx_resource', columnNames: ['resource'] }));
        await queryRunner.createIndex('audit_log', new typeorm_1.TableIndex({ name: 'idx_action', columnNames: ['action'] }));
        await queryRunner.createIndex('audit_log', new typeorm_1.TableIndex({ name: 'idx_ip_address', columnNames: ['ip_address'] }));
        // Create foreign key constraints
        await queryRunner.createForeignKey('user_sessions', new typeorm_1.TableForeignKey({
            columnNames: ['user_id'],
            referencedTableName: 'users',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        }));
        await queryRunner.createForeignKey('audit_log', new typeorm_1.TableForeignKey({
            columnNames: ['user_id'],
            referencedTableName: 'users',
            referencedColumnNames: ['id'],
            onDelete: 'SET NULL',
            onUpdate: 'CASCADE',
        }));
        // Create database functions for automatic timestamp updates
        await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_modified_column()
      RETURNS TRIGGER AS $$
      BEGIN
          NEW.updated_at = CURRENT_TIMESTAMP;
          RETURN NEW;
      END;
      $$ language 'plpgsql';
    `);
        // Create trigger for users table
        await queryRunner.query(`
      CREATE TRIGGER update_users_modtime
        BEFORE UPDATE ON users
        FOR EACH ROW
        EXECUTE FUNCTION update_modified_column();
    `);
        // Create indexes for performance optimization
        await queryRunner.query(`
      -- Optimize user lookups by cognito_sub
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_cognito_sub_active 
        ON users (cognito_sub) WHERE created_at IS NOT NULL;
      
      -- Optimize session cleanup queries
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_user_sessions_expired
        ON user_sessions (expires_at) WHERE expires_at < NOW();
      
      -- Optimize audit log queries by time range
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_log_created_at_desc
        ON audit_log (created_at DESC);
      
      -- Optimize security monitoring queries
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_log_security_events
        ON audit_log (action, created_at DESC) 
        WHERE action IN ('failed_login', 'suspicious_activity', 'rate_limit_exceeded', 'security_alert');
      
      -- Optimize user activity queries
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_log_user_activity
        ON audit_log (user_id, created_at DESC) WHERE user_id IS NOT NULL;
    `);
        console.log('✅ Initial schema migration completed successfully');
    }
    async down(queryRunner) {
        // Drop triggers and functions
        await queryRunner.query('DROP TRIGGER IF EXISTS update_users_modtime ON users;');
        await queryRunner.query('DROP FUNCTION IF EXISTS update_modified_column();');
        // Drop performance indexes
        await queryRunner.query('DROP INDEX IF EXISTS idx_users_cognito_sub_active;');
        await queryRunner.query('DROP INDEX IF EXISTS idx_user_sessions_expired;');
        await queryRunner.query('DROP INDEX IF EXISTS idx_audit_log_created_at_desc;');
        await queryRunner.query('DROP INDEX IF EXISTS idx_audit_log_security_events;');
        await queryRunner.query('DROP INDEX IF EXISTS idx_audit_log_user_activity;');
        // Drop foreign keys
        const userSessionsTable = await queryRunner.getTable('user_sessions');
        const userSessionsForeignKeys = userSessionsTable?.foreignKeys.find(fk => fk.columnNames.indexOf('user_id') !== -1);
        if (userSessionsForeignKeys) {
            await queryRunner.dropForeignKey('user_sessions', userSessionsForeignKeys);
        }
        const auditLogTable = await queryRunner.getTable('audit_log');
        const auditLogForeignKeys = auditLogTable?.foreignKeys.find(fk => fk.columnNames.indexOf('user_id') !== -1);
        if (auditLogForeignKeys) {
            await queryRunner.dropForeignKey('audit_log', auditLogForeignKeys);
        }
        // Drop indexes
        await queryRunner.dropIndex('users', 'idx_cognito_sub');
        await queryRunner.dropIndex('users', 'idx_email');
        await queryRunner.dropIndex('user_sessions', 'idx_user_id');
        await queryRunner.dropIndex('user_sessions', 'idx_expires_at');
        await queryRunner.dropIndex('user_sessions', 'idx_access_token_jti');
        await queryRunner.dropIndex('audit_log', 'idx_user_action');
        await queryRunner.dropIndex('audit_log', 'idx_created_at');
        await queryRunner.dropIndex('audit_log', 'idx_resource');
        await queryRunner.dropIndex('audit_log', 'idx_action');
        await queryRunner.dropIndex('audit_log', 'idx_ip_address');
        // Drop tables in reverse order (due to foreign keys)
        await queryRunner.dropTable('audit_log');
        await queryRunner.dropTable('user_sessions');
        await queryRunner.dropTable('users');
        console.log('✅ Initial schema migration rolled back successfully');
    }
}
exports.InitialSchema1692000000001 = InitialSchema1692000000001;
//# sourceMappingURL=001-initial-schema.js.map