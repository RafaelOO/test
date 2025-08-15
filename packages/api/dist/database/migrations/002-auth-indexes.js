"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AddAuthIndexes1692000000002 = void 0;
const typeorm_1 = require("typeorm");
/**
 * Migration to add performance indexes for authentication system
 * and create wallet_auth table for wallet-based authentication
 */
class AddAuthIndexes1692000000002 {
    constructor() {
        this.name = 'AddAuthIndexes1692000000002';
    }
    async up(queryRunner) {
        // ========== Performance Indexes ==========
        // Users table indexes
        await queryRunner.createIndex('users', new typeorm_1.TableIndex({ name: 'idx_users_email_active', columnNames: ['email'], where: 'email IS NOT NULL' }));
        await queryRunner.createIndex('users', new typeorm_1.TableIndex({ name: 'idx_users_cognito_sub', columnNames: ['cognito_sub'], isUnique: true }));
        await queryRunner.createIndex('users', new typeorm_1.TableIndex({ name: 'idx_users_role_plan', columnNames: ['role', 'plan'] }));
        await queryRunner.createIndex('users', new typeorm_1.TableIndex({ name: 'idx_users_last_login', columnNames: ['last_login'],
            where: 'last_login IS NOT NULL',
        }));
        await queryRunner.createIndex('users', new typeorm_1.TableIndex({ name: 'idx_users_created_at', columnNames: ['created_at'] }));
        // User sessions table indexes
        await queryRunner.createIndex('user_sessions', new typeorm_1.TableIndex({ name: 'idx_sessions_user_expires', columnNames: ['user_id', 'expires_at'] }));
        await queryRunner.createIndex('user_sessions', new typeorm_1.TableIndex({ name: 'idx_sessions_expires_at', columnNames: ['expires_at'] }));
        await queryRunner.createIndex('user_sessions', new typeorm_1.TableIndex({ name: 'idx_sessions_access_token_jti', columnNames: ['access_token_jti'],
            isUnique: true,
            where: 'access_token_jti IS NOT NULL',
        }));
        await queryRunner.createIndex('user_sessions', new typeorm_1.TableIndex({ name: 'idx_sessions_refresh_token_hash', columnNames: ['refresh_token_hash'],
            isUnique: true,
            where: 'refresh_token_hash IS NOT NULL',
        }));
        await queryRunner.createIndex('user_sessions', new typeorm_1.TableIndex({ name: 'idx_sessions_ip_address', columnNames: ['ip_address'],
            where: 'ip_address IS NOT NULL',
        }));
        await queryRunner.createIndex('user_sessions', new typeorm_1.TableIndex({ name: 'idx_sessions_created_at', columnNames: ['created_at'] }));
        // Audit log table indexes
        await queryRunner.createIndex('audit_log', new typeorm_1.TableIndex({ name: 'idx_audit_user_action_date', columnNames: ['user_id', 'action', 'created_at'] }));
        await queryRunner.createIndex('audit_log', new typeorm_1.TableIndex({ name: 'idx_audit_action', columnNames: ['action'] }));
        await queryRunner.createIndex('audit_log', new typeorm_1.TableIndex({ name: 'idx_audit_created_at', columnNames: ['created_at'] }));
        await queryRunner.createIndex('audit_log', new typeorm_1.TableIndex({ name: 'idx_audit_resource', columnNames: ['resource'],
            where: 'resource IS NOT NULL',
        }));
        await queryRunner.createIndex('audit_log', new typeorm_1.TableIndex({ name: 'idx_audit_resource_id', columnNames: ['resource_id'],
            where: 'resource_id IS NOT NULL',
        }));
        await queryRunner.createIndex('audit_log', new typeorm_1.TableIndex({ name: 'idx_audit_ip_address', columnNames: ['ip_address'],
            where: 'ip_address IS NOT NULL',
        }));
        // Composite index for security monitoring
        await queryRunner.createIndex('audit_log', new typeorm_1.TableIndex({ name: 'idx_audit_security_monitoring', columnNames: [
                'action',
                'ip_address',
                'created_at',
            ],
            where: `action IN ('failed_login', 'suspicious_activity', 'security_alert')`,
        }));
        // ========== Wallet Authentication Table ==========
        // Create wallet_auth table for wallet-based authentication
        await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS wallet_auth (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL,
        address VARCHAR(255) NOT NULL UNIQUE,
        wallet_provider VARCHAR(50) NOT NULL,
        public_key TEXT,
        last_used TIMESTAMP,
        linked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        metadata JSONB,
        
        CONSTRAINT fk_wallet_auth_user 
          FOREIGN KEY (user_id) 
          REFERENCES users(id) 
          ON DELETE CASCADE,
        
        CONSTRAINT unique_user_wallet 
          UNIQUE(user_id, address),
          
        CONSTRAINT chk_wallet_provider 
          CHECK (wallet_provider IN ('xverse', 'leather', 'unisat', 'hiro', 'ordinals_wallet'))
      )
    `);
        // Indexes for wallet_auth table
        await queryRunner.createIndex('wallet_auth', new typeorm_1.TableIndex({ name: 'idx_wallet_auth_user_id', columnNames: ['user_id'] }));
        await queryRunner.createIndex('wallet_auth', new typeorm_1.TableIndex({ name: 'idx_wallet_auth_address', columnNames: ['address'], isUnique: true }));
        await queryRunner.createIndex('wallet_auth', new typeorm_1.TableIndex({ name: 'idx_wallet_auth_provider', columnNames: ['wallet_provider'] }));
        await queryRunner.createIndex('wallet_auth', new typeorm_1.TableIndex({ name: 'idx_wallet_auth_active', columnNames: ['is_active'],
            where: 'is_active = true',
        }));
        await queryRunner.createIndex('wallet_auth', new typeorm_1.TableIndex({ name: 'idx_wallet_auth_last_used', columnNames: ['last_used'],
            where: 'last_used IS NOT NULL',
        }));
        await queryRunner.createIndex('wallet_auth', new typeorm_1.TableIndex({ name: 'idx_wallet_auth_linked_at', columnNames: ['linked_at'] }));
        // Composite index for active wallet lookups
        await queryRunner.createIndex('wallet_auth', new typeorm_1.TableIndex({ name: 'idx_wallet_auth_user_active', columnNames: ['user_id', 'is_active'] }));
        // ========== Additional Performance Optimizations ==========
        // Create partial indexes for common queries
        await queryRunner.query(`
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_active_premium
      ON users (id, plan) 
      WHERE plan IN ('premium', 'enterprise')
    `);
        await queryRunner.query(`
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sessions_active_user_created
      ON user_sessions (user_id, created_at) 
      WHERE expires_at > NOW()
    `);
        await queryRunner.query(`
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_recent_security
      ON audit_log (created_at, action, ip_address) 
      WHERE created_at >= NOW() - INTERVAL '24 hours'
      AND action IN ('failed_login', 'suspicious_activity', 'security_alert')
    `);
        // ========== Database Functions for Performance ==========
        // Function to clean up expired sessions
        await queryRunner.query(`
      CREATE OR REPLACE FUNCTION cleanup_expired_sessions()
      RETURNS INTEGER AS $$
      DECLARE
        deleted_count INTEGER;
      BEGIN
        DELETE FROM user_sessions 
        WHERE expires_at < NOW() - INTERVAL '7 days';
        
        GET DIAGNOSTICS deleted_count = ROW_COUNT;
        RETURN deleted_count;
      END;
      $$ LANGUAGE plpgsql;
    `);
        // Function to get user session statistics
        await queryRunner.query(`
      CREATE OR REPLACE FUNCTION get_user_session_stats(user_uuid UUID)
      RETURNS TABLE(
        total_sessions INTEGER,
        active_sessions INTEGER,
        expired_sessions INTEGER,
        unique_ips INTEGER,
        last_login TIMESTAMP
      ) AS $$
      BEGIN
        RETURN QUERY
        SELECT 
          COUNT(*)::INTEGER as total_sessions,
          COUNT(CASE WHEN expires_at > NOW() THEN 1 END)::INTEGER as active_sessions,
          COUNT(CASE WHEN expires_at <= NOW() THEN 1 END)::INTEGER as expired_sessions,
          COUNT(DISTINCT ip_address)::INTEGER as unique_ips,
          MAX(created_at) as last_login
        FROM user_sessions 
        WHERE user_id = user_uuid;
      END;
      $$ LANGUAGE plpgsql;
    `);
        // Function for audit log analytics
        await queryRunner.query(`
      CREATE OR REPLACE FUNCTION get_audit_stats_for_period(days INTEGER DEFAULT 30)
      RETURNS TABLE(
        total_events INTEGER,
        unique_users INTEGER,
        security_events INTEGER,
        failed_logins INTEGER
      ) AS $$
      BEGIN
        RETURN QUERY
        SELECT 
          COUNT(*)::INTEGER as total_events,
          COUNT(DISTINCT user_id)::INTEGER as unique_users,
          COUNT(CASE WHEN action IN ('security_alert', 'suspicious_activity') THEN 1 END)::INTEGER as security_events,
          COUNT(CASE WHEN action = 'failed_login' THEN 1 END)::INTEGER as failed_logins
        FROM audit_log 
        WHERE created_at >= NOW() - (days || ' days')::INTERVAL;
      END;
      $$ LANGUAGE plpgsql;
    `);
        // ========== Triggers for Maintenance ==========
        // Auto-update updated_at timestamp for wallet_auth
        await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_updated_at_column()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = CURRENT_TIMESTAMP;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);
        await queryRunner.query(`
      CREATE TRIGGER trigger_wallet_auth_updated_at
      BEFORE UPDATE ON wallet_auth
      FOR EACH ROW
      EXECUTE FUNCTION update_updated_at_column();
    `);
        // Trigger to update last_used on wallet_auth when accessed
        await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_wallet_last_used()
      RETURNS TRIGGER AS $$
      BEGIN
        UPDATE wallet_auth 
        SET last_used = CURRENT_TIMESTAMP
        WHERE user_id = NEW.user_id 
        AND is_active = true;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);
        // Create trigger on user sessions to update wallet last_used
        await queryRunner.query(`
      CREATE TRIGGER trigger_update_wallet_last_used
      AFTER INSERT ON user_sessions
      FOR EACH ROW
      EXECUTE FUNCTION update_wallet_last_used();
    `);
    }
    async down(queryRunner) {
        // ========== Drop Triggers ==========
        await queryRunner.query(`DROP TRIGGER IF EXISTS trigger_update_wallet_last_used ON user_sessions`);
        await queryRunner.query(`DROP TRIGGER IF EXISTS trigger_wallet_auth_updated_at ON wallet_auth`);
        // ========== Drop Functions ==========
        await queryRunner.query(`DROP FUNCTION IF EXISTS update_wallet_last_used()`);
        await queryRunner.query(`DROP FUNCTION IF EXISTS update_updated_at_column()`);
        await queryRunner.query(`DROP FUNCTION IF EXISTS get_audit_stats_for_period(INTEGER)`);
        await queryRunner.query(`DROP FUNCTION IF EXISTS get_user_session_stats(UUID)`);
        await queryRunner.query(`DROP FUNCTION IF EXISTS cleanup_expired_sessions()`);
        // ========== Drop Custom Indexes ==========
        await queryRunner.query(`DROP INDEX IF EXISTS idx_audit_recent_security`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_sessions_active_user_created`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_users_active_premium`);
        // ========== Drop Wallet Auth Table ==========
        await queryRunner.dropTable('wallet_auth', true);
        // ========== Drop Audit Log Indexes ==========
        await queryRunner.dropIndex('audit_log', 'idx_audit_security_monitoring');
        await queryRunner.dropIndex('audit_log', 'idx_audit_ip_address');
        await queryRunner.dropIndex('audit_log', 'idx_audit_resource_id');
        await queryRunner.dropIndex('audit_log', 'idx_audit_resource');
        await queryRunner.dropIndex('audit_log', 'idx_audit_created_at');
        await queryRunner.dropIndex('audit_log', 'idx_audit_action');
        await queryRunner.dropIndex('audit_log', 'idx_audit_user_action_date');
        // ========== Drop Session Indexes ==========
        await queryRunner.dropIndex('user_sessions', 'idx_sessions_created_at');
        await queryRunner.dropIndex('user_sessions', 'idx_sessions_ip_address');
        await queryRunner.dropIndex('user_sessions', 'idx_sessions_refresh_token_hash');
        await queryRunner.dropIndex('user_sessions', 'idx_sessions_access_token_jti');
        await queryRunner.dropIndex('user_sessions', 'idx_sessions_expires_at');
        await queryRunner.dropIndex('user_sessions', 'idx_sessions_user_expires');
        // ========== Drop User Indexes ==========
        await queryRunner.dropIndex('users', 'idx_users_created_at');
        await queryRunner.dropIndex('users', 'idx_users_last_login');
        await queryRunner.dropIndex('users', 'idx_users_role_plan');
        await queryRunner.dropIndex('users', 'idx_users_cognito_sub');
        await queryRunner.dropIndex('users', 'idx_users_email_active');
    }
}
exports.AddAuthIndexes1692000000002 = AddAuthIndexes1692000000002;
//# sourceMappingURL=002-auth-indexes.js.map