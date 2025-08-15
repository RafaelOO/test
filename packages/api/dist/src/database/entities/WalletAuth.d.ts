/**
 * Wallet Authentication Entity
 * Database entity for storing wallet authentication information
 */
import { User } from './User';
export type WalletProvider = 'xverse' | 'leather' | 'unisat';
export declare class WalletAuth {
    id: string;
    user: User;
    address: string;
    walletProvider: WalletProvider;
    publicKey?: string;
    lastSignature?: string;
    network?: string;
    lastUsed: Date;
    linkedAt: Date;
    updatedAt: Date;
    isActive: boolean;
    isPrimary: boolean;
    metadata?: {
        userAgent?: string;
        ipAddress?: string;
        sessionCount?: number;
        lastSessionId?: string;
        walletVersion?: string;
        capabilities?: string[];
    };
    loginCount: number;
    lastLoginAt?: Date;
    lastLoginIp?: string;
    verifiedAt?: Date;
    isVerified: boolean;
    /**
     * Update last used timestamp and login count
     */
    updateLastUsed(ipAddress?: string): void;
    /**
     * Mark wallet as verified
     */
    markAsVerified(): void;
    /**
     * Set as primary wallet
     */
    setAsPrimary(): void;
    /**
     * Update metadata
     */
    updateMetadata(newMetadata: Partial<WalletAuth['metadata']>): void;
    /**
     * Deactivate wallet
     */
    deactivate(): void;
    /**
     * Reactivate wallet
     */
    reactivate(): void;
    /**
     * Check if wallet is stale (not used for a long time)
     */
    isStale(stalePeriodDays?: number): boolean;
    /**
     * Get wallet display name
     */
    getDisplayName(): string;
    /**
     * Get wallet info for API responses
     */
    toJSON(): {
        id: string;
        address: string;
        walletProvider: string;
        network?: string;
        linkedAt: Date;
        lastUsed: Date;
        isActive: boolean;
        isPrimary: boolean;
        isVerified: boolean;
        loginCount: number;
        displayName: string;
    };
}
/**
 * Wallet Authentication Session Entity
 * Tracks active wallet authentication sessions
 */
export declare class WalletAuthSession {
    id: string;
    sessionId: string;
    walletAuth: WalletAuth;
    signature: string;
    challenge?: string;
    createdAt: Date;
    expiresAt: Date;
    lastAccessedAt: Date;
    isActive: boolean;
    metadata?: {
        userAgent?: string;
        ipAddress?: string;
        accessCount?: number;
        lastActivity?: string;
    };
    accessCount: number;
    lastAccessIp?: string;
    /**
     * Update last access information
     */
    updateLastAccess(ipAddress?: string): void;
    /**
     * Check if session is expired
     */
    isExpired(): boolean;
    /**
     * Check if session is valid
     */
    isValid(): boolean;
    /**
     * Extend session expiry
     */
    extend(durationMs: number): void;
    /**
     * Revoke session
     */
    revoke(): void;
    /**
     * Update metadata
     */
    updateMetadata(newMetadata: Partial<WalletAuthSession['metadata']>): void;
    /**
     * Get session info for API responses
     */
    toJSON(): {
        sessionId: string;
        createdAt: Date;
        expiresAt: Date;
        lastAccessedAt: Date;
        isActive: boolean;
        accessCount: number;
    };
}
/**
 * Wallet Authentication Audit Log Entity
 * Tracks wallet authentication events for security monitoring
 */
export declare class WalletAuthAudit {
    id: string;
    walletAuth?: WalletAuth;
    walletAddress: string;
    eventType: string;
    details?: string;
    ipAddress?: string;
    userAgent?: string;
    sessionId?: string;
    isSuccessful: boolean;
    errorMessage?: string;
    createdAt: Date;
    metadata?: {
        challengeId?: string;
        signature?: string;
        network?: string;
        walletProvider?: string;
        publicKey?: string;
    };
    static createLoginSuccess(walletAuth: WalletAuth, sessionId: string, ipAddress?: string, userAgent?: string): WalletAuthAudit;
    static createLoginFailed(walletAddress: string, errorMessage: string, ipAddress?: string, userAgent?: string): WalletAuthAudit;
    static createWalletLinked(walletAuth: WalletAuth, ipAddress?: string, userAgent?: string): WalletAuthAudit;
}
//# sourceMappingURL=WalletAuth.d.ts.map