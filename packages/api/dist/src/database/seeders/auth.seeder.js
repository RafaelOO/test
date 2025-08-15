"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthSeeder = void 0;
const User_1 = require("../entities/User");
const UserSession_1 = require("../entities/UserSession");
const AuditLog_1 = require("../entities/AuditLog");
/**
 * Authentication seeder for test and development data
 * Creates test users, sessions, audit logs, and wallet connections
 */
class AuthSeeder {
    constructor(dataSource) {
        this.dataSource = dataSource;
    }
    /**
     * Main seeding function
     */
    async seed() {
        console.log('🌱 Starting authentication data seeding...');
        try {
            await this.dataSource.transaction(async (manager) => {
                // Create test users
                const users = await this.createTestUsers(manager);
                console.log(`✅ Created ${users.length} test users`);
                // Create sessions for users
                const sessions = await this.createTestSessions(manager, users);
                console.log(`✅ Created ${sessions.length} test sessions`);
                // Create wallet connections
                await this.createWalletConnections(manager, users);
                console.log(`✅ Created wallet connections`);
                // Create audit logs
                const auditLogs = await this.createSampleAuditLogs(manager, users, sessions);
                console.log(`✅ Created ${auditLogs.length} audit log entries`);
                console.log('🎉 Authentication seeding completed successfully!');
            });
        }
        catch (error) {
            console.error('❌ Seeding failed:', error);
            throw error;
        }
    }
    /**
     * Create test users with different roles and plans
     */
    async createTestUsers(manager) {
        const testUsersData = [
            {
                email: 'admin@usp.com',
                name: 'Admin User',
                cognitoSub: 'admin-cognito-sub-123',
                role: User_1.UserRole.ADMIN,
                plan: User_1.UserPlan.ENTERPRISE,
                picture: 'https://i.pravatar.cc/150?img=1',
            },
            {
                email: 'premium@usp.com',
                name: 'Premium User',
                cognitoSub: 'premium-cognito-sub-456',
                role: User_1.UserRole.PREMIUM_USER,
                plan: User_1.UserPlan.PREMIUM,
                picture: 'https://i.pravatar.cc/150?img=2',
            },
            {
                email: 'free@usp.com',
                name: 'Free User',
                cognitoSub: 'free-cognito-sub-789',
                role: User_1.UserRole.FREE_USER,
                plan: User_1.UserPlan.FREE,
                picture: 'https://i.pravatar.cc/150?img=3',
            },
            {
                email: 'enterprise@usp.com',
                name: 'Enterprise User',
                cognitoSub: 'enterprise-cognito-sub-101',
                role: User_1.UserRole.ENTERPRISE_USER,
                plan: User_1.UserPlan.ENTERPRISE,
                picture: 'https://i.pravatar.cc/150?img=4',
            },
            {
                email: 'test1@usp.com',
                name: 'Test User 1',
                cognitoSub: 'test1-cognito-sub-202',
                role: User_1.UserRole.FREE_USER,
                plan: User_1.UserPlan.FREE,
                picture: 'https://i.pravatar.cc/150?img=5',
            },
            {
                email: 'test2@usp.com',
                name: 'Test User 2',
                cognitoSub: 'test2-cognito-sub-303',
                role: User_1.UserRole.PREMIUM_USER,
                plan: User_1.UserPlan.PREMIUM,
                picture: 'https://i.pravatar.cc/150?img=6',
            },
            {
                email: 'inactive@usp.com',
                name: 'Inactive User',
                cognitoSub: 'inactive-cognito-sub-404',
                role: User_1.UserRole.FREE_USER,
                plan: User_1.UserPlan.FREE,
            },
        ];
        const users = [];
        for (const userData of testUsersData) {
            // Check if user already exists
            const existingUser = await manager.findOne(User_1.User, {
                where: { email: userData.email },
            });
            if (existingUser) {
                console.log(`⚠️  User ${userData.email} already exists, skipping...`);
                users.push(existingUser);
                continue;
            }
            const user = manager.create(User_1.User, {
                ...userData,
                createdAt: new Date(),
                updatedAt: new Date(),
                lastLogin: userData.email === 'inactive@usp.com' ? undefined : new Date(),
            });
            const savedUser = await manager.save(User_1.User, user);
            users.push(savedUser);
        }
        return users;
    }
    /**
     * Create test sessions for users
     */
    async createTestSessions(manager, users) {
        const sessions = [];
        const userAgents = [
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'Mozilla/5.0 (iPhone; CPU iPhone OS 14_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.0 Mobile/15E148 Safari/604.1',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:89.0) Gecko/20100101 Firefox/89.0',
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        ];
        const ipAddresses = [
            '192.168.1.100',
            '10.0.0.50',
            '172.16.0.25',
            '203.0.113.10',
            '198.51.100.20',
            '192.0.2.30',
        ];
        for (const user of users) {
            // Skip inactive user
            if (user.email === 'inactive@usp.com')
                continue;
            // Create 1-3 sessions per user
            const sessionCount = Math.floor(Math.random() * 3) + 1;
            for (let i = 0; i < sessionCount; i++) {
                const now = new Date();
                const createdAt = new Date(now.getTime() - Math.random() * 7 * 24 * 60 * 60 * 1000); // Within last 7 days
                const expiresAt = new Date(createdAt.getTime() + 24 * 60 * 60 * 1000); // 24 hours from creation
                const session = manager.create(UserSession_1.UserSession, {
                    userId: user.id,
                    accessTokenJti: `jti-${user.id}-${i}-${Date.now()}`,
                    refreshTokenHash: `refresh-hash-${user.id}-${i}-${Date.now()}`,
                    expiresAt,
                    ipAddress: ipAddresses[Math.floor(Math.random() * ipAddresses.length)],
                    userAgent: userAgents[Math.floor(Math.random() * userAgents.length)],
                    createdAt,
                    metadata: {
                        deviceId: `device-${user.id}-${i}`,
                        deviceName: i === 0 ? 'Desktop' : i === 1 ? 'Mobile' : 'Tablet',
                        loginMethod: 'cognito',
                        sessionNumber: i + 1,
                        activityCount: Math.floor(Math.random() * 50) + 1,
                        lastActivity: new Date().toISOString(),
                    },
                });
                const savedSession = await manager.save(UserSession_1.UserSession, session);
                sessions.push(savedSession);
            }
        }
        return sessions;
    }
    /**
     * Create wallet connections for test users
     */
    async createWalletConnections(manager, users) {
        const walletProviders = ['xverse', 'leather', 'unisat', 'hiro'];
        const bitcoinAddresses = [
            'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
            'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
            '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy',
            'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq',
            '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2',
            'bc1qrylkx7l0z4kg8w8a8ddlpd5d9qfdrkmgmprj0y',
        ];
        let addressIndex = 0;
        for (const user of users) {
            // Skip inactive user and some users to have variety
            if (user.email === 'inactive@usp.com' || Math.random() < 0.3)
                continue;
            const provider = walletProviders[Math.floor(Math.random() * walletProviders.length)];
            const address = bitcoinAddresses[addressIndex % bitcoinAddresses.length];
            addressIndex++;
            // Check if wallet connection already exists
            const existingWallet = await manager.query('SELECT id FROM wallet_auth WHERE user_id = $1', [user.id]);
            if (existingWallet.length > 0) {
                console.log(`⚠️  Wallet connection for user ${user.email} already exists, skipping...`);
                continue;
            }
            await manager.query(`
        INSERT INTO wallet_auth (user_id, address, wallet_provider, public_key, linked_at, last_used, is_active, metadata)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [
                user.id,
                address,
                provider,
                `04${Math.random().toString(16).substring(2, 66).padStart(64, '0')}${Math.random().toString(16).substring(2, 66).padStart(64, '0')}`,
                new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000), // Linked within last 30 days
                new Date(), // Used recently
                true,
                JSON.stringify({
                    walletVersion: '1.0.0',
                    features: ['sign', 'signPsbt'],
                    linkedBy: 'signature',
                    verificationMethod: 'address_ownership',
                })
            ]);
        }
    }
    /**
     * Create sample audit logs
     */
    async createSampleAuditLogs(manager, users, sessions) {
        const auditLogs = [];
        const actions = [
            AuditLog_1.AuditAction.LOGIN,
            AuditLog_1.AuditAction.LOGOUT,
            AuditLog_1.AuditAction.TOKEN_REFRESH,
            AuditLog_1.AuditAction.PROFILE_UPDATED,
            AuditLog_1.AuditAction.STAMP_CREATED,
            AuditLog_1.AuditAction.STAMP_VIEWED,
            AuditLog_1.AuditAction.WALLET_CONNECTED,
            AuditLog_1.AuditAction.API_CALL,
        ];
        const securityActions = [
            AuditLog_1.AuditAction.FAILED_LOGIN,
            AuditLog_1.AuditAction.SUSPICIOUS_ACTIVITY,
            AuditLog_1.AuditAction.RATE_LIMIT_EXCEEDED,
            AuditLog_1.AuditAction.SECURITY_ALERT,
        ];
        // Create regular audit logs
        for (const user of users) {
            const logCount = Math.floor(Math.random() * 20) + 10; // 10-30 logs per user
            for (let i = 0; i < logCount; i++) {
                const action = actions[Math.floor(Math.random() * actions.length)];
                const createdAt = new Date(Date.now() - Math.random() * 60 * 24 * 60 * 60 * 1000); // Within last 60 days
                const auditLog = manager.create(AuditLog_1.AuditLog, {
                    userId: user.id,
                    action,
                    resource: this.getResourceForAction(action),
                    resourceId: action === AuditLog_1.AuditAction.STAMP_CREATED ? `stamp-${Math.random().toString(36).substring(7)}` : undefined,
                    details: this.getDetailsForAction(action, user),
                    ipAddress: '192.168.1.' + (Math.floor(Math.random() * 254) + 1),
                    userAgent: 'Mozilla/5.0 (compatible; TestBot/1.0)',
                    createdAt,
                    metadata: {
                        source: 'test_seeder',
                        version: '1.0.0',
                        environment: 'development',
                    },
                });
                const savedLog = await manager.save(AuditLog_1.AuditLog, auditLog);
                auditLogs.push(savedLog);
            }
        }
        // Create some security audit logs
        for (let i = 0; i < 20; i++) {
            const action = securityActions[Math.floor(Math.random() * securityActions.length)];
            const user = users[Math.floor(Math.random() * users.length)];
            const createdAt = new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000); // Within last 7 days
            const auditLog = manager.create(AuditLog_1.AuditLog, {
                userId: Math.random() < 0.8 ? user.id : undefined, // Some without user
                action,
                resource: 'security',
                details: this.getSecurityDetailsForAction(action),
                ipAddress: this.generateSuspiciousIP(),
                userAgent: 'Mozilla/5.0 (compatible; SecurityTestBot/1.0)',
                createdAt,
                metadata: {
                    severity: action === AuditLog_1.AuditAction.SECURITY_ALERT ? 'high' : 'medium',
                    alertType: action.replace('_', '-'),
                    source: 'security_monitor',
                },
            });
            const savedLog = await manager.save(AuditLog_1.AuditLog, auditLog);
            auditLogs.push(savedLog);
        }
        // Create system audit logs (no user)
        for (let i = 0; i < 10; i++) {
            const auditLog = manager.create(AuditLog_1.AuditLog, {
                userId: undefined,
                action: AuditLog_1.AuditAction.SYSTEM_ERROR,
                resource: 'system',
                details: {
                    errorType: 'database_connection',
                    errorMessage: 'Connection timeout after 30s',
                    stackTrace: 'Error: Connection timeout...',
                    severity: 'medium',
                },
                createdAt: new Date(Date.now() - Math.random() * 24 * 60 * 60 * 1000),
                metadata: {
                    component: 'database',
                    environment: 'development',
                    source: 'error_handler',
                },
            });
            const savedLog = await manager.save(AuditLog_1.AuditLog, auditLog);
            auditLogs.push(savedLog);
        }
        return auditLogs;
    }
    /**
     * Helper to get resource name for action
     */
    getResourceForAction(action) {
        switch (action) {
            case AuditLog_1.AuditAction.LOGIN:
            case AuditLog_1.AuditAction.LOGOUT:
            case AuditLog_1.AuditAction.TOKEN_REFRESH:
                return 'session';
            case AuditLog_1.AuditAction.PROFILE_UPDATED:
                return 'user';
            case AuditLog_1.AuditAction.STAMP_CREATED:
            case AuditLog_1.AuditAction.STAMP_VIEWED:
                return 'stamp';
            case AuditLog_1.AuditAction.WALLET_CONNECTED:
                return 'wallet';
            case AuditLog_1.AuditAction.API_CALL:
                return 'api';
            default:
                return 'unknown';
        }
    }
    /**
     * Helper to get details for action
     */
    getDetailsForAction(action, user) {
        switch (action) {
            case AuditLog_1.AuditAction.LOGIN:
                return {
                    method: 'cognito',
                    provider: 'aws',
                    userAgent: 'test-browser',
                    duration: Math.floor(Math.random() * 1000) + 500,
                };
            case AuditLog_1.AuditAction.STAMP_CREATED:
                return {
                    filename: `test-image-${Math.random().toString(36).substring(7)}.jpg`,
                    size: Math.floor(Math.random() * 5000000) + 100000,
                    mode: ['INSTANT', 'EFFICIENT', 'BALANCED'][Math.floor(Math.random() * 3)],
                    fee: Math.floor(Math.random() * 10000) + 1000,
                };
            case AuditLog_1.AuditAction.WALLET_CONNECTED:
                return {
                    walletProvider: ['xverse', 'leather', 'unisat'][Math.floor(Math.random() * 3)],
                    address: 'bc1q...' + Math.random().toString(36).substring(7),
                    method: 'signature_verification',
                };
            case AuditLog_1.AuditAction.API_CALL:
                return {
                    endpoint: '/api/stamps',
                    method: 'POST',
                    statusCode: 200,
                    responseTime: Math.floor(Math.random() * 500) + 50,
                };
            default:
                return { timestamp: new Date().toISOString() };
        }
    }
    /**
     * Helper to get security details for action
     */
    getSecurityDetailsForAction(action) {
        switch (action) {
            case AuditLog_1.AuditAction.FAILED_LOGIN:
                return {
                    reason: 'invalid_credentials',
                    attempts: Math.floor(Math.random() * 5) + 1,
                    lockoutDuration: 300,
                    userAgent: 'Suspicious Bot/1.0',
                };
            case AuditLog_1.AuditAction.SUSPICIOUS_ACTIVITY:
                return {
                    activityType: 'rapid_requests',
                    requestCount: Math.floor(Math.random() * 100) + 50,
                    timeWindow: '60s',
                    riskScore: Math.floor(Math.random() * 100) + 50,
                };
            case AuditLog_1.AuditAction.RATE_LIMIT_EXCEEDED:
                return {
                    limit: 100,
                    attempts: Math.floor(Math.random() * 50) + 100,
                    timeWindow: '3600s',
                    backoffTime: 1800,
                };
            case AuditLog_1.AuditAction.SECURITY_ALERT:
                return {
                    alertType: 'brute_force_attempt',
                    severity: 'high',
                    description: 'Multiple failed login attempts detected',
                    mitigationAction: 'ip_temporary_ban',
                };
            default:
                return {
                    alertType: 'unknown',
                    severity: 'low',
                };
        }
    }
    /**
     * Generate suspicious IP addresses for security testing
     */
    generateSuspiciousIP() {
        const suspiciousRanges = [
            '10.0.0.',
            '192.168.1.',
            '172.16.0.',
            '203.0.113.',
            '198.51.100.',
            '185.220.101.', // Known Tor exit
        ];
        const range = suspiciousRanges[Math.floor(Math.random() * suspiciousRanges.length)];
        return range + (Math.floor(Math.random() * 254) + 1);
    }
    /**
     * Clean up test data (for development)
     */
    async cleanup() {
        console.log('🧹 Cleaning up test data...');
        await this.dataSource.transaction(async (manager) => {
            // Delete audit logs first (foreign key constraint)
            await manager.query('DELETE FROM audit_log WHERE metadata->\'source\' = \'test_seeder\'');
            // Delete wallet connections
            await manager.query(`
        DELETE FROM wallet_auth 
        WHERE user_id IN (
          SELECT id FROM users WHERE email LIKE '%@usp.com'
        )
      `);
            // Delete sessions
            await manager.query(`
        DELETE FROM user_sessions 
        WHERE user_id IN (
          SELECT id FROM users WHERE email LIKE '%@usp.com'
        )
      `);
            // Delete users
            await manager.query('DELETE FROM users WHERE email LIKE \'%@usp.com\'');
        });
        console.log('✅ Cleanup completed');
    }
}
exports.AuthSeeder = AuthSeeder;
//# sourceMappingURL=auth.seeder.js.map