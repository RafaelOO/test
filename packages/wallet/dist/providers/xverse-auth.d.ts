/**
 * Xverse Wallet Authentication Provider
 * Implements wallet-based authentication for Xverse Bitcoin wallet
 */
import { BaseAuthExtension, WalletAuthProvider } from './auth-extension';
export declare class XverseAuthProvider extends BaseAuthExtension implements WalletAuthProvider {
    private provider?;
    constructor();
    /**
     * Check if Xverse wallet is available
     */
    isAvailable(): boolean;
    /**
     * Initialize connection to Xverse provider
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
     * Sign authentication message using Xverse
     */
    signAuthMessage(message: string): Promise<string>;
    /**
     * Verify signature using Xverse wallet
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
     * Switch network in Xverse
     */
    switchNetwork(network: 'mainnet' | 'testnet'): Promise<void>;
    /**
     * Check if Xverse is currently connected
     */
    isConnected(): Promise<boolean>;
    /**
     * Listen for Xverse events
     */
    setupEventListeners(onAccountChange?: (address: string) => void, onNetworkChange?: (network: string) => void, onDisconnect?: () => void): void;
    /**
     * Cleanup resources
     */
    destroy(): void;
}
//# sourceMappingURL=xverse-auth.d.ts.map