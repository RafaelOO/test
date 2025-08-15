"use strict";
/**
 * Secure Key Generation Utilities for USP Bitcoin Operations
 *
 * SECURITY NOTE: This module provides secure key generation for testing and development.
 * In production, private keys should NEVER be generated or handled by the application.
 * All signing operations should be performed by external wallets or hardware security modules.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.KeySecurityValidator = void 0;
exports.generateTestingKeyPair = generateTestingKeyPair;
exports.generateMultipleTestAddresses = generateMultipleTestAddresses;
exports.validatePrivateKeyFormat = validatePrivateKeyFormat;
exports.validateAddress = validateAddress;
exports.generateDeterministicKeyPair = generateDeterministicKeyPair;
exports.secureWipeString = secureWipeString;
exports.secureWipeBuffer = secureWipeBuffer;
const bitcoin = __importStar(require("bitcoinjs-lib"));
const crypto = __importStar(require("crypto"));
const ecpair_1 = require("ecpair");
const ecc = __importStar(require("tiny-secp256k1"));
const ECPair = (0, ecpair_1.ECPairFactory)(ecc);
/**
 * Generate a secure random key pair for testing purposes
 * WARNING: Only use this for testing and development environments
 */
function generateTestingKeyPair(network = 'testnet') {
    // Ensure we have a secure random source
    if (!crypto.constants || !crypto.randomBytes) {
        throw new Error('Secure random number generation not available');
    }
    const bitcoinNetwork = network === 'mainnet'
        ? bitcoin.networks.bitcoin
        : bitcoin.networks.testnet;
    // Generate secure random key pair
    const keyPair = ECPair.makeRandom({
        network: bitcoinNetwork,
        rng: (size) => crypto.randomBytes(size || 32)
    });
    if (!keyPair.privateKey) {
        throw new Error('Failed to generate private key');
    }
    // Generate P2PKH address (legacy format for maximum compatibility)
    const { address } = bitcoin.payments.p2pkh({
        pubkey: Buffer.from(keyPair.publicKey),
        network: bitcoinNetwork
    });
    if (!address) {
        throw new Error('Failed to generate address from key pair');
    }
    return {
        privateKey: keyPair.toWIF(),
        publicKey: Buffer.from(keyPair.publicKey).toString('hex'),
        address,
        network
    };
}
/**
 * Generate multiple test addresses for development
 * WARNING: Only use this for testing and development environments
 */
function generateMultipleTestAddresses(count = 5, network = 'testnet') {
    if (count < 1 || count > 100) {
        throw new Error('Address count must be between 1 and 100');
    }
    const addresses = [];
    for (let i = 0; i < count; i++) {
        addresses.push(generateTestingKeyPair(network));
    }
    return addresses;
}
/**
 * Validate a private key format (WIF - Wallet Import Format)
 */
function validatePrivateKeyFormat(privateKey, network = 'testnet') {
    try {
        const bitcoinNetwork = network === 'mainnet'
            ? bitcoin.networks.bitcoin
            : bitcoin.networks.testnet;
        const keyPair = ECPair.fromWIF(privateKey, bitcoinNetwork);
        return keyPair.privateKey !== undefined;
    }
    catch (error) {
        return false;
    }
}
/**
 * Validate a Bitcoin address format
 */
function validateAddress(address, network = 'testnet') {
    try {
        const bitcoinNetwork = network === 'mainnet'
            ? bitcoin.networks.bitcoin
            : bitcoin.networks.testnet;
        // Try to decode as different address types
        try {
            bitcoin.address.toOutputScript(address, bitcoinNetwork);
            return true;
        }
        catch {
            return false;
        }
    }
    catch (error) {
        return false;
    }
}
/**
 * Generate a deterministic key pair from a seed (for testing reproducibility)
 * WARNING: Only use this for testing environments with known seeds
 */
function generateDeterministicKeyPair(seed, network = 'testnet') {
    if (!seed || seed.length < 16) {
        throw new Error('Seed must be at least 16 characters long');
    }
    const bitcoinNetwork = network === 'mainnet'
        ? bitcoin.networks.bitcoin
        : bitcoin.networks.testnet;
    // Create deterministic randomness from seed
    const hash = crypto.createHash('sha256').update(seed).digest();
    const keyPair = ECPair.fromPrivateKey(hash, { network: bitcoinNetwork });
    const { address } = bitcoin.payments.p2pkh({
        pubkey: Buffer.from(keyPair.publicKey),
        network: bitcoinNetwork
    });
    if (!address) {
        throw new Error('Failed to generate address from deterministic key pair');
    }
    return {
        privateKey: keyPair.toWIF(),
        publicKey: Buffer.from(keyPair.publicKey).toString('hex'),
        address,
        network
    };
}
/**
 * Security utilities for key validation and entropy checking
 */
class KeySecurityValidator {
    /**
     * Check if a private key has sufficient entropy (not weak)
     */
    static validateKeyEntropy(privateKey, network = 'testnet') {
        try {
            const bitcoinNetwork = network === 'mainnet'
                ? bitcoin.networks.bitcoin
                : bitcoin.networks.testnet;
            const keyPair = ECPair.fromWIF(privateKey, bitcoinNetwork);
            if (!keyPair.privateKey)
                return false;
            // Check for common weak patterns
            const keyBuffer = Buffer.from(keyPair.privateKey);
            // Check for all zeros, all ones, or sequential patterns
            const allZeros = Buffer.alloc(32, 0);
            const allOnes = Buffer.alloc(32, 1);
            if (keyBuffer.equals(allZeros) || keyBuffer.equals(allOnes)) {
                return false;
            }
            // Check for sequential bytes (simple entropy test)
            let sequential = 0;
            for (let i = 1; i < keyBuffer.length; i++) {
                if (keyBuffer[i] === keyBuffer[i - 1] + 1) {
                    sequential++;
                }
            }
            // If more than 50% sequential, consider it weak
            return sequential < keyBuffer.length * 0.5;
        }
        catch {
            return false;
        }
    }
    /**
     * Validate that a key is suitable for production use
     */
    static validateProductionKey(privateKey, network = 'testnet') {
        const issues = [];
        if (!validatePrivateKeyFormat(privateKey, network)) {
            issues.push('Invalid private key format');
            return { isValid: false, issues };
        }
        if (!this.validateKeyEntropy(privateKey, network)) {
            issues.push('Private key has insufficient entropy or weak patterns');
        }
        // In production, we should never be handling raw private keys
        if (process.env.NODE_ENV === 'production') {
            issues.push('Private key handling detected in production environment');
        }
        return {
            isValid: issues.length === 0,
            issues
        };
    }
}
exports.KeySecurityValidator = KeySecurityValidator;
/**
 * Secure memory cleanup for sensitive data
 */
function secureWipeString(str) {
    // Note: JavaScript strings are immutable, so this is a best-effort cleanup
    // For truly secure memory handling, use Buffer with appropriate cleanup
    if (typeof str === 'string' && str.length > 0) {
        // Clear references and hope for garbage collection
        str = '';
    }
}
/**
 * Secure buffer cleanup for sensitive data
 */
function secureWipeBuffer(buffer) {
    if (Buffer.isBuffer(buffer)) {
        buffer.fill(0);
    }
}
//# sourceMappingURL=key-generation.js.map