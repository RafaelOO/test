/**
 * Secure Key Generation Utilities for USP Bitcoin Operations
 * 
 * SECURITY NOTE: This module provides secure key generation for testing and development.
 * In production, private keys should NEVER be generated or handled by the application.
 * All signing operations should be performed by external wallets or hardware security modules.
 */

import * as bitcoin from 'bitcoinjs-lib';
import * as crypto from 'crypto';
import { ECPairFactory } from 'ecpair';
import * as ecc from 'tiny-secp256k1';

const ECPair = ECPairFactory(ecc);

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
export function generateTestingKeyPair(network: 'mainnet' | 'testnet' = 'testnet'): KeyPair {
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
    rng: (size?: number) => crypto.randomBytes(size || 32)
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
export function generateMultipleTestAddresses(
  count: number = 5,
  network: 'mainnet' | 'testnet' = 'testnet'
): KeyPair[] {
  if (count < 1 || count > 100) {
    throw new Error('Address count must be between 1 and 100');
  }

  const addresses: KeyPair[] = [];
  
  for (let i = 0; i < count; i++) {
    addresses.push(generateTestingKeyPair(network));
  }

  return addresses;
}

/**
 * Validate a private key format (WIF - Wallet Import Format)
 */
export function validatePrivateKeyFormat(privateKey: string, network: 'mainnet' | 'testnet' = 'testnet'): boolean {
  try {
    const bitcoinNetwork = network === 'mainnet' 
      ? bitcoin.networks.bitcoin 
      : bitcoin.networks.testnet;
    
    const keyPair = ECPair.fromWIF(privateKey, bitcoinNetwork);
    return keyPair.privateKey !== undefined;
  } catch (error) {
    return false;
  }
}

/**
 * Validate a Bitcoin address format
 */
export function validateAddress(address: string, network: 'mainnet' | 'testnet' = 'testnet'): boolean {
  try {
    const bitcoinNetwork = network === 'mainnet' 
      ? bitcoin.networks.bitcoin 
      : bitcoin.networks.testnet;

    // Try to decode as different address types
    try {
      bitcoin.address.toOutputScript(address, bitcoinNetwork);
      return true;
    } catch {
      return false;
    }
  } catch (error) {
    return false;
  }
}

/**
 * Generate a deterministic key pair from a seed (for testing reproducibility)
 * WARNING: Only use this for testing environments with known seeds
 */
export function generateDeterministicKeyPair(
  seed: string,
  network: 'mainnet' | 'testnet' = 'testnet'
): KeyPair {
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
export class KeySecurityValidator {
  /**
   * Check if a private key has sufficient entropy (not weak)
   */
  static validateKeyEntropy(privateKey: string, network: 'mainnet' | 'testnet' = 'testnet'): boolean {
    try {
      const bitcoinNetwork = network === 'mainnet' 
        ? bitcoin.networks.bitcoin 
        : bitcoin.networks.testnet;
      
      const keyPair = ECPair.fromWIF(privateKey, bitcoinNetwork);
      if (!keyPair.privateKey) return false;

      // Check for common weak patterns
      const keyBuffer = Buffer.from(keyPair.privateKey!);
      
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
    } catch {
      return false;
    }
  }

  /**
   * Validate that a key is suitable for production use
   */
  static validateProductionKey(privateKey: string, network: 'mainnet' | 'testnet' = 'testnet'): {
    isValid: boolean;
    issues: string[];
  } {
    const issues: string[] = [];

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

/**
 * Secure memory cleanup for sensitive data
 */
export function secureWipeString(str: string): void {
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
export function secureWipeBuffer(buffer: Buffer): void {
  if (Buffer.isBuffer(buffer)) {
    buffer.fill(0);
  }
}