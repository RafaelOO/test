#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedDatabase = seedDatabase;
require("reflect-metadata");
const database_config_1 = require("./config/database.config");
const User_1 = require("./entities/User");
const UserSession_1 = require("./entities/UserSession");
const AuditLog_1 = require("./entities/AuditLog");
const uuid_1 = require("uuid");
const SEED_USERS = [
    {
        cognitoSub: 'cognito-sub-admin-001',
        email: 'admin@universalstamps.io',
        name: 'System Administrator',
        picture: 'https://ui-avatars.com/api/?name=System+Administrator&background=0d47a1&color=fff',
        role: User_1.UserRole.ADMIN,
        plan: User_1.UserPlan.ENTERPRISE,
    },
    {
        cognitoSub: 'cognito-sub-enterprise-001',
        email: 'enterprise@example.com',
        name: 'Enterprise User',
        picture: 'https://ui-avatars.com/api/?name=Enterprise+User&background=1976d2&color=fff',
        role: User_1.UserRole.ENTERPRISE_USER,
        plan: User_1.UserPlan.ENTERPRISE,
    },
    {
        cognitoSub: 'cognito-sub-premium-001',
        email: 'premium@example.com',
        name: 'Premium User',
        picture: 'https://ui-avatars.com/api/?name=Premium+User&background=388e3c&color=fff',
        role: User_1.UserRole.PREMIUM_USER,
        plan: User_1.UserPlan.PREMIUM,
    },
    {
        cognitoSub: 'cognito-sub-free-001',
        email: 'user@example.com',
        name: 'Free User',
        picture: 'https://ui-avatars.com/api/?name=Free+User&background=f57c00&color=fff',
        role: User_1.UserRole.FREE_USER,
        plan: User_1.UserPlan.FREE,
    },
    {
        cognitoSub: 'cognito-sub-test-001',
        email: 'test@example.com',
        name: 'Test User',
        role: User_1.UserRole.FREE_USER,
        plan: User_1.UserPlan.FREE,
    },
];
async function clearExistingData() {
    const auditLogRepository = database_config_1.AppDataSource.getRepository(AuditLog_1.AuditLog);
    const userSessionRepository = database_config_1.AppDataSource.getRepository(UserSession_1.UserSession);
    const userRepository = database_config_1.AppDataSource.getRepository(User_1.User);
    console.log('🗑️  Clearing existing seed data...');
    // Clear in order due to foreign key constraints
    await auditLogRepository.delete({});
    await userSessionRepository.delete({});
    await userRepository.delete({});
    console.log('✅ Existing data cleared');
}
async function seedUsers() {
    const userRepository = database_config_1.AppDataSource.getRepository(User_1.User);
    const users = [];
    console.log('👥 Creating seed users...');
    for (const seedUser of SEED_USERS) {
        const user = userRepository.create({
            ...seedUser,
            lastLogin: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000), // Random login in last 30 days
        });
        const savedUser = await userRepository.save(user);
        users.push(savedUser);
        console.log(`   ✓ Created user: ${savedUser.email} (${savedUser.role})`);
    }
    return users;
}
async function seedUserSessions(users) {
    const userSessionRepository = database_config_1.AppDataSource.getRepository(UserSession_1.UserSession);
    const sessions = [];
    console.log('🔐 Creating user sessions...');
    for (const user of users) {
        // Create 1-3 sessions per user
        const sessionCount = Math.floor(Math.random() * 3) + 1;
        for (let i = 0; i < sessionCount; i++) {
            const session = userSessionRepository.create({
                userId: user.id,
                accessTokenJti: (0, uuid_1.v4)(),
                refreshTokenHash: `hash_${(0, uuid_1.v4)().replace(/-/g, '')}`,
                expiresAt: new Date(Date.now() + 60 * 60 * 1000), // Expires in 1 hour
                ipAddress: `192.168.1.${Math.floor(Math.random() * 255)}`,
                userAgent: [
                    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
                    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
                    'Mozilla/5.0 (iPhone; CPU iPhone OS 14_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.0 Mobile/15E148 Safari/604.1',
                ][Math.floor(Math.random() * 3)],
                metadata: {
                    device: ['desktop', 'mobile', 'tablet'][Math.floor(Math.random() * 3)],
                    location: ['US', 'EU', 'ASIA'][Math.floor(Math.random() * 3)],
                    loginMethod: ['google', 'github', 'saml'][Math.floor(Math.random() * 3)],
                },
            });
            const savedSession = await userSessionRepository.save(session);
            sessions.push(savedSession);
        }
        console.log(`   ✓ Created ${sessionCount} session(s) for ${user.email}`);
    }
    return sessions;
}
async function seedAuditLogs(users) {
    const auditLogRepository = database_config_1.AppDataSource.getRepository(AuditLog_1.AuditLog);
    const auditLogs = [];
    console.log('📋 Creating audit log entries...');
    const actions = [
        AuditLog_1.AuditAction.LOGIN,
        AuditLog_1.AuditAction.USER_CREATED,
        AuditLog_1.AuditAction.PROFILE_UPDATED,
        AuditLog_1.AuditAction.STAMP_CREATED,
        AuditLog_1.AuditAction.WALLET_CONNECTED,
        AuditLog_1.AuditAction.API_CALL,
    ];
    for (const user of users) {
        // Create 5-15 audit log entries per user
        const logCount = Math.floor(Math.random() * 11) + 5;
        for (let i = 0; i < logCount; i++) {
            const action = actions[Math.floor(Math.random() * actions.length)];
            const createdAt = new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000);
            const auditLog = auditLogRepository.create({
                userId: user.id,
                action,
                resource: getResourceForAction(action),
                resourceId: action === AuditLog_1.AuditAction.STAMP_CREATED ? (0, uuid_1.v4)() : user.id,
                details: getDetailsForAction(action, user),
                ipAddress: `192.168.1.${Math.floor(Math.random() * 255)}`,
                userAgent: 'Mozilla/5.0 (Test Environment) TestBot/1.0',
                createdAt,
                metadata: {
                    environment: 'seed',
                    automated: true,
                    testData: true,
                },
            });
            const savedLog = await auditLogRepository.save(auditLog);
            auditLogs.push(savedLog);
        }
        console.log(`   ✓ Created ${logCount} audit log entries for ${user.email}`);
    }
    return auditLogs;
}
function getResourceForAction(action) {
    switch (action) {
        case AuditLog_1.AuditAction.LOGIN:
        case AuditLog_1.AuditAction.USER_CREATED:
        case AuditLog_1.AuditAction.PROFILE_UPDATED:
            return 'user';
        case AuditLog_1.AuditAction.STAMP_CREATED:
            return 'stamp';
        case AuditLog_1.AuditAction.WALLET_CONNECTED:
            return 'wallet';
        case AuditLog_1.AuditAction.API_CALL:
            return 'api';
        default:
            return 'system';
    }
}
function getDetailsForAction(action, user) {
    const baseDetails = {
        timestamp: new Date().toISOString(),
        environment: 'development',
        source: 'seed_script',
    };
    switch (action) {
        case AuditLog_1.AuditAction.LOGIN:
            return {
                ...baseDetails,
                loginMethod: ['google', 'github', 'saml'][Math.floor(Math.random() * 3)],
                success: true,
                userAgent: 'Test Browser',
            };
        case AuditLog_1.AuditAction.USER_CREATED:
            return {
                ...baseDetails,
                registrationMethod: 'oauth',
                provider: ['google', 'github'][Math.floor(Math.random() * 2)],
                initialRole: user.role,
                initialPlan: user.plan,
            };
        case AuditLog_1.AuditAction.PROFILE_UPDATED:
            return {
                ...baseDetails,
                changes: ['name', 'picture'][Math.floor(Math.random() * 2)],
                previousValues: { name: 'Old Name' },
                newValues: { name: user.name },
            };
        case AuditLog_1.AuditAction.STAMP_CREATED:
            return {
                ...baseDetails,
                fileName: `test-stamp-${Math.floor(Math.random() * 1000)}.png`,
                fileSize: Math.floor(Math.random() * 1000000) + 10000,
                transactionId: (0, uuid_1.v4)(),
                mode: ['instant', 'efficient', 'balanced'][Math.floor(Math.random() * 3)],
            };
        case AuditLog_1.AuditAction.WALLET_CONNECTED:
            return {
                ...baseDetails,
                walletType: ['xverse', 'leather', 'unisat'][Math.floor(Math.random() * 3)],
                address: `bc1test${Math.random().toString(36).substring(7)}`,
                network: 'testnet',
            };
        case AuditLog_1.AuditAction.API_CALL:
            return {
                ...baseDetails,
                endpoint: '/api/stamps',
                method: 'POST',
                statusCode: 200,
                responseTime: Math.floor(Math.random() * 500) + 50,
            };
        default:
            return baseDetails;
    }
}
async function seedDatabase() {
    try {
        console.log('🌱 Starting database seeding...');
        // Initialize database connection
        if (!database_config_1.AppDataSource.isInitialized) {
            await database_config_1.AppDataSource.initialize();
            console.log('✅ Database connection established');
        }
        // Check if we should clear existing data
        const shouldClear = process.argv.includes('--clear') || process.argv.includes('-c');
        if (shouldClear) {
            await clearExistingData();
        }
        // Seed data
        const users = await seedUsers();
        const sessions = await seedUserSessions(users);
        const auditLogs = await seedAuditLogs(users);
        console.log('\n📊 Seeding completed:');
        console.log(`   👥 Users: ${users.length}`);
        console.log(`   🔐 Sessions: ${sessions.length}`);
        console.log(`   📋 Audit Logs: ${auditLogs.length}`);
        console.log('\n✅ Database seeding completed successfully!');
        // Display some sample data
        console.log('\n📋 Sample users created:');
        users.forEach(user => {
            console.log(`   • ${user.email} (${user.role}, ${user.plan})`);
        });
    }
    catch (error) {
        console.error('❌ Seeding failed:', error);
        process.exit(1);
    }
    finally {
        if (database_config_1.AppDataSource.isInitialized) {
            await database_config_1.AppDataSource.destroy();
            console.log('🔐 Database connection closed');
        }
    }
}
// Handle process termination gracefully
process.on('SIGINT', async () => {
    console.log('\n🛑 Received SIGINT, closing database connection...');
    if (database_config_1.AppDataSource.isInitialized) {
        await database_config_1.AppDataSource.destroy();
    }
    process.exit(0);
});
// Run seeder if this file is executed directly
if (require.main === module) {
    seedDatabase();
}
//# sourceMappingURL=seed.js.map