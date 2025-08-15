/**
 * Universal Stamps Protocol - Wallet Utilities
 * Helper functions for wallet integration
 */

import * as bitcoin from 'bitcoinjs-lib';
import { WalletManager } from './wallet-manager';
import { WalletType, WalletManagerConfig } from './types';

/**
 * Create a pre-configured wallet manager instance
 */
export function createWalletManager(config?: Partial<WalletManagerConfig>): WalletManager {
  return new WalletManager(config);
}

/**
 * Detect all available wallets in the current environment
 */
export function detectWallets(): {
  available: WalletType[];
  unavailable: WalletType[];
  total: number;
} {
  const allWallets = Object.values(WalletType);
  const available: WalletType[] = [];
  const unavailable: WalletType[] = [];

  // Check each wallet type
  allWallets.forEach(walletType => {
    let isAvailable = false;

    switch (walletType) {
      case WalletType.XVERSE:
        isAvailable = typeof window !== 'undefined' && 
                     typeof (window as any).XverseProviders?.BitcoinProvider !== 'undefined';
        break;
      case WalletType.LEATHER:
        isAvailable = typeof window !== 'undefined' && 
                     typeof window.LeatherProvider !== 'undefined';
        break;
      case WalletType.UNISAT:
        isAvailable = typeof window !== 'undefined' && 
                     typeof window.unisat !== 'undefined';
        break;
      case WalletType.OKX:
        isAvailable = typeof window !== 'undefined' && 
                     typeof window.okxwallet !== 'undefined';
        break;
      case WalletType.ORDINALS_WALLET:
        // Generic check for ordinals wallet providers
        isAvailable = typeof window !== 'undefined' && 
                     typeof (window as any).ordinalsWallet !== 'undefined';
        break;
    }

    if (isAvailable) {
      available.push(walletType);
    } else {
      unavailable.push(walletType);
    }
  });

  return {
    available,
    unavailable,
    total: allWallets.length
  };
}

/**
 * Validate Bitcoin address format
 */
export function validateBitcoinAddress(
  address: string, 
  network: 'mainnet' | 'testnet' = 'mainnet'
): boolean {
  try {
    const bitcoinNetwork = network === 'mainnet' 
      ? bitcoin.networks.bitcoin 
      : bitcoin.networks.testnet;
    
    bitcoin.address.toOutputScript(address, bitcoinNetwork);
    return true;
  } catch {
    return false;
  }
}

/**
 * Get wallet display name
 */
export function getWalletDisplayName(walletType: WalletType): string {
  const names = {
    [WalletType.XVERSE]: 'Xverse',
    [WalletType.LEATHER]: 'Leather',
    [WalletType.UNISAT]: 'UniSat',
    [WalletType.OKX]: 'OKX Wallet',
    [WalletType.ORDINALS_WALLET]: 'Ordinals Wallet'
  };

  return names[walletType] || 'Unknown Wallet';
}

/**
 * Get wallet download URL
 */
export function getWalletDownloadUrl(walletType: WalletType): string {
  const urls = {
    [WalletType.XVERSE]: 'https://www.xverse.app/',
    [WalletType.LEATHER]: 'https://leather.io/',
    [WalletType.UNISAT]: 'https://unisat.io/',
    [WalletType.OKX]: 'https://www.okx.com/web3',
    [WalletType.ORDINALS_WALLET]: 'https://ordinals.com/'
  };

  return urls[walletType] || '#';
}

/**
 * Check if running in browser environment
 */
export function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

/**
 * Check if wallet extension is installed
 */
export function isWalletInstalled(walletType: WalletType): boolean {
  if (!isBrowser()) return false;

  const { available } = detectWallets();
  return available.includes(walletType);
}

/**
 * Format satoshis to BTC string
 */
export function formatSatoshisToBTC(satoshis: number, decimals: number = 8): string {
  const btc = satoshis / 100000000;
  return btc.toFixed(decimals);
}

/**
 * Format BTC to satoshis
 */
export function formatBTCToSatoshis(btc: number): number {
  return Math.round(btc * 100000000);
}

/**
 * Generate a random transaction ID for testing
 */
export function generateTestTxId(): string {
  const chars = '0123456789abcdef';
  let result = '';
  for (let i = 0; i < 64; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

/**
 * Create a test UTXO for development
 */
export function createTestUTXO(value: number = 100000): {
  txid: string;
  vout: number;
  value: number;
  scriptPubKey: string;
} {
  return {
    txid: generateTestTxId(),
    vout: Math.floor(Math.random() * 10),
    value,
    scriptPubKey: '76a914' + '0'.repeat(40) + '88ac' // P2PKH template
  };
}

/**
 * Sleep utility for async operations
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry an async operation with exponential backoff
 */
export async function retry<T>(
  operation: () => Promise<T>,
  maxAttempts: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error as Error;
      
      if (attempt === maxAttempts) {
        break;
      }

      const delay = baseDelay * Math.pow(2, attempt - 1);
      await sleep(delay);
    }
  }

  throw lastError || new Error('Retry operation failed');
}

/**
 * Validate PSBT structure
 */
export function validatePSBT(psbtHex: string): boolean {
  try {
    bitcoin.Psbt.fromHex(psbtHex);
    return true;
  } catch {
    return false;
  }
}

/**
 * Get network from address
 */
export function getNetworkFromAddress(address: string): 'mainnet' | 'testnet' | null {
  try {
    // Try mainnet first
    bitcoin.address.toOutputScript(address, bitcoin.networks.bitcoin);
    return 'mainnet';
  } catch {
    try {
      // Try testnet
      bitcoin.address.toOutputScript(address, bitcoin.networks.testnet);
      return 'testnet';
    } catch {
      return null;
    }
  }
}

/**
 * Create wallet connection event logger (for debugging)
 */
export function createWalletLogger(manager: WalletManager): void {
  if (process.env.NODE_ENV === 'development') {
    manager.on('wallet-connected', (connection) => {
      console.log('✅ Wallet connected:', {
        wallet: connection.walletName,
        address: connection.address,
        network: connection.network
      });
    });

    manager.on('wallet-disconnected', () => {
      console.log('❌ Wallet disconnected');
    });

    manager.on('account-changed', (address) => {
      console.log('🔄 Account changed:', address);
    });

    manager.on('network-changed', (network) => {
      console.log('🌐 Network changed:', network);
    });

    manager.on('error', (error) => {
      console.error('🚨 Wallet error:', error);
    });
  }
}

/**
 * Create a simple wallet status object
 */
export function getWalletStatus(manager: WalletManager): {
  connected: boolean;
  walletType: WalletType | null;
  address: string | null;
  network: 'mainnet' | 'testnet' | null;
  capabilities: string[];
} {
  const connection = manager.getCurrentConnection();
  const capabilities = manager.getCapabilities();
  
  return {
    connected: manager.isConnected(),
    walletType: manager.getCurrentWalletType(),
    address: connection?.address || null,
    network: connection?.network || null,
    capabilities: capabilities ? Object.entries(capabilities)
      .filter(([_, value]) => value)
      .map(([key]) => key) : []
  };
}

/**
 * Format Bitcoin amount from satoshis to BTC string
 */
export function formatBitcoinAmount(satoshis: number, decimals: number = 8): string {
  const btc = satoshis / 100000000;
  return btc.toFixed(decimals);
}

/**
 * Parse Bitcoin amount from BTC string to satoshis
 */
export function parseBitcoinAmount(btcString: string): number {
  try {
    const btc = parseFloat(btcString);
    if (isNaN(btc)) return 0;
    return Math.round(btc * 100000000);
  } catch {
    return 0;
  }
}

/**
 * Estimate transaction size in bytes
 */
export function estimateTransactionSize(
  numInputs: number,
  numOutputs: number,
  isWitness: boolean = false
): number {
  // Base transaction size: version (4) + locktime (4) + input/output counts (2)
  let size = 10;
  
  if (isWitness) {
    // Witness transaction (P2WPKH)
    size += numInputs * 68; // Each witness input ~68 bytes
    size += numOutputs * 31; // Each output ~31 bytes
  } else {
    // Legacy transaction (P2PKH)
    size += numInputs * 148; // Each legacy input ~148 bytes
    size += numOutputs * 34; // Each output ~34 bytes
  }
  
  return size;
}

/**
 * Calculate transaction fee
 */
export function calculateTransactionFee(
  size: number,
  feeRate: number // satoshis per byte
): number {
  return size * feeRate;
}

/**
 * Validate transaction amount
 */
export function validateTransactionAmount(
  amount: number,
  balance: number,
  minDust: number = 546
): boolean {
  if (amount <= 0) return false;
  if (amount < minDust) return false; // Below dust limit
  if (amount > balance) return false; // Insufficient balance
  return true;
}

/**
 * Sanitize mnemonic phrase
 */
export function sanitizeMnemonic(mnemonic: string): string {
  return mnemonic.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Check if mnemonic is valid (basic check)
 */
export function isValidMnemonic(mnemonic: string): boolean {
  const words = mnemonic.trim().split(' ');
  return words.length === 12 || words.length === 24;
}

/**
 * Generate random bytes for testing
 */
export function generateRandomBytes(length: number): string {
  const chars = '0123456789abcdef';
  let result = '';
  for (let i = 0; i < length * 2; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

/**
 * Create Bitcoin URI
 */
export function createBitcoinURI(
  address: string,
  amount?: number,
  label?: string,
  message?: string
): string {
  let uri = `bitcoin:${address}`;
  const params: string[] = [];
  
  if (amount !== undefined) {
    params.push(`amount=${formatBitcoinAmount(amount)}`);
  }
  if (label) {
    params.push(`label=${encodeURIComponent(label)}`);
  }
  if (message) {
    params.push(`message=${encodeURIComponent(message)}`);
  }
  
  if (params.length > 0) {
    uri += '?' + params.join('&');
  }
  
  return uri;
}

/**
 * Parse Bitcoin URI
 */
export function parseBitcoinURI(uri: string): {
  address: string;
  amount?: number;
  label?: string;
  message?: string;
} | null {
  try {
    if (!uri.startsWith('bitcoin:')) return null;
    
    const parts = uri.slice(8).split('?');
    const address = parts[0];
    const result: any = { address };
    
    if (parts[1]) {
      const params = new URLSearchParams(parts[1]);
      if (params.has('amount')) {
        result.amount = parseBitcoinAmount(params.get('amount')!);
      }
      if (params.has('label')) {
        result.label = params.get('label');
      }
      if (params.has('message')) {
        result.message = params.get('message');
      }
    }
    
    return result;
  } catch {
    return null;
  }
}

/**
 * Get address type
 */
export function getAddressType(address: string): string {
  if (address.startsWith('1')) return 'P2PKH';
  if (address.startsWith('3')) return 'P2SH';
  if (address.startsWith('bc1q')) return 'P2WPKH';
  if (address.startsWith('bc1p')) return 'P2TR';
  if (address.startsWith('m') || address.startsWith('n')) return 'Testnet P2PKH';
  if (address.startsWith('2')) return 'Testnet P2SH';
  if (address.startsWith('tb1q')) return 'Testnet P2WPKH';
  if (address.startsWith('tb1p')) return 'Testnet P2TR';
  return 'Unknown';
}

/**
 * Check if network is valid
 */
export function isValidNetwork(network: string): boolean {
  return ['mainnet', 'testnet', 'regtest'].includes(network);
}

/**
 * Convert satoshis to BTC
 */
export function convertSatoshisToBTC(satoshis: number): number {
  return satoshis / 100000000;
}

/**
 * Convert BTC to satoshis
 */
export function convertBTCToSatoshis(btc: number): number {
  return Math.round(btc * 100000000);
}

/**
 * Format address for display (truncate middle)
 */
export function formatAddress(address: string, chars: number = 6): string {
  if (address.length <= chars * 2) return address;
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

/**
 * Get wallet icon URL
 */
export function getWalletIcon(walletType: WalletType): string {
  const icons = {
    [WalletType.XVERSE]: '/icons/xverse.svg',
    [WalletType.LEATHER]: '/icons/leather.svg',
    [WalletType.UNISAT]: '/icons/unisat.svg',
    [WalletType.OKX]: '/icons/okx.svg',
    [WalletType.ORDINALS_WALLET]: '/icons/ordinals.svg'
  };
  
  return icons[walletType] || '/icons/default-wallet.svg';
}