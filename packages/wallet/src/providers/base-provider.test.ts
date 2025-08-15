/**
 * Base Wallet Provider Tests
 * Comprehensive tests for the abstract base provider
 */

import { EventEmitter } from 'events';
import { BaseWalletProvider } from './base-provider';
import { 
  WalletType, 
  WalletCapabilities, 
  ConnectionState,
  WalletConnection,
  SignTransactionRequest,
  SignMessageRequest,
  UTXO
} from '../types';
import * as bitcoin from 'bitcoinjs-lib';

// Create a concrete implementation for testing
class TestWalletProvider extends BaseWalletProvider {
  readonly name = 'TestWallet';
  readonly type = WalletType.XVERSE;
  readonly capabilities: WalletCapabilities = {
    canSignMessage: true,
    canSignTransaction: true,
    canGetBalance: true,
    canGetUTXOs: true,
    supportsTestnet: true,
    supportsMainnet: true
  };

  private mockAvailable = true;
  private mockConnection: WalletConnection | null = null;
  private shouldFailConnection = false;
  private shouldFailDisconnection = false;

  setMockAvailable(available: boolean) {
    this.mockAvailable = available;
  }

  setShouldFailConnection(shouldFail: boolean) {
    this.shouldFailConnection = shouldFail;
  }

  setShouldFailDisconnection(shouldFail: boolean) {
    this.shouldFailDisconnection = shouldFail;
  }

  setMockConnection(connection: WalletConnection) {
    this.mockConnection = connection;
  }

  isAvailable(): boolean {
    return this.mockAvailable;
  }

  protected async performConnection(): Promise<WalletConnection> {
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

  protected async performDisconnection(): Promise<void> {
    if (this.shouldFailDisconnection) {
      throw new Error('Disconnection failed');
    }
  }

  async getBalance(): Promise<number> {
    this.ensureConnected();
    return 100000;
  }

  async getUTXOs(): Promise<UTXO[]> {
    this.ensureConnected();
    return [{
      txid: 'test-txid',
      vout: 0,
      value: 100000,
      scriptPubKey: 'test-script'
    }];
  }

  async signTransaction(request: SignTransactionRequest): Promise<bitcoin.Psbt> {
    this.ensureConnected();
    return bitcoin.Psbt.fromHex('70736274ff01000a0100000000000000000000');
  }

  async signMessage(request: SignMessageRequest): Promise<string> {
    this.ensureConnected();
    return 'signed-message';
  }

  async signPSBT(psbtHex: string, options?: any): Promise<string> {
    this.ensureConnected();
    return 'signed-psbt';
  }

  async switchNetwork(network: 'mainnet' | 'testnet' | 'regtest'): Promise<void> {
    this.ensureConnected();
    if (this.connection && (network === 'mainnet' || network === 'testnet')) {
      this.connection.network = network;
    }
  }

  protected validateTransaction(psbt: string): void {
    if (!psbt) {
      throw new Error('Invalid PSBT');
    }
  }

  protected async checkNetworkCompatibility(network: string): Promise<void> {
    if (network !== 'mainnet' && network !== 'testnet') {
      throw new Error('Unsupported network');
    }
  }

  // Add missing abstract method
  async getPublicKey(): Promise<string> {
    this.ensureConnected();
    return 'test-public-key';
  }

  // Expose protected methods for testing
  public testEnsureConnected() {
    this.ensureConnected();
  }

  public testSetConnectionState(state: ConnectionState) {
    this.setConnectionState(state);
  }

  public testCreateWalletError(code: string, error: any) {
    return this.createWalletError(code, error);
  }
}

describe('BaseWalletProvider', () => {
  let provider: TestWalletProvider;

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

      expect(connectionChangedSpy).toHaveBeenCalledWith(
        ConnectionState.CONNECTED,
        expect.objectContaining({
          address: 'bc1qtest123',
          connected: true
        })
      );
    });

    test('should handle connection failure when wallet not available', async () => {
      provider.setMockAvailable(false);
      
      const errorSpy = jest.fn();
      provider.on('error', errorSpy);

      await expect(provider.connect()).rejects.toThrow('TestWallet wallet is not available');
      expect(errorSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'CONNECTION_FAILED'
        })
      );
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
      expect(connectionChangedSpy).toHaveBeenCalledWith(ConnectionState.DISCONNECTED);
    });

    test('should handle disconnection failure', async () => {
      await provider.connect();
      provider.setShouldFailDisconnection(true);
      
      const errorSpy = jest.fn();
      provider.on('error', errorSpy);

      await expect(provider.disconnect()).rejects.toThrow('Disconnection failed');
      expect(errorSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'DISCONNECTION_FAILED'
        })
      );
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
      provider.testSetConnectionState(ConnectionState.CONNECTING);
      expect(provider.isConnected()).toBe(false);
      
      provider.testSetConnectionState(ConnectionState.CONNECTED);
      // Note: isConnected also checks if connection is not null
      expect(provider.isConnected()).toBe(false);
      
      provider.testSetConnectionState(ConnectionState.ERROR);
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
      const request: SignTransactionRequest = {
        psbt: mockPsbt,
        inputsToSign: [{ index: 0 }]
      };
      
      const signedTx = await provider.signTransaction(request);
      expect(signedTx).toBeInstanceOf(bitcoin.Psbt);
    });

    test('should sign message when connected', async () => {
      const request: SignMessageRequest = {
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
      expect(provider).toBeInstanceOf(EventEmitter);
      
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
      expect(provider.type).toBe(WalletType.XVERSE);
    });
  });
});