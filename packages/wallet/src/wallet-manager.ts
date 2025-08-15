/**
 * Universal Stamps Protocol - Wallet Manager
 * Central manager for Bitcoin wallet integrations
 */

import { EventEmitter } from 'events';
import * as bitcoin from 'bitcoinjs-lib';
import {
  WalletProvider,
  WalletConnection,
  WalletType,
  ConnectionState,
  WalletManagerConfig,
  WalletCapabilities,
  SignTransactionRequest,
  SignMessageRequest,
  WalletError,
  UTXO,
  TransactionPreview
} from './types';

// Import providers
import { XverseProvider } from './providers/xverse-provider';
import { LeatherProvider } from './providers/leather-provider';
import { UnisatProvider } from './providers/unisat-provider';

export interface WalletManagerEvents {
  'wallet-connected': (connection: WalletConnection) => void;
  'wallet-disconnected': () => void;
  'wallet-changed': (walletType: WalletType) => void;
  'account-changed': (address: string) => void;
  'network-changed': (network: 'mainnet' | 'testnet') => void;
  'error': (error: WalletError) => void;
}

export class WalletManager extends EventEmitter {
  private providers: Map<WalletType, WalletProvider> = new Map();
  private currentProvider: WalletProvider | null = null;
  private config: WalletManagerConfig;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 3;

  constructor(config?: Partial<WalletManagerConfig>) {
    super();
    
    this.config = {
      defaultNetwork: 'testnet',
      autoReconnect: true,
      reconnectDelay: 3000,
      ...config
    };

    this.initializeProviders();
  }

  /**
   * Initialize all wallet providers
   */
  private initializeProviders(): void {
    // Register available wallet providers
    this.providers.set(WalletType.XVERSE, new XverseProvider());
    this.providers.set(WalletType.LEATHER, new LeatherProvider());
    this.providers.set(WalletType.UNISAT, new UnisatProvider());

    // Setup event listeners for all providers
    this.providers.forEach((provider) => {
      provider.on('connection-changed', this.handleProviderConnectionChange.bind(this));
      provider.on('account-changed', this.handleAccountChange.bind(this));
      provider.on('network-changed', this.handleNetworkChange.bind(this));
      provider.on('error', this.handleProviderError.bind(this));
    });
  }

  /**
   * Detect available wallets in the current environment
   */
  detectAvailableWallets(): WalletType[] {
    const available: WalletType[] = [];
    
    this.providers.forEach((provider, type) => {
      if (provider.isAvailable()) {
        available.push(type);
      }
    });

    return available;
  }

  /**
   * Get provider instance by wallet type
   */
  getProvider(walletType: WalletType): WalletProvider | null {
    return this.providers.get(walletType) || null;
  }

  /**
   * Connect to a specific wallet
   */
  async connectWallet(walletType: WalletType): Promise<WalletConnection> {
    const provider = this.providers.get(walletType);
    
    if (!provider) {
      throw new Error(`Unsupported wallet type: ${walletType}`);
    }

    if (!provider.isAvailable()) {
      throw new Error(`${walletType} wallet is not available. Please install the extension.`);
    }

    try {
      // Disconnect current wallet if connected
      if (this.currentProvider && this.currentProvider !== provider) {
        await this.disconnect();
      }

      // Connect to new wallet
      const connection = await provider.connect();
      this.currentProvider = provider;
      this.reconnectAttempts = 0;

      // Store preference
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('usp-preferred-wallet', walletType);
      }

      this.emit('wallet-connected', connection);
      this.emit('wallet-changed', walletType);

      return connection;
    } catch (error: any) {
      // Check if error is already a WalletError
      if (error && typeof error === 'object' && 'code' in error && 'message' in error) {
        // It's already a WalletError, don't wrap it again
        this.emit('error', error);
        throw error;
      }
      
      // Create new WalletError for non-wallet errors
      const walletError: WalletError = {
        code: error?.code || 'CONNECTION_FAILED',
        message: error?.message || `Failed to connect to ${walletType}`,
        details: error
      };
      
      this.emit('error', walletError);
      throw walletError;
    }
  }

  /**
   * Auto-connect to preferred or first available wallet
   */
  async autoConnect(): Promise<WalletConnection | null> {
    try {
      // Try preferred wallet first
      const preferredWallet = this.config.preferredWallet || 
        (typeof localStorage !== 'undefined' ? localStorage.getItem('usp-preferred-wallet') as WalletType : null);

      if (preferredWallet && this.providers.get(preferredWallet)?.isAvailable()) {
        return await this.connectWallet(preferredWallet);
      }

      // Try first available wallet
      const available = this.detectAvailableWallets();
      if (available.length > 0) {
        return await this.connectWallet(available[0]);
      }

      return null;
    } catch (error) {
      console.warn('Auto-connect failed:', error);
      return null;
    }
  }

  /**
   * Disconnect current wallet
   */
  async disconnect(): Promise<void> {
    if (this.currentProvider) {
      try {
        await this.currentProvider.disconnect();
      } catch (error) {
        console.warn('Error during disconnect:', error);
      }
      
      this.currentProvider = null;
      this.emit('wallet-disconnected');
      
      // Clear stored preference
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('usp-preferred-wallet');
      }
    }
  }

  /**
   * Check if wallet is currently connected
   */
  isConnected(): boolean {
    return this.currentProvider?.isConnected() || false;
  }

  /**
   * Get current wallet connection
   */
  getCurrentConnection(): WalletConnection | null {
    return this.currentProvider?.getConnection() || null;
  }

  /**
   * Get current wallet type
   */
  getCurrentWalletType(): WalletType | null {
    return this.currentProvider?.type || null;
  }

  /**
   * Get current wallet address
   */
  async getAddress(): Promise<string> {
    this.ensureConnected();
    return this.currentProvider!.getAddress();
  }

  /**
   * Get current wallet public key
   */
  async getPublicKey(): Promise<string> {
    this.ensureConnected();
    return this.currentProvider!.getPublicKey();
  }

  /**
   * Get wallet balance
   */
  async getBalance(): Promise<number> {
    this.ensureConnected();
    return this.currentProvider!.getBalance();
  }

  /**
   * Get UTXOs for current wallet
   */
  async getUTXOs(): Promise<UTXO[]> {
    this.ensureConnected();
    
    if (!this.currentProvider!.capabilities.canGetUTXOs) {
      throw new Error('Current wallet does not support UTXO querying');
    }
    
    return this.currentProvider!.getUTXOs();
  }

  /**
   * Sign USP transaction
   */
  async signUSPTransaction(psbt: bitcoin.Psbt): Promise<bitcoin.Psbt> {
    this.ensureConnected();

    // Create signing request for all inputs
    const inputsToSign = [];
    for (let i = 0; i < psbt.inputCount; i++) {
      inputsToSign.push({ index: i });
    }

    const request: SignTransactionRequest = {
      psbt,
      inputsToSign
    };

    return this.currentProvider!.signTransaction(request);
  }

  /**
   * Sign message for authentication
   */
  async signMessage(message: string, address?: string): Promise<string> {
    this.ensureConnected();

    const request: SignMessageRequest = {
      message,
      address
    };

    return this.currentProvider!.signMessage(request);
  }

  /**
   * Switch network
   */
  async switchNetwork(network: 'mainnet' | 'testnet'): Promise<void> {
    this.ensureConnected();
    await this.currentProvider!.switchNetwork(network);
  }

  /**
   * Preview transaction before signing
   */
  async previewTransaction(psbt: bitcoin.Psbt): Promise<TransactionPreview> {
    const tx = psbt.extractTransaction(true); // Don't validate signatures for preview
    
    const inputs: UTXO[] = [];
    let totalInput = 0;

    // Extract input information
    for (let i = 0; i < psbt.inputCount; i++) {
      const input = psbt.data.inputs[i];
      const prevTxId = psbt.txInputs[i].hash.reverse().toString('hex');
      const vout = psbt.txInputs[i].index;
      const value = input.witnessUtxo?.value || 0;
      
      inputs.push({
        txid: prevTxId,
        vout,
        value,
        scriptPubKey: input.witnessUtxo?.script.toString('hex') || ''
      });
      
      totalInput += value;
    }

    // Extract output information
    const outputs = tx.outs.map((output, index) => {
      let type: 'data' | 'payment' | 'change' = 'payment';
      let address: string | undefined;
      
      // Try to decode address
      try {
        address = bitcoin.address.fromOutputScript(output.script, 
          this.config.defaultNetwork === 'mainnet' 
            ? bitcoin.networks.bitcoin 
            : bitcoin.networks.testnet
        );
        
        // Check if this looks like a change output (usually last non-data output)
        if (index === tx.outs.length - 1 && output.value > 546) {
          type = 'change';
        }
      } catch {
        // If can't decode address, likely a data output
        type = 'data';
      }

      return {
        address,
        value: output.value,
        script: output.script.toString('hex'),
        type
      };
    });

    const totalOutput = outputs.reduce((sum, output) => sum + output.value, 0);
    const fee = totalInput - totalOutput;
    const change = outputs.filter(o => o.type === 'change')
      .reduce((sum, output) => sum + output.value, 0);

    // Estimate transaction size
    const size = tx.virtualSize();

    return {
      inputs,
      outputs,
      fee,
      total: totalInput,
      change,
      size
    };
  }

  /**
   * Handle provider connection state changes
   */
  private handleProviderConnectionChange(
    state: ConnectionState, 
    connection?: WalletConnection
  ): void {
    if (state === ConnectionState.CONNECTED && connection) {
      this.emit('wallet-connected', connection);
    } else if (state === ConnectionState.DISCONNECTED) {
      this.emit('wallet-disconnected');
      
      // Auto-reconnect if enabled
      if (this.config.autoReconnect && this.reconnectAttempts < this.maxReconnectAttempts) {
        this.attemptReconnection();
      }
    }
  }

  /**
   * Handle account changes
   */
  private handleAccountChange(address: string): void {
    this.emit('account-changed', address);
  }

  /**
   * Handle network changes
   */
  private handleNetworkChange(network: 'mainnet' | 'testnet'): void {
    this.emit('network-changed', network);
  }

  /**
   * Handle provider errors
   */
  private handleProviderError(error: WalletError): void {
    this.emit('error', error);
  }

  /**
   * Attempt to reconnect to wallet
   */
  private async attemptReconnection(): Promise<void> {
    if (!this.currentProvider) return;

    this.reconnectAttempts++;
    
    setTimeout(async () => {
      try {
        if (this.currentProvider && this.currentProvider.isAvailable()) {
          await this.currentProvider.connect();
          this.reconnectAttempts = 0;
        }
      } catch (error) {
        console.warn('Reconnection failed:', error);
        
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
          this.attemptReconnection();
        }
      }
    }, this.config.reconnectDelay);
  }

  /**
   * Ensure wallet is connected
   */
  private ensureConnected(): void {
    if (!this.isConnected()) {
      throw new Error('No wallet connected. Please connect a wallet first.');
    }
  }

  /**
   * Get wallet capabilities
   */
  getCapabilities(): WalletCapabilities | null {
    return this.currentProvider?.capabilities || null;
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    // Cleanup all providers
    this.providers.forEach(provider => {
      provider.destroy();
    });
    
    this.providers.clear();
    this.currentProvider = null;
    this.removeAllListeners();
  }

  // EventEmitter type-safe wrapper methods
  on<K extends keyof WalletManagerEvents>(event: K, listener: WalletManagerEvents[K]): this {
    super.on(event, listener);
    return this;
  }

  off<K extends keyof WalletManagerEvents>(event: K, listener: WalletManagerEvents[K]): this {
    super.off(event, listener);
    return this;
  }

  emit<K extends keyof WalletManagerEvents>(event: K, ...args: Parameters<WalletManagerEvents[K]>): boolean {
    return super.emit(event, ...args);
  }
}