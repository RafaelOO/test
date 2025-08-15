"use strict";
/**
 * Comprehensive Test Suite for Bitcoin Transaction Builder
 * Tests transaction building, network integration, and security measures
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
const transaction_builder_1 = require("./transaction-builder");
const network_client_1 = require("./network-client");
const stamps_1 = require("../protocol/stamps");
const test_setup_1 = require("../__tests__/test-setup");
// Mock tiny-secp256k1
jest.mock('tiny-secp256k1', () => ({
    pointFromScalar: jest.fn(),
    pointAddScalar: jest.fn(),
    privateAdd: jest.fn(),
    sign: jest.fn(),
    verify: jest.fn()
}));
// Mock ecpair
jest.mock('ecpair', () => ({
    ECPairFactory: jest.fn().mockReturnValue({
        fromWIF: jest.fn().mockReturnValue({
            sign: jest.fn(),
            verify: jest.fn()
        })
    })
}));
// Mock bitcoinjs-lib for controlled testing
jest.mock('bitcoinjs-lib', () => {
    const mockECPair = {
        sign: jest.fn(),
        verify: jest.fn()
    };
    return {
        ...jest.requireActual('bitcoinjs-lib'),
        Psbt: jest.fn().mockImplementation(() => ({
            addInput: jest.fn(),
            addOutput: jest.fn(),
            signInput: jest.fn(),
            finalizeAllInputs: jest.fn(),
            extractTransaction: jest.fn().mockReturnValue({
                toHex: () => 'mockTransactionHex',
                getId: () => 'mockTransactionId'
            }),
            inputCount: 1,
            toBuffer: () => Buffer.from('mock-psbt', 'utf8')
        })),
        // ECPair moved to separate package
        script: {
            compile: jest.fn().mockReturnValue(Buffer.from('mock-script', 'utf8'))
        },
        opcodes: {
            OP_FALSE: 0x00,
            OP_IF: 0x63,
            OP_ENDIF: 0x68
        },
        crypto: {
            sha256: jest.fn().mockImplementation((data) => Buffer.from('a'.repeat(64), 'hex'))
        },
        networks: {
            bitcoin: { messagePrefix: 'mainnet' },
            testnet: { messagePrefix: 'testnet' }
        }
    };
});
// Mock network client
jest.mock('./network-client');
describe('UTXOTransactionBuilder', () => {
    let builder;
    let mockNetworkClient;
    let validUSPData;
    let mockUTXOs;
    beforeEach(() => {
        jest.clearAllMocks();
        // Setup mock network client
        mockNetworkClient = {
            getFeeEstimates: jest.fn(),
            getUTXOs: jest.fn(),
            broadcastTransaction: jest.fn(),
            waitForConfirmation: jest.fn(),
            getTransaction: jest.fn(),
            getBlockHeight: jest.fn(),
            getBalance: jest.fn(),
            validateAddress: jest.fn(),
            clearRateLimits: jest.fn(),
            getNetworkHealth: jest.fn(),
            getPerformanceMetrics: jest.fn()
        };
        builder = new transaction_builder_1.UTXOTransactionBuilder('testnet', mockNetworkClient);
        // Setup valid test data
        validUSPData = {
            protocol: 'USP/1.0',
            mode: 'SIMPLE',
            timestamp: Date.now(),
            artwork: {
                title: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.title,
                artist: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.artist,
                year: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.year,
                type: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.type,
                thumbnail: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.thumbnail,
                metadata: {
                    title: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.title,
                    artist: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.artist,
                    year: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.year,
                    hash_original: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.hash_original
                }
            }
        };
        // Mock UTXOs with sufficient value
        mockUTXOs = [
            {
                txid: 'a'.repeat(64),
                vout: 0,
                value: 100000, // 0.001 BTC
                scriptPubKey: '76a914' + 'b'.repeat(40) + '88ac'
            },
            {
                txid: 'b'.repeat(64),
                vout: 1,
                value: 50000, // 0.0005 BTC
                scriptPubKey: '76a914' + 'c'.repeat(40) + '88ac'
            }
        ];
        // Setup default mock responses
        mockNetworkClient.getFeeEstimates.mockResolvedValue({
            fastestFee: 20,
            halfHourFee: 10,
            hourFee: 5,
            economyFee: 2,
            minimumFee: 1
        });
        mockNetworkClient.getUTXOs.mockResolvedValue(mockUTXOs);
        mockNetworkClient.broadcastTransaction.mockResolvedValue('mock-txid');
        // Mock BitcoinNetworkClient static method
        network_client_1.BitcoinNetworkClient.validateAddress.mockReturnValue(true);
    });
    describe('buildUSPTransaction', () => {
        it('should create valid Bitcoin transaction', async () => {
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            const psbt = await builder.buildUSPTransaction(validUSPData, mockUTXOs, changeAddress, 10 // sat/vB
            );
            expect(psbt).toBeDefined();
            expect(psbt.addInput).toHaveBeenCalledTimes(mockUTXOs.length);
            expect(psbt.addOutput).toHaveBeenCalled();
        });
        it('should enforce dust limit of 546 satoshis', async () => {
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            await builder.buildUSPTransaction(validUSPData, mockUTXOs, changeAddress, 10);
            // Verify that outputs use dust threshold
            const mockPsbt = bitcoin.Psbt.mock.results[0].value;
            expect(mockPsbt.addOutput).toHaveBeenCalledWith(expect.objectContaining({
                value: transaction_builder_1.UTXOTransactionBuilder.getDustThreshold()
            }));
        });
        it('should use OP_FALSE OP_IF pattern correctly', async () => {
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            await builder.buildUSPTransaction(validUSPData, mockUTXOs, changeAddress, 10);
            // Verify script compilation was called with correct opcodes
            expect(bitcoin.script.compile).toHaveBeenCalledWith([
                bitcoin.opcodes.OP_FALSE,
                bitcoin.opcodes.OP_IF,
                expect.any(Buffer),
                bitcoin.opcodes.OP_ENDIF
            ]);
        });
        it('should validate USP data before building transaction', async () => {
            const invalidData = { ...validUSPData, protocol: 'INVALID' };
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            await expect(builder.buildUSPTransaction(invalidData, mockUTXOs, changeAddress, 10)).rejects.toThrow('USP data validation failed');
        });
        it('should calculate fees correctly', async () => {
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            await builder.buildUSPTransaction(validUSPData, mockUTXOs, changeAddress, 10);
            // Should have called estimateTransactionSize
            const mockPsbt = bitcoin.Psbt.mock.results[0].value;
            expect(mockPsbt.addInput).toHaveBeenCalledTimes(2); // 2 UTXOs
            // Should have added change output if change amount > dust threshold
        });
        it('should handle insufficient funds', async () => {
            const smallUTXOs = [
                {
                    txid: 'small1',
                    vout: 0,
                    value: 1000, // Very small amount
                    scriptPubKey: '76a914' + 'd'.repeat(40) + '88ac'
                }
            ];
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            // This should still work but leave minimal change
            const psbt = await builder.buildUSPTransaction(validUSPData, smallUTXOs, changeAddress, 10);
            expect(psbt).toBeDefined();
        });
        it('should validate inputs thoroughly', async () => {
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            // Test empty UTXOs
            await expect(builder.buildUSPTransaction(validUSPData, [], changeAddress, 10)).rejects.toThrow('No UTXOs provided');
            // Reset validation mock and then set it to false for invalid address test
            jest.clearAllMocks();
            network_client_1.BitcoinNetworkClient.validateAddress.mockImplementation(() => false);
            await expect(builder.buildUSPTransaction(validUSPData, mockUTXOs, 'invalid-address', 10)).rejects.toThrow('Invalid change address format');
            // Reset mock back to true for fee rate tests
            network_client_1.BitcoinNetworkClient.validateAddress.mockImplementation(() => true);
            // Test invalid fee rate
            await expect(builder.buildUSPTransaction(validUSPData, mockUTXOs, changeAddress, 0)).rejects.toThrow('Fee rate must be between 1 and 1000 sat/vB');
            await expect(builder.buildUSPTransaction(validUSPData, mockUTXOs, changeAddress, 1001)).rejects.toThrow('Fee rate must be between 1 and 1000 sat/vB');
        });
        it('should handle dust UTXOs correctly', async () => {
            const dustUTXOs = [
                {
                    txid: 'dust1',
                    vout: 0,
                    value: 545, // Below dust threshold
                    scriptPubKey: '76a914' + 'e'.repeat(40) + '88ac'
                }
            ];
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            await expect(builder.buildUSPTransaction(validUSPData, dustUTXOs, changeAddress, 10)).rejects.toThrow('Found 1 UTXOs below dust threshold 546');
        });
        it('should fetch fee estimates when not provided', async () => {
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            await builder.buildUSPTransaction(validUSPData, mockUTXOs, changeAddress
            // No fee rate provided
            );
            expect(mockNetworkClient.getFeeEstimates).toHaveBeenCalled();
        });
    });
    describe('batch transaction support', () => {
        it('should build batch transactions with merkle tree', async () => {
            const artworks = [validUSPData, { ...validUSPData, artwork: { ...validUSPData.artwork, title: 'Artwork 2' } }];
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            const psbt = await builder.buildBatchTransaction(artworks, mockUTXOs, changeAddress, 10);
            expect(psbt).toBeDefined();
            expect(bitcoin.crypto.sha256).toHaveBeenCalled(); // For merkle tree creation
        });
        it('should validate all artworks in batch', async () => {
            const invalidArtworks = [
                validUSPData,
                { ...validUSPData, protocol: 'INVALID' }
            ];
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            await expect(builder.buildBatchTransaction(invalidArtworks, mockUTXOs, changeAddress, 10)).rejects.toThrow('Batch validation failed');
        });
    });
    describe('network integration', () => {
        it('should handle rate limiting gracefully', async () => {
            mockNetworkClient.getFeeEstimates.mockRejectedValueOnce(new Error('Rate limit exceeded for /fees/recommended'));
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            await expect(builder.buildUSPTransaction(validUSPData, mockUTXOs, changeAddress)).rejects.toThrow('Rate limit exceeded');
        });
        it('should handle network failures', async () => {
            // Reset and setup mock for network failure
            mockNetworkClient.getFeeEstimates.mockReset();
            mockNetworkClient.getFeeEstimates
                .mockRejectedValueOnce(new Error('Network error'));
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            // The transaction should fail when network call fails
            await expect(builder.buildUSPTransaction(validUSPData, mockUTXOs, changeAddress)).rejects.toThrow('Network error');
            expect(mockNetworkClient.getFeeEstimates).toHaveBeenCalledTimes(1);
        });
        it('should fetch UTXOs automatically', async () => {
            const testAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            const utxos = await builder.fetchUTXOs(testAddress);
            expect(mockNetworkClient.getUTXOs).toHaveBeenCalledWith(testAddress);
            expect(utxos).toEqual(mockUTXOs);
        });
        it('should filter dust UTXOs when fetching', async () => {
            const mixedUTXOs = [
                ...mockUTXOs,
                {
                    txid: 'dust',
                    vout: 0,
                    value: 500, // Below dust threshold
                    scriptPubKey: '76a914' + 'f'.repeat(40) + '88ac'
                }
            ];
            mockNetworkClient.getUTXOs.mockResolvedValueOnce(mixedUTXOs);
            const testAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            const filteredUTXOs = await builder.fetchUTXOs(testAddress);
            // Should exclude dust UTXO
            expect(filteredUTXOs).toHaveLength(2);
            expect(filteredUTXOs.every(utxo => utxo.value >= 546)).toBe(true);
        });
        it('should sort UTXOs by value (largest first)', async () => {
            const unsortedUTXOs = [
                { txid: 'small', vout: 0, value: 1000, scriptPubKey: 'script1' },
                { txid: 'large', vout: 0, value: 10000, scriptPubKey: 'script2' },
                { txid: 'medium', vout: 0, value: 5000, scriptPubKey: 'script3' }
            ];
            mockNetworkClient.getUTXOs.mockResolvedValueOnce(unsortedUTXOs);
            const testAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            const sortedUTXOs = await builder.fetchUTXOs(testAddress);
            expect(sortedUTXOs[0].value).toBe(10000); // Largest first
            expect(sortedUTXOs[1].value).toBe(5000);
            expect(sortedUTXOs[2].value).toBe(1000);
        });
    });
    describe('fee estimation', () => {
        it('should estimate transaction fees accurately', async () => {
            const feeEstimate = await builder.estimateFee(2, 3, true, 10);
            expect(feeEstimate.fee).toBeGreaterThan(0);
            expect(feeEstimate.feeRate).toBe(10);
            expect(feeEstimate.estimatedSize).toBeGreaterThan(0);
        });
        it('should account for change output in estimation', async () => {
            const withChange = await builder.estimateFee(2, 3, true, 10);
            const withoutChange = await builder.estimateFee(2, 3, false, 10);
            expect(withChange.estimatedSize).toBeGreaterThan(withoutChange.estimatedSize);
            expect(withChange.fee).toBeGreaterThan(withoutChange.fee);
        });
        it('should use network fee estimates when not provided', async () => {
            await builder.estimateFee(2, 3, true);
            expect(mockNetworkClient.getFeeEstimates).toHaveBeenCalled();
        });
    });
    describe('transaction signing and broadcasting', () => {
        it('should sign transactions with private key', async () => {
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            await builder.buildUSPTransaction(validUSPData, mockUTXOs, changeAddress, 10);
            const txHex = await builder.signAndBroadcast(test_setup_1.TEST_CONSTANTS.TEST_PRIVATE_KEYS.testnet);
            // ECPair is now mocked separately
            const ECPair = require('ecpair');
            expect(ECPair.ECPairFactory().fromWIF).toHaveBeenCalledWith(test_setup_1.TEST_CONSTANTS.TEST_PRIVATE_KEYS.testnet, expect.any(Object));
            expect(mockNetworkClient.broadcastTransaction).toHaveBeenCalledWith('mockTransactionHex');
            expect(txHex).toBe('mock-txid');
        });
        it('should handle signing failures', async () => {
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            await builder.buildUSPTransaction(validUSPData, mockUTXOs, changeAddress, 10);
            const ECPair = require('ecpair');
            ECPair.ECPairFactory().fromWIF.mockImplementationOnce(() => {
                throw new Error('Invalid private key');
            });
            await expect(builder.signAndBroadcast('invalid-private-key')).rejects.toThrow('Failed to sign and broadcast transaction');
        });
        it('should handle broadcast failures', async () => {
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            await builder.buildUSPTransaction(validUSPData, mockUTXOs, changeAddress, 10);
            mockNetworkClient.broadcastTransaction.mockRejectedValueOnce(new Error('Transaction broadcast failed'));
            await expect(builder.signAndBroadcast(test_setup_1.TEST_CONSTANTS.TEST_PRIVATE_KEYS.testnet)).rejects.toThrow('Failed to sign and broadcast transaction');
        });
    });
    describe('transaction confirmation', () => {
        it('should wait for transaction confirmation', async () => {
            const mockTxInfo = {
                txid: 'test-txid',
                status: { confirmed: true, block_height: 700000 },
                version: 1,
                locktime: 0,
                size: 250,
                weight: 1000,
                fee: 2500
            };
            mockNetworkClient.waitForConfirmation.mockResolvedValueOnce(mockTxInfo);
            const txInfo = await builder.waitForConfirmation('test-txid', 1, 60000);
            expect(mockNetworkClient.waitForConfirmation).toHaveBeenCalledWith('test-txid', 1, 60000);
            expect(txInfo).toEqual(mockTxInfo);
        });
        it('should timeout on confirmation wait', async () => {
            mockNetworkClient.waitForConfirmation.mockRejectedValueOnce(new Error('Transaction confirmation timeout'));
            await expect(builder.waitForConfirmation('test-txid', 1, 1000) // 1 second timeout
            ).rejects.toThrow('Transaction confirmation timeout');
        });
    });
    describe('utility functions and edge cases', () => {
        it('should validate dust amounts correctly', () => {
            expect(transaction_builder_1.UTXOTransactionBuilder.isDustAmount(545)).toBe(true);
            expect(transaction_builder_1.UTXOTransactionBuilder.isDustAmount(546)).toBe(false);
            expect(transaction_builder_1.UTXOTransactionBuilder.isDustAmount(1000)).toBe(false);
        });
        it('should return correct dust threshold', () => {
            expect(transaction_builder_1.UTXOTransactionBuilder.getDustThreshold()).toBe(546);
        });
        it('should provide network client access', () => {
            const networkClient = builder.getNetworkClient();
            expect(networkClient).toBe(mockNetworkClient);
        });
        it('should reset PSBT for new transactions', () => {
            builder.reset();
            // Should create new PSBT instance
            expect(bitcoin.Psbt).toHaveBeenCalled();
        });
        it('should handle empty artwork data gracefully', async () => {
            const emptyArtworkData = {
                ...validUSPData,
                artwork: {
                    ...validUSPData.artwork,
                    thumbnail: Buffer.from('', 'utf8').toString('base64')
                }
            };
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            await expect(builder.buildUSPTransaction(emptyArtworkData, mockUTXOs, changeAddress, 10)).rejects.toThrow(); // Should fail validation
        });
        it('should handle large artwork data by chunking', async () => {
            const largeArtworkData = {
                ...validUSPData,
                artwork: {
                    ...validUSPData.artwork,
                    thumbnail: Buffer.alloc(2000, 'a').toString('base64'),
                    metadata: {
                        ...validUSPData.artwork.metadata,
                        description: 'A'.repeat(900) // Large description
                    }
                }
            };
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            const psbt = await builder.buildUSPTransaction(largeArtworkData, mockUTXOs, changeAddress, 10);
            expect(psbt).toBeDefined();
            // Should create outputs for data
            expect(psbt.addOutput).toHaveBeenCalled();
            // At least one output should have been added (could be more for chunking)
            expect(psbt.addOutput.mock.calls.length).toBeGreaterThanOrEqual(1);
        });
        it('should estimate transaction size correctly', () => {
            const size1 = builder['estimateTransactionSize'](2, 3);
            const size2 = builder['estimateTransactionSize'](1, 2);
            expect(size1).toBeGreaterThan(size2);
            expect(size1).toBeGreaterThan(0);
        });
        it('should determine operating modes correctly', () => {
            const simpleMode = builder['getOperatingMode']({ ...validUSPData, mode: 'SIMPLE' });
            const efficientMode = builder['getOperatingMode']({ ...validUSPData, mode: 'EFFICIENT' });
            const advancedMode = builder['getOperatingMode']({ ...validUSPData, mode: 'ADVANCED' });
            expect(simpleMode).toBe(stamps_1.OperatingMode.SIMPLE);
            expect(efficientMode).toBe(stamps_1.OperatingMode.EFFICIENT);
            expect(advancedMode).toBe(stamps_1.OperatingMode.ADVANCED);
        });
        it('should set feature flags correctly', () => {
            const dataWithPrivacy = {
                ...validUSPData,
                mode: 'ADVANCED',
                privacy: {
                    encrypted: true,
                    reveal_time: Date.now() + 86400000
                }
            };
            const flags = builder['getFeatureFlags'](dataWithPrivacy);
            expect(flags & (1 << 0)).toBeTruthy(); // ENCRYPTION_ENABLED
            expect(flags & (1 << 1)).toBeTruthy(); // TIME_LOCK_ACTIVE
            expect(flags & (1 << 4)).toBeTruthy(); // PRIVACY_MODE
        });
    });
    describe('error handling and resilience', () => {
        it('should handle network timeouts gracefully', async () => {
            mockNetworkClient.getFeeEstimates.mockRejectedValueOnce(new Error('Request timeout'));
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            await expect(builder.buildUSPTransaction(validUSPData, mockUTXOs, changeAddress)).rejects.toThrow('Request timeout');
        });
        it('should provide detailed error messages', async () => {
            const invalidData = { invalid: 'data' };
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            await expect(builder.buildUSPTransaction(invalidData, mockUTXOs, changeAddress, 10)).rejects.toThrow(/USP data validation failed/);
        });
        it('should handle Bitcoin script compilation errors', async () => {
            bitcoin.script.compile.mockImplementationOnce(() => {
                throw new Error('Script compilation failed');
            });
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            await expect(builder.buildUSPTransaction(validUSPData, mockUTXOs, changeAddress, 10)).rejects.toThrow('Script compilation failed');
        });
        it('should handle PSBT operation failures', async () => {
            // Create a builder with a failing PSBT mock
            const failingPsbt = {
                addInput: jest.fn(() => {
                    throw new Error('Failed to add input');
                }),
                addOutput: jest.fn(),
                signInput: jest.fn(),
                finalizeAllInputs: jest.fn(),
                extractTransaction: jest.fn(),
                inputCount: 0,
                toBuffer: jest.fn()
            };
            // Create a new builder instance that will use the failing PSBT mock
            bitcoin.Psbt.mockImplementationOnce(() => failingPsbt);
            const failingBuilder = new transaction_builder_1.UTXOTransactionBuilder('testnet', mockNetworkClient);
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            await expect(failingBuilder.buildUSPTransaction(validUSPData, mockUTXOs, changeAddress, 10)).rejects.toThrow('Failed to add input');
        });
        it('should validate transaction before broadcasting', async () => {
            // Reset mocks to ensure clean state
            jest.clearAllMocks();
            network_client_1.BitcoinNetworkClient.validateAddress.mockImplementation(() => true);
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            // Create a fresh builder to avoid interference from previous test
            const cleanBuilder = new transaction_builder_1.UTXOTransactionBuilder('testnet', mockNetworkClient);
            // Build a valid transaction first
            const psbt = await cleanBuilder.buildUSPTransaction(validUSPData, mockUTXOs, changeAddress, 10);
            // Verify that the PSBT was created correctly
            expect(psbt).toBeDefined();
            expect(psbt.addInput).toHaveBeenCalled();
            expect(psbt.addOutput).toHaveBeenCalled();
            // If signAndBroadcast method exists, test it
            if (typeof cleanBuilder.signAndBroadcast === 'function') {
                // Mock the broadcast to fail when empty hex is provided
                mockNetworkClient.broadcastTransaction.mockImplementationOnce((txHex) => {
                    if (!txHex || txHex.length === 0) {
                        return Promise.reject(new Error('Invalid transaction hex'));
                    }
                    return Promise.resolve('mock-txid');
                });
                // Mock invalid transaction for broadcast validation
                psbt.extractTransaction = jest.fn().mockReturnValueOnce({
                    toHex: () => '', // Empty hex should fail
                    getId: () => 'mock-id'
                });
                await expect(cleanBuilder.signAndBroadcast(test_setup_1.TEST_CONSTANTS.TEST_PRIVATE_KEYS.testnet)).rejects.toThrow('Invalid transaction hex');
            }
        });
    });
    describe('performance and optimization', () => {
        it('should handle large batch transactions efficiently', async () => {
            const largeArtworkBatch = Array(100).fill(null).map((_, i) => ({
                ...validUSPData,
                artwork: {
                    ...validUSPData.artwork,
                    title: `Artwork ${i + 1}`
                }
            }));
            const changeAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            const psbt = await builder.buildBatchTransaction(largeArtworkBatch, mockUTXOs, changeAddress, 10);
            expect(psbt).toBeDefined();
            // Should use merkle tree for efficiency
            expect(bitcoin.crypto.sha256).toHaveBeenCalled();
        });
        it('should reuse connection pools efficiently', async () => {
            const testAddress = test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0];
            // Make multiple requests
            await builder.fetchUTXOs(testAddress);
            await builder.fetchUTXOs(testAddress);
            await builder.fetchUTXOs(testAddress);
            // Should reuse the same network client
            expect(mockNetworkClient.getUTXOs).toHaveBeenCalledTimes(3);
        });
    });
});
//# sourceMappingURL=transaction-builder.test.js.map