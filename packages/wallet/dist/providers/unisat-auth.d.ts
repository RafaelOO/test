/**
 * UniSat Wallet Authentication Provider
 * Implements wallet-based authentication for UniSat Bitcoin wallet
 */
import { BaseAuthExtension, WalletAuthProvider } from './auth-extension';
export declare class UniSatAuthProvider extends BaseAuthExtension implements WalletAuthProvider {
    private provider?;
    constructor();
    /**
     * Check if UniSat wallet is available
     */
    isAvailable(): boolean;
    /**
     * Initialize connection to UniSat provider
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
     * Sign authentication message using UniSat
     */
    signAuthMessage(message: string): Promise<string>;
    /**
     * Verify signature using UniSat wallet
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
     * Switch network in UniSat
     */
    switchNetwork(network: 'mainnet' | 'testnet'): Promise<void>;
    /**
     * Get wallet balance
     */
    getBalance(): Promise<{
        confirmed: number;
        unconfirmed: number;
        total: number;
    }>;
    /**
     * Check if UniSat is currently connected
     */
    isConnected(): Promise<boolean>;
    /**
     * Listen for UniSat events
     */
    setupEventListeners(onAccountChange?: (address: string) => void, onNetworkChange?: (network: string) => void, onDisconnect?: () => void): void;
    /**
     * Request access to UniSat wallet
     */
    requestAccess(): Promise<string[]>;
    /**
     * Sign PSBT with UniSat (for transaction authentication)
     */
    signPsbt(psbtHex: string, options?: any): Promise<string>;
    /**
     * Get current network from UniSat
     */
    getCurrentNetwork(): Promise<'mainnet' | 'testnet'>;
    /**
     * Cleanup resources
     */
    destroy(): void;
}
//# sourceMappingURL=unisat-auth.d.ts.map