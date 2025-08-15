/**
 * Leather Wallet Provider (formerly Hiro Wallet)
 * Integration with Leather Bitcoin/Stacks wallet
 */
import * as bitcoin from 'bitcoinjs-lib';
import { BaseWalletProvider } from './base-provider';
import { WalletConnection, WalletCapabilities, WalletType, SignTransactionRequest, SignMessageRequest, UTXO } from '../types';
export declare class LeatherProvider extends BaseWalletProvider {
    readonly name = "Leather";
    readonly type = WalletType.LEATHER;
    readonly capabilities: WalletCapabilities;
    private provider?;
    constructor();
    /**
     * Check if Leather wallet is available
     */
    isAvailable(): boolean;
    /**
     * Connect to Leather wallet
     */
    protected performConnection(): Promise<WalletConnection>;
    /**
     * Disconnect from Leather wallet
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
    /**
     * Setup event listeners for Leather wallet events
     */
    private setupEventListeners;
    /**
     * Check if Leather supports a specific feature
     */
    private checkFeatureSupport;
    /**
     * Cleanup Leather-specific resources
     */
    destroy(): void;
}
//# sourceMappingURL=leather-provider.d.ts.map