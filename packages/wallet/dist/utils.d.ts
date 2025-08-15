/**
 * Universal Stamps Protocol - Wallet Utilities
 * Helper functions for wallet integration
 */
import { WalletManager } from './wallet-manager';
import { WalletType, WalletManagerConfig } from './types';
/**
 * Create a pre-configured wallet manager instance
 */
export declare function createWalletManager(config?: Partial<WalletManagerConfig>): WalletManager;
/**
 * Detect all available wallets in the current environment
 */
export declare function detectWallets(): {
    available: WalletType[];
    unavailable: WalletType[];
    total: number;
};
/**
 * Validate Bitcoin address format
 */
export declare function validateBitcoinAddress(address: string, network?: 'mainnet' | 'testnet'): boolean;
/**
 * Get wallet display name
 */
export declare function getWalletDisplayName(walletType: WalletType): string;
/**
 * Get wallet download URL
 */
export declare function getWalletDownloadUrl(walletType: WalletType): string;
/**
 * Check if running in browser environment
 */
export declare function isBrowser(): boolean;
/**
 * Check if wallet extension is installed
 */
export declare function isWalletInstalled(walletType: WalletType): boolean;
/**
 * Format satoshis to BTC string
 */
export declare function formatSatoshisToBTC(satoshis: number, decimals?: number): string;
/**
 * Format BTC to satoshis
 */
export declare function formatBTCToSatoshis(btc: number): number;
/**
 * Generate a random transaction ID for testing
 */
export declare function generateTestTxId(): string;
/**
 * Create a test UTXO for development
 */
export declare function createTestUTXO(value?: number): {
    txid: string;
    vout: number;
    value: number;
    scriptPubKey: string;
};
/**
 * Sleep utility for async operations
 */
export declare function sleep(ms: number): Promise<void>;
/**
 * Retry an async operation with exponential backoff
 */
export declare function retry<T>(operation: () => Promise<T>, maxAttempts?: number, baseDelay?: number): Promise<T>;
/**
 * Validate PSBT structure
 */
export declare function validatePSBT(psbtHex: string): boolean;
/**
 * Get network from address
 */
export declare function getNetworkFromAddress(address: string): 'mainnet' | 'testnet' | null;
/**
 * Create wallet connection event logger (for debugging)
 */
export declare function createWalletLogger(manager: WalletManager): void;
/**
 * Create a simple wallet status object
 */
export declare function getWalletStatus(manager: WalletManager): {
    connected: boolean;
    walletType: WalletType | null;
    address: string | null;
    network: 'mainnet' | 'testnet' | null;
    capabilities: string[];
};
/**
 * Format Bitcoin amount from satoshis to BTC string
 */
export declare function formatBitcoinAmount(satoshis: number, decimals?: number): string;
/**
 * Parse Bitcoin amount from BTC string to satoshis
 */
export declare function parseBitcoinAmount(btcString: string): number;
/**
 * Estimate transaction size in bytes
 */
export declare function estimateTransactionSize(numInputs: number, numOutputs: number, isWitness?: boolean): number;
/**
 * Calculate transaction fee
 */
export declare function calculateTransactionFee(size: number, feeRate: number): number;
/**
 * Validate transaction amount
 */
export declare function validateTransactionAmount(amount: number, balance: number, minDust?: number): boolean;
/**
 * Sanitize mnemonic phrase
 */
export declare function sanitizeMnemonic(mnemonic: string): string;
/**
 * Check if mnemonic is valid (basic check)
 */
export declare function isValidMnemonic(mnemonic: string): boolean;
/**
 * Generate random bytes for testing
 */
export declare function generateRandomBytes(length: number): string;
/**
 * Create Bitcoin URI
 */
export declare function createBitcoinURI(address: string, amount?: number, label?: string, message?: string): string;
/**
 * Parse Bitcoin URI
 */
export declare function parseBitcoinURI(uri: string): {
    address: string;
    amount?: number;
    label?: string;
    message?: string;
} | null;
/**
 * Get address type
 */
export declare function getAddressType(address: string): string;
/**
 * Check if network is valid
 */
export declare function isValidNetwork(network: string): boolean;
/**
 * Convert satoshis to BTC
 */
export declare function convertSatoshisToBTC(satoshis: number): number;
/**
 * Convert BTC to satoshis
 */
export declare function convertBTCToSatoshis(btc: number): number;
/**
 * Format address for display (truncate middle)
 */
export declare function formatAddress(address: string, chars?: number): string;
/**
 * Get wallet icon URL
 */
export declare function getWalletIcon(walletType: WalletType): string;
//# sourceMappingURL=utils.d.ts.map