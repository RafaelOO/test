/**
 * Universal Stamps Protocol - Core Package
 * Main export file
 */

// Protocol exports
export {
  USP_PREFIX,
  VERSION,
  OperatingMode,
  FeatureFlags,
  USPHeader,
  ArtworkMetadata,
  USPData,
  StampsProtocol,
  ValidationResult
} from './protocol/stamps';

// Bitcoin exports
export {
  UTXO,
  TransactionOutput,
  UTXOTransactionBuilder
} from './bitcoin/transaction-builder';

export {
  BlockInfo,
  TransactionInfo,
  FeeEstimate,
  BitcoinNetworkClient
} from './bitcoin/network-client';

// Security exports
export {
  KeyPair,
  HDWalletInfo,
  generateTestingKeyPair,
  generateMultipleTestAddresses,
  validatePrivateKeyFormat,
  validateAddress,
  generateDeterministicKeyPair,
  KeySecurityValidator,
  secureWipeString,
  secureWipeBuffer
} from './bitcoin/key-generation';

// Version
export const USP_VERSION = '1.0.0';