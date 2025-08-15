/**
 * Leather Wallet Provider (formerly Hiro Wallet)
 * Integration with Leather Bitcoin/Stacks wallet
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

export class LeatherProvider extends BaseWalletProvider {
  readonly name = 'Leather';
  readonly type = WalletType.LEATHER;
  readonly capabilities: WalletCapabilities = {
    canSignTransaction: true,
    canSignMessage: true,
    canGetBalance: true,
    canGetUTXOs: true,
    supportsTestnet: true,
    supportsMainnet: true
  };

  private provider?: typeof window.LeatherProvider;

  constructor() {
    super();
    this.setupEventListeners();
  }

  /**
   * Check if Leather wallet is available
   */
  isAvailable(): boolean {
    return typeof window !== 'undefined' && 
           typeof window.LeatherProvider !== 'undefined';
  }

  /**
   * Connect to Leather wallet
   */
  protected async performConnection(): Promise<WalletConnection> {
    if (!window.LeatherProvider) {
      throw new Error('Leather wallet not found. Please install Leather extension.');
    }

    this.provider = window.LeatherProvider;

    try {
      // Request Bitcoin address
      const addressResult = await this.provider.request('getAddresses');
      
      if (!addressResult || !addressResult.result || !addressResult.result.addresses) {
        throw new Error('Failed to get addresses from Leather wallet');
      }

      // Get the Bitcoin address (P2WPKH preferred)
      const addresses = addressResult.result.addresses;
      const btcAddress = addresses.find((addr: any) => 
        addr.type === 'p2wpkh' || addr.symbol === 'BTC'
      );

      if (!btcAddress) {
        throw new Error('No Bitcoin address found in Leather wallet');
      }

      // Get network information
      const networkResult = await this.provider.request('getInfo');
      const isMainnet = networkResult?.result?.network === 'mainnet';
      const network = isMainnet ? 'mainnet' : 'testnet';

      return {
        address: btcAddress.address,
        publicKey: btcAddress.publicKey,
        network,
        connected: true,
        walletName: this.name
      };
    } catch (error) {
      this.handleProviderError(error, 'Connection');
    }
  }

  /**
   * Disconnect from Leather wallet
   */
  protected async performDisconnection(): Promise<void> {
    // Leather doesn't have explicit disconnect
    // Just clean up local state
    this.provider = undefined;
  }

  /**
   * Get wallet public key
   */
  async getPublicKey(): Promise<string> {
    this.ensureConnected();
    
    if (this.connection?.publicKey) {
      return this.connection.publicKey;
    }

    if (!this.provider) {
      throw new Error('Leather provider not available');
    }

    try {
      const result = await this.provider.request('getAddresses');
      
      if (!result?.result?.addresses) {
        throw new Error('Unable to retrieve addresses from Leather');
      }

      const btcAddress = result.result.addresses.find((addr: any) => 
        addr.type === 'p2wpkh' || addr.symbol === 'BTC'
      );

      if (!btcAddress?.publicKey) {
        throw new Error('No public key available from Leather');
      }

      return btcAddress.publicKey;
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
      throw new Error('Leather provider not available');
    }

    try {
      const result = await this.provider.request('btc_getBalance');
      
      return result?.result?.total || 0;
    } catch (error) {
      // Fallback: Leather might not support direct balance query
      // In production, you'd use a Bitcoin API service
      console.warn('Direct balance query not supported by Leather:', error);
      return 0;
    }
  }

  /**
   * Get UTXOs for wallet address
   */
  async getUTXOs(): Promise<UTXO[]> {
    this.ensureConnected();
    
    if (!this.provider) {
      throw new Error('Leather provider not available');
    }

    try {
      const result = await this.provider.request('btc_getUtxos');
      
      if (!result?.result) {
        return [];
      }

      return result.result.map((utxo: any) => ({
        txid: utxo.txid,
        vout: utxo.vout,
        value: utxo.value,
        scriptPubKey: utxo.scriptPubKey
      }));
    } catch (error) {
      // Leather might not support UTXO query directly
      console.warn('Direct UTXO query not supported by Leather:', error);
      return [];
    }
  }

  /**
   * Sign Bitcoin transaction
   */
  async signTransaction(request: SignTransactionRequest): Promise<bitcoin.Psbt> {
    this.ensureConnected();
    
    if (!this.provider) {
      throw new Error('Leather provider not available');
    }

    try {
      const psbtHex = this.psbtToHex(request.psbt);
      
      const signRequest = {
        hex: psbtHex,
        network: this.connection!.network,
        signAtIndex: request.inputsToSign.map(input => input.index),
        broadcast: false
      };

      const result = await this.provider.request('btc_signPsbt', signRequest);

      if (!result?.result?.hex) {
        throw new Error('No signed PSBT returned from Leather');
      }

      return this.hexToPsbt(result.result.hex);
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
      throw new Error('Leather provider not available');
    }

    try {
      const signRequest = {
        message: request.message,
        paymentType: 'p2wpkh'  // Default to native segwit
      };

      const result = await this.provider.request('btc_signMessage', signRequest);

      if (!result?.result?.signature) {
        throw new Error('No signature returned from Leather');
      }

      return result.result.signature;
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
      throw new Error('Leather provider not available');
    }

    try {
      const result = await this.provider.request('btc_switchNetwork', {
        network: network
      });

      if (result?.result?.network) {
        // Update connection info
        if (this.connection) {
          this.connection.network = network;
          this.handleNetworkChange(network);
        }
      }
    } catch (error) {
      // Leather might not support network switching
      this.handleProviderError(error, 'Switch network');
    }
  }

  /**
   * Setup event listeners for Leather wallet events
   */
  private setupEventListeners(): void {
    if (typeof window === 'undefined') return;

    const setupProviderListeners = () => {
      if (window.LeatherProvider) {
        // Leather uses different event system
        window.LeatherProvider.listen('accountChanged', (account: any) => {
          if (account?.address && this.connection) {
            this.handleAccountChange(account.address);
          }
        });

        window.LeatherProvider.listen('networkChanged', (network: any) => {
          const normalizedNetwork = network === 'mainnet' ? 'mainnet' : 'testnet';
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
   * Check if Leather supports a specific feature
   */
  private async checkFeatureSupport(feature: string): Promise<boolean> {
    if (!this.provider) return false;

    try {
      const result = await this.provider.request('getCapabilities');
      return result?.result?.features?.includes(feature) || false;
    } catch {
      return false;
    }
  }

  /**
   * Cleanup Leather-specific resources
   */
  destroy(): void {
    // Leather doesn't have removeListener method
    // Event listeners are automatically cleaned up
    super.destroy();
  }
}