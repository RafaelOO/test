/**
 * Xverse Wallet Provider
 * Integration with Xverse Bitcoin wallet
 */
import * as bitcoin from 'bitcoinjs-lib';
import { BaseWalletProvider } from './base-provider';
import { WalletConnection, WalletCapabilities, WalletType, SignTransactionRequest, SignMessageRequest, UTXO } from '../types';
export declare class XverseProvider extends BaseWalletProvider {
    readonly name = "Xverse";
    readonly type = WalletType.XVERSE;
    readonly capabilities: WalletCapabilities;
    private provider?;
    constructor();
    /**
     * Check if Xverse wallet is available
     */
    isAvailable(): boolean;
    /**
     * Connect to Xverse wallet
     */
    protected performConnection(): Promise<WalletConnection>;
    /**
     * Disconnect from Xverse wallet
     */
    protected performDisconnection(): Promise<void>;
    /**
     * Get wallet public key
     */
    getPublicKey(): Promise<string>;
    /**
     * Get wallet balance
     */
    getBalance(): Promise<number>;
    /**
     * Get UTXOs for wallet address
     */
    getUTXOs(): Promise<UTXO[]>;
    /**
     * Sign Bitcoin transaction
     */
    signTransaction(request: SignTransactionRequest): Promise<bitcoin.Psbt>;
    /**
     * Sign message
     */
    signMessage(request: SignMessageRequest): Promise<string>;
    /**
     * Switch network
     */
    switchNetwork(network: 'mainnet' | 'testnet'): Promise<void>;
    private accountChangeHandler?;
    private networkChangeHandler?;
    /**
     * Attach event listeners to the provider
     */
    private attachProviderListeners;
    /**
     * Setup event listeners for Xverse wallet events
     */
    private setupEventListeners;
    /**
     * Cleanup Xverse-specific resources
     */
    destroy(): void;
}
//# sourceMappingURL=xverse-provider.d.ts.map