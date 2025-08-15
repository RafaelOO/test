/**
 * Wallet Authentication Service
 * Handles wallet-based authentication flows for Universal Stamps Protocol
 */
import { WalletAuthSession } from '../providers/auth-extension';
export interface User {
    id: string;
    email?: string;
    walletAddresses: string[];
    createdAt: Date;
    lastLoginAt: Date;
}
export interface WalletInfo {
    address: string;
    walletProvider: string;
    publicKey?: string;
    linkedAt: Date;
    lastUsed: Date;
    isActive: boolean;
}
export interface AuthResult {
    user: User;
    accessToken: string;
    refreshToken: string;
    session: WalletAuthSession;
}
export interface WalletAuthConfig {
    sessionDuration: number;
    challengeValidity: number;
    maxSessionsPerWallet: number;
    enableMultiWallet: boolean;
}
/**
 * Wallet Authentication Service
 * Main service for handling wallet-based authentication
 */
export declare class WalletAuthService {
    private authManager;
    private config;
    private activeChallenges;
    constructor(config?: Partial<WalletAuthConfig>);
    /**
     * Initialize wallet providers
     */
    private initializeProviders;
    /**
     * Setup cleanup interval for expired challenges and sessions
     */
    private setupCleanupInterval;
    /**
     * Get available wallet providers
     */
    getAvailableProviders(): Array<{
        name: string;
        isAvailable: boolean;
        displayName: string;
    }>;
    /**
     * Initiate wallet authentication
     */
    initiateWalletAuth(walletProvider: string): Promise<{
        nonce: string;
        message: string;
        timestamp: number;
        challengeId: string;
        expiresAt: number;
    }>;
    /**
     * Complete wallet authentication
     */
    completeWalletAuth(walletProvider: string, address: string, signature: string, nonce: string, challengeId: string, message: string): Promise<AuthResult>;
    /**
     * Link wallet to existing account
     */
    linkWallet(userId: string, walletProvider: string, address: string, signature: string, message: string, nonce: string): Promise<void>;
    /**
     * Unlink wallet from account
     */
    unlinkWallet(userId: string, address: string): Promise<void>;
    /**
     * Get linked wallets for user
     */
    getLinkedWallets(userId: string): Promise<WalletInfo[]>;
    /**
     * Validate existing session
     */
    validateSession(sessionId: string): WalletAuthSession | null;
    /**
     * Refresh authentication session
     */
    refreshSession(sessionId: string): Promise<{
        accessToken: string;
        refreshToken: string;
        session: WalletAuthSession;
    }>;
    /**
     * Revoke session
     */
    revokeSession(sessionId: string): boolean;
    /**
     * Get active sessions for wallet
     */
    getWalletSessions(walletAddress: string): WalletAuthSession[];
    /**
     * Verify wallet ownership
     */
    verifyWalletOwnership(walletProvider: string, address: string, message: string, signature: string): Promise<boolean>;
    private findOrCreateUser;
    private findUserByWalletAddress;
    private generateTokens;
    private linkWalletToUser;
    private removeWalletFromUser;
    private getUserWallets;
    private cleanupExpiredChallenges;
    /**
     * Get authentication statistics
     */
    getAuthStats(): {
        activeChallenges: number;
        activeSessions: number;
        availableProviders: number;
    };
    /**
     * Cleanup and destroy service
     */
    destroy(): void;
}
//# sourceMappingURL=wallet-auth.service.d.ts.map