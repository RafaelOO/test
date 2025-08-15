/**
 * Leather Wallet Authentication Provider
 * Implements wallet-based authentication for Leather (formerly Hiro) Bitcoin wallet
 */

import { BaseAuthExtension, WalletAuthProvider } from './auth-extension';

export class LeatherAuthProvider extends BaseAuthExtension implements WalletAuthProvider {
  private provider?: any;

  constructor() {
    super();
  }

  /**
   * Check if Leather wallet is available
   */
  isAvailable(): boolean {
    return typeof window !== 'undefined' && 
           (typeof (window as any).LeatherProvider !== 'undefined' ||
            typeof (window as any).HiroWalletProvider !== 'undefined');
  }

  /**
   * Initialize connection to Leather provider
   */
  private async initProvider(): Promise<any> {
    if (!this.isAvailable()) {
      throw new Error('Leather wallet not found. Please install Leather extension.');
    }

    if (!this.provider) {
      // Try both LeatherProvider and legacy HiroWalletProvider names
      this.provider = (window as any).LeatherProvider || (window as any).HiroWalletProvider;
    }

    return this.provider;
  }

  /**
   * Get wallet address
   */
  async getAddress(): Promise<string> {
    const provider = await this.initProvider();
    
    try {
      const result = await provider.request('getAddresses', {});
      
      if (!result || !result.addresses || result.addresses.length === 0) {
        throw new Error('No addresses available. Please connect your Leather wallet.');
      }

      // Return the Bitcoin address (not STX address)
      const btcAddress = result.addresses.find((addr: any) => 
        addr.type === 'p2wpkh' || addr.type === 'p2pkh' || addr.symbol === 'BTC'
      );

      if (btcAddress) {
        return btcAddress.address;
      }

      // Fallback to first address
      return result.addresses[0].address;
    } catch (error) {
      throw new Error(`Failed to get Leather address: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Get wallet public key
   */
  async getPublicKey(): Promise<string> {
    const provider = await this.initProvider();
    
    try {
      const result = await provider.request('getAddresses', {});
      
      if (!result || !result.addresses || result.addresses.length === 0) {
        throw new Error('No addresses available');
      }

      // Look for Bitcoin address with public key
      const btcAddress = result.addresses.find((addr: any) => 
        (addr.type === 'p2wpkh' || addr.type === 'p2pkh' || addr.symbol === 'BTC') && 
        addr.publicKey
      );

      if (btcAddress && btcAddress.publicKey) {
        return btcAddress.publicKey;
      }

      // Try to get account info for public key
      const accountResult = await provider.request('getAccountInfo', {});
      if (accountResult && accountResult.publicKey) {
        return accountResult.publicKey;
      }

      throw new Error('Unable to retrieve public key from Leather wallet');
    } catch (error) {
      throw new Error(`Failed to get Leather public key: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Sign authentication message using Leather
   */
  async signAuthMessage(message: string): Promise<string> {
    const provider = await this.initProvider();
    
    try {
      const result = await provider.request('signMessage', {
        message,
        paymentType: 'p2wpkh' // Use native segwit for consistency
      });

      if (!result || !result.signature) {
        throw new Error('No signature returned from Leather');
      }

      return result.signature;
    } catch (error) {
      // Handle user rejection specifically
      if ((error as any)?.code === 4001 || (error instanceof Error && 
          (error.message?.includes('rejected') || error.message?.includes('denied') || error.message?.includes('cancelled')))) {
        throw new Error('User rejected the signing request');
      }
      throw new Error(`Failed to sign message with Leather: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Verify signature using Leather wallet
   */
  async verifySignature(message: string, signature: string, address: string): Promise<boolean> {
    try {
      // Use the built-in Bitcoin message verification from base class
      return await this.verifyBitcoinSignature(message, signature, address);
    } catch (error) {
      console.error('Leather signature verification failed:', error);
      return false;
    }
  }

  /**
   * Get wallet identifier for authentication messages
   */
  protected async getWalletIdentifier(): Promise<string> {
    try {
      const address = await this.getAddress();
      return `Leather Wallet (${address})`;
    } catch {
      return 'Leather Wallet';
    }
  }

  /**
   * Request wallet connection (for authentication flow)
   */
  async requestConnection(): Promise<{
    address: string;
    publicKey?: string;
    network: string;
  }> {
    const provider = await this.initProvider();
    
    try {
      // Get addresses
      const addressResult = await provider.request('getAddresses', {});
      
      if (!addressResult || !addressResult.addresses || addressResult.addresses.length === 0) {
        throw new Error('No addresses available. Please connect your Leather wallet.');
      }

      // Get Bitcoin address
      let btcAddress = addressResult.addresses.find((addr: any) => 
        addr.type === 'p2wpkh' || addr.type === 'p2pkh' || addr.symbol === 'BTC'
      );

      if (!btcAddress) {
        btcAddress = addressResult.addresses[0];
      }

      const address = btcAddress.address;
      let publicKey: string | undefined = btcAddress.publicKey;

      // Try to get public key if not available
      if (!publicKey) {
        try {
          publicKey = await this.getPublicKey();
        } catch {
          // Public key is optional for authentication
        }
      }

      // Get network info
      let network = 'mainnet'; // Default
      try {
        const networkResult = await provider.request('getNetwork', {});
        if (networkResult && networkResult.network) {
          network = networkResult.network === 'testnet' ? 'testnet' : 'mainnet';
        }
      } catch {
        // Network detection failed, use default
      }

      return {
        address,
        publicKey,
        network
      };
    } catch (error) {
      throw new Error(`Failed to connect to Leather: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Complete authentication flow
   */
  async authenticateWallet(): Promise<{
    address: string;
    signature: string;
    message: string;
    nonce: string;
    timestamp: number;
    publicKey?: string;
  }> {
    // Create authentication challenge
    const challenge = this.createAuthChallenge();
    
    // Get wallet info
    const walletInfo = await this.requestConnection();
    
    // Sign the authentication message
    const signature = await this.signAuthMessage(challenge.message);

    return {
      address: walletInfo.address,
      signature,
      message: challenge.message,
      nonce: challenge.nonce,
      timestamp: challenge.timestamp,
      publicKey: walletInfo.publicKey
    };
  }

  /**
   * Switch network in Leather
   */
  async switchNetwork(network: 'mainnet' | 'testnet'): Promise<void> {
    const provider = await this.initProvider();

    try {
      await provider.request('switchNetwork', {
        network: network
      });
    } catch (error) {
      throw new Error(`Failed to switch network in Leather: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Check if Leather is currently connected
   */
  async isConnected(): Promise<boolean> {
    try {
      const provider = await this.initProvider();
      const result = await provider.request('getAddresses', {});
      return result && result.addresses && result.addresses.length > 0;
    } catch {
      return false;
    }
  }

  /**
   * Listen for Leather events
   */
  setupEventListeners(
    onAccountChange?: (address: string) => void,
    onNetworkChange?: (network: string) => void,
    onDisconnect?: () => void
  ): void {
    if (!this.isAvailable()) return;

    const provider = (window as any).LeatherProvider || (window as any).HiroWalletProvider;
    if (!provider || !provider.listen) return;

    if (onAccountChange) {
      provider.listen('addressesChanged', (result: any) => {
        if (result && result.addresses && result.addresses.length > 0) {
          const btcAddress = result.addresses.find((addr: any) => 
            addr.type === 'p2wpkh' || addr.type === 'p2pkh' || addr.symbol === 'BTC'
          );
          if (btcAddress) {
            onAccountChange(btcAddress.address);
          } else {
            onAccountChange(result.addresses[0].address);
          }
        } else if (onDisconnect) {
          onDisconnect();
        }
      });
    }

    if (onNetworkChange) {
      provider.listen('networkChanged', (result: any) => {
        if (result && result.network) {
          const network = result.network === 'testnet' ? 'testnet' : 'mainnet';
          onNetworkChange(network);
        }
      });
    }
  }

  /**
   * Request access to Leather wallet
   */
  async requestAccess(): Promise<void> {
    const provider = await this.initProvider();
    
    try {
      await provider.request('getAddresses', {});
    } catch (error) {
      throw new Error(`Failed to request access to Leather wallet: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    // Leather doesn't have explicit cleanup methods
    // Just clear the provider reference
    this.provider = undefined;
  }
}