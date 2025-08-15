"use strict";
/**
 * USP Wallet Integration Example
 * Shows how the wallet layer integrates with the USP transaction builder
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.mintUSPArtwork = mintUSPArtwork;
exports.mintUSPArt = mintUSPArtwork;
exports.authenticateWithWallet = authenticateWithWallet;
exports.authenticateUSPWallet = authenticateWithWallet;
exports.checkWalletReadiness = checkWalletReadiness;
exports.checkUSPWalletReadiness = checkWalletReadiness;
const index_1 = require("./index");
/**
 * Complete USP minting flow with wallet integration
 */
async function mintUSPArtwork(artworkData, preferredWallet = index_1.WalletType.XVERSE) {
    const walletManager = new index_1.WalletManager({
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
        }
        else {
            console.log('⚠️ Wallet does not expose UTXOs, using external API...');
            // In production, use external Bitcoin API to get UTXOs
            utxos = []; // Would fetch from external service
        }
        // Step 3: Create USP data structure
        const uspData = {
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
        const preview = await walletManager.previewTransaction(mockPsbt);
        console.log('Transaction Preview:', {
            inputs: preview.inputs.length,
            outputs: preview.outputs.length,
            fee: preview.fee,
            size: preview.size + ' vbytes'
        });
        // Step 6: Sign with wallet
        console.log('✍️ Signing transaction with wallet...');
        const signedPsbt = await walletManager.signUSPTransaction(mockPsbt);
        console.log('✅ Transaction signed successfully');
        // Step 7: Broadcast transaction (mock - would use real transaction builder)
        console.log('📡 Broadcasting transaction...');
        // This would be: const txid = await transactionBuilder.signAndBroadcast(signedPsbt);
        const mockTxId = '0123456789abcdef'.repeat(4);
        console.log(`🎉 USP artwork minted! Transaction ID: ${mockTxId}`);
        return mockTxId;
    }
    catch (error) {
        console.error('❌ Minting failed:', error);
        throw error;
    }
    finally {
        // Always clean up
        walletManager.destroy();
    }
}
/**
 * Wallet authentication flow
 */
async function authenticateWithWallet(message) {
    const walletManager = new index_1.WalletManager();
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
    }
    catch (error) {
        console.error('❌ Authentication failed:', error);
        throw error;
    }
    finally {
        walletManager.destroy();
    }
}
/**
 * Check wallet readiness for USP operations
 */
async function checkWalletReadiness() {
    const walletManager = new index_1.WalletManager();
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
    }
    catch (error) {
        console.error('Error checking wallet readiness:', error);
        return {
            hasWallet: true,
            connected: false,
            balance: 0,
            network: 'unknown',
            capabilities: []
        };
    }
    finally {
        walletManager.destroy();
    }
}
//# sourceMappingURL=integration-example.js.map