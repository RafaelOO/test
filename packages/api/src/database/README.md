# Database Schema Documentation
## Universal Stamps Protocol - Authentication System

---

## Overview

This document describes the database schema for the Universal Stamps Protocol authentication and user management system. The schema is designed to support AWS Cognito integration, session management, and comprehensive audit logging.

## Architecture

- **Database**: PostgreSQL
- **ORM**: TypeORM
- **Migration System**: Custom TypeORM migrations
- **Connection Pooling**: Configured for production use

## Tables

### 1. users

Stores user profiles with AWS Cognito integration.

#### Schema
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cognito_sub VARCHAR(255) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255),
  picture TEXT,
  role ENUM('free_user', 'premium_user', 'enterprise_user', 'admin') DEFAULT 'free_user',
  plan ENUM('free', 'premium', 'enterprise') DEFAULT 'free',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_login TIMESTAMP
);
```

#### Indexes
- `idx_cognito_sub` on `cognito_sub` (unique lookup)
- `idx_email` on `email` (unique lookup)
- `idx_users_cognito_sub_active` on `cognito_sub` WHERE `created_at` IS NOT NULL (active users)

#### Columns

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key, auto-generated |
| `cognito_sub` | VARCHAR(255) | AWS Cognito subject identifier (unique) |
| `email` | VARCHAR(255) | User's primary email address (unique) |
| `name` | VARCHAR(255) | User's display name (nullable) |
| `picture` | TEXT | URL to user's profile picture (nullable) |
| `role` | ENUM | User's role: free_user, premium_user, enterprise_user, admin |
| `plan` | ENUM | User's subscription plan: free, premium, enterprise |
| `created_at` | TIMESTAMP | When the user account was created |
| `updated_at` | TIMESTAMP | When the user was last updated (auto-updated) |
| `last_login` | TIMESTAMP | When the user last logged in (nullable) |

#### Business Rules
- **Monthly Stamp Limits**: Free users: 10 stamps/month, Premium/Enterprise: unlimited
- **Permissions**: Based on role and plan combination
- **Authentication**: All authentication delegated to AWS Cognito
- **Profile Updates**: Users can update name and picture only

### 2. user_sessions

Tracks user authentication sessions with JWT token management.

#### Schema
```sql
CREATE TABLE user_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  access_token_jti VARCHAR(255) UNIQUE,
  refresh_token_hash VARCHAR(255),
  expires_at TIMESTAMP NOT NULL,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  metadata JSONB
);
```

#### Indexes
- `idx_user_id` on `user_id` (user lookup)
- `idx_expires_at` on `expires_at` (cleanup queries)
- `idx_access_token_jti` on `access_token_jti` (token validation)
- `idx_user_sessions_expired` on `expires_at` WHERE `expires_at < NOW()` (cleanup optimization)

#### Columns

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key, auto-generated |
| `user_id` | UUID | Foreign key to users table |
| `access_token_jti` | VARCHAR(255) | JWT ID claim for token revocation (unique) |
| `refresh_token_hash` | VARCHAR(255) | Hashed refresh token for security |
| `expires_at` | TIMESTAMP | When the session expires |
| `ip_address` | INET | IP address where session was created |
| `user_agent` | TEXT | Browser/client user agent string |
| `created_at` | TIMESTAMP | When the session was created |
| `metadata` | JSONB | Additional session metadata (device info, etc.) |

#### Business Rules
- **Session Duration**: Access tokens expire in 1 hour, refresh tokens in 30 days
- **Security**: Never store raw tokens, only hashes
- **Cleanup**: Expired sessions are automatically cleaned up
- **Device Tracking**: User agent parsing for browser/OS detection

### 3. audit_log

Immutable audit trail for compliance and security monitoring.

#### Schema
```sql
CREATE TABLE audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action ENUM('login', 'logout', 'token_refresh', ...) NOT NULL,
  resource VARCHAR(255),
  resource_id VARCHAR(255),
  details JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  metadata JSONB
);
```

#### Indexes
- `idx_user_action` on `(user_id, action)` (user activity queries)
- `idx_created_at` on `created_at` (time-based queries)
- `idx_resource` on `resource` (resource-based queries)
- `idx_action` on `action` (action-based queries)
- `idx_ip_address` on `ip_address` (security analysis)
- `idx_audit_log_security_events` on `(action, created_at DESC)` WHERE action IN security events
- `idx_audit_log_user_activity` on `(user_id, created_at DESC)` WHERE user_id IS NOT NULL

#### Columns

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key, auto-generated |
| `user_id` | UUID | Foreign key to users table (nullable for system events) |
| `action` | ENUM | Action performed (see Action Types below) |
| `resource` | VARCHAR(255) | Type of resource affected (user, stamp, session, etc.) |
| `resource_id` | VARCHAR(255) | ID of specific resource affected |
| `details` | JSONB | Additional structured details about the action |
| `ip_address` | INET | IP address where action originated |
| `user_agent` | TEXT | User agent string from request |
| `created_at` | TIMESTAMP | When the action occurred (immutable) |
| `metadata` | JSONB | Additional metadata (request headers, context, etc.) |

#### Action Types

**Authentication Actions**
- `login` - User successful login
- `logout` - User logout
- `token_refresh` - Access token refresh
- `token_revoke` - Token revocation
- `failed_login` - Failed login attempt

**User Management Actions**
- `user_created` - New user account created
- `user_updated` - User profile updated
- `user_deleted` - User account deleted
- `profile_updated` - Profile information changed
- `role_changed` - User role modified
- `plan_changed` - Subscription plan changed

**Stamp Actions**
- `stamp_created` - Individual stamp created
- `stamp_viewed` - Stamp accessed/viewed
- `stamp_updated` - Stamp metadata updated
- `stamp_deleted` - Stamp removed
- `stamp_batch_created` - Multiple stamps created

**Wallet Actions**
- `wallet_connected` - Wallet connected to account
- `wallet_disconnected` - Wallet disconnected
- `transaction_signed` - Transaction signed
- `transaction_broadcast` - Transaction broadcast to network

**API Actions**
- `api_key_created` - API key generated
- `api_key_revoked` - API key revoked
- `api_call` - API endpoint accessed

**Security Actions**
- `suspicious_activity` - Suspicious behavior detected
- `rate_limit_exceeded` - Rate limit violation
- `security_alert` - Security alert triggered

**System Actions**
- `system_error` - System error occurred
- `data_export` - User data exported (GDPR)
- `account_deleted` - Account permanently deleted

#### Business Rules
- **Immutable**: Audit logs cannot be modified or deleted
- **Retention**: Logs retained indefinitely for compliance
- **Privacy**: User deletion sets user_id to NULL but preserves logs
- **Security**: All security events automatically logged

## Relationships

```
users (1) ──→ (N) user_sessions
users (1) ──→ (N) audit_log
```

- **users → user_sessions**: One user can have multiple active sessions (CASCADE delete)
- **users → audit_log**: One user can have multiple audit entries (SET NULL on delete)

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DB_HOST` | Database host | localhost |
| `DB_PORT` | Database port | 5432 |
| `DB_USERNAME` | Database username | postgres |
| `DB_PASSWORD` | Database password | password |
| `DB_NAME` | Database name | usp_auth |
| `NODE_ENV` | Environment (affects SSL/logging) | development |

### Connection Pool

```typescript
{
  max: 20,        // Maximum connections
  min: 5,         // Minimum connections
  acquire: 30000, // Max time to acquire connection (ms)
  idle: 10000     // Max idle time before release (ms)
}
```

## Migrations

### Running Migrations

```bash
# Run all pending migrations
npm run db:migrate

# Revert last migration
npm run db:migrate:down

# Show migration status
npm run db:migrate:show

# Check pending migrations
npm run db:migrate:pending
```

### Migration Files

- `001-initial-schema.ts` - Creates all tables, indexes, and constraints
- Future migrations will be numbered sequentially

## Seeding

### Running Seeds

```bash
# Seed with test data
npm run db:seed

# Clear existing data and seed
npm run db:seed:clear

# Complete reset (migrate down, up, seed)
npm run db:reset
```

### Seed Data

The seeder creates:
- 5 test users with different roles and plans
- 1-3 sessions per user
- 5-15 audit log entries per user
- Realistic test data with proper relationships

## Performance Optimizations

### Indexes

All queries are optimized with appropriate indexes:
- **User lookups**: Cognito sub and email indexes
- **Session management**: Expiry and token indexes
- **Audit queries**: Time-based and action-based indexes
- **Security monitoring**: Specialized indexes for security events

### Query Patterns

Common query patterns optimized:
- User authentication by Cognito sub
- Active session validation
- Expired session cleanup
- Security event monitoring
- User activity tracking
- Time-based audit queries

### Maintenance

Automated maintenance:
- **Trigger**: Auto-update `updated_at` timestamp on users table
- **Cleanup**: Periodic cleanup of expired sessions
- **Indexing**: Concurrent index creation for zero downtime

## Security Considerations

### Data Protection

- **No Password Storage**: All authentication via AWS Cognito
- **Token Security**: Only hashed tokens stored
- **IP Tracking**: All actions logged with IP addresses
- **Audit Trail**: Immutable audit logs for compliance

### Access Control

- **Principle of Least Privilege**: Minimal required permissions
- **Role-Based Access**: Granular permission system
- **Session Security**: Secure session management
- **API Protection**: All endpoints protected except health checks

### Compliance

- **GDPR**: Right to deletion (user_id set to NULL in audit_log)
- **SOC2**: Comprehensive audit logging
- **Data Retention**: Configurable retention policies
- **Privacy**: Sensitive data encrypted in transit and at rest

## Testing

### Test Coverage

All database components tested:
- **Entity Tests**: Business logic and validation
- **Migration Tests**: Up/down migration scenarios
- **Integration Tests**: Full database workflow
- **Performance Tests**: Query optimization validation

### Test Database

Separate test database configuration:
- In-memory for unit tests
- Dedicated test instance for integration tests
- Seed data for consistent testing

## Monitoring

### Health Checks

Database health monitoring:
- Connection pool status
- Query performance metrics
- Active session counts
- Failed login tracking

### Alerting

Automatic alerts for:
- Connection failures
- High query latency
- Security events
- Unusual activity patterns

## Backup and Recovery

### Backup Strategy

- **Daily backups**: Full database backup
- **Point-in-time recovery**: Transaction log backup
- **Retention**: 30 days backup retention
- **Testing**: Regular backup restoration testing

### Disaster Recovery

- **Multi-region**: Primary and DR regions
- **Automated failover**: Automatic failover capability
- **Data synchronization**: Real-time replication
- **Recovery procedures**: Documented recovery processes

---

## API Reference

### Database Configuration

```typescript
import { AppDataSource, initializeDatabase } from './database/config/database.config';

// Initialize connection
await initializeDatabase();

// Health check
const isHealthy = await checkDatabaseHealth();
```

### Entity Usage

```typescript
import { User, UserSession, AuditLog } from './database/entities';

// Create user
const user = userRepository.create({
  cognitoSub: 'cognito-sub-123',
  email: 'user@example.com',
  role: UserRole.FREE_USER,
  plan: UserPlan.FREE
});

// Create session
const session = sessionRepository.create({
  userId: user.id,
  expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  ipAddress: '192.168.1.100'
});

// Create audit log
const auditLog = auditLogRepository.create({
  userId: user.id,
  action: AuditAction.LOGIN,
  resource: 'user',
  details: { loginMethod: 'google' }
});
```

---

*Last Updated: 2025-08-12*
*Schema Version: 1.0*
*Migration: 001-initial-schema*