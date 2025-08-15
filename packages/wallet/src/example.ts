/**
 * Universal Stamps Protocol - Wallet Integration Example
 * Example usage of the wallet integration layer
 */

import { WalletManager, WalletType, detectWallets, createWalletLogger } from './index';

// Example: Basic wallet integration
async function basicWalletExample(): Promise<void> {
  // Create wallet manager
  const walletManager = new WalletManager({
    defaultNetwork: 'testnet',
    autoReconnect: true
  });

  // Add logging (development only)
  createWalletLogger(walletManager);

  try {
    // Detect available wallets
    const walletInfo = detectWallets();
    console.log('Available wallets:', walletInfo.available);
    console.log('Unavailable wallets:', walletInfo.unavailable);

    if (walletInfo.available.length === 0) {
      console.log('No Bitcoin wallets detected. Please install a supported wallet.');
      return;
    }

    // Connect to first available wallet
    const connection = await walletManager.connectWallet(walletInfo.available[0]);
    console.log('Connected to:', connection);

    // Get wallet info
    const address = await walletManager.getAddress();
    const balance = await walletManager.getBalance();
    console.log(`Address: ${address}, Balance: ${balance} satoshis`);

    // Try to get UTXOs (if supported)
    const capabilities = walletManager.getCapabilities();
    if (capabilities?.canGetUTXOs) {
      const utxos = await walletManager.getUTXOs();
      console.log(`UTXOs: ${utxos.length}`);
    }

  } catch (error) {
    console.error('Wallet example failed:', error);
  } finally {
    // Cleanup
    walletManager.destroy();
  }
}

// Example: USP Transaction Integration
async function uspTransactionExample(): Promise<void> {
  const walletManager = new WalletManager({
    defaultNetwork: 'testnet'
  });

  try {
    // Connect to Xverse (if available)
    if (detectWallets().available.includes(WalletType.XVERSE)) {
      await walletManager.connectWallet(WalletType.XVERSE);
      
      // Example: This would integrate with the USP transaction builder
      // const transactionBuilder = new UTXOTransactionBuilder('testnet');
      // const uspData = { /* USP artwork data */ };
      // const psbt = await transactionBuilder.buildUSPTransaction(uspData, utxos, changeAddress);
      
      // Preview transaction before signing
      // const preview = await walletManager.previewTransaction(psbt);
      // console.log('Transaction preview:', preview);
      
      // Sign the USP transaction
      // const signedPsbt = await walletManager.signUSPTransaction(psbt);
      // console.log('Transaction signed successfully');
    }

  } catch (error) {
    console.error('USP transaction example failed:', error);
  }
}

// Example: Message signing for authentication
async function authenticationExample(): Promise<void> {
  const walletManager = new WalletManager();

  try {
    // Auto-connect to preferred wallet
    const connection = await walletManager.autoConnect();
    
    if (!connection) {
      console.log('No wallet available for auto-connect');
      return;
    }

    // Sign authentication message
    const authMessage = `Sign this message to authenticate with USP Protocol at ${Date.now()}`;
    const signature = await walletManager.signMessage(authMessage);
    
    console.log('Authentication signature:', signature);

  } catch (error) {
    console.error('Authentication example failed:', error);
  }
}

// Example: Event handling
function eventHandlingExample(): WalletManager {
  const walletManager = new WalletManager();

  // Listen for wallet events
  walletManager.on('wallet-connected', (connection) => {
    console.log(`🔗 Connected to ${connection.walletName}`);
    console.log(`📍 Address: ${connection.address}`);
    console.log(`🌐 Network: ${connection.network}`);
  });

  walletManager.on('wallet-disconnected', () => {
    console.log('❌ Wallet disconnected');
  });

  walletManager.on('account-changed', (newAddress) => {
    console.log(`🔄 Account changed to: ${newAddress}`);
  });

  walletManager.on('network-changed', (network) => {
    console.log(`🌐 Network switched to: ${network}`);
  });

  walletManager.on('error', (error) => {
    console.error('🚨 Wallet error:', error);
  });

  return walletManager;
}

// Export examples for usage
export {
  basicWalletExample,
  uspTransactionExample,
  authenticationExample,
  eventHandlingExample
};

// Auto-run basic example if this file is executed directly
if (require.main === module) {
  basicWalletExample().catch(console.error);
}