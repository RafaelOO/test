/**
 * Universal Stamps Protocol - Wallet Manager
 * Central manager for Bitcoin wallet integrations
 */
import { EventEmitter } from 'events';
import * as bitcoin from 'bitcoinjs-lib';
import { WalletProvider, WalletConnection, WalletType, WalletManagerConfig, WalletCapabilities, WalletError, UTXO, TransactionPreview } from './types';
export interface WalletManagerEvents {
    'wallet-connected': (connection: WalletConnection) => void;
    'wallet-disconnected': () => void;
    'wallet-changed': (walletType: WalletType) => void;
    'account-changed': (address: string) => void;
    'network-changed': (network: 'mainnet' | 'testnet') => void;
    'error': (error: WalletError) => void;
}
export declare class WalletManager extends EventEmitter {
    private providers;
    private currentProvider;
    private config;
    private reconnectAttempts;
    private maxReconnectAttempts;
    constructor(config?: Partial<WalletManagerConfig>);
    /**
     * Initialize all wallet providers
     */
    private initializeProviders;
    /**
     * Detect available wallets in the current environment
     */
    detectAvailableWallets(): WalletType[];
    /**
     * Get provider instance by wallet type
     */
    getProvider(walletType: WalletType): WalletProvider | null;
    /**
     * Connect to a specific wallet
     */
    connectWallet(walletType: WalletType): Promise<WalletConnection>;
    /**
     * Auto-connect to preferred or first available wallet
     */
    autoConnect(): Promise<WalletConnection | null>;
    /**
     * Disconnect current wallet
     */
    disconnect(): Promise<void>;
    /**
     * Check if wallet is currently connected
     */
    isConnected(): boolean;
    /**
     * Get current wallet connection
     */
    getCurrentConnection(): WalletConnection | null;
    /**
     * Get current wallet type
     */
    getCurrentWalletType(): WalletType | null;
    /**
     * Get current wallet address
     */
    getAddress(): Promise<string>;
    /**
     * Get current wallet public key
     */
    getPublicKey(): Promise<string>;
    /**
     * Get wallet balance
     */
    getBalance(): Promise<number>;
    /**
     * Get UTXOs for current wallet
     */
    getUTXOs(): Promise<UTXO[]>;
    /**
     * Sign USP transaction
     */
    signUSPTransaction(psbt: bitcoin.Psbt): Promise<bitcoin.Psbt>;
    /**
     * Sign message for authentication
     */
    signMessage(message: string, address?: string): Promise<string>;
    /**
     * Switch network
     */
    switchNetwork(network: 'mainnet' | 'testnet'): Promise<void>;
    /**
     * Preview transaction before signing
     */
    previewTransaction(psbt: bitcoin.Psbt): Promise<TransactionPreview>;
    /**
     * Handle provider connection state changes
     */
    private handleProviderConnectionChange;
    /**
     * Handle account changes
     */
    private handleAccountChange;
    /**
     * Handle network changes
     */
    private handleNetworkChange;
    /**
     * Handle provider errors
     */
    private handleProviderError;
    /**
     * Attempt to reconnect to wallet
     */
    private attemptReconnection;
    /**
     * Ensure wallet is connected
     */
    private ensureConnected;
    /**
     * Get wallet capabilities
     */
    getCapabilities(): WalletCapabilities | null;
    /**
     * Cleanup resources
     */
    destroy(): void;
    on<K extends keyof WalletManagerEvents>(event: K, listener: WalletManagerEvents[K]): this;
    off<K extends keyof WalletManagerEvents>(event: K, listener: WalletManagerEvents[K]): this;
    emit<K extends keyof WalletManagerEvents>(event: K, ...args: Parameters<WalletManagerEvents[K]>): boolean;
}
//# sourceMappingURL=wallet-manager.d.ts.map