/**
 * Leather Wallet Authentication Provider
 * Implements wallet-based authentication for Leather (formerly Hiro) Bitcoin wallet
 */
import { BaseAuthExtension, WalletAuthProvider } from './auth-extension';
export declare class LeatherAuthProvider extends BaseAuthExtension implements WalletAuthProvider {
    private provider?;
    constructor();
    /**
     * Check if Leather wallet is available
     */
    isAvailable(): boolean;
    /**
     * Initialize connection to Leather provider
     */
    private initProvider;
    /**
     * Get wallet address
     */
    getAddress(): Promise<string>;
    /**
     * Get wallet public key
     */
    getPublicKey(): Promise<string>;
    /**
     * Sign authentication message using Leather
     */
    signAuthMessage(message: string): Promise<string>;
    /**
     * Verify signature using Leather wallet
     */
    verifySignature(message: string, signature: string, address: string): Promise<boolean>;
    /**
     * Get wallet identifier for authentication messages
     */
    protected getWalletIdentifier(): Promise<string>;
    /**
     * Request wallet connection (for authentication flow)
     */
    requestConnection(): Promise<{
        address: string;
        publicKey?: string;
        network: string;
    }>;
    /**
     * Complete authentication flow
     */
    authenticateWallet(): Promise<{
        address: string;
        signature: string;
        message: string;
        nonce: string;
        timestamp: number;
        publicKey?: string;
    }>;
    /**
     * Switch network in Leather
     */
    switchNetwork(network: 'mainnet' | 'testnet'): Promise<void>;
    /**
     * Check if Leather is currently connected
     */
    isConnected(): Promise<boolean>;
    /**
     * Listen for Leather events
     */
    setupEventListeners(onAccountChange?: (address: string) => void, onNetworkChange?: (network: string) => void, onDisconnect?: () => void): void;
    /**
     * Request access to Leather wallet
     */
    requestAccess(): Promise<void>;
    /**
     * Cleanup resources
     */
    destroy(): void;
}
//# sourceMappingURL=leather-auth.d.ts.map