"use strict";
/**
 * Base Wallet Provider Tests
 * Comprehensive tests for the abstract base provider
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
const events_1 = require("events");
const base_provider_1 = require("./base-provider");
const types_1 = require("../types");
const bitcoin = __importStar(require("bitcoinjs-lib"));
// Create a concrete implementation for testing
class TestWalletProvider extends base_provider_1.BaseWalletProvider {
    constructor() {
        super(...arguments);
        this.name = 'TestWallet';
        this.type = types_1.WalletType.XVERSE;
        this.capabilities = {
            canSignMessage: true,
            canSignTransaction: true,
            canGetBalance: true,
            canGetUTXOs: true,
            supportsTestnet: true,
            supportsMainnet: true
        };
        this.mockAvailable = true;
        this.mockConnection = null;
        this.shouldFailConnection = false;
        this.shouldFailDisconnection = false;
    }
    setMockAvailable(available) {
        this.mockAvailable = available;
    }
    setShouldFailConnection(shouldFail) {
        this.shouldFailConnection = shouldFail;
    }
    setShouldFailDisconnection(shouldFail) {
        this.shouldFailDisconnection = shouldFail;
    }
    setMockConnection(connection) {
        this.mockConnection = connection;
    }
    isAvailable() {
        return this.mockAvailable;
    }
    async performConnection() {
        if (this.shouldFailConnection) {
            throw new Error('Connection failed');
        }
        return this.mockConnection || {
            address: 'bc1qtest123',
            network: 'mainnet',
            connected: true,
            walletName: 'TestWallet'
        };
    }
    async performDisconnection() {
        if (this.shouldFailDisconnection) {
            throw new Error('Disconnection failed');
        }
    }
    async getBalance() {
        this.ensureConnected();
        return 100000;
    }
    async getUTXOs() {
        this.ensureConnected();
        return [{
                txid: 'test-txid',
                vout: 0,
                value: 100000,
                scriptPubKey: 'test-script'
            }];
    }
    async signTransaction(request) {
        this.ensureConnected();
        return bitcoin.Psbt.fromHex('70736274ff01000a0100000000000000000000');
    }
    async signMessage(request) {
        this.ensureConnected();
        return 'signed-message';
    }
    async signPSBT(psbtHex, options) {
        this.ensureConnected();
        return 'signed-psbt';
    }
    async switchNetwork(network) {
        this.ensureConnected();
        if (this.connection && (network === 'mainnet' || network === 'testnet')) {
            this.connection.network = network;
        }
    }
    validateTransaction(psbt) {
        if (!psbt) {
            throw new Error('Invalid PSBT');
        }
    }
    async checkNetworkCompatibility(network) {
        if (network !== 'mainnet' && network !== 'testnet') {
            throw new Error('Unsupported network');
        }
    }
    // Add missing abstract method
    async getPublicKey() {
        this.ensureConnected();
        return 'test-public-key';
    }
    // Expose protected methods for testing
    testEnsureConnected() {
        this.ensureConnected();
    }
    testSetConnectionState(state) {
        this.setConnectionState(state);
    }
    testCreateWalletError(code, error) {
        return this.createWalletError(code, error);
    }
}
describe('BaseWalletProvider', () => {
    let provider;
    beforeEach(() => {
        provider = new TestWalletProvider();
    });
    afterEach(() => {
        provider.removeAllListeners();
    });
    describe('Connection Management', () => {
        test('should connect successfully when wallet is available', async () => {
            const connectionPromise = provider.connect();
            // Verify state transitions
            await expect(connectionPromise).resolves.toEqual({
                address: 'bc1qtest123',
                network: 'mainnet',
                connected: true,
                walletName: 'TestWallet'
            });
            expect(provider.isConnected()).toBe(true);
            expect(provider.getConnection()).not.toBeNull();
        });
        test('should emit connection events', async () => {
            const connectionChangedSpy = jest.fn();
            provider.on('connection-changed', connectionChangedSpy);
            await provider.connect();
            expect(connectionChangedSpy).toHaveBeenCalledWith(types_1.ConnectionState.CONNECTED, expect.objectContaining({
                address: 'bc1qtest123',
                connected: true
            }));
        });
        test('should handle connection failure when wallet not available', async () => {
            provider.setMockAvailable(false);
            const errorSpy = jest.fn();
            provider.on('error', errorSpy);
            await expect(provider.connect()).rejects.toThrow('TestWallet wallet is not available');
            expect(errorSpy).toHaveBeenCalledWith(expect.objectContaining({
                code: 'CONNECTION_FAILED'
            }));
        });
        test('should handle connection failure with error', async () => {
            provider.setShouldFailConnection(true);
            const errorSpy = jest.fn();
            provider.on('error', errorSpy);
            await expect(provider.connect()).rejects.toThrow();
            expect(errorSpy).toHaveBeenCalled();
        });
        test('should disconnect successfully', async () => {
            await provider.connect();
            const connectionChangedSpy = jest.fn();
            provider.on('connection-changed', connectionChangedSpy);
            await provider.disconnect();
            expect(provider.isConnected()).toBe(false);
            expect(provider.getConnection()).toBeNull();
            expect(connectionChangedSpy).toHaveBeenCalledWith(types_1.ConnectionState.DISCONNECTED);
        });
        test('should handle disconnection failure', async () => {
            await provider.connect();
            provider.setShouldFailDisconnection(true);
            const errorSpy = jest.fn();
            provider.on('error', errorSpy);
            await expect(provider.disconnect()).rejects.toThrow('Disconnection failed');
            expect(errorSpy).toHaveBeenCalledWith(expect.objectContaining({
                code: 'DISCONNECTION_FAILED'
            }));
        });
    });
    describe('State Management', () => {
        test('should track connection state correctly', async () => {
            expect(provider.isConnected()).toBe(false);
            await provider.connect();
            expect(provider.isConnected()).toBe(true);
            await provider.disconnect();
            expect(provider.isConnected()).toBe(false);
        });
        test('should handle connection state transitions', () => {
            provider.testSetConnectionState(types_1.ConnectionState.CONNECTING);
            expect(provider.isConnected()).toBe(false);
            provider.testSetConnectionState(types_1.ConnectionState.CONNECTED);
            // Note: isConnected also checks if connection is not null
            expect(provider.isConnected()).toBe(false);
            provider.testSetConnectionState(types_1.ConnectionState.ERROR);
            expect(provider.isConnected()).toBe(false);
        });
    });
    describe('Wallet Operations', () => {
        beforeEach(async () => {
            await provider.connect();
        });
        test('should get address when connected', async () => {
            const address = await provider.getAddress();
            expect(address).toBe('bc1qtest123');
        });
        test('should get balance when connected', async () => {
            const balance = await provider.getBalance();
            expect(balance).toBe(100000);
        });
        test('should get UTXOs when connected', async () => {
            const utxos = await provider.getUTXOs();
            expect(utxos).toHaveLength(1);
            expect(utxos[0]).toEqual({
                txid: 'test-txid',
                vout: 0,
                value: 100000,
                scriptPubKey: 'test-script'
            });
        });
        test('should sign transaction when connected', async () => {
            const mockPsbt = bitcoin.Psbt.fromHex('70736274ff01000a0100000000000000000000');
            const request = {
                psbt: mockPsbt,
                inputsToSign: [{ index: 0 }]
            };
            const signedTx = await provider.signTransaction(request);
            expect(signedTx).toBeInstanceOf(bitcoin.Psbt);
        });
        test('should sign message when connected', async () => {
            const request = {
                message: 'test message',
                address: 'bc1qtest123'
            };
            const signature = await provider.signMessage(request);
            expect(signature).toBe('signed-message');
        });
        test('should sign PSBT when connected', async () => {
            const signedPsbt = await provider.signPSBT('test-psbt');
            expect(signedPsbt).toBe('signed-psbt');
        });
        test('should switch network when connected', async () => {
            await provider.switchNetwork('testnet');
            const connection = provider.getConnection();
            expect(connection?.network).toBe('testnet');
        });
    });
    describe('Error Handling', () => {
        test('should throw error when operations called without connection', async () => {
            await expect(provider.getAddress()).rejects.toThrow('TestWallet wallet is not connected');
            await expect(provider.getBalance()).rejects.toThrow('TestWallet wallet is not connected');
            await expect(provider.getUTXOs()).rejects.toThrow('TestWallet wallet is not connected');
        });
        test('should create wallet errors correctly', () => {
            const error = provider.testCreateWalletError('TEST_ERROR', new Error('Test error'));
            expect(error.code).toBe('TEST_ERROR');
            expect(error.message).toContain('Test error');
        });
        test('should ensure connected before operations', () => {
            expect(() => provider.testEnsureConnected()).toThrow('TestWallet wallet is not connected');
        });
    });
    describe('Event Emitter', () => {
        test('should inherit EventEmitter functionality', () => {
            expect(provider).toBeInstanceOf(events_1.EventEmitter);
            const listener = jest.fn();
            provider.on('error', listener);
            provider.emit('error', { code: 'TEST', message: 'test' });
            expect(listener).toHaveBeenCalledWith({ code: 'TEST', message: 'test' });
        });
        test('should handle multiple listeners', () => {
            const listener1 = jest.fn();
            const listener2 = jest.fn();
            provider.on('error', listener1);
            provider.on('error', listener2);
            provider.emit('error', { code: 'TEST', message: 'test' });
            expect(listener1).toHaveBeenCalledWith({ code: 'TEST', message: 'test' });
            expect(listener2).toHaveBeenCalledWith({ code: 'TEST', message: 'test' });
        });
        test('should remove listeners', () => {
            const listener = jest.fn();
            const dummyListener = jest.fn(); // Keep at least one listener to prevent unhandled error
            provider.on('error', listener);
            provider.on('error', dummyListener);
            provider.removeListener('error', listener);
            provider.emit('error', { code: 'TEST', message: 'test' });
            expect(listener).not.toHaveBeenCalled();
            expect(dummyListener).toHaveBeenCalledWith({ code: 'TEST', message: 'test' });
        });
    });
    describe('Capabilities', () => {
        test('should expose wallet capabilities', () => {
            expect(provider.capabilities).toEqual({
                canSignMessage: true,
                canSignTransaction: true,
                canGetBalance: true,
                canGetUTXOs: true,
                supportsTestnet: true,
                supportsMainnet: true
            });
        });
        test('should have required properties', () => {
            expect(provider.name).toBe('TestWallet');
            expect(provider.type).toBe(types_1.WalletType.XVERSE);
        });
    });
});
//# sourceMappingURL=base-provider.test.js.map