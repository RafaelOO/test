/**
 * UniSat Wallet Provider
 * Integration with UniSat Bitcoin wallet
 */

import * as bitcoin from 'bitcoinjs-lib';
import { BaseWalletProvider } from './base-provider';
import {
  WalletConnection,
  WalletCapabilities,
  WalletType,
  SignTransactionRequest,
  SignMessageRequest,
  UTXO
} from '../types';

export class UnisatProvider extends BaseWalletProvider {
  readonly name = 'UniSat';
  readonly type = WalletType.UNISAT;
  readonly capabilities: WalletCapabilities = {
    canSignTransaction: true,
    canSignMessage: true,
    canGetBalance: true,
    canGetUTXOs: false, // UniSat doesn't expose UTXOs directly
    supportsTestnet: true,
    supportsMainnet: true
  };

  private provider?: typeof window.unisat;

  constructor() {
    super();
    this.setupEventListeners();
  }

  /**
   * Check if UniSat wallet is available
   */
  isAvailable(): boolean {
    return typeof window !== 'undefined' && 
           typeof window.unisat !== 'undefined';
  }

  /**
   * Connect to UniSat wallet
   */
  protected async performConnection(): Promise<WalletConnection> {
    if (!window.unisat) {
      throw new Error('UniSat wallet not found. Please install UniSat extension.');
    }

    this.provider = window.unisat;

    try {
      // Request account access
      const accounts = await this.provider.requestAccounts();
      
      if (!accounts || accounts.length === 0) {
        throw new Error('No accounts found. Please unlock your UniSat wallet.');
      }

      const address = accounts[0];
      
      // Get network info
      const network = await this.provider.getNetwork();
      const normalizedNetwork = network.toLowerCase() === 'mainnet' ? 'mainnet' : 'testnet';

      return {
        address,
        network: normalizedNetwork,
        connected: true,
        walletName: this.name
      };
    } catch (error) {
      this.handleProviderError(error, 'Connection');
    }
  }

  /**
   * Disconnect from UniSat wallet
   */
  protected async performDisconnection(): Promise<void> {
    // UniSat doesn't have explicit disconnect method
    // Just clean up local state
    this.provider = undefined;
  }

  /**
   * Get wallet public key
   */
  async getPublicKey(): Promise<string> {
    this.ensureConnected();
    
    if (!this.provider) {
      throw new Error('UniSat provider not available');
    }

    try {
      const publicKey = await this.provider.getPublicKey();
      
      if (!publicKey) {
        throw new Error('Unable to retrieve public key from UniSat');
      }

      return publicKey;
    } catch (error) {
      this.handleProviderError(error, 'Get public key');
    }
  }

  /**
   * Get wallet balance
   */
  async getBalance(): Promise<number> {
    this.ensureConnected();
    
    if (!this.provider) {
      throw new Error('UniSat provider not available');
    }

    try {
      const balance = await this.provider.getBalance();
      
      // UniSat returns balance object with confirmed, unconfirmed, total
      return balance.total || 0;
    } catch (error) {
      this.handleProviderError(error, 'Get balance');
    }
  }

  /**
   * Get UTXOs - UniSat doesn't expose UTXOs directly
   */
  async getUTXOs(): Promise<UTXO[]> {
    throw new Error('UniSat does not support direct UTXO querying. Use external Bitcoin API.');
  }

  /**
   * Sign Bitcoin transaction
   */
  async signTransaction(request: SignTransactionRequest): Promise<bitcoin.Psbt> {
    this.ensureConnected();
    
    if (!this.provider) {
      throw new Error('UniSat provider not available');
    }

    try {
      const psbtHex = this.psbtToHex(request.psbt);
      
      const signOptions = {
        autoFinalized: false // We want to handle finalization ourselves
      };

      const signedPsbtHex = await this.provider.signPsbt(psbtHex, signOptions);

      if (!signedPsbtHex) {
        throw new Error('No signed PSBT returned from UniSat');
      }

      return this.hexToPsbt(signedPsbtHex);
    } catch (error) {
      this.handleProviderError(error, 'Sign transaction');
    }
  }

  /**
   * Sign message
   */
  async signMessage(request: SignMessageRequest): Promise<string> {
    this.ensureConnected();
    
    if (!this.provider) {
      throw new Error('UniSat provider not available');
    }

    try {
      // UniSat supports BIP322 message signing
      const signature = await this.provider.signMessage(request.message, 'bip322-simple');

      if (!signature) {
        throw new Error('No signature returned from UniSat');
      }

      return signature;
    } catch (error) {
      this.handleProviderError(error, 'Sign message');
    }
  }

  /**
   * Switch network
   */
  async switchNetwork(network: 'mainnet' | 'testnet'): Promise<void> {
    this.ensureConnected();
    
    if (!this.provider) {
      throw new Error('UniSat provider not available');
    }

    const unisatNetwork = network === 'mainnet' ? 'livenet' : 'testnet';

    try {
      await this.provider.switchNetwork(unisatNetwork);

      // Update connection info
      if (this.connection) {
        this.connection.network = network;
        this.handleNetworkChange(network);
      }
    } catch (error) {
      this.handleProviderError(error, 'Switch network');
    }
  }

  /**
   * Setup event listeners for UniSat wallet events
   */
  private setupEventListeners(): void {
    if (typeof window === 'undefined') return;

    const setupProviderListeners = () => {
      if (window.unisat) {
        // Listen for account changes
        window.unisat.on('accountsChanged', (accounts: string[]) => {
          if (accounts.length > 0 && this.connection) {
            this.handleAccountChange(accounts[0]);
          } else if (accounts.length === 0) {
            // Wallet disconnected
            this.disconnect().catch(console.error);
          }
        });

        // Listen for network changes
        window.unisat.on('networkChanged', (network: string) => {
          const normalizedNetwork = network.toLowerCase() === 'mainnet' ? 'mainnet' : 'testnet';
          this.handleNetworkChange(normalizedNetwork as 'mainnet' | 'testnet');
        });
      }
    };

    // Setup listeners immediately if available
    setupProviderListeners();

    // Also setup listeners when DOM is ready
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', setupProviderListeners);
    }
  }

  /**
   * Get current UniSat version
   */
  async getVersion(): Promise<string> {
    if (!this.provider) {
      throw new Error('UniSat provider not available');
    }

    try {
      // UniSat might expose version info
      return '1.0.0'; // Fallback version
    } catch (error) {
      return 'unknown';
    }
  }

  /**
   * Check if UniSat supports Ordinals/Inscriptions
   */
  async supportsOrdinals(): Promise<boolean> {
    if (!this.provider) return false;

    try {
      // UniSat has strong Ordinals support
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Cleanup UniSat-specific resources
   */
  destroy(): void {
    if (this.provider) {
      try {
        this.provider.removeListener('accountsChanged', () => {});
        this.provider.removeListener('networkChanged', () => {});
      } catch (error) {
        console.warn('Error cleaning up UniSat listeners:', error);
      }
    }
    
    super.destroy();
  }
}