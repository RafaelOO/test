/**
 * USP Wallet Integration Example
 * Shows how the wallet layer integrates with the USP transaction builder
 */

import { WalletManager, WalletType } from './index';

// Mock the transaction builder import since it's in a different package
interface USPData {
  protocol: string;
  mode: string;
  timestamp: number;
  artwork: {
    title: string;
    artist: string;
    year: number;
    thumbnail: Buffer;
    metadata: any;
  };
}

interface MockTransactionBuilder {
  buildUSPTransaction(data: USPData, utxos: any[], address: string): Promise<any>;
  signAndBroadcast(psbt: any): Promise<string>;
}

/**
 * Complete USP minting flow with wallet integration
 */
export async function mintUSPArtwork(
  artworkData: {
    title: string;
    artist: string;
    imageBuffer: Buffer;
    description: string;
  },
  preferredWallet: WalletType = WalletType.XVERSE
): Promise<string> {
  
  const walletManager = new WalletManager({
    defaultNetwork: 'testnet',
    autoReconnect: true,
    preferredWallet
  });

  try {
    // Step 1: Connect to wallet
    console.log('🔌 Connecting to wallet...');
    const connection = await walletManager.connectWallet(preferredWallet);
    console.log(`✅ Connected to ${connection.walletName} at ${connection.address}`);

    // Step 2: Get wallet UTXOs (if supported)
    let utxos = [];
    const capabilities = walletManager.getCapabilities();
    
    if (capabilities?.canGetUTXOs) {
      utxos = await walletManager.getUTXOs();
      console.log(`📦 Found ${utxos.length} UTXOs`);
    } else {
      console.log('⚠️ Wallet does not expose UTXOs, using external API...');
      // In production, use external Bitcoin API to get UTXOs
      utxos = []; // Would fetch from external service
    }

    // Step 3: Create USP data structure
    const uspData: USPData = {
      protocol: 'USP/1.0',
      mode: 'SIMPLE',
      timestamp: Date.now(),
      artwork: {
        title: artworkData.title,
        artist: artworkData.artist,
        year: new Date().getFullYear(),
        thumbnail: artworkData.imageBuffer,
        metadata: {
          title: artworkData.title,
          artist: artworkData.artist,
          year: new Date().getFullYear(),
          hash_original: artworkData.imageBuffer.toString('hex').slice(0, 64),
          type: 'image',
          description: artworkData.description
        }
      }
    };

    // Step 4: Build transaction (mock - would use real UTXOTransactionBuilder)
    console.log('🔨 Building USP transaction...');
    
    // This would be: const transactionBuilder = new UTXOTransactionBuilder('testnet');
    // const psbt = await transactionBuilder.buildUSPTransaction(uspData, utxos, connection.address);
    
    // Mock PSBT for demonstration
    const mockPsbt = {
      toHex: () => '70736274ff01000000000000000000000000000000000000',
      inputCount: 1,
      extractTransaction: () => ({ 
        outs: [{ value: 546, script: Buffer.from('mock') }],
        virtualSize: () => 250
      })
    };

    // Step 5: Preview transaction
    console.log('👀 Previewing transaction...');
    const preview = await walletManager.previewTransaction(mockPsbt as any);
    console.log('Transaction Preview:', {
      inputs: preview.inputs.length,
      outputs: preview.outputs.length,
      fee: preview.fee,
      size: preview.size + ' vbytes'
    });

    // Step 6: Sign with wallet
    console.log('✍️ Signing transaction with wallet...');
    const signedPsbt = await walletManager.signUSPTransaction(mockPsbt as any);
    console.log('✅ Transaction signed successfully');

    // Step 7: Broadcast transaction (mock - would use real transaction builder)
    console.log('📡 Broadcasting transaction...');
    
    // This would be: const txid = await transactionBuilder.signAndBroadcast(signedPsbt);
    const mockTxId = '0123456789abcdef'.repeat(4);
    console.log(`🎉 USP artwork minted! Transaction ID: ${mockTxId}`);

    return mockTxId;

  } catch (error) {
    console.error('❌ Minting failed:', error);
    throw error;
  } finally {
    // Always clean up
    walletManager.destroy();
  }
}

/**
 * Wallet authentication flow
 */
export async function authenticateWithWallet(
  message?: string
): Promise<{ address: string; signature: string; timestamp: number }> {
  
  const walletManager = new WalletManager();

  try {
    // Auto-connect to any available wallet
    const connection = await walletManager.autoConnect();
    
    if (!connection) {
      throw new Error('No wallet available for authentication');
    }

    const timestamp = Date.now();
    const authMessage = message || `Authenticate with USP Protocol at ${new Date(timestamp).toISOString()}`;
    
    console.log('📝 Signing authentication message...');
    const signature = await walletManager.signMessage(authMessage);

    return {
      address: connection.address,
      signature,
      timestamp
    };

  } catch (error) {
    console.error('❌ Authentication failed:', error);
    throw error;
  } finally {
    walletManager.destroy();
  }
}

/**
 * Check wallet readiness for USP operations
 */
export async function checkWalletReadiness(): Promise<{
  hasWallet: boolean;
  connected: boolean;
  balance: number;
  network: string;
  capabilities: string[];
}> {
  
  const walletManager = new WalletManager();
  
  try {
    // Try to auto-connect
    const connection = await walletManager.autoConnect();
    
    if (!connection) {
      return {
        hasWallet: false,
        connected: false,
        balance: 0,
        network: 'unknown',
        capabilities: []
      };
    }

    const balance = await walletManager.getBalance();
    const capabilities = walletManager.getCapabilities();
    
    const capabilityNames = capabilities ? Object.entries(capabilities)
      .filter(([_, enabled]) => enabled)
      .map(([name]) => name) : [];

    return {
      hasWallet: true,
      connected: true,
      balance,
      network: connection.network,
      capabilities: capabilityNames
    };

  } catch (error) {
    console.error('Error checking wallet readiness:', error);
    return {
      hasWallet: true,
      connected: false,
      balance: 0,
      network: 'unknown',
      capabilities: []
    };
  } finally {
    walletManager.destroy();
  }
}

// Example usage (commented out for library usage)
/*
async function runExample() {
  // Check wallet readiness
  const readiness = await checkWalletReadiness();
  console.log('Wallet Readiness:', readiness);

  if (readiness.connected && readiness.balance > 10000) {
    // Mint artwork
    await mintUSPArtwork({
      title: 'Digital Sunset',
      artist: 'Anonymous Artist',
      imageBuffer: Buffer.from('mock image data'),
      description: 'A beautiful digital sunset artwork'
    });

    // Authenticate
    const auth = await authenticateWithWallet();
    console.log('Authentication:', auth);
  }
}
*/

export {
  // Export example functions for use in applications
  checkWalletReadiness as checkUSPWalletReadiness,
  authenticateWithWallet as authenticateUSPWallet,
  mintUSPArtwork as mintUSPArt
};