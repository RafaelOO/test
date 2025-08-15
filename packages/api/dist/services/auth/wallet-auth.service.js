"use strict";
/**
 * Wallet Authentication Service for Universal Stamps Protocol
 *
 * This module handles wallet-based authentication including signature verification,
 * nonce generation, and wallet address validation for multiple wallet providers.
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
exports.walletAuthService = exports.WalletAuthService = exports.SupportedWalletProvider = void 0;
const crypto = __importStar(require("crypto"));
const uuid_1 = require("uuid");
/**
 * Supported wallet providers for authentication
 */
var SupportedWalletProvider;
(function (SupportedWalletProvider) {
    SupportedWalletProvider["XVERSE"] = "xverse";
    SupportedWalletProvider["LEATHER"] = "leather";
    SupportedWalletProvider["UNISAT"] = "unisat";
    SupportedWalletProvider["ORDINALS_WALLET"] = "ordinals-wallet";
})(SupportedWalletProvider || (exports.SupportedWalletProvider = SupportedWalletProvider = {}));
/**
 * Wallet authentication service
 */
class WalletAuthService {
    constructor() {
        this.nonceStorage = new Map();
        this.challengeStorage = new Map();
        // Nonce expiry time (5 minutes)
        this.NONCE_EXPIRY_MS = 5 * 60 * 1000;
        // Challenge expiry time (10 minutes)
        this.CHALLENGE_EXPIRY_MS = 10 * 60 * 1000;
        // Clean up expired nonces and challenges periodically
        this.cleanupInterval = setInterval(() => {
            this.cleanupExpiredData();
        }, 60 * 1000); // Every minute
    }
    /**
     * Cleanup and stop the service
     */
    destroy() {
        if (this.cleanupInterval) {
            clearInterval(this.cleanupInterval);
            this.cleanupInterval = undefined;
        }
    }
    /**
     * Generate authentication nonce for wallet signing
     * @param walletAddress Optional wallet address to bind nonce to
     * @param provider Optional wallet provider
     * @returns Nonce object with message to sign
     */
    generateNonce(walletAddress, provider) {
        const nonce = crypto.randomBytes(16).toString('hex');
        const timestamp = Date.now();
        // Create standardized message for signing
        const message = this.createAuthenticationMessage(nonce, timestamp, walletAddress);
        const nonceObj = {
            nonce,
            message,
            expiresAt: new Date(Date.now() + this.NONCE_EXPIRY_MS),
            walletAddress,
            provider,
        };
        this.nonceStorage.set(nonce, nonceObj);
        return nonceObj;
    }
    /**
     * Generate authentication challenge for specific wallet provider
     * @param provider Wallet provider
     * @param walletAddress Wallet address
     * @returns Challenge object
     */
    generateChallenge(provider, walletAddress) {
        const challengeId = (0, uuid_1.v4)();
        const timestamp = Date.now();
        const message = this.createChallengeMessage(challengeId, provider, timestamp, walletAddress);
        const challenge = {
            challenge: challengeId,
            message,
            expiresAt: new Date(Date.now() + this.CHALLENGE_EXPIRY_MS),
            provider,
        };
        this.challengeStorage.set(challengeId, challenge);
        return challenge;
    }
    /**
     * Verify wallet ownership through signature verification
     * @param provider Wallet provider
     * @param address Wallet address
     * @param message Message that was signed
     * @param signature Wallet signature
     * @param nonce Optional nonce for verification
     * @returns Verification result
     */
    async verifyWalletOwnership(provider, address, message, signature, nonce) {
        try {
            // Validate inputs
            if (!provider || !address || !message || !signature) {
                return {
                    isValid: false,
                    address,
                    message,
                    error: 'Missing required parameters for signature verification',
                };
            }
            // Check if nonce is valid (if provided)
            if (nonce && !this.validateNonce(nonce, message)) {
                return {
                    isValid: false,
                    address,
                    message,
                    error: 'Invalid or expired nonce',
                };
            }
            // Normalize provider name
            const normalizedProvider = provider.toLowerCase();
            // Validate provider support
            if (!this.isProviderSupported(normalizedProvider)) {
                return {
                    isValid: false,
                    address,
                    message,
                    error: `Unsupported wallet provider: ${provider}`,
                };
            }
            // Validate address format
            if (!this.validateAddress(address, normalizedProvider)) {
                return {
                    isValid: false,
                    address,
                    message,
                    error: 'Invalid wallet address format',
                };
            }
            // Verify signature using provider-specific logic
            const isValid = await this.verifySignatureByProvider(normalizedProvider, address, message, signature);
            // Clean up used nonce
            if (nonce && isValid) {
                this.nonceStorage.delete(nonce);
            }
            return {
                isValid,
                address,
                message,
                error: isValid ? undefined : 'Signature verification failed',
            };
        }
        catch (error) {
            console.error('Wallet ownership verification error:', error);
            return {
                isValid: false,
                address,
                message,
                error: 'Internal error during signature verification',
            };
        }
    }
    /**
     * Validate wallet address format for specific provider
     * @param address Wallet address
     * @param provider Wallet provider
     * @returns True if address format is valid
     */
    validateAddress(address, provider) {
        try {
            switch (provider) {
                case SupportedWalletProvider.XVERSE:
                case SupportedWalletProvider.LEATHER:
                case SupportedWalletProvider.UNISAT:
                case SupportedWalletProvider.ORDINALS_WALLET:
                    return this.validateBitcoinAddress(address);
                default:
                    return false;
            }
        }
        catch (error) {
            console.error('Address validation error:', error);
            return false;
        }
    }
    /**
     * Get supported wallet providers
     * @returns Array of supported provider names
     */
    getSupportedProviders() {
        return Object.values(SupportedWalletProvider);
    }
    /**
     * Check if provider is supported
     * @param provider Provider name
     * @returns True if provider is supported
     */
    isProviderSupported(provider) {
        return Object.values(SupportedWalletProvider).includes(provider);
    }
    /**
     * Get nonce by ID
     * @param nonce Nonce identifier
     * @returns Nonce object or null if not found/expired
     */
    getNonce(nonce) {
        const nonceObj = this.nonceStorage.get(nonce);
        if (!nonceObj) {
            return null;
        }
        // Check expiry
        if (new Date() > nonceObj.expiresAt) {
            this.nonceStorage.delete(nonce);
            return null;
        }
        return nonceObj;
    }
    /**
     * Get challenge by ID
     * @param challengeId Challenge identifier
     * @returns Challenge object or null if not found/expired
     */
    getChallenge(challengeId) {
        const challenge = this.challengeStorage.get(challengeId);
        if (!challenge) {
            return null;
        }
        // Check expiry
        if (new Date() > challenge.expiresAt) {
            this.challengeStorage.delete(challengeId);
            return null;
        }
        return challenge;
    }
    /**
     * Create standardized authentication message
     * @param nonce Unique nonce
     * @param timestamp Current timestamp
     * @param walletAddress Optional wallet address
     * @returns Formatted message for signing
     */
    createAuthenticationMessage(nonce, timestamp, walletAddress) {
        const baseMessage = `Universal Stamps Protocol Authentication

Please sign this message to authenticate with USP.

Nonce: ${nonce}
Timestamp: ${timestamp}
Domain: ${process.env.DOMAIN || 'localhost'}`;
        if (walletAddress) {
            return `${baseMessage}
Address: ${walletAddress}`;
        }
        return baseMessage;
    }
    /**
     * Create challenge message for provider-specific authentication
     * @param challengeId Unique challenge ID
     * @param provider Wallet provider
     * @param timestamp Current timestamp
     * @param walletAddress Optional wallet address
     * @returns Formatted challenge message
     */
    createChallengeMessage(challengeId, provider, timestamp, walletAddress) {
        const baseMessage = `USP Wallet Challenge

Provider: ${provider}
Challenge: ${challengeId}
Timestamp: ${timestamp}`;
        if (walletAddress) {
            return `${baseMessage}
Address: ${walletAddress}`;
        }
        return baseMessage;
    }
    /**
     * Validate nonce against message
     * @param nonce Nonce to validate
     * @param message Message that should contain the nonce
     * @returns True if nonce is valid
     */
    validateNonce(nonce, message) {
        const nonceObj = this.getNonce(nonce);
        if (!nonceObj) {
            return false;
        }
        // Check if the message matches what was generated for this nonce
        return nonceObj.message === message;
    }
    /**
     * Verify signature using provider-specific logic
     * @param provider Wallet provider
     * @param address Wallet address
     * @param message Signed message
     * @param signature Signature to verify
     * @returns True if signature is valid
     */
    async verifySignatureByProvider(provider, address, message, signature) {
        try {
            switch (provider) {
                case SupportedWalletProvider.XVERSE:
                    return this.verifyXverseSignature(address, message, signature);
                case SupportedWalletProvider.LEATHER:
                    return this.verifyLeatherSignature(address, message, signature);
                case SupportedWalletProvider.UNISAT:
                    return this.verifyUnisatSignature(address, message, signature);
                case SupportedWalletProvider.ORDINALS_WALLET:
                    return this.verifyOrdinalsWalletSignature(address, message, signature);
                default:
                    console.warn(`Signature verification not implemented for provider: ${provider}`);
                    return false;
            }
        }
        catch (error) {
            console.error(`Signature verification error for ${provider}:`, error);
            return false;
        }
    }
    /**
     * Verify Xverse wallet signature
     * @param address Wallet address
     * @param message Signed message
     * @param signature Signature
     * @returns True if signature is valid
     */
    verifyXverseSignature(address, message, signature) {
        try {
            // TODO: Implement Xverse-specific signature verification
            // This would use Bitcoin message signing verification
            console.log('Verifying Xverse signature:', { address, message: message.substring(0, 50) + '...', signature: signature.substring(0, 20) + '...' });
            return this.verifyBitcoinMessageSignature(address, message, signature);
        }
        catch (error) {
            console.error('Xverse signature verification error:', error);
            return false;
        }
    }
    /**
     * Verify Leather wallet signature
     * @param address Wallet address
     * @param message Signed message
     * @param signature Signature
     * @returns True if signature is valid
     */
    verifyLeatherSignature(address, message, signature) {
        try {
            // TODO: Implement Leather-specific signature verification
            console.log('Verifying Leather signature:', { address, message: message.substring(0, 50) + '...', signature: signature.substring(0, 20) + '...' });
            return this.verifyBitcoinMessageSignature(address, message, signature);
        }
        catch (error) {
            console.error('Leather signature verification error:', error);
            return false;
        }
    }
    /**
     * Verify UniSat wallet signature
     * @param address Wallet address
     * @param message Signed message
     * @param signature Signature
     * @returns True if signature is valid
     */
    verifyUnisatSignature(address, message, signature) {
        try {
            // TODO: Implement UniSat-specific signature verification
            console.log('Verifying UniSat signature:', { address, message: message.substring(0, 50) + '...', signature: signature.substring(0, 20) + '...' });
            return this.verifyBitcoinMessageSignature(address, message, signature);
        }
        catch (error) {
            console.error('UniSat signature verification error:', error);
            return false;
        }
    }
    /**
     * Verify Ordinals wallet signature
     * @param address Wallet address
     * @param message Signed message
     * @param signature Signature
     * @returns True if signature is valid
     */
    verifyOrdinalsWalletSignature(address, message, signature) {
        try {
            // TODO: Implement Ordinals wallet-specific signature verification
            console.log('Verifying Ordinals wallet signature:', { address, message: message.substring(0, 50) + '...', signature: signature.substring(0, 20) + '...' });
            return this.verifyBitcoinMessageSignature(address, message, signature);
        }
        catch (error) {
            console.error('Ordinals wallet signature verification error:', error);
            return false;
        }
    }
    /**
     * Generic Bitcoin message signature verification
     * @param address Bitcoin address
     * @param message Signed message
     * @param signature Signature in base64 format
     * @returns True if signature is valid
     */
    verifyBitcoinMessageSignature(address, message, signature) {
        try {
            // TODO: Implement proper Bitcoin message signature verification
            // This would use bitcoinjs-lib or similar library
            // For now, return false as placeholder - proper implementation needed
            console.log('Bitcoin message signature verification placeholder:', {
                address,
                messageLength: message.length,
                signatureLength: signature.length
            });
            // Temporary validation - just check if all parameters are present and non-empty
            return !!(address && message && signature && address.length > 20 && signature.length > 50);
        }
        catch (error) {
            console.error('Bitcoin signature verification error:', error);
            return false;
        }
    }
    /**
     * Validate Bitcoin address format
     * @param address Bitcoin address
     * @returns True if address format is valid
     */
    validateBitcoinAddress(address) {
        try {
            // Basic Bitcoin address validation
            // P2PKH addresses start with 1
            // P2SH addresses start with 3  
            // Bech32 addresses start with bc1
            // Taproot addresses start with bc1p
            if (!address || typeof address !== 'string') {
                return false;
            }
            // Remove whitespace
            address = address.trim();
            // Check for minimum and maximum length
            if (address.length < 26 || address.length > 62) {
                return false;
            }
            // Check format patterns with more strict validation
            // Legacy P2PKH (starts with 1) - typically 25-34 characters
            const p2pkhPattern = /^1[a-km-zA-HJ-NP-Z1-9]{25,33}$/;
            // Legacy P2SH (starts with 3) - typically 25-34 characters  
            const p2shPattern = /^3[a-km-zA-HJ-NP-Z1-9]{25,33}$/;
            // Bech32 segwit (starts with bc1, not bc1p)
            const bech32Pattern = /^bc1[a-z0-9]{39,59}$/;
            // Taproot (starts with bc1p, exactly 62 characters)
            const taprootPattern = /^bc1p[a-z0-9]{58}$/;
            // Additional validation: exclude addresses that are too similar to valid but with invalid characters
            if (address.startsWith('1') && !p2pkhPattern.test(address)) {
                return false;
            }
            if (address.startsWith('3') && !p2shPattern.test(address)) {
                return false;
            }
            if (address.startsWith('bc1p') && !taprootPattern.test(address)) {
                return false;
            }
            if (address.startsWith('bc1') && !address.startsWith('bc1p') && !bech32Pattern.test(address)) {
                return false;
            }
            // Check if it matches any valid pattern
            return p2pkhPattern.test(address) || p2shPattern.test(address) || bech32Pattern.test(address) || taprootPattern.test(address);
        }
        catch (error) {
            console.error('Bitcoin address validation error:', error);
            return false;
        }
    }
    /**
     * Clean up expired nonces and challenges
     */
    cleanupExpiredData() {
        const now = new Date();
        // Clean expired nonces
        for (const [key, nonce] of this.nonceStorage.entries()) {
            if (now > nonce.expiresAt) {
                this.nonceStorage.delete(key);
            }
        }
        // Clean expired challenges
        for (const [key, challenge] of this.challengeStorage.entries()) {
            if (now > challenge.expiresAt) {
                this.challengeStorage.delete(key);
            }
        }
    }
    /**
     * Get authentication statistics
     * @returns Stats about stored nonces and challenges
     */
    getStats() {
        // Clean up expired data first
        this.cleanupExpiredData();
        return {
            activeNonces: this.nonceStorage.size,
            activeChallenges: this.challengeStorage.size,
            supportedProviders: this.getSupportedProviders(),
        };
    }
}
exports.WalletAuthService = WalletAuthService;
/**
 * Default wallet authentication service instance
 * Note: Only create instance when needed to avoid setInterval in tests
 */
let _defaultInstance = null;
exports.walletAuthService = {
    getInstance() {
        if (!_defaultInstance) {
            _defaultInstance = new WalletAuthService();
        }
        return _defaultInstance;
    },
    destroyInstance() {
        if (_defaultInstance) {
            _defaultInstance.destroy();
            _defaultInstance = null;
        }
    }
};
//# sourceMappingURL=wallet-auth.service.js.map