/**
 * Wallet Authentication Service for Universal Stamps Protocol
 *
 * This module handles wallet-based authentication including signature verification,
 * nonce generation, and wallet address validation for multiple wallet providers.
 */
export interface WalletSignatureVerificationResult {
    isValid: boolean;
    address: string;
    message: string;
    error?: string;
}
export interface WalletNonce {
    nonce: string;
    message: string;
    expiresAt: Date;
    walletAddress?: string;
    provider?: string;
}
export interface WalletAuthChallenge {
    challenge: string;
    message: string;
    expiresAt: Date;
    provider: string;
}
/**
 * Supported wallet providers for authentication
 */
export declare enum SupportedWalletProvider {
    XVERSE = "xverse",
    LEATHER = "leather",
    UNISAT = "unisat",
    ORDINALS_WALLET = "ordinals-wallet"
}
/**
 * Wallet authentication service
 */
export declare class WalletAuthService {
    private readonly nonceStorage;
    private readonly challengeStorage;
    private readonly NONCE_EXPIRY_MS;
    private readonly CHALLENGE_EXPIRY_MS;
    private cleanupInterval?;
    constructor();
    /**
     * Cleanup and stop the service
     */
    destroy(): void;
    /**
     * Generate authentication nonce for wallet signing
     * @param walletAddress Optional wallet address to bind nonce to
     * @param provider Optional wallet provider
     * @returns Nonce object with message to sign
     */
    generateNonce(walletAddress?: string, provider?: string): WalletNonce;
    /**
     * Generate authentication challenge for specific wallet provider
     * @param provider Wallet provider
     * @param walletAddress Wallet address
     * @returns Challenge object
     */
    generateChallenge(provider: string, walletAddress?: string): WalletAuthChallenge;
    /**
     * Verify wallet ownership through signature verification
     * @param provider Wallet provider
     * @param address Wallet address
     * @param message Message that was signed
     * @param signature Wallet signature
     * @param nonce Optional nonce for verification
     * @returns Verification result
     */
    verifyWalletOwnership(provider: string, address: string, message: string, signature: string, nonce?: string): Promise<WalletSignatureVerificationResult>;
    /**
     * Validate wallet address format for specific provider
     * @param address Wallet address
     * @param provider Wallet provider
     * @returns True if address format is valid
     */
    validateAddress(address: string, provider: SupportedWalletProvider): boolean;
    /**
     * Get supported wallet providers
     * @returns Array of supported provider names
     */
    getSupportedProviders(): string[];
    /**
     * Check if provider is supported
     * @param provider Provider name
     * @returns True if provider is supported
     */
    isProviderSupported(provider: string): boolean;
    /**
     * Get nonce by ID
     * @param nonce Nonce identifier
     * @returns Nonce object or null if not found/expired
     */
    getNonce(nonce: string): WalletNonce | null;
    /**
     * Get challenge by ID
     * @param challengeId Challenge identifier
     * @returns Challenge object or null if not found/expired
     */
    getChallenge(challengeId: string): WalletAuthChallenge | null;
    /**
     * Create standardized authentication message
     * @param nonce Unique nonce
     * @param timestamp Current timestamp
     * @param walletAddress Optional wallet address
     * @returns Formatted message for signing
     */
    private createAuthenticationMessage;
    /**
     * Create challenge message for provider-specific authentication
     * @param challengeId Unique challenge ID
     * @param provider Wallet provider
     * @param timestamp Current timestamp
     * @param walletAddress Optional wallet address
     * @returns Formatted challenge message
     */
    private createChallengeMessage;
    /**
     * Validate nonce against message
     * @param nonce Nonce to validate
     * @param message Message that should contain the nonce
     * @returns True if nonce is valid
     */
    private validateNonce;
    /**
     * Verify signature using provider-specific logic
     * @param provider Wallet provider
     * @param address Wallet address
     * @param message Signed message
     * @param signature Signature to verify
     * @returns True if signature is valid
     */
    private verifySignatureByProvider;
    /**
     * Verify Xverse wallet signature
     * @param address Wallet address
     * @param message Signed message
     * @param signature Signature
     * @returns True if signature is valid
     */
    private verifyXverseSignature;
    /**
     * Verify Leather wallet signature
     * @param address Wallet address
     * @param message Signed message
     * @param signature Signature
     * @returns True if signature is valid
     */
    private verifyLeatherSignature;
    /**
     * Verify UniSat wallet signature
     * @param address Wallet address
     * @param message Signed message
     * @param signature Signature
     * @returns True if signature is valid
     */
    private verifyUnisatSignature;
    /**
     * Verify Ordinals wallet signature
     * @param address Wallet address
     * @param message Signed message
     * @param signature Signature
     * @returns True if signature is valid
     */
    private verifyOrdinalsWalletSignature;
    /**
     * Generic Bitcoin message signature verification
     * @param address Bitcoin address
     * @param message Signed message
     * @param signature Signature in base64 format
     * @returns True if signature is valid
     */
    private verifyBitcoinMessageSignature;
    /**
     * Validate Bitcoin address format
     * @param address Bitcoin address
     * @returns True if address format is valid
     */
    private validateBitcoinAddress;
    /**
     * Clean up expired nonces and challenges
     */
    private cleanupExpiredData;
    /**
     * Get authentication statistics
     * @returns Stats about stored nonces and challenges
     */
    getStats(): {
        activeNonces: number;
        activeChallenges: number;
        supportedProviders: string[];
    };
}
export declare const walletAuthService: {
    getInstance(): WalletAuthService;
    destroyInstance(): void;
};
//# sourceMappingURL=wallet-auth.service.d.ts.map