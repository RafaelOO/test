/**
 * Universal Stamps Protocol - Core Package
 * Main export file
 */
export { USP_PREFIX, VERSION, OperatingMode, FeatureFlags, USPHeader, ArtworkMetadata, USPData, StampsProtocol, ValidationResult } from './protocol/stamps';
export { UTXO, TransactionOutput, UTXOTransactionBuilder } from './bitcoin/transaction-builder';
export { BlockInfo, TransactionInfo, FeeEstimate, BitcoinNetworkClient } from './bitcoin/network-client';
export { KeyPair, HDWalletInfo, generateTestingKeyPair, generateMultipleTestAddresses, validatePrivateKeyFormat, validateAddress, generateDeterministicKeyPair, KeySecurityValidator, secureWipeString, secureWipeBuffer } from './bitcoin/key-generation';
export declare const USP_VERSION = "1.0.0";
//# sourceMappingURL=index.d.ts.map