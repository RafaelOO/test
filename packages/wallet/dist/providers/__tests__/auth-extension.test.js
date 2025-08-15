"use strict";
/**
 * Wallet Authentication Extension Tests
 * Tests for the base authentication extension and wallet auth manager
 */
Object.defineProperty(exports, "__esModule", { value: true });
const auth_extension_1 = require("../auth-extension");
// Mock bitcoinjs-message
jest.mock('bitcoinjs-message', () => ({
    verify: jest.fn()
}));
const bitcoinMessage = require('bitcoinjs-message');
// Mock wallet provider for testing
class MockWalletAuthProvider extends auth_extension_1.BaseAuthExtension {
    constructor() {
        super(...arguments);
        this.mockAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
        this.mockPublicKey = '0279BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798';
        this.mockSignature = 'mock-signature';
    }
    async signAuthMessage(message) {
        return this.mockSignature;
    }
    async verifySignature(message, signature, address) {
        return signature === this.mockSignature && address === this.mockAddress;
    }
    async getPublicKey() {
        return this.mockPublicKey;
    }
    async getAddress() {
        return this.mockAddress;
    }
    isAvailable() {
        return true;
    }
    // Expose protected methods for testing
    testGenerateNonce() {
        return this.generateNonce();
    }
    testHashMessage(message) {
        return this.hashMessage(message);
    }
    async testVerifyBitcoinSignature(message, signature, address) {
        return this.verifyBitcoinSignature(message, signature, address);
    }
}
describe('BaseAuthExtension', () => {
    let provider;
    beforeEach(() => {
        provider = new MockWalletAuthProvider();
        jest.clearAllMocks();
    });
    describe('generateAuthMessage', () => {
        it('should generate standardized authentication message', () => {
            const nonce = 'test-nonce-123';
            const timestamp = 1640995200000; // 2022-01-01T00:00:00Z
            const message = provider.generateAuthMessage(nonce, timestamp);
            expect(message).toContain('universalstamps.io');
            expect(message).toContain('Sign this message to authenticate');
            expect(message).toContain(nonce);
            expect(message).toContain('2022-01-01T00:00:00.000Z');
            expect(message).toContain('Universal Stamps Protocol');
        });
        it('should include correct URI and version', () => {
            const nonce = 'test-nonce';
            const timestamp = Date.now();
            const message = provider.generateAuthMessage(nonce, timestamp);
            expect(message).toContain('URI: https://universalstamps.io');
            expect(message).toContain('Version: 1');
        });
    });
    describe('createAuthChallenge', () => {
        it('should create valid authentication challenge', () => {
            const challenge = provider.createAuthChallenge();
            expect(challenge).toHaveProperty('nonce');
            expect(challenge).toHaveProperty('message');
            expect(challenge).toHaveProperty('timestamp');
            expect(challenge).toHaveProperty('expiresAt');
            expect(challenge.nonce).toHaveLength(64); // 32 bytes hex
            expect(challenge.expiresAt).toBeGreaterThan(challenge.timestamp);
            expect(challenge.message).toContain(challenge.nonce);
        });
        it('should create unique nonces', () => {
            const challenge1 = provider.createAuthChallenge();
            const challenge2 = provider.createAuthChallenge();
            expect(challenge1.nonce).not.toBe(challenge2.nonce);
        });
    });
    describe('validateAuthResponse', () => {
        it('should validate correct authentication response', async () => {
            const challenge = provider.createAuthChallenge();
            const response = {
                address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
                signature: 'mock-signature',
                message: challenge.message,
                nonce: challenge.nonce,
                timestamp: challenge.timestamp
            };
            const isValid = await provider.validateAuthResponse(response);
            expect(isValid).toBe(true);
        });
        it('should reject expired authentication response', async () => {
            const oldTimestamp = Date.now() - 10 * 60 * 1000; // 10 minutes ago
            const nonce = 'test-nonce';
            const message = provider.generateAuthMessage(nonce, oldTimestamp);
            const response = {
                address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
                signature: 'mock-signature',
                message,
                nonce,
                timestamp: oldTimestamp
            };
            const isValid = await provider.validateAuthResponse(response);
            expect(isValid).toBe(false);
        });
        it('should reject response with wrong message', async () => {
            const challenge = provider.createAuthChallenge();
            const response = {
                address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
                signature: 'mock-signature',
                message: 'wrong message',
                nonce: challenge.nonce,
                timestamp: challenge.timestamp
            };
            const isValid = await provider.validateAuthResponse(response);
            expect(isValid).toBe(false);
        });
        it('should reject response with invalid signature', async () => {
            const challenge = provider.createAuthChallenge();
            const response = {
                address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
                signature: 'invalid-signature',
                message: challenge.message,
                nonce: challenge.nonce,
                timestamp: challenge.timestamp
            };
            const isValid = await provider.validateAuthResponse(response);
            expect(isValid).toBe(false);
        });
    });
    describe('createWalletSession', () => {
        it('should create valid wallet session', () => {
            const walletAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            const walletProvider = 'test-provider';
            const signature = 'test-signature';
            const session = provider.createWalletSession(walletAddress, walletProvider, signature);
            expect(session.walletAddress).toBe(walletAddress);
            expect(session.walletProvider).toBe(walletProvider);
            expect(session.signature).toBe(signature);
            expect(session.isActive).toBe(true);
            expect(session.sessionId).toMatch(/^session_/);
            expect(session.expiresAt).toBeGreaterThan(session.issuedAt);
        });
        it('should respect custom session duration', () => {
            const walletAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            const walletProvider = 'test-provider';
            const signature = 'test-signature';
            const customDuration = 2 * 60 * 60 * 1000; // 2 hours
            const session = provider.createWalletSession(walletAddress, walletProvider, signature, customDuration);
            const expectedExpiry = session.issuedAt + customDuration;
            expect(session.expiresAt).toBe(expectedExpiry);
        });
    });
    describe('validateSession', () => {
        it('should validate active and non-expired session', () => {
            const session = provider.createWalletSession('address', 'provider', 'signature');
            const isValid = provider.validateSession(session);
            expect(isValid).toBe(true);
        });
        it('should reject expired session', () => {
            const session = provider.createWalletSession('address', 'provider', 'signature', 1000);
            // Wait for session to expire
            jest.useFakeTimers();
            jest.advanceTimersByTime(2000);
            const isValid = provider.validateSession(session);
            expect(isValid).toBe(false);
            jest.useRealTimers();
        });
        it('should reject inactive session', () => {
            const session = provider.createWalletSession('address', 'provider', 'signature');
            session.isActive = false;
            const isValid = provider.validateSession(session);
            expect(isValid).toBe(false);
        });
    });
    describe('verifyBitcoinSignature', () => {
        it('should verify valid Bitcoin signature', async () => {
            bitcoinMessage.verify.mockReturnValue(true);
            const message = 'test message';
            const signature = 'valid-signature';
            const address = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            const isValid = await provider.testVerifyBitcoinSignature(message, signature, address);
            expect(isValid).toBe(true);
            expect(bitcoinMessage.verify).toHaveBeenCalledWith(message, address, signature);
        });
        it('should try different signature formats', async () => {
            bitcoinMessage.verify
                .mockReturnValueOnce(false) // First format fails
                .mockReturnValueOnce(false) // Second format fails  
                .mockReturnValueOnce(true); // Third format succeeds
            const message = 'test message';
            const signature = '0x123456';
            const address = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            const isValid = await provider.testVerifyBitcoinSignature(message, signature, address);
            expect(isValid).toBe(true);
            expect(bitcoinMessage.verify).toHaveBeenCalledTimes(3);
        });
        it('should reject invalid signature', async () => {
            bitcoinMessage.verify.mockReturnValue(false);
            const message = 'test message';
            const signature = 'invalid-signature';
            const address = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            const isValid = await provider.testVerifyBitcoinSignature(message, signature, address);
            expect(isValid).toBe(false);
        });
        it('should handle verification errors gracefully', async () => {
            bitcoinMessage.verify.mockImplementation(() => {
                throw new Error('Verification failed');
            });
            const message = 'test message';
            const signature = 'signature';
            const address = 'address';
            const isValid = await provider.testVerifyBitcoinSignature(message, signature, address);
            expect(isValid).toBe(false);
        });
    });
    describe('utility methods', () => {
        it('should generate unique nonces', () => {
            const nonce1 = provider.testGenerateNonce();
            const nonce2 = provider.testGenerateNonce();
            expect(nonce1).toHaveLength(64); // 32 bytes as hex
            expect(nonce2).toHaveLength(64);
            expect(nonce1).not.toBe(nonce2);
        });
        it('should hash messages consistently', () => {
            const message = 'test message';
            const hash1 = provider.testHashMessage(message);
            const hash2 = provider.testHashMessage(message);
            expect(hash1).toEqual(hash2);
            expect(hash1).toHaveLength(32); // SHA-256 produces 32-byte hash
        });
        it('should hash different messages differently', () => {
            const message1 = 'test message 1';
            const message2 = 'test message 2';
            const hash1 = provider.testHashMessage(message1);
            const hash2 = provider.testHashMessage(message2);
            expect(hash1).not.toEqual(hash2);
        });
    });
});
describe('WalletAuthManager', () => {
    let manager;
    let mockProvider;
    beforeEach(() => {
        manager = new auth_extension_1.WalletAuthManager();
        mockProvider = new MockWalletAuthProvider();
        jest.clearAllMocks();
    });
    describe('provider management', () => {
        it('should register and retrieve providers', () => {
            manager.registerProvider('test', mockProvider);
            const retrievedProvider = manager.getProvider('test');
            expect(retrievedProvider).toBe(mockProvider);
        });
        it('should return undefined for non-existent provider', () => {
            const provider = manager.getProvider('non-existent');
            expect(provider).toBeUndefined();
        });
        it('should list available providers', () => {
            manager.registerProvider('test1', mockProvider);
            manager.registerProvider('test2', mockProvider);
            const providers = manager.getAvailableProviders();
            expect(providers).toContain('test1');
            expect(providers).toContain('test2');
            expect(providers).toHaveLength(2);
        });
    });
    describe('authentication flow', () => {
        beforeEach(() => {
            manager.registerProvider('test', mockProvider);
        });
        it('should create authentication challenge', async () => {
            const challenge = await manager.createChallenge('test');
            expect(challenge).toHaveProperty('nonce');
            expect(challenge).toHaveProperty('message');
            expect(challenge).toHaveProperty('timestamp');
            expect(challenge).toHaveProperty('expiresAt');
        });
        it('should authenticate with valid response', async () => {
            const challenge = await manager.createChallenge('test');
            const response = {
                address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
                signature: 'mock-signature',
                message: challenge.message,
                nonce: challenge.nonce,
                timestamp: challenge.timestamp
            };
            const session = await manager.authenticate('test', response);
            expect(session.walletAddress).toBe(response.address);
            expect(session.walletProvider).toBe('test');
            expect(session.signature).toBe(response.signature);
            expect(session.isActive).toBe(true);
        });
        it('should reject authentication with invalid response', async () => {
            const challenge = await manager.createChallenge('test');
            const response = {
                address: 'wrong-address',
                signature: 'invalid-signature',
                message: challenge.message,
                nonce: challenge.nonce,
                timestamp: challenge.timestamp
            };
            await expect(manager.authenticate('test', response))
                .rejects.toThrow('Authentication failed: Invalid signature');
        });
        it('should reject authentication with non-existent provider', async () => {
            const response = {
                address: 'address',
                signature: 'signature',
                message: 'message',
                nonce: 'nonce',
                timestamp: Date.now()
            };
            await expect(manager.authenticate('non-existent', response))
                .rejects.toThrow('Provider non-existent not found');
        });
    });
    describe('session management', () => {
        beforeEach(() => {
            manager.registerProvider('test', mockProvider);
        });
        it('should validate active session', async () => {
            const challenge = await manager.createChallenge('test');
            const response = {
                address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
                signature: 'mock-signature',
                message: challenge.message,
                nonce: challenge.nonce,
                timestamp: challenge.timestamp
            };
            const session = await manager.authenticate('test', response);
            const validatedSession = manager.validateSession(session.sessionId);
            expect(validatedSession).toBeTruthy();
            expect(validatedSession?.sessionId).toBe(session.sessionId);
        });
        it('should return null for invalid session ID', () => {
            const validatedSession = manager.validateSession('invalid-session-id');
            expect(validatedSession).toBeNull();
        });
        it('should revoke session', async () => {
            const challenge = await manager.createChallenge('test');
            const response = {
                address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
                signature: 'mock-signature',
                message: challenge.message,
                nonce: challenge.nonce,
                timestamp: challenge.timestamp
            };
            const session = await manager.authenticate('test', response);
            const revoked = manager.revokeSession(session.sessionId);
            expect(revoked).toBe(true);
            const validatedSession = manager.validateSession(session.sessionId);
            expect(validatedSession).toBeNull();
        });
        it('should return false when revoking non-existent session', () => {
            const revoked = manager.revokeSession('non-existent-session');
            expect(revoked).toBe(false);
        });
        it('should get wallet sessions', async () => {
            const walletAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            const challenge = await manager.createChallenge('test');
            const response = {
                address: walletAddress,
                signature: 'mock-signature',
                message: challenge.message,
                nonce: challenge.nonce,
                timestamp: challenge.timestamp
            };
            const session = await manager.authenticate('test', response);
            const sessions = manager.getWalletSessions(walletAddress);
            expect(sessions).toHaveLength(1);
            expect(sessions[0].sessionId).toBe(session.sessionId);
        });
        it('should cleanup expired sessions', async () => {
            jest.useFakeTimers();
            const challenge = await manager.createChallenge('test');
            const response = {
                address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
                signature: 'mock-signature',
                message: challenge.message,
                nonce: challenge.nonce,
                timestamp: challenge.timestamp
            };
            await manager.authenticate('test', response);
            // Fast forward time to expire sessions
            jest.advanceTimersByTime(25 * 60 * 60 * 1000); // 25 hours
            const cleaned = manager.cleanupExpiredSessions();
            expect(cleaned).toBeGreaterThan(0);
            jest.useRealTimers();
        });
    });
});
//# sourceMappingURL=auth-extension.test.js.map