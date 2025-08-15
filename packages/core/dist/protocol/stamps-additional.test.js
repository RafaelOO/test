"use strict";
/**
 * Additional Stamps Protocol Test Suite
 * Focuses on increasing coverage for edge cases and error handling
 */
Object.defineProperty(exports, "__esModule", { value: true });
const stamps_1 = require("./stamps");
describe('StampsProtocol - Additional Coverage', () => {
    let protocol;
    beforeEach(() => {
        protocol = new stamps_1.StampsProtocol('testnet');
    });
    describe('Edge Cases and Error Handling', () => {
        describe('createStamp with various data types', () => {
            it('should handle empty artwork data', async () => {
                await expect(protocol.createStamp(Buffer.alloc(0), 'test-wif', { compressionEnabled: false })).rejects.toThrow('Artwork data cannot be empty');
            });
            it('should handle maximum size artwork', async () => {
                const largeData = Buffer.alloc(500 * 1024, 'a'); // 500KB
                await expect(protocol.createStamp(largeData, 'test-wif', { compressionEnabled: false })).rejects.toThrow('Artwork data exceeds maximum size');
            });
            it('should handle various compression methods', async () => {
                const data = Buffer.from('test artwork data');
                const wif = 'cTMkVkg1MFSHZdrDg8xJhL1PYVmUdp38d6GYBcEMbmZdvLjKponX';
                // Test with GZIP
                const gzipTx = await protocol.createStamp(data, wif, {
                    compressionEnabled: true,
                    compressionMethod: stamps_1.CompressionMethod.GZIP
                });
                expect(gzipTx).toBeDefined();
                // Test with BROTLI  
                const brotliTx = await protocol.createStamp(data, wif, {
                    compressionEnabled: true,
                    compressionMethod: stamps_1.CompressionMethod.BROTLI
                });
                expect(brotliTx).toBeDefined();
            });
            it('should handle custom fee rates', async () => {
                const data = Buffer.from('test artwork');
                const wif = 'cTMkVkg1MFSHZdrDg8xJhL1PYVmUdp38d6GYBcEMbmZdvLjKponX';
                const tx = await protocol.createStamp(data, wif, {
                    feeRate: 100
                });
                expect(tx.fee).toBeGreaterThan(0);
            });
        });
        describe('validateStampTransaction edge cases', () => {
            it('should validate transaction with minimal data', () => {
                const minimalTx = {
                    txid: 'abc123',
                    data: Buffer.from('SRC'),
                    timestamp: Date.now(),
                    blockHeight: 0,
                    fee: 1000,
                    size: 250,
                    compressionRatio: 1,
                    metadata: {}
                };
                const result = protocol.validateStampTransaction(minimalTx);
                expect(result.isValid).toBeDefined();
            });
            it('should reject transaction with invalid SRC protocol', () => {
                const invalidTx = {
                    txid: 'abc123',
                    data: Buffer.from('INVALID'),
                    timestamp: Date.now(),
                    blockHeight: 0,
                    fee: 1000,
                    size: 250,
                    compressionRatio: 1,
                    metadata: {}
                };
                const result = protocol.validateStampTransaction(invalidTx);
                expect(result.isValid).toBe(false);
                expect(result.errors).toContain('Invalid SRC protocol identifier');
            });
            it('should handle transaction with future timestamp', () => {
                const futureTx = {
                    txid: 'abc123',
                    data: Buffer.from('SRC-721'),
                    timestamp: Date.now() + 1000000,
                    blockHeight: 0,
                    fee: 1000,
                    size: 250,
                    compressionRatio: 1,
                    metadata: {}
                };
                const result = protocol.validateStampTransaction(futureTx);
                expect(result.warnings).toContain('Transaction has future timestamp');
            });
        });
        describe('Security validations', () => {
            it('should validate different security levels', () => {
                const tx = {
                    txid: 'abc123',
                    data: Buffer.from('SRC-721'),
                    timestamp: Date.now(),
                    blockHeight: 100000,
                    fee: 5000,
                    size: 300,
                    compressionRatio: 0.8,
                    metadata: { artist: 'test' }
                };
                // Test BASIC security
                const basicResult = protocol.validateStampTransaction(tx, stamps_1.SecurityLevel.BASIC);
                expect(basicResult.isValid).toBeDefined();
                // Test ENHANCED security
                const enhancedResult = protocol.validateStampTransaction(tx, stamps_1.SecurityLevel.ENHANCED);
                expect(enhancedResult.isValid).toBeDefined();
                // Test PARANOID security
                const paranoidResult = protocol.validateStampTransaction(tx, stamps_1.SecurityLevel.PARANOID);
                expect(paranoidResult.isValid).toBeDefined();
            });
        });
        describe('getStampMetadata', () => {
            it('should extract metadata from various transaction formats', () => {
                const txWithMetadata = {
                    txid: 'abc123',
                    data: Buffer.from('SRC-721|artist:TestArtist|title:TestArt'),
                    timestamp: Date.now(),
                    blockHeight: 100000,
                    fee: 5000,
                    size: 300,
                    compressionRatio: 0.8,
                    metadata: { existing: 'data' }
                };
                const metadata = protocol.getStampMetadata(txWithMetadata);
                expect(metadata).toBeDefined();
                expect(metadata.existing).toBe('data');
            });
            it('should handle malformed metadata gracefully', () => {
                const txBadMetadata = {
                    txid: 'abc123',
                    data: Buffer.from('SRC-721|malformed||data|'),
                    timestamp: Date.now(),
                    blockHeight: 100000,
                    fee: 5000,
                    size: 300,
                    compressionRatio: 0.8,
                    metadata: {}
                };
                const metadata = protocol.getStampMetadata(txBadMetadata);
                expect(metadata).toBeDefined();
            });
        });
        describe('estimateFee', () => {
            it('should estimate fees for different size categories', () => {
                // Test SMALL
                const smallFee = protocol.estimateFee(100, 10);
                expect(smallFee).toBeGreaterThan(0);
                // Test MEDIUM
                const mediumFee = protocol.estimateFee(5000, 10);
                expect(mediumFee).toBeGreaterThan(smallFee);
                // Test LARGE
                const largeFee = protocol.estimateFee(50000, 10);
                expect(largeFee).toBeGreaterThan(mediumFee);
            });
            it('should handle high fee rates', () => {
                const highFee = protocol.estimateFee(1000, 1000);
                expect(highFee).toBeGreaterThan(0);
                expect(highFee).toBeGreaterThan(protocol.estimateFee(1000, 10));
            });
            it('should handle zero size', () => {
                const zeroFee = protocol.estimateFee(0, 10);
                expect(zeroFee).toBe(0);
            });
        });
        describe('optimizeTransaction', () => {
            it('should optimize transaction for speed', async () => {
                const data = Buffer.from('test artwork data');
                const wif = 'cTMkVkg1MFSHZdrDg8xJhL1PYVmUdp38d6GYBcEMbmZdvLjKponX';
                const tx = await protocol.createStamp(data, wif, {
                    optimizationMode: 'speed'
                });
                expect(tx).toBeDefined();
                expect(tx.fee).toBeGreaterThan(0);
            });
            it('should optimize transaction for cost', async () => {
                const data = Buffer.from('test artwork data');
                const wif = 'cTMkVkg1MFSHZdrDg8xJhL1PYVmUdp38d6GYBcEMbmZdvLjKponX';
                const tx = await protocol.createStamp(data, wif, {
                    optimizationMode: 'cost'
                });
                expect(tx).toBeDefined();
            });
        });
        describe('Network-specific behaviors', () => {
            it('should handle mainnet configuration', () => {
                const mainnetProtocol = new stamps_1.StampsProtocol('mainnet');
                expect(mainnetProtocol).toBeDefined();
            });
            it('should handle regtest configuration', () => {
                const regtestProtocol = new stamps_1.StampsProtocol('regtest');
                expect(regtestProtocol).toBeDefined();
            });
        });
        describe('Data compression edge cases', () => {
            it('should handle already compressed data', async () => {
                // Create pre-compressed data
                const compressedData = Buffer.from([0x1f, 0x8b, 0x08]); // GZIP header
                const wif = 'cTMkVkg1MFSHZdrDg8xJhL1PYVmUdp38d6GYBcEMbmZdvLjKponX';
                const tx = await protocol.createStamp(compressedData, wif, {
                    compressionEnabled: true
                });
                expect(tx).toBeDefined();
            });
            it('should handle incompressible data', async () => {
                // Random data is typically incompressible
                const randomData = Buffer.from(Array(100).fill(0).map(() => Math.floor(Math.random() * 256)));
                const wif = 'cTMkVkg1MFSHZdrDg8xJhL1PYVmUdp38d6GYBcEMbmZdvLjKponX';
                const tx = await protocol.createStamp(randomData, wif, {
                    compressionEnabled: true
                });
                expect(tx.compressionRatio).toBeCloseTo(1, 1);
            });
        });
        describe('Transaction batching', () => {
            it('should handle batch creation', async () => {
                const artworks = [
                    Buffer.from('artwork1'),
                    Buffer.from('artwork2'),
                    Buffer.from('artwork3')
                ];
                const wif = 'cTMkVkg1MFSHZdrDg8xJhL1PYVmUdp38d6GYBcEMbmZdvLjKponX';
                const transactions = await Promise.all(artworks.map(data => protocol.createStamp(data, wif)));
                expect(transactions).toHaveLength(3);
                transactions.forEach(tx => {
                    expect(tx.txid).toBeDefined();
                });
            });
        });
        describe('Error recovery', () => {
            it('should handle network errors gracefully', async () => {
                const data = Buffer.from('test');
                const invalidWif = 'invalid-wif';
                await expect(protocol.createStamp(data, invalidWif))
                    .rejects.toThrow();
            });
            it('should validate input parameters', async () => {
                await expect(protocol.createStamp(null, 'wif'))
                    .rejects.toThrow();
                await expect(protocol.createStamp(Buffer.from('test'), null))
                    .rejects.toThrow();
            });
        });
        describe('Protocol versioning', () => {
            it('should handle different protocol versions', () => {
                const v1Data = Buffer.from('SRC-20|data');
                const v2Data = Buffer.from('SRC-721|data');
                const v1Tx = {
                    txid: 'v1',
                    data: v1Data,
                    timestamp: Date.now(),
                    blockHeight: 100000,
                    fee: 1000,
                    size: 250,
                    compressionRatio: 1,
                    metadata: {}
                };
                const v2Tx = {
                    txid: 'v2',
                    data: v2Data,
                    timestamp: Date.now(),
                    blockHeight: 100000,
                    fee: 1000,
                    size: 250,
                    compressionRatio: 1,
                    metadata: {}
                };
                expect(protocol.validateStampTransaction(v1Tx).isValid).toBeDefined();
                expect(protocol.validateStampTransaction(v2Tx).isValid).toBeDefined();
            });
        });
    });
});
//# sourceMappingURL=stamps-additional.test.js.map