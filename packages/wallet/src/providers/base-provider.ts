/**
 * Base Wallet Provider
 * Abstract base class for Bitcoin wallet providers
 */

import { EventEmitter } from 'events';
import * as bitcoin from 'bitcoinjs-lib';
import {
  WalletProvider,
  WalletConnection,
  WalletCapabilities,
  WalletType,
  ConnectionState,
  SignTransactionRequest,
  SignMessageRequest,
  WalletError,
  WalletEvents,
  UTXO
} from '../types';

export abstract class BaseWalletProvider extends EventEmitter implements WalletProvider {
  protected connection: WalletConnection | null = null;
  protected connectionState: ConnectionState = ConnectionState.DISCONNECTED;
  
  abstract readonly name: string;
  abstract readonly type: WalletType;
  abstract readonly capabilities: WalletCapabilities;

  constructor() {
    super();
  }

  /**
   * Check if wallet is available in current environment
   */
  abstract isAvailable(): boolean;

  /**
   * Connect to the wallet
   */
  async connect(): Promise<WalletConnection> {
    try {
      this.setConnectionState(ConnectionState.CONNECTING);
      
      if (!this.isAvailable()) {
        throw new Error(`${this.name} wallet is not available`);
      }

      const connection = await this.performConnection();
      this.connection = connection;
      this.setConnectionState(ConnectionState.CONNECTED);
      
      this.emit('connection-changed', ConnectionState.CONNECTED, connection);
      
      return connection;
    } catch (error) {
      this.setConnectionState(ConnectionState.ERROR);
      const walletError = this.createWalletError('CONNECTION_FAILED', error);
      this.emit('error', walletError);
      // Throw the original error to maintain compatibility with tests
      throw error;
    }
  }

  /**
   * Disconnect from the wallet
   */
  async disconnect(): Promise<void> {
    try {
      await this.performDisconnection();
      this.connection = null;
      this.setConnectionState(ConnectionState.DISCONNECTED);
      this.emit('connection-changed', ConnectionState.DISCONNECTED);
    } catch (error) {
      const walletError = this.createWalletError('DISCONNECTION_FAILED', error);
      this.emit('error', walletError);
      // Throw the original error to maintain compatibility with tests
      throw error;
    }
  }

  /**
   * Check if wallet is currently connected
   */
  isConnected(): boolean {
    return this.connectionState === ConnectionState.CONNECTED && this.connection !== null;
  }

  /**
   * Get current connection info
   */
  getConnection(): WalletConnection | null {
    return this.connection;
  }

  /**
   * Get current wallet address
   */
  async getAddress(): Promise<string> {
    this.ensureConnected();
    return this.connection!.address;
  }

  /**
   * Get wallet public key
   */
  abstract getPublicKey(): Promise<string>;

  /**
   * Get wallet balance
   */
  abstract getBalance(): Promise<number>;

  /**
   * Get UTXOs for the wallet address
   */
  abstract getUTXOs(): Promise<UTXO[]>;

  /**
   * Sign a Bitcoin transaction
   */
  abstract signTransaction(request: SignTransactionRequest): Promise<bitcoin.Psbt>;

  /**
   * Sign a message
   */
  abstract signMessage(request: SignMessageRequest): Promise<string>;

  /**
   * Switch network (mainnet/testnet)
   */
  abstract switchNetwork(network: 'mainnet' | 'testnet'): Promise<void>;

  /**
   * Wallet-specific connection implementation
   */
  protected abstract performConnection(): Promise<WalletConnection>;

  /**
   * Wallet-specific disconnection implementation
   */
  protected abstract performDisconnection(): Promise<void>;

  /**
   * Set connection state and emit events if changed
   */
  protected setConnectionState(state: ConnectionState): void {
    if (this.connectionState !== state) {
      const previousState = this.connectionState;
      this.connectionState = state;
      
      // Emit state change if listeners are present
      if (this.listenerCount('connection-changed') > 0) {
        this.emit('connection-changed', state, this.connection || undefined);
      }
    }
  }

  /**
   * Ensure wallet is connected before operations
   */
  protected ensureConnected(): void {
    if (!this.isConnected()) {
      throw new Error(`${this.name} wallet is not connected`);
    }
  }

  /**
   * Create standardized wallet error
   */
  protected createWalletError(code: string, error: any): WalletError {
    // Prevent nested "Unhandled error:" messages
    let message = error?.message || error?.toString() || 'Unknown wallet error';
    
    // Strip nested "Unhandled error:" prefixes
    while (message.startsWith('Unhandled error: ')) {
      message = message.substring('Unhandled error: '.length);
    }
    
    return {
      code,
      message,
      details: error
    };
  }

  /**
   * Validate network parameter
   */
  protected validateNetwork(network: string): 'mainnet' | 'testnet' {
    if (network !== 'mainnet' && network !== 'testnet') {
      throw new Error(`Invalid network: ${network}. Must be 'mainnet' or 'testnet'`);
    }
    return network;
  }

  /**
   * Validate Bitcoin address format
   */
  protected validateAddress(address: string, network: 'mainnet' | 'testnet'): boolean {
    try {
      const bitcoinNetwork = network === 'mainnet' 
        ? bitcoin.networks.bitcoin 
        : bitcoin.networks.testnet;
      
      bitcoin.address.toOutputScript(address, bitcoinNetwork);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Convert PSBT to hex string
   */
  protected psbtToHex(psbt: bitcoin.Psbt): string {
    return psbt.toHex();
  }

  /**
   * Convert hex string to PSBT
   */
  protected hexToPsbt(hex: string): bitcoin.Psbt {
    return bitcoin.Psbt.fromHex(hex);
  }

  /**
   * Handle wallet events (account/network changes)
   */
  protected handleAccountChange(newAddress: string): void {
    if (this.connection && this.connection.address !== newAddress) {
      this.connection.address = newAddress;
      this.emit('account-changed', newAddress);
    }
  }

  /**
   * Handle network change events
   */
  protected handleNetworkChange(newNetwork: 'mainnet' | 'testnet'): void {
    if (this.connection && this.connection.network !== newNetwork) {
      this.connection.network = newNetwork;
      this.emit('network-changed', newNetwork);
    }
  }

  /**
   * Generic method to handle wallet provider errors
   */
  protected handleProviderError(error: any, operation: string): never {
    let code = 'UNKNOWN_ERROR';
    let message = `${operation} failed`;

    // Map common wallet errors
    if (error?.code === 4001 || error?.message?.includes('rejected')) {
      code = 'USER_REJECTED';
      message = 'User rejected the request';
    } else if (error?.message?.includes('locked')) {
      code = 'WALLET_LOCKED';
      message = 'Wallet is locked';
    } else if (error?.message?.includes('network')) {
      code = 'NETWORK_ERROR';
      message = 'Network connection error';
    } else if (error?.message?.includes('insufficient')) {
      code = 'INSUFFICIENT_FUNDS';
      message = 'Insufficient funds';
    }

    const walletError = this.createWalletError(code, { ...error, message });
    this.emit('error', walletError);
    throw walletError;
  }

  /**
   * Cleanup resources and event listeners
   */
  destroy(): void {
    this.removeAllListeners();
    this.connection = null;
    this.connectionState = ConnectionState.DISCONNECTED;
  }

  // EventEmitter type-safe wrapper methods
  on<K extends keyof WalletEvents>(event: K, listener: WalletEvents[K]): this {
    super.on(event, listener as any);
    return this;
  }

  off<K extends keyof WalletEvents>(event: K, listener: WalletEvents[K]): this {
    super.off(event, listener as any);
    return this;
  }

  emit<K extends keyof WalletEvents>(event: K, ...args: Parameters<WalletEvents[K]>): boolean {
    return super.emit(event, ...args);
  }
}