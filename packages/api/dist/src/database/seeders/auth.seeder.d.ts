import { DataSource } from 'typeorm';
import { UserRole, UserPlan } from '../entities/User';
export interface TestUserData {
    email: string;
    name: string;
    cognitoSub: string;
    role: UserRole;
    plan: UserPlan;
    picture?: string;
}
/**
 * Authentication seeder for test and development data
 * Creates test users, sessions, audit logs, and wallet connections
 */
export declare class AuthSeeder {
    private dataSource;
    constructor(dataSource: DataSource);
    /**
     * Main seeding function
     */
    seed(): Promise<void>;
    /**
     * Create test users with different roles and plans
     */
    private createTestUsers;
    /**
     * Create test sessions for users
     */
    private createTestSessions;
    /**
     * Create wallet connections for test users
     */
    private createWalletConnections;
    /**
     * Create sample audit logs
     */
    private createSampleAuditLogs;
    /**
     * Helper to get resource name for action
     */
    private getResourceForAction;
    /**
     * Helper to get details for action
     */
    private getDetailsForAction;
    /**
     * Helper to get security details for action
     */
    private getSecurityDetailsForAction;
    /**
     * Generate suspicious IP addresses for security testing
     */
    private generateSuspiciousIP;
    /**
     * Clean up test data (for development)
     */
    cleanup(): Promise<void>;
}
//# sourceMappingURL=auth.seeder.d.ts.map