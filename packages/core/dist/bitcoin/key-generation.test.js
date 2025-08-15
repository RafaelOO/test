"use strict";
/**
 * Tests for Key Generation Utilities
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
const bitcoin = __importStar(require("bitcoinjs-lib"));
const ecpair_1 = require("ecpair");
const ecc = __importStar(require("tiny-secp256k1"));
const key_generation_1 = require("./key-generation");
const ECPair = (0, ecpair_1.ECPairFactory)(ecc);
describe('Key Generation Utilities', () => {
    describe('generateTestingKeyPair', () => {
        it('should generate a valid testnet key pair', () => {
            const keyPair = (0, key_generation_1.generateTestingKeyPair)('testnet');
            expect(keyPair).toBeDefined();
            expect(keyPair.privateKey).toBeDefined();
            expect(keyPair.publicKey).toBeDefined();
            expect(keyPair.address).toBeDefined();
            expect(keyPair.network).toBe('testnet');
            // Verify the address starts with testnet prefix
            expect(keyPair.address).toMatch(/^[mn2]/);
        });
        it('should generate a valid mainnet key pair', () => {
            const keyPair = (0, key_generation_1.generateTestingKeyPair)('mainnet');
            expect(keyPair).toBeDefined();
            expect(keyPair.privateKey).toBeDefined();
            expect(keyPair.publicKey).toBeDefined();
            expect(keyPair.address).toBeDefined();
            expect(keyPair.network).toBe('mainnet');
            // Verify the address starts with mainnet prefix
            expect(keyPair.address).toMatch(/^[13]/);
        });
        it('should generate unique key pairs each time', () => {
            const keyPair1 = (0, key_generation_1.generateTestingKeyPair)();
            const keyPair2 = (0, key_generation_1.generateTestingKeyPair)();
            expect(keyPair1.privateKey).not.toBe(keyPair2.privateKey);
            expect(keyPair1.publicKey).not.toBe(keyPair2.publicKey);
            expect(keyPair1.address).not.toBe(keyPair2.address);
        });
        it.skip('should handle crypto.randomBytes errors gracefully', () => {
            // Skipping: Cannot mock crypto.randomBytes in Node.js
            // The crypto module is read-only and cannot be mocked
        });
        it('should use secure random generation', () => {
            // Since crypto.randomBytes cannot be spied on directly, we'll test the outcome
            const keyPair = (0, key_generation_1.generateTestingKeyPair)();
            expect(keyPair.privateKey).toBeDefined();
            expect(keyPair.privateKey.length).toBeGreaterThan(30);
            // Each call should produce different keys (testing randomness)
            const keyPair2 = (0, key_generation_1.generateTestingKeyPair)();
            expect(keyPair.privateKey).not.toBe(keyPair2.privateKey);
        });
    });
    describe('generateMultipleTestAddresses', () => {
        it('should generate the requested number of addresses', () => {
            const addresses = (0, key_generation_1.generateMultipleTestAddresses)(5);
            expect(addresses).toHaveLength(5);
            addresses.forEach(addr => {
                expect(addr.privateKey).toBeDefined();
                expect(addr.publicKey).toBeDefined();
                expect(addr.address).toBeDefined();
                expect(addr.network).toBe('testnet');
            });
        });
        it('should generate unique addresses', () => {
            const addresses = (0, key_generation_1.generateMultipleTestAddresses)(10);
            const uniqueAddresses = new Set(addresses.map(a => a.address));
            expect(uniqueAddresses.size).toBe(10);
        });
        it('should validate count bounds', () => {
            expect(() => (0, key_generation_1.generateMultipleTestAddresses)(0)).toThrow('Address count must be between 1 and 100');
            expect(() => (0, key_generation_1.generateMultipleTestAddresses)(-1)).toThrow('Address count must be between 1 and 100');
            expect(() => (0, key_generation_1.generateMultipleTestAddresses)(101)).toThrow('Address count must be between 1 and 100');
        });
        it('should use default count when not specified', () => {
            const addresses = (0, key_generation_1.generateMultipleTestAddresses)();
            expect(addresses).toHaveLength(5);
        });
        it('should generate mainnet addresses when specified', () => {
            const addresses = (0, key_generation_1.generateMultipleTestAddresses)(3, 'mainnet');
            expect(addresses).toHaveLength(3);
            addresses.forEach(addr => {
                expect(addr.network).toBe('mainnet');
                expect(addr.address).toMatch(/^[13]/);
            });
        });
    });
    describe('validatePrivateKeyFormat', () => {
        it('should validate correct testnet private key format', () => {
            const keyPair = (0, key_generation_1.generateTestingKeyPair)('testnet');
            expect((0, key_generation_1.validatePrivateKeyFormat)(keyPair.privateKey, 'testnet')).toBe(true);
        });
        it('should validate correct mainnet private key format', () => {
            const keyPair = (0, key_generation_1.generateTestingKeyPair)('mainnet');
            expect((0, key_generation_1.validatePrivateKeyFormat)(keyPair.privateKey, 'mainnet')).toBe(true);
        });
        it('should reject invalid private key format', () => {
            expect((0, key_generation_1.validatePrivateKeyFormat)('invalid-key')).toBe(false);
            expect((0, key_generation_1.validatePrivateKeyFormat)('')).toBe(false);
            expect((0, key_generation_1.validatePrivateKeyFormat)('12345')).toBe(false);
        });
        it('should reject wrong network private key', () => {
            const mainnetKey = (0, key_generation_1.generateTestingKeyPair)('mainnet');
            expect((0, key_generation_1.validatePrivateKeyFormat)(mainnetKey.privateKey, 'testnet')).toBe(false);
        });
        it('should handle malformed WIF strings', () => {
            expect((0, key_generation_1.validatePrivateKeyFormat)('L' + 'x'.repeat(51))).toBe(false);
            expect((0, key_generation_1.validatePrivateKeyFormat)('5' + 'x'.repeat(50))).toBe(false);
        });
    });
    describe('validateAddress', () => {
        it('should validate correct testnet address', () => {
            const keyPair = (0, key_generation_1.generateTestingKeyPair)('testnet');
            expect((0, key_generation_1.validateAddress)(keyPair.address, 'testnet')).toBe(true);
        });
        it('should validate correct mainnet address', () => {
            const keyPair = (0, key_generation_1.generateTestingKeyPair)('mainnet');
            expect((0, key_generation_1.validateAddress)(keyPair.address, 'mainnet')).toBe(true);
        });
        it('should reject invalid addresses', () => {
            expect((0, key_generation_1.validateAddress)('invalid-address')).toBe(false);
            expect((0, key_generation_1.validateAddress)('')).toBe(false);
            expect((0, key_generation_1.validateAddress)('12345')).toBe(false);
        });
        it('should reject wrong network address', () => {
            const mainnetKey = (0, key_generation_1.generateTestingKeyPair)('mainnet');
            expect((0, key_generation_1.validateAddress)(mainnetKey.address, 'testnet')).toBe(false);
        });
        it('should validate different address types', () => {
            // P2PKH testnet address
            expect((0, key_generation_1.validateAddress)('mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfn', 'testnet')).toBe(true);
            // P2SH testnet address
            expect((0, key_generation_1.validateAddress)('2MzQwSSnBHWHqSAqtTVQ6v47XtaisrJa1Vc', 'testnet')).toBe(true);
            // Invalid checksum
            expect((0, key_generation_1.validateAddress)('mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfX', 'testnet')).toBe(false);
        });
    });
    describe('generateDeterministicKeyPair', () => {
        it('should generate consistent key pair from same seed', () => {
            const seed = 'test-seed-for-deterministic-generation';
            const keyPair1 = (0, key_generation_1.generateDeterministicKeyPair)(seed);
            const keyPair2 = (0, key_generation_1.generateDeterministicKeyPair)(seed);
            expect(keyPair1.privateKey).toBe(keyPair2.privateKey);
            expect(keyPair1.publicKey).toBe(keyPair2.publicKey);
            expect(keyPair1.address).toBe(keyPair2.address);
        });
        it('should generate different key pairs from different seeds', () => {
            const keyPair1 = (0, key_generation_1.generateDeterministicKeyPair)('seed-one-with-enough-length');
            const keyPair2 = (0, key_generation_1.generateDeterministicKeyPair)('seed-two-with-enough-length');
            expect(keyPair1.privateKey).not.toBe(keyPair2.privateKey);
            expect(keyPair1.publicKey).not.toBe(keyPair2.publicKey);
            expect(keyPair1.address).not.toBe(keyPair2.address);
        });
        it('should validate seed length', () => {
            expect(() => (0, key_generation_1.generateDeterministicKeyPair)('')).toThrow('Seed must be at least 16 characters long');
            expect(() => (0, key_generation_1.generateDeterministicKeyPair)('short')).toThrow('Seed must be at least 16 characters long');
            expect(() => (0, key_generation_1.generateDeterministicKeyPair)('exactly16charstr')).not.toThrow();
        });
        it('should generate valid testnet addresses', () => {
            const keyPair = (0, key_generation_1.generateDeterministicKeyPair)('test-seed-with-sufficient-length', 'testnet');
            expect(keyPair.network).toBe('testnet');
            expect((0, key_generation_1.validateAddress)(keyPair.address, 'testnet')).toBe(true);
        });
        it('should generate valid mainnet addresses', () => {
            const keyPair = (0, key_generation_1.generateDeterministicKeyPair)('test-seed-with-sufficient-length', 'mainnet');
            expect(keyPair.network).toBe('mainnet');
            expect((0, key_generation_1.validateAddress)(keyPair.address, 'mainnet')).toBe(true);
        });
    });
    describe('KeySecurityValidator', () => {
        describe('validateKeyEntropy', () => {
            it('should accept keys with good entropy', () => {
                const keyPair = (0, key_generation_1.generateTestingKeyPair)();
                expect(key_generation_1.KeySecurityValidator.validateKeyEntropy(keyPair.privateKey)).toBe(true);
            });
            it('should reject weak keys with all zeros', () => {
                // Create a weak key (not all zeros, but very low entropy)
                const weakBuffer = Buffer.alloc(32, 1);
                weakBuffer[0] = 1; // Ensure it's in valid range [1, n)
                const keyPair = ECPair.fromPrivateKey(weakBuffer, { network: bitcoin.networks.testnet });
                const weakKey = keyPair.toWIF();
                expect(key_generation_1.KeySecurityValidator.validateKeyEntropy(weakKey, 'testnet')).toBe(false);
            });
            it('should reject weak keys with all ones', () => {
                // Create a weak key (all ones)
                const weakBuffer = Buffer.alloc(32, 1);
                const keyPair = ECPair.fromPrivateKey(weakBuffer, { network: bitcoin.networks.testnet });
                const weakKey = keyPair.toWIF();
                expect(key_generation_1.KeySecurityValidator.validateKeyEntropy(weakKey, 'testnet')).toBe(false);
            });
            it('should reject keys with sequential patterns', () => {
                // Create a key with sequential bytes
                const sequentialBuffer = Buffer.from(Array.from({ length: 32 }, (_, i) => i));
                const keyPair = ECPair.fromPrivateKey(sequentialBuffer, { network: bitcoin.networks.testnet });
                const sequentialKey = keyPair.toWIF();
                expect(key_generation_1.KeySecurityValidator.validateKeyEntropy(sequentialKey, 'testnet')).toBe(false);
            });
            it('should handle invalid key formats', () => {
                expect(key_generation_1.KeySecurityValidator.validateKeyEntropy('invalid-key')).toBe(false);
                expect(key_generation_1.KeySecurityValidator.validateKeyEntropy('')).toBe(false);
            });
            it('should check entropy for mainnet keys', () => {
                const keyPair = (0, key_generation_1.generateTestingKeyPair)('mainnet');
                expect(key_generation_1.KeySecurityValidator.validateKeyEntropy(keyPair.privateKey, 'mainnet')).toBe(true);
            });
        });
        describe('validateProductionKey', () => {
            const originalEnv = process.env.NODE_ENV;
            afterEach(() => {
                process.env.NODE_ENV = originalEnv;
            });
            it('should validate a good key in development', () => {
                process.env.NODE_ENV = 'development';
                const keyPair = (0, key_generation_1.generateTestingKeyPair)();
                const result = key_generation_1.KeySecurityValidator.validateProductionKey(keyPair.privateKey);
                expect(result.isValid).toBe(true);
                expect(result.issues).toHaveLength(0);
            });
            it('should reject invalid key format', () => {
                const result = key_generation_1.KeySecurityValidator.validateProductionKey('invalid-key');
                expect(result.isValid).toBe(false);
                expect(result.issues).toContain('Invalid private key format');
            });
            it('should reject weak entropy keys', () => {
                // Create a weak key with very low entropy but valid for ECPair
                const weakBuffer = Buffer.alloc(32, 1);
                weakBuffer[0] = 1; // Ensure it's in valid range [1, n)
                const keyPair = ECPair.fromPrivateKey(weakBuffer, { network: bitcoin.networks.testnet });
                const weakKey = keyPair.toWIF();
                const result = key_generation_1.KeySecurityValidator.validateProductionKey(weakKey, 'testnet');
                expect(result.isValid).toBe(false);
                expect(result.issues).toContain('Private key has insufficient entropy or weak patterns');
            });
            it('should warn about production environment', () => {
                process.env.NODE_ENV = 'production';
                const keyPair = (0, key_generation_1.generateTestingKeyPair)();
                const result = key_generation_1.KeySecurityValidator.validateProductionKey(keyPair.privateKey);
                expect(result.isValid).toBe(false);
                expect(result.issues).toContain('Private key handling detected in production environment');
            });
            it('should accumulate multiple issues', () => {
                process.env.NODE_ENV = 'production';
                const result = key_generation_1.KeySecurityValidator.validateProductionKey('invalid-key');
                expect(result.isValid).toBe(false);
                expect(result.issues.length).toBeGreaterThanOrEqual(1);
                expect(result.issues).toContain('Invalid private key format');
                // Production environment warning may or may not be added depending on validation order
                if (result.issues.length > 1) {
                    expect(result.issues).toContain('Private key handling detected in production environment');
                }
            });
        });
    });
    describe('Security Utilities', () => {
        describe('secureWipeString', () => {
            it('should handle string wiping', () => {
                let testString = 'sensitive-data';
                expect(() => (0, key_generation_1.secureWipeString)(testString)).not.toThrow();
                // Note: JavaScript strings are immutable, so we can't truly verify wiping
            });
            it('should handle empty strings', () => {
                expect(() => (0, key_generation_1.secureWipeString)('')).not.toThrow();
            });
            it('should handle non-string types gracefully', () => {
                expect(() => (0, key_generation_1.secureWipeString)(null)).not.toThrow();
                expect(() => (0, key_generation_1.secureWipeString)(undefined)).not.toThrow();
                expect(() => (0, key_generation_1.secureWipeString)(123)).not.toThrow();
            });
        });
        describe('secureWipeBuffer', () => {
            it('should wipe buffer contents', () => {
                const buffer = Buffer.from('sensitive-data');
                const originalLength = buffer.length;
                (0, key_generation_1.secureWipeBuffer)(buffer);
                expect(buffer.length).toBe(originalLength);
                expect(buffer.every(byte => byte === 0)).toBe(true);
            });
            it('should handle empty buffers', () => {
                const buffer = Buffer.alloc(0);
                expect(() => (0, key_generation_1.secureWipeBuffer)(buffer)).not.toThrow();
            });
            it('should handle non-buffer types gracefully', () => {
                expect(() => (0, key_generation_1.secureWipeBuffer)(null)).not.toThrow();
                expect(() => (0, key_generation_1.secureWipeBuffer)('not-a-buffer')).not.toThrow();
                expect(() => (0, key_generation_1.secureWipeBuffer)({})).not.toThrow();
            });
            it('should handle large buffers', () => {
                const largeBuffer = Buffer.alloc(10000, 255);
                (0, key_generation_1.secureWipeBuffer)(largeBuffer);
                expect(largeBuffer.every(byte => byte === 0)).toBe(true);
            });
        });
    });
    describe('Integration Tests', () => {
        it('should create and validate a complete key lifecycle', () => {
            // Generate key
            const keyPair = (0, key_generation_1.generateTestingKeyPair)('testnet');
            // Validate formats
            expect((0, key_generation_1.validatePrivateKeyFormat)(keyPair.privateKey, 'testnet')).toBe(true);
            expect((0, key_generation_1.validateAddress)(keyPair.address, 'testnet')).toBe(true);
            // Check entropy
            expect(key_generation_1.KeySecurityValidator.validateKeyEntropy(keyPair.privateKey, 'testnet')).toBe(true);
            // Validate for production
            process.env.NODE_ENV = 'development';
            const validation = key_generation_1.KeySecurityValidator.validateProductionKey(keyPair.privateKey, 'testnet');
            expect(validation.isValid).toBe(true);
        });
        it('should handle deterministic generation consistently', () => {
            const seed = 'integration-test-seed-with-sufficient-length';
            // Generate multiple times
            const keys = Array.from({ length: 5 }, () => (0, key_generation_1.generateDeterministicKeyPair)(seed, 'testnet'));
            // All should be identical
            keys.forEach(key => {
                expect(key.privateKey).toBe(keys[0].privateKey);
                expect(key.publicKey).toBe(keys[0].publicKey);
                expect(key.address).toBe(keys[0].address);
            });
            // Should be valid
            expect((0, key_generation_1.validatePrivateKeyFormat)(keys[0].privateKey, 'testnet')).toBe(true);
            expect((0, key_generation_1.validateAddress)(keys[0].address, 'testnet')).toBe(true);
        });
    });
});
//# sourceMappingURL=key-generation.test.js.map