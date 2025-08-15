import { UserSession } from './UserSession';
import { AuditLog } from './AuditLog';
import { WalletAuth } from './WalletAuth';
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
    sessions: UserSession[];
    auditLogs: AuditLog[];
    walletAuths: WalletAuth[];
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
     * Sanitize user data for public API responses
     */
    toPublicJSON(): Partial<User>;
}
//# sourceMappingURL=User.d.ts.map