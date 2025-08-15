/**
 * Xverse Wallet Authentication Provider
 * Implements wallet-based authentication for Xverse Bitcoin wallet
 */

import { BaseAuthExtension, WalletAuthProvider } from './auth-extension';

export class XverseAuthProvider extends BaseAuthExtension implements WalletAuthProvider {
  private provider?: any;

  constructor() {
    super();
  }

  /**
   * Check if Xverse wallet is available
   */
  isAvailable(): boolean {
    return typeof window !== 'undefined' && 
           typeof (window as any).XverseProviders?.BitcoinProvider !== 'undefined';
  }

  /**
   * Initialize connection to Xverse provider
   */
  private async initProvider(): Promise<any> {
    if (!this.isAvailable()) {
      throw new Error('Xverse wallet not found. Please install Xverse extension.');
    }

    if (!this.provider) {
      this.provider = (window as any).XverseProviders?.BitcoinProvider;
    }

    // Ensure wallet is connected
    try {
      const accounts = await this.provider.request({
        method: 'getAccounts',
        params: []
      });

      if (!accounts || accounts.length === 0) {
        throw new Error('No accounts found. Please unlock your Xverse wallet.');
      }
    } catch (error) {
      throw new Error(`Failed to connect to Xverse wallet: ${error instanceof Error ? error.message : String(error)}`);
    }

    return this.provider;
  }

  /**
   * Get wallet address
   */
  async getAddress(): Promise<string> {
    const provider = await this.initProvider();
    
    try {
      const accounts = await provider.request({
        method: 'getAccounts',
        params: []
      });

      if (!accounts || accounts.length === 0) {
        throw new Error('No accounts available');
      }

      return accounts[0];
    } catch (error) {
      throw new Error(`Failed to get Xverse address: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Get wallet public key
   */
  async getPublicKey(): Promise<string> {
    const provider = await this.initProvider();
    
    try {
      const result = await provider.request({
        method: 'getAccountsInfo',
        params: []
      });

      if (!result || !result.length || !result[0].publicKey) {
        throw new Error('Unable to retrieve public key from Xverse');
      }

      return result[0].publicKey;
    } catch (error) {
      throw new Error(`Failed to get Xverse public key: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Sign authentication message using Xverse
   */
  async signAuthMessage(message: string): Promise<string> {
    const provider = await this.initProvider();
    const address = await this.getAddress();
    
    try {
      const result = await provider.request({
        method: 'signMessage',
        params: [{
          message,
          address
        }]
      });

      if (!result || !result.signature) {
        throw new Error('No signature returned from Xverse');
      }

      return result.signature;
    } catch (error) {
      // Handle user rejection specifically
      if ((error as any)?.code === 4001 || (error instanceof Error && error.message?.includes('rejected'))) {
        throw new Error('User rejected the signing request');
      }
      throw new Error(`Failed to sign message with Xverse: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Verify signature using Xverse wallet
   */
  async verifySignature(message: string, signature: string, address: string): Promise<boolean> {
    try {
      // Use the built-in Bitcoin message verification from base class
      return await this.verifyBitcoinSignature(message, signature, address);
    } catch (error) {
      console.error('Xverse signature verification failed:', error);
      return false;
    }
  }

  /**
   * Get wallet identifier for authentication messages
   */
  protected async getWalletIdentifier(): Promise<string> {
    try {
      const address = await this.getAddress();
      return `Xverse Wallet (${address})`;
    } catch {
      return 'Xverse Wallet';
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
      // Get account info
      const accounts = await provider.request({
        method: 'getAccounts',
        params: []
      });

      if (!accounts || accounts.length === 0) {
        throw new Error('No accounts available');
      }

      const address = accounts[0];

      // Get public key
      let publicKey: string | undefined;
      try {
        publicKey = await this.getPublicKey();
      } catch {
        // Public key is optional for authentication
      }

      // Get network
      const networkResult = await provider.request({
        method: 'getNetwork',
        params: []
      });

      const network = networkResult === 'Mainnet' ? 'mainnet' : 'testnet';

      return {
        address,
        publicKey,
        network
      };
    } catch (error) {
      throw new Error(`Failed to connect to Xverse: ${error instanceof Error ? error.message : String(error)}`);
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
   * Switch network in Xverse
   */
  async switchNetwork(network: 'mainnet' | 'testnet'): Promise<void> {
    const provider = await this.initProvider();
    const xverseNetwork = network === 'mainnet' ? 'Mainnet' : 'Testnet';

    try {
      await provider.request({
        method: 'switchNetwork',
        params: [xverseNetwork]
      });
    } catch (error) {
      throw new Error(`Failed to switch network in Xverse: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Check if Xverse is currently connected
   */
  async isConnected(): Promise<boolean> {
    try {
      const provider = await this.initProvider();
      const accounts = await provider.request({
        method: 'getAccounts',
        params: []
      });
      return accounts && accounts.length > 0;
    } catch {
      return false;
    }
  }

  /**
   * Listen for Xverse events
   */
  setupEventListeners(
    onAccountChange?: (address: string) => void,
    onNetworkChange?: (network: string) => void,
    onDisconnect?: () => void
  ): void {
    if (!this.isAvailable()) return;

    const provider = (window as any).XverseProviders?.BitcoinProvider;
    if (!provider) return;

    if (onAccountChange) {
      provider.on('accountsChanged', (accounts: string[]) => {
        if (accounts.length > 0) {
          onAccountChange(accounts[0]);
        } else if (onDisconnect) {
          onDisconnect();
        }
      });
    }

    if (onNetworkChange) {
      provider.on('networkChanged', (network: string) => {
        const normalizedNetwork = network === 'Mainnet' ? 'mainnet' : 'testnet';
        onNetworkChange(normalizedNetwork);
      });
    }
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    if (this.provider) {
      try {
        this.provider.removeAllListeners?.();
      } catch (error) {
        console.warn('Error cleaning up Xverse auth provider:', error);
      }
    }
    this.provider = undefined;
  }
}