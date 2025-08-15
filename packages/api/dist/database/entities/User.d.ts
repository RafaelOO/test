import { UserSession } from './UserSession';
import { AuditLog } from './AuditLog';
import { WalletAuth } from './WalletAuth';
export declare enum StampMode {
    INSTANT = "INSTANT",
    EFFICIENT = "EFFICIENT",
    BALANCED = "BALANCED"
}
export declare enum UserRole {
    FREE_USER = "free_user",
    PREMIUM_USER = "premium_user",
    ENTERPRISE_USER = "enterprise_user",
    ADMIN = "admin"
}
export declare enum UserPlan {
    FREE = "free",
    PREMIUM = "premium",
    ENTERPRISE = "enterprise"
}
/**
 * User entity for the Universal Stamps Protocol
 * Stores user profiles with AWS Cognito integration
 * Schema based on Requirements 4.2.3
 */
export declare class User {
    id: string;
    /**
     * AWS Cognito subject identifier
     * This is the primary identifier from Cognito and should be unique
     */
    cognitoSub: string;
    /**
     * User's primary email address
     * Must be unique across the system
     */
    email: string;
    /**
     * User's display name
     * Can be updated by the user
     */
    name?: string;
    /**
     * URL to user's profile picture
     * Can be from OAuth provider or uploaded
     */
    picture?: string;
    /**
     * User's role in the system
     * Determines permissions and access levels
     */
    role: UserRole;
    /**
     * User's subscription plan
     * Determines feature access and limits
     */
    plan: UserPlan;
    /**
     * When the user was created
     */
    createdAt: Date;
    /**
     * When the user was last updated
     */
    updatedAt: Date;
    /**
     * When the user last logged in
     * Updated on each successful authentication
     */
    lastLogin?: Date;
    /**
     * User's preferred stamp mode
     * Used for intelligent mode recommendations
     */
    preferredMode: StampMode;
    /**
     * Total number of stamps created by this user
     */
    totalStampsCreated: number;
    /**
     * Total Bitcoin fees paid by this user in satoshis
     */
    totalFeesPaidSats: string;
    /**
     * User's average processing time preference (milliseconds)
     * Used by smart mode selection algorithm
     */
    avgProcessingTimeMs?: number;
    /**
     * User's cost sensitivity score (0.0 to 1.0)
     * Higher values indicate more cost-sensitive users
     */
    costSensitivityScore?: string;
    /**
     * User's speed preference score (0.0 to 1.0)
     * Higher values indicate users who prefer faster processing
     */
    speedPreferenceScore?: string;
    /**
     * User's primary Bitcoin wallet address
     */
    primaryWalletAddress?: string;
    /**
     * User's notification preferences for stamp events
     */
    notificationPreferences?: {
        emailOnConfirmation?: boolean;
        emailOnFailure?: boolean;
        webhookUrl?: string;
    };
    /**
     * User's API usage statistics
     */
    apiUsageStats?: {
        monthlyRequests?: number;
        lastRequestAt?: Date;
        rateLimitHits?: number;
    };
    sessions: UserSession[];
    auditLogs: AuditLog[];
    walletAuths: WalletAuth[];
    stamps: any[];
    /**
     * Check if user has a specific role
     */
    hasRole(role: UserRole): boolean;
    /**
     * Check if user has admin privileges
     */
    isAdmin(): boolean;
    /**
     * Check if user has premium features
     */
    hasPremiumFeatures(): boolean;
    /**
     * Get monthly stamp limit based on plan
     */
    getMonthlyStampLimit(): number | null;
    /**
     * Update last login timestamp
     */
    updateLastLogin(): void;
    /**
     * Get primary wallet for user
     */
    getPrimaryWallet(): WalletAuth | null;
    /**
     * Get active wallets for user
     */
    getActiveWallets(): WalletAuth[];
    /**
     * Check if user has linked wallets
     */
    hasLinkedWallets(): boolean;
    /**
     * Get wallet by address
     */
    getWalletByAddress(address: string): WalletAuth | null;
    /**
     * Update user's stamp usage statistics
     */
    incrementStampCount(): void;
    /**
     * Add to user's total fees paid
     */
    addFeesPaid(sats: string): void;
    /**
     * Update user's processing time preference
     */
    updateProcessingTimePreference(newTimeMs: number): void;
    /**
     * Get user's monthly stamp usage for current month
     */
    getMonthlyStampUsage(): Promise<number>;
    /**
     * Check if user has reached their monthly stamp limit
     */
    hasReachedMonthlyLimit(): Promise<boolean>;
    /**
     * Get recommended mode based on user preferences and history
     */
    getRecommendedMode(): StampMode;
    /**
     * Update user's mode preferences based on usage patterns
     */
    updateModePreferences(costSensitive: boolean, speedPreferred: boolean): void;
    /**
     * Get user's efficiency metrics
     */
    getEfficiencyMetrics(): {
        avgFeePerStamp: number;
        totalStamps: number;
        totalFees: string;
    };
    /**
     * Sanitize user data for public API responses
     */
    toPublicJSON(): Partial<User>;
    /**
     * Get detailed user stats for dashboard
     */
    toStatsJSON(): Record<string, any>;
}
//# sourceMappingURL=User.d.ts.map