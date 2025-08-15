/**
 * Wallet Session Management Service
 * Handles wallet authentication sessions and multi-wallet support
 */
export interface SessionData {
    sessionId: string;
    walletAddress: string;
    walletProvider: string;
    userId?: string;
    signature: string;
    issuedAt: number;
    expiresAt: number;
    lastAccessed: number;
    isActive: boolean;
    metadata?: {
        userAgent?: string;
        ipAddress?: string;
        network?: string;
        publicKey?: string;
    };
}
export interface MultiWalletSession {
    primarySessionId: string;
    walletSessions: Map<string, SessionData>;
    userId: string;
    createdAt: number;
    lastAccessed: number;
}
export interface SessionConfig {
    sessionDuration: number;
    inactivityTimeout: number;
    maxSessionsPerWallet: number;
    maxWalletsPerUser: number;
    enableSessionRotation: boolean;
    rotationInterval: number;
}
/**
 * Wallet Session Service
 * Manages authentication sessions for wallet-based login
 */
export declare class WalletSessionService {
    private sessions;
    private multiWalletSessions;
    private walletToSession;
    private userToMultiWallet;
    private config;
    constructor(config?: Partial<SessionConfig>);
    /**
     * Create a new wallet session
     */
    createSession(address: string, walletProvider: string, signature: string, metadata?: SessionData['metadata']): Promise<SessionData>;
    /**
     * Validate and refresh a wallet session
     */
    validateSession(sessionId: string): Promise<SessionData | null>;
    /**
     * Refresh a session with new expiry
     */
    refreshSession(sessionId: string): Promise<SessionData | null>;
    /**
     * Rotate session ID for security
     */
    private rotateSession;
    /**
     * Revoke a wallet session
     */
    revokeSession(sessionId: string): Promise<boolean>;
    /**
     * Handle multi-wallet sessions for a user
     */
    handleMultiWallet(userId: string, addresses: string[]): Promise<MultiWalletSession>;
    /**
     * Get all sessions for a wallet address
     */
    getWalletSessions(address: string): SessionData[];
    /**
     * Get multi-wallet session for user
     */
    getMultiWalletSession(userId: string): MultiWalletSession | null;
    /**
     * Get session statistics
     */
    getSessionStats(): {
        totalSessions: number;
        activeSessions: number;
        multiWalletSessions: number;
        sessionsPerWallet: Map<string, number>;
    };
    /**
     * Cleanup expired sessions
     */
    private cleanupExpiredSessions;
    /**
     * Enforce session limits per wallet
     */
    private enforceSessionLimits;
    /**
     * Generate unique session ID
     */
    private generateSessionId;
    /**
     * Setup cleanup interval
     */
    private setupCleanupInterval;
    /**
     * Revoke all sessions for a user
     */
    revokeUserSessions(userId: string): Promise<number>;
    /**
     * Revoke all sessions for a wallet address
     */
    revokeWalletSessions(address: string): Promise<number>;
    /**
     * Export session data (for debugging/monitoring)
     */
    exportSessionData(): {
        sessions: Array<Omit<SessionData, 'signature'>>;
        multiWalletSessions: Array<{
            primarySessionId: string;
            userId: string;
            walletCount: number;
            createdAt: number;
            lastAccessed: number;
        }>;
    };
    /**
     * Destroy service and cleanup resources
     */
    destroy(): void;
}
//# sourceMappingURL=wallet-session.service.d.ts.map