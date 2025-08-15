/**
 * Universal Stamps Protocol - Wallet Integration
 * Main entry point for Bitcoin wallet integration
 */

// Export types
export * from './types';

// Export wallet manager
export { WalletManager } from './wallet-manager';
export type { WalletManagerEvents } from './wallet-manager';

// Export base provider for extending
export { BaseWalletProvider } from './providers/base-provider';

// Export specific providers
export { XverseProvider } from './providers/xverse-provider';
export { LeatherProvider } from './providers/leather-provider';
export { UnisatProvider } from './providers/unisat-provider';

// Export authentication providers
export { 
  BaseAuthExtension,
  WalletAuthManager,
  type WalletAuthProvider,
  type AuthenticationChallenge,
  type AuthenticationResponse,
  type WalletAuthSession
} from './providers/auth-extension';
export { XverseAuthProvider } from './providers/xverse-auth';
export { LeatherAuthProvider } from './providers/leather-auth';
export { UniSatAuthProvider } from './providers/unisat-auth';

// Export authentication services
export { WalletAuthService, type WalletInfo, type AuthResult } from './services/wallet-auth.service';
export { WalletSessionService, type SessionData, type MultiWalletSession } from './services/wallet-session.service';

// Export utility functions
export {
  createWalletManager,
  detectWallets,
  validateBitcoinAddress,
  createWalletLogger,
  getWalletDisplayName,
  getWalletDownloadUrl,
  formatBitcoinAmount,
  parseBitcoinAmount,
  getNetworkFromAddress,
  estimateTransactionSize,
  calculateTransactionFee,
  validateTransactionAmount,
  sanitizeMnemonic,
  isValidMnemonic,
  generateRandomBytes,
  createBitcoinURI,
  parseBitcoinURI,
  getAddressType,
  isValidNetwork,
  convertSatoshisToBTC,
  convertBTCToSatoshis,
  formatAddress,
  getWalletIcon,
  getWalletStatus,
  isBrowser,
  isWalletInstalled,
  formatSatoshisToBTC,
  formatBTCToSatoshis,
  generateTestTxId,
  createTestUTXO,
  sleep,
  retry,
  validatePSBT
} from './utils';

// Re-export commonly used Bitcoin types from bitcoinjs-lib
export type { Psbt, Transaction, Network } from 'bitcoinjs-lib';