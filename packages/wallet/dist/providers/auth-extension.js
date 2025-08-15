"use strict";
/**
 * Wallet Authentication Extension
 * Provides wallet-based authentication functionality for Bitcoin wallets
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletAuthManager = exports.BaseAuthExtension = void 0;
const crypto_1 = require("crypto");
/**
 * Base Authentication Extension
 * Provides common authentication functionality for wallet providers
 */
class BaseAuthExtension {
    constructor() {
        this.AUTH_MESSAGE_PREFIX = 'Universal Stamps Protocol Authentication:';
        this.CHALLENGE_VALIDITY_MS = 5 * 60 * 1000; // 5 minutes
    }
    /**
     * Generate standardized authentication message
     */
    generateAuthMessage(nonce, timestamp) {
        const domain = 'universalstamps.io';
        const statement = 'Sign this message to authenticate with Universal Stamps Protocol';
        const uri = `https://${domain}`;
        const version = '1';
        return `${domain} wants you to sign in with your Bitcoin wallet:

${this.getWalletIdentifier()}

${statement}

URI: ${uri}
Version: ${version}
Nonce: ${nonce}
Issued At: ${new Date(timestamp).toISOString()}`;
    }
    /**
     * Create authentication challenge
     */
    createAuthChallenge() {
        const nonce = this.generateNonce();
        const timestamp = Date.now();
        const message = this.generateAuthMessage(nonce, timestamp);
        const expiresAt = timestamp + this.CHALLENGE_VALIDITY_MS;
        return {
            nonce,
            message,
            timestamp,
            expiresAt
        };
    }
    /**
     * Validate authentication response
     */
    async validateAuthResponse(response) {
        try {
            // Check if message is expired
            if (Date.now() > response.timestamp + this.CHALLENGE_VALIDITY_MS) {
                return false;
            }
            // Verify the message format
            const expectedMessage = this.generateAuthMessage(response.nonce, response.timestamp);
            if (response.message !== expectedMessage) {
                return false;
            }
            // Verify signature
            return await this.verifySignature(response.message, response.signature, response.address);
        }
        catch (error) {
            console.error('Auth response validation failed:', error);
            return false;
        }
    }
    /**
     * Generate secure nonce
     */
    generateNonce() {
        return (0, crypto_1.randomBytes)(32).toString('hex');
    }
    /**
     * Get wallet identifier (address or public key)
     */
    async getWalletIdentifier() {
        try {
            return await this.getAddress();
        }
        catch {
            return 'Unknown Wallet';
        }
    }
    /**
     * Hash message for consistent signing
     */
    hashMessage(message) {
        return (0, crypto_1.createHash)('sha256').update(message).digest();
    }
    /**
     * Verify Bitcoin message signature
     */
    async verifyBitcoinSignature(message, signature, address) {
        try {
            const bitcoinMessage = require('bitcoinjs-message');
            // Try different signature formats
            const formats = [
                signature,
                signature.startsWith('0x') ? signature.slice(2) : signature,
                Buffer.from(signature, 'hex').toString('base64'),
                Buffer.from(signature, 'base64').toString('hex')
            ];
            for (const format of formats) {
                try {
                    if (bitcoinMessage.verify(message, address, format)) {
                        return true;
                    }
                }
                catch {
                    continue;
                }
            }
            return false;
        }
        catch (error) {
            console.error('Bitcoin signature verification failed:', error);
            return false;
        }
    }
    /**
     * Create wallet session data
     */
    createWalletSession(walletAddress, walletProvider, signature, sessionDurationMs = 24 * 60 * 60 * 1000 // 24 hours
    ) {
        const now = Date.now();
        return {
            sessionId: this.generateSessionId(),
            walletAddress,
            walletProvider,
            signature,
            issuedAt: now,
            expiresAt: now + sessionDurationMs,
            isActive: true
        };
    }
    /**
     * Generate unique session ID
     */
    generateSessionId() {
        return `session_${Date.now()}_${(0, crypto_1.randomBytes)(16).toString('hex')}`;
    }
    /**
     * Validate session
     */
    validateSession(session) {
        return session.isActive && Date.now() < session.expiresAt;
    }
}
exports.BaseAuthExtension = BaseAuthExtension;
/**
 * Wallet Authentication Manager
 * Manages authentication across multiple wallet providers
 */
class WalletAuthManager {
    constructor() {
        this.authProviders = new Map();
        this.activeSessions = new Map();
    }
    /**
     * Register wallet auth provider
     */
    registerProvider(name, provider) {
        this.authProviders.set(name, provider);
    }
    /**
     * Get registered provider
     */
    getProvider(name) {
        return this.authProviders.get(name);
    }
    /**
     * List available providers
     */
    getAvailableProviders() {
        return Array.from(this.authProviders.keys());
    }
    /**
     * Create authentication challenge for provider
     */
    async createChallenge(providerName) {
        const provider = this.getProvider(providerName);
        if (!provider) {
            throw new Error(`Provider ${providerName} not found`);
        }
        if (provider instanceof BaseAuthExtension) {
            return provider.createAuthChallenge();
        }
        // Fallback for non-BaseAuthExtension providers
        const nonce = (0, crypto_1.randomBytes)(32).toString('hex');
        const timestamp = Date.now();
        const message = provider.generateAuthMessage(nonce, timestamp);
        return {
            nonce,
            message,
            timestamp,
            expiresAt: timestamp + 5 * 60 * 1000 // 5 minutes
        };
    }
    /**
     * Authenticate with wallet
     */
    async authenticate(providerName, response) {
        const provider = this.getProvider(providerName);
        if (!provider) {
            throw new Error(`Provider ${providerName} not found`);
        }
        // Validate response
        let isValid = false;
        if (provider instanceof BaseAuthExtension) {
            isValid = await provider.validateAuthResponse(response);
        }
        else {
            isValid = await provider.verifySignature(response.message, response.signature, response.address);
        }
        if (!isValid) {
            throw new Error('Authentication failed: Invalid signature');
        }
        // Create session
        const session = {
            sessionId: `session_${Date.now()}_${(0, crypto_1.randomBytes)(16).toString('hex')}`,
            walletAddress: response.address,
            walletProvider: providerName,
            signature: response.signature,
            issuedAt: Date.now(),
            expiresAt: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
            isActive: true
        };
        // Store session
        this.activeSessions.set(session.sessionId, session);
        return session;
    }
    /**
     * Validate existing session
     */
    validateSession(sessionId) {
        const session = this.activeSessions.get(sessionId);
        if (!session || !session.isActive || Date.now() > session.expiresAt) {
            return null;
        }
        return session;
    }
    /**
     * Revoke session
     */
    revokeSession(sessionId) {
        const session = this.activeSessions.get(sessionId);
        if (session) {
            session.isActive = false;
            this.activeSessions.delete(sessionId);
            return true;
        }
        return false;
    }
    /**
     * Get active sessions for wallet
     */
    getWalletSessions(walletAddress) {
        return Array.from(this.activeSessions.values()).filter(session => session.walletAddress === walletAddress && session.isActive);
    }
    /**
     * Cleanup expired sessions
     */
    cleanupExpiredSessions() {
        const now = Date.now();
        let cleaned = 0;
        for (const [sessionId, session] of this.activeSessions.entries()) {
            if (now > session.expiresAt) {
                this.activeSessions.delete(sessionId);
                cleaned++;
            }
        }
        return cleaned;
    }
}
exports.WalletAuthManager = WalletAuthManager;
//# sourceMappingURL=auth-extension.js.map