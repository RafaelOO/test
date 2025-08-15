"use strict";
/**
 * Xverse Wallet Provider Tests
 * Comprehensive tests for Xverse wallet integration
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
const xverse_provider_1 = require("./xverse-provider");
const types_1 = require("../types");
const bitcoin = __importStar(require("bitcoinjs-lib"));
// Mock window.BitcoinProvider
const mockBitcoinProvider = {
    request: jest.fn(),
    on: jest.fn(),
    removeListener: jest.fn(),
    connect: jest.fn(),
    disconnect: jest.fn(),
    getAccounts: jest.fn(),
    getNetwork: jest.fn(),
    signPsbt: jest.fn(),
    signMessage: jest.fn(),
    sendBtcTransaction: jest.fn()
};
// Helper to setup window mock
const setupWindowMock = (provider = mockBitcoinProvider) => {
    Object.defineProperty(global.window, 'XverseProviders', {
        value: { BitcoinProvider: provider },
        writable: true,
        configurable: true
    });
};
const clearWindowMock = () => {
    Object.defineProperty(global.window, 'XverseProviders', {
        value: undefined,
        writable: true,
        configurable: true
    });
};
describe('XverseProvider', () => {
    let provider;
    beforeEach(() => {
        jest.clearAllMocks();
        clearWindowMock();
        provider = new xverse_provider_1.XverseProvider();
    });
    afterEach(() => {
        provider.removeAllListeners();
        clearWindowMock();
    });
    describe('Initialization', () => {
        test('should have correct name and type', () => {
            expect(provider.name).toBe('Xverse');
            expect(provider.type).toBe(types_1.WalletType.XVERSE);
        });
        test('should have correct capabilities', () => {
            expect(provider.capabilities).toEqual({
                canSignTransaction: true,
                canSignMessage: true,
                canGetBalance: true,
                canGetUTXOs: true,
                supportsTestnet: true,
                supportsMainnet: true
            });
        });
    });
    describe('Availability Check', () => {
        test('should detect when wallet is not available', () => {
            expect(provider.isAvailable()).toBe(false);
        });
        test('should detect when wallet is available', () => {
            setupWindowMock();
            expect(provider.isAvailable()).toBe(true);
        });
        test('should handle partial window object', () => {
            global.window = {};
            expect(provider.isAvailable()).toBe(false);
        });
    });
    describe('Connection', () => {
        beforeEach(() => {
            setupWindowMock();
        });
        test('should connect successfully', async () => {
            // Mock getAccounts - returns array of addresses
            mockBitcoinProvider.request.mockResolvedValueOnce(['bc1qtest123']);
            // Mock getNetwork - returns network string
            mockBitcoinProvider.request.mockResolvedValueOnce('Mainnet');
            const connection = await provider.connect();
            expect(connection).toEqual({
                address: 'bc1qtest123',
                network: 'mainnet',
                connected: true,
                walletName: 'Xverse'
            });
            expect(provider.isConnected()).toBe(true);
        });
        test('should handle connection with ordinals address', async () => {
            // Mock getAccounts - returns array of addresses
            mockBitcoinProvider.request.mockResolvedValueOnce(['bc1qordinals', 'bc1qpayment']);
            // Mock getNetwork - returns network string
            mockBitcoinProvider.request.mockResolvedValueOnce('Testnet');
            const connection = await provider.connect();
            // First address in the array is used
            expect(connection.address).toBe('bc1qordinals');
            expect(connection.network).toBe('testnet');
        });
        test('should handle connection failure', async () => {
            mockBitcoinProvider.request.mockRejectedValueOnce(new Error('User rejected'));
            await expect(provider.connect()).rejects.toThrow();
            expect(provider.isConnected()).toBe(false);
        });
        test('should handle missing addresses', async () => {
            // Mock empty getAccounts response
            mockBitcoinProvider.request.mockResolvedValueOnce([]);
            // Add error listener to prevent unhandled error
            const errorHandler = jest.fn();
            provider.on('error', errorHandler);
            try {
                await provider.connect();
                fail('Should have thrown an error');
            }
            catch (error) {
                expect(error.message).toContain('Connection failed');
            }
            // Verify error was emitted
            expect(errorHandler).toHaveBeenCalled();
            // Cleanup
            provider.removeListener('error', errorHandler);
        });
        test('should emit connection events', async () => {
            const connectionChangedSpy = jest.fn();
            provider.on('connection-changed', connectionChangedSpy);
            // Mock getAccounts response
            mockBitcoinProvider.request.mockResolvedValueOnce(['bc1qtest']);
            // Mock getNetwork response  
            mockBitcoinProvider.request.mockResolvedValueOnce('Mainnet');
            await provider.connect();
            expect(connectionChangedSpy).toHaveBeenCalledWith(types_1.ConnectionState.CONNECTED, expect.objectContaining({
                address: 'bc1qtest',
                connected: true
            }));
        });
    });
    describe('Disconnection', () => {
        beforeEach(async () => {
            setupWindowMock();
            // Mock getAccounts response
            mockBitcoinProvider.request.mockResolvedValueOnce(['bc1qtest']);
            // Mock getNetwork response  
            mockBitcoinProvider.request.mockResolvedValueOnce('Mainnet');
            await provider.connect();
        });
        test('should disconnect successfully', async () => {
            await provider.disconnect();
            expect(provider.isConnected()).toBe(false);
            expect(provider.getConnection()).toBeNull();
        });
        test('should emit disconnection event', async () => {
            const connectionChangedSpy = jest.fn();
            provider.on('connection-changed', connectionChangedSpy);
            await provider.disconnect();
            expect(connectionChangedSpy).toHaveBeenCalledWith(types_1.ConnectionState.DISCONNECTED);
        });
    });
    describe('Transaction Operations', () => {
        beforeEach(async () => {
            setupWindowMock();
            // Mock getAccounts response
            mockBitcoinProvider.request.mockResolvedValueOnce(['bc1qtest']);
            // Mock getNetwork response  
            mockBitcoinProvider.request.mockResolvedValueOnce('Mainnet');
            await provider.connect();
        });
        test('should sign transaction', async () => {
            // Mock signPsbt response with psbtHex
            mockBitcoinProvider.request.mockResolvedValueOnce({
                psbtHex: '70736274ff01000a0100000000000000000000'
            });
            const mockPsbt = bitcoin.Psbt.fromHex('70736274ff01000a0100000000000000000000');
            const request = {
                psbt: mockPsbt,
                inputsToSign: [{ index: 0 }]
            };
            const result = await provider.signTransaction(request);
            // Result should be a bitcoin.Psbt object
            expect(result).toBeInstanceOf(bitcoin.Psbt);
            expect(mockBitcoinProvider.request).toHaveBeenCalledWith({
                method: 'signPsbt',
                params: [expect.objectContaining({
                        psbtHex: expect.any(String),
                        broadcast: false,
                        inputsToSign: [{ index: 0 }]
                    })]
            });
        });
        test('should sign and broadcast transaction', async () => {
            // Mock broadcast transaction response
            mockBitcoinProvider.request.mockResolvedValueOnce({
                psbtHex: '70736274ff01000a0100000000000000000000'
            });
            const mockPsbt = bitcoin.Psbt.fromHex('70736274ff01000a0100000000000000000000');
            const request = {
                psbt: mockPsbt,
                inputsToSign: [{ index: 0 }]
            };
            const result = await provider.signTransaction(request);
            // Result should be a bitcoin.Psbt
            expect(result).toBeInstanceOf(bitcoin.Psbt);
        });
        // Note: signPSBT is not a direct method on XverseProvider
        // It's handled through signTransaction with PSBT
        test('should sign message', async () => {
            // Mock signMessage response
            mockBitcoinProvider.request.mockResolvedValueOnce({
                signature: 'message-signature'
            });
            const request = {
                message: 'Hello Bitcoin',
                address: 'bc1qtest'
            };
            const result = await provider.signMessage(request);
            expect(result).toBe('message-signature');
            expect(mockBitcoinProvider.request).toHaveBeenCalledWith({
                method: 'signMessage',
                params: [{
                        message: 'Hello Bitcoin',
                        address: 'bc1qtest'
                    }]
            });
        });
        test('should handle transaction signing error', async () => {
            mockBitcoinProvider.request.mockRejectedValueOnce(new Error('User cancelled'));
            const mockPsbt = bitcoin.Psbt.fromHex('70736274ff01000a0100000000000000000000');
            const request = {
                psbt: mockPsbt,
                inputsToSign: [{ index: 0 }]
            };
            // Add error listener to prevent unhandled error
            const errorHandler = jest.fn();
            provider.on('error', errorHandler);
            try {
                await provider.signTransaction(request);
                fail('Should have thrown an error');
            }
            catch (error) {
                expect(error.message).toContain('Sign transaction failed');
            }
            // Verify error was emitted
            expect(errorHandler).toHaveBeenCalled();
            // Cleanup
            provider.removeListener('error', errorHandler);
        });
    });
    describe('Network Operations', () => {
        beforeEach(async () => {
            setupWindowMock();
            // Mock getAccounts response
            mockBitcoinProvider.request.mockResolvedValueOnce(['bc1qtest']);
            // Mock getNetwork response  
            mockBitcoinProvider.request.mockResolvedValueOnce('Mainnet');
            await provider.connect();
        });
        test('should switch network', async () => {
            // Mock getNetwork response
            mockBitcoinProvider.request.mockResolvedValueOnce('Testnet');
            await provider.switchNetwork('testnet');
            const connection = provider.getConnection();
            expect(connection?.network).toBe('testnet');
        });
        test('should handle network switch error', async () => {
            mockBitcoinProvider.request.mockRejectedValueOnce(new Error('Network switch failed'));
            // Add error listener to prevent unhandled error
            const errorHandler = jest.fn();
            provider.on('error', errorHandler);
            try {
                await provider.switchNetwork('testnet');
                fail('Should have thrown an error');
            }
            catch (error) {
                expect(error.message).toContain('Switch network failed');
            }
            // Verify error was emitted
            expect(errorHandler).toHaveBeenCalled();
            // Cleanup
            provider.removeListener('error', errorHandler);
        });
    });
    describe('Balance and UTXO Operations', () => {
        beforeEach(async () => {
            setupWindowMock();
            // Mock getAccounts response
            mockBitcoinProvider.request.mockResolvedValueOnce(['bc1qtest']);
            // Mock getNetwork response  
            mockBitcoinProvider.request.mockResolvedValueOnce('Mainnet');
            await provider.connect();
        });
        test('should throw error for getBalance (not supported)', async () => {
            // Mock getBalance to throw error
            mockBitcoinProvider.request.mockRejectedValueOnce(new Error('Method not supported'));
            // Add error listener to prevent unhandled error
            const errorHandler = jest.fn();
            provider.on('error', errorHandler);
            try {
                await provider.getBalance();
                fail('Should have thrown an error');
            }
            catch (error) {
                expect(error.message).toContain('Get balance failed');
            }
            // Verify error was emitted
            expect(errorHandler).toHaveBeenCalled();
            // Cleanup
            provider.removeListener('error', errorHandler);
        });
        test('should return empty array for getUTXOs when not supported', async () => {
            // Mock getUtxos to return empty array or undefined
            mockBitcoinProvider.request.mockResolvedValueOnce(undefined);
            const result = await provider.getUTXOs();
            expect(result).toEqual([]);
        });
    });
    describe('Error Handling', () => {
        test('should handle operations without connection', async () => {
            await expect(provider.getAddress()).rejects.toThrow('Xverse wallet is not connected');
            const mockPsbt = bitcoin.Psbt.fromHex('70736274ff01000a0100000000000000000000');
            await expect(provider.signTransaction({ psbt: mockPsbt, inputsToSign: [{ index: 0 }] }))
                .rejects.toThrow('Xverse wallet is not connected');
            await expect(provider.signMessage({ message: 'test', address: 'test' }))
                .rejects.toThrow('Xverse wallet is not connected');
        });
        test('should handle wallet not available', async () => {
            await expect(provider.connect()).rejects.toThrow('Xverse wallet is not available');
        });
        test('should emit error events', async () => {
            setupWindowMock();
            const errorSpy = jest.fn();
            provider.on('error', errorSpy);
            mockBitcoinProvider.request.mockRejectedValueOnce(new Error('Test error'));
            try {
                await provider.connect();
                fail('Should have thrown an error');
            }
            catch (error) {
                expect(error.message).toContain('Connection failed');
            }
            expect(errorSpy).toHaveBeenCalledWith(expect.objectContaining({
                code: 'UNKNOWN_ERROR',
                message: 'Connection failed'
            }));
        });
    });
    describe('Event Listeners', () => {
        beforeEach(() => {
            setupWindowMock();
        });
        test('should setup event listeners on connection', async () => {
            // Mock getAccounts response
            mockBitcoinProvider.request.mockResolvedValueOnce(['bc1qtest']);
            // Mock getNetwork response  
            mockBitcoinProvider.request.mockResolvedValueOnce('Mainnet');
            await provider.connect();
            expect(mockBitcoinProvider.on).toHaveBeenCalledWith('accountsChanged', expect.any(Function));
            expect(mockBitcoinProvider.on).toHaveBeenCalledWith('networkChanged', expect.any(Function));
        });
        test('should cleanup event listeners on disconnect', async () => {
            // Mock getAccounts response
            mockBitcoinProvider.request.mockResolvedValueOnce(['bc1qtest']);
            // Mock getNetwork response  
            mockBitcoinProvider.request.mockResolvedValueOnce('Mainnet');
            await provider.connect();
            await provider.disconnect();
            expect(mockBitcoinProvider.removeListener).toHaveBeenCalled();
        });
    });
});
//# sourceMappingURL=xverse-provider.test.js.map