/**
 * Universal Stamps Protocol - Wallet Integration
 * Main entry point for Bitcoin wallet integration
 */
export * from './types';
export { WalletManager } from './wallet-manager';
export type { WalletManagerEvents } from './wallet-manager';
export { BaseWalletProvider } from './providers/base-provider';
export { XverseProvider } from './providers/xverse-provider';
export { LeatherProvider } from './providers/leather-provider';
export { UnisatProvider } from './providers/unisat-provider';
export { BaseAuthExtension, WalletAuthManager, type WalletAuthProvider, type AuthenticationChallenge, type AuthenticationResponse, type WalletAuthSession } from './providers/auth-extension';
export { XverseAuthProvider } from './providers/xverse-auth';
export { LeatherAuthProvider } from './providers/leather-auth';
export { UniSatAuthProvider } from './providers/unisat-auth';
export { WalletAuthService, type WalletInfo, type AuthResult } from './services/wallet-auth.service';
export { WalletSessionService, type SessionData, type MultiWalletSession } from './services/wallet-session.service';
export { createWalletManager, detectWallets, validateBitcoinAddress, createWalletLogger, getWalletDisplayName, getWalletDownloadUrl, formatBitcoinAmount, parseBitcoinAmount, getNetworkFromAddress, estimateTransactionSize, calculateTransactionFee, validateTransactionAmount, sanitizeMnemonic, isValidMnemonic, generateRandomBytes, createBitcoinURI, parseBitcoinURI, getAddressType, isValidNetwork, convertSatoshisToBTC, convertBTCToSatoshis, formatAddress, getWalletIcon, getWalletStatus, isBrowser, isWalletInstalled, formatSatoshisToBTC, formatBTCToSatoshis, generateTestTxId, createTestUTXO, sleep, retry, validatePSBT } from './utils';
export type { Psbt, Transaction, Network } from 'bitcoinjs-lib';
//# sourceMappingURL=index.d.ts.map