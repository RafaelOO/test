/**
 * Base Wallet Provider
 * Abstract base class for Bitcoin wallet providers
 */
import { EventEmitter } from 'events';
import * as bitcoin from 'bitcoinjs-lib';
import { WalletProvider, WalletConnection, WalletCapabilities, WalletType, ConnectionState, SignTransactionRequest, SignMessageRequest, WalletError, WalletEvents, UTXO } from '../types';
export declare abstract class BaseWalletProvider extends EventEmitter implements WalletProvider {
    protected connection: WalletConnection | null;
    protected connectionState: ConnectionState;
    abstract readonly name: string;
    abstract readonly type: WalletType;
    abstract readonly capabilities: WalletCapabilities;
    constructor();
    /**
     * Check if wallet is available in current environment
     */
    abstract isAvailable(): boolean;
    /**
     * Connect to the wallet
     */
    connect(): Promise<WalletConnection>;
    /**
     * Disconnect from the wallet
     */
    disconnect(): Promise<void>;
    /**
     * Check if wallet is currently connected
     */
    isConnected(): boolean;
    /**
     * Get current connection info
     */
    getConnection(): WalletConnection | null;
    /**
     * Get current wallet address
     */
    getAddress(): Promise<string>;
    /**
     * Get wallet public key
     */
    abstract getPublicKey(): Promise<string>;
    /**
     * Get wallet balance
     */
    abstract getBalance(): Promise<number>;
    /**
     * Get UTXOs for the wallet address
     */
    abstract getUTXOs(): Promise<UTXO[]>;
    /**
     * Sign a Bitcoin transaction
     */
    abstract signTransaction(request: SignTransactionRequest): Promise<bitcoin.Psbt>;
    /**
     * Sign a message
     */
    abstract signMessage(request: SignMessageRequest): Promise<string>;
    /**
     * Switch network (mainnet/testnet)
     */
    abstract switchNetwork(network: 'mainnet' | 'testnet'): Promise<void>;
    /**
     * Wallet-specific connection implementation
     */
    protected abstract performConnection(): Promise<WalletConnection>;
    /**
     * Wallet-specific disconnection implementation
     */
    protected abstract performDisconnection(): Promise<void>;
    /**
     * Set connection state and emit events if changed
     */
    protected setConnectionState(state: ConnectionState): void;
    /**
     * Ensure wallet is connected before operations
     */
    protected ensureConnected(): void;
    /**
     * Create standardized wallet error
     */
    protected createWalletError(code: string, error: any): WalletError;
    /**
     * Validate network parameter
     */
    protected validateNetwork(network: string): 'mainnet' | 'testnet';
    /**
     * Validate Bitcoin address format
     */
    protected validateAddress(address: string, network: 'mainnet' | 'testnet'): boolean;
    /**
     * Convert PSBT to hex string
     */
    protected psbtToHex(psbt: bitcoin.Psbt): string;
    /**
     * Convert hex string to PSBT
     */
    protected hexToPsbt(hex: string): bitcoin.Psbt;
    /**
     * Handle wallet events (account/network changes)
     */
    protected handleAccountChange(newAddress: string): void;
    /**
     * Handle network change events
     */
    protected handleNetworkChange(newNetwork: 'mainnet' | 'testnet'): void;
    /**
     * Generic method to handle wallet provider errors
     */
    protected handleProviderError(error: any, operation: string): never;
    /**
     * Cleanup resources and event listeners
     */
    destroy(): void;
    on<K extends keyof WalletEvents>(event: K, listener: WalletEvents[K]): this;
    off<K extends keyof WalletEvents>(event: K, listener: WalletEvents[K]): this;
    emit<K extends keyof WalletEvents>(event: K, ...args: Parameters<WalletEvents[K]>): boolean;
}
//# sourceMappingURL=base-provider.d.ts.map