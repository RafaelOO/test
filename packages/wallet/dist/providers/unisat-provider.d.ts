/**
 * UniSat Wallet Provider
 * Integration with UniSat Bitcoin wallet
 */
import * as bitcoin from 'bitcoinjs-lib';
import { BaseWalletProvider } from './base-provider';
import { WalletConnection, WalletCapabilities, WalletType, SignTransactionRequest, SignMessageRequest, UTXO } from '../types';
export declare class UnisatProvider extends BaseWalletProvider {
    readonly name = "UniSat";
    readonly type = WalletType.UNISAT;
    readonly capabilities: WalletCapabilities;
    private provider?;
    constructor();
    /**
     * Check if UniSat wallet is available
     */
    isAvailable(): boolean;
    /**
     * Connect to UniSat wallet
     */
    protected performConnection(): Promise<WalletConnection>;
    /**
     * Disconnect from UniSat wallet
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
     * Get UTXOs - UniSat doesn't expose UTXOs directly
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
     * Setup event listeners for UniSat wallet events
     */
    private setupEventListeners;
    /**
     * Get current UniSat version
     */
    getVersion(): Promise<string>;
    /**
     * Check if UniSat supports Ordinals/Inscriptions
     */
    supportsOrdinals(): Promise<boolean>;
    /**
     * Cleanup UniSat-specific resources
     */
    destroy(): void;
}
//# sourceMappingURL=unisat-provider.d.ts.map