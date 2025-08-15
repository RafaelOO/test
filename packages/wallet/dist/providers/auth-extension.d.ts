/**
 * Wallet Authentication Extension
 * Provides wallet-based authentication functionality for Bitcoin wallets
 */
export interface WalletAuthProvider {
    isAvailable(): boolean;
    generateAuthMessage(nonce: string, timestamp: number): string;
    signAuthMessage(message: string): Promise<string>;
    verifySignature(message: string, signature: string, address: string): Promise<boolean>;
    getPublicKey(): Promise<string>;
    getAddress(): Promise<string>;
}
export interface AuthenticationChallenge {
    nonce: string;
    message: string;
    timestamp: number;
    expiresAt: number;
}
export interface AuthenticationResponse {
    address: string;
    signature: string;
    message: string;
    nonce: string;
    timestamp: number;
    publicKey?: string;
}
export interface WalletAuthSession {
    sessionId: string;
    walletAddress: string;
    walletProvider: string;
    signature: string;
    issuedAt: number;
    expiresAt: number;
    isActive: boolean;
}
/**
 * Base Authentication Extension
 * Provides common authentication functionality for wallet providers
 */
export declare abstract class BaseAuthExtension implements WalletAuthProvider {
    protected readonly AUTH_MESSAGE_PREFIX = "Universal Stamps Protocol Authentication:";
    protected readonly CHALLENGE_VALIDITY_MS: number;
    /**
     * Check if wallet provider is available
     * Default implementation - should be overridden by concrete implementations
     */
    abstract isAvailable(): boolean;
    /**
     * Generate standardized authentication message
     */
    generateAuthMessage(nonce: string, timestamp: number): string;
    /**
     * Create authentication challenge
     */
    createAuthChallenge(): AuthenticationChallenge;
    /**
     * Validate authentication response
     */
    validateAuthResponse(response: AuthenticationResponse): Promise<boolean>;
    /**
     * Generate secure nonce
     */
    protected generateNonce(): string;
    /**
     * Get wallet identifier (address or public key)
     */
    protected getWalletIdentifier(): Promise<string>;
    /**
     * Hash message for consistent signing
     */
    protected hashMessage(message: string): Buffer;
    /**
     * Verify Bitcoin message signature
     */
    protected verifyBitcoinSignature(message: string, signature: string, address: string): Promise<boolean>;
    /**
     * Create wallet session data
     */
    createWalletSession(walletAddress: string, walletProvider: string, signature: string, sessionDurationMs?: number): WalletAuthSession;
    /**
     * Generate unique session ID
     */
    protected generateSessionId(): string;
    /**
     * Validate session
     */
    validateSession(session: WalletAuthSession): boolean;
    abstract signAuthMessage(message: string): Promise<string>;
    abstract verifySignature(message: string, signature: string, address: string): Promise<boolean>;
    abstract getPublicKey(): Promise<string>;
    abstract getAddress(): Promise<string>;
}
/**
 * Wallet Authentication Manager
 * Manages authentication across multiple wallet providers
 */
export declare class WalletAuthManager {
    private authProviders;
    private activeSessions;
    /**
     * Register wallet auth provider
     */
    registerProvider(name: string, provider: WalletAuthProvider): void;
    /**
     * Get registered provider
     */
    getProvider(name: string): WalletAuthProvider | undefined;
    /**
     * List available providers
     */
    getAvailableProviders(): string[];
    /**
     * Create authentication challenge for provider
     */
    createChallenge(providerName: string): Promise<AuthenticationChallenge>;
    /**
     * Authenticate with wallet
     */
    authenticate(providerName: string, response: AuthenticationResponse): Promise<WalletAuthSession>;
    /**
     * Validate existing session
     */
    validateSession(sessionId: string): WalletAuthSession | null;
    /**
     * Revoke session
     */
    revokeSession(sessionId: string): boolean;
    /**
     * Get active sessions for wallet
     */
    getWalletSessions(walletAddress: string): WalletAuthSession[];
    /**
     * Cleanup expired sessions
     */
    cleanupExpiredSessions(): number;
}
//# sourceMappingURL=auth-extension.d.ts.map