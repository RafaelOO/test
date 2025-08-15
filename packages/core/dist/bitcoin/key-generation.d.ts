/**
 * Secure Key Generation Utilities for USP Bitcoin Operations
 *
 * SECURITY NOTE: This module provides secure key generation for testing and development.
 * In production, private keys should NEVER be generated or handled by the application.
 * All signing operations should be performed by external wallets or hardware security modules.
 */
export interface KeyPair {
    privateKey: string;
    publicKey: string;
    address: string;
    network: 'mainnet' | 'testnet';
}
export interface HDWalletInfo {
    mnemonic: string;
    seed: string;
    masterKey: string;
    addresses: string[];
}
/**
 * Generate a secure random key pair for testing purposes
 * WARNING: Only use this for testing and development environments
 */
export declare function generateTestingKeyPair(network?: 'mainnet' | 'testnet'): KeyPair;
/**
 * Generate multiple test addresses for development
 * WARNING: Only use this for testing and development environments
 */
export declare function generateMultipleTestAddresses(count?: number, network?: 'mainnet' | 'testnet'): KeyPair[];
/**
 * Validate a private key format (WIF - Wallet Import Format)
 */
export declare function validatePrivateKeyFormat(privateKey: string, network?: 'mainnet' | 'testnet'): boolean;
/**
 * Validate a Bitcoin address format
 */
export declare function validateAddress(address: string, network?: 'mainnet' | 'testnet'): boolean;
/**
 * Generate a deterministic key pair from a seed (for testing reproducibility)
 * WARNING: Only use this for testing environments with known seeds
 */
export declare function generateDeterministicKeyPair(seed: string, network?: 'mainnet' | 'testnet'): KeyPair;
/**
 * Security utilities for key validation and entropy checking
 */
export declare class KeySecurityValidator {
    /**
     * Check if a private key has sufficient entropy (not weak)
     */
    static validateKeyEntropy(privateKey: string, network?: 'mainnet' | 'testnet'): boolean;
    /**
     * Validate that a key is suitable for production use
     */
    static validateProductionKey(privateKey: string, network?: 'mainnet' | 'testnet'): {
        isValid: boolean;
        issues: string[];
    };
}
/**
 * Secure memory cleanup for sensitive data
 */
export declare function secureWipeString(str: string): void;
/**
 * Secure buffer cleanup for sensitive data
 */
export declare function secureWipeBuffer(buffer: Buffer): void;
//# sourceMappingURL=key-generation.d.ts.map