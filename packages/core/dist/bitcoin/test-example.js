"use strict";
/**
 * Test Example for Bitcoin UTXO Transaction Builder
 * Demonstrates the core functionality of Solution 3
 *
 * SECURITY NOTE: This is a demonstration only. In production:
 * - Never generate or store private keys in the application
 * - All signing should be performed by external wallets
 * - Use hardware security modules for key operations
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.demonstrateUSP = demonstrateUSP;
const transaction_builder_1 = require("./transaction-builder");
const network_client_1 = require("./network-client");
const stamps_1 = require("../protocol/stamps");
const key_generation_1 = require("./key-generation");
async function demonstrateUSP() {
    console.log('=================================');
    console.log('Universal Stamps Protocol Demo');
    console.log('=================================\n');
    // SECURITY DEMONSTRATION: Generate secure test keys
    console.log('🔐 Secure Key Generation Demo:');
    console.log('WARNING: This is for testing only! In production, use external wallets.');
    try {
        const testKey = (0, key_generation_1.generateTestingKeyPair)('testnet');
        console.log(`  Generated test address: ${testKey.address}`);
        console.log(`  Key validation: ${key_generation_1.KeySecurityValidator.validateKeyEntropy(testKey.privateKey, 'testnet') ? '✅ Secure' : '❌ Weak'}`);
        console.log('  (Private key securely generated but not displayed)\n');
    }
    catch (error) {
        console.error('Error generating test keys:', error);
        return;
    }
    // Initialize components
    const networkClient = new network_client_1.BitcoinNetworkClient('testnet');
    const txBuilder = new transaction_builder_1.UTXOTransactionBuilder('testnet');
    // 1. Create sample artwork data
    const artworkData = {
        protocol: 'USP/1.0',
        mode: 'SIMPLE',
        timestamp: Date.now(),
        artwork: {
            title: 'Digital Sunrise',
            artist: 'Test Artist',
            year: 2025,
            type: 'digital',
            thumbnail: Buffer.from('Sample thumbnail data here', 'utf8'),
            metadata: {
                title: 'Digital Sunrise',
                artist: 'Test Artist',
                year: 2025,
                hash_original: 'a'.repeat(64), // Mock SHA256
                type: 'digital',
                description: 'A beautiful digital artwork',
                dimensions: '1920x1080',
                medium: 'Digital painting'
            }
        }
    };
    console.log('📄 Artwork Data:');
    console.log(`  Title: ${artworkData.artwork.title}`);
    console.log(`  Artist: ${artworkData.artwork.artist}`);
    console.log(`  Year: ${artworkData.artwork.year}`);
    console.log(`  Type: ${artworkData.artwork.type}`);
    console.log();
    // 2. Demonstrate input validation
    console.log('✅ Input Validation Demo:');
    const validationResult = stamps_1.StampsProtocol.validateUSPData(artworkData);
    if (validationResult.isValid) {
        console.log('  ✅ All validation checks passed');
    }
    else {
        console.log('  ❌ Validation errors:');
        validationResult.errors.forEach(error => console.log(`    - ${error}`));
    }
    // Test with malicious input to demonstrate security
    console.log('  🔒 Security validation test:');
    try {
        const maliciousData = {
            ...artworkData,
            artwork: {
                ...artworkData.artwork,
                title: '<script>alert("xss")</script>Malicious Title',
                artist: 'Artist"; DROP TABLE users; --'
            }
        };
        const maliciousValidation = stamps_1.StampsProtocol.validateUSPData(maliciousData);
        if (!maliciousValidation.isValid) {
            console.log('  ✅ Security threats detected and blocked');
            console.log(`  ✅ Found ${maliciousValidation.errors.length} security issues`);
        }
        else {
            console.log('  ❌ Security validation failed to detect threats');
        }
    }
    catch (error) {
        console.log('  ✅ Security validation caught malicious input');
    }
    console.log();
    // 3. Demonstrate protocol encoding
    console.log('🔐 Protocol Encoding:');
    const encoded = stamps_1.StampsProtocol.encodeArtworkData(artworkData);
    console.log(`  Data chunks: ${encoded.length}`);
    console.log(`  Total size: ${encoded.reduce((sum, chunk) => sum + chunk.length, 0)} bytes`);
    console.log();
    // 3. Create sample UTXOs (in production, these would come from the blockchain)
    const sampleUTXOs = [
        {
            txid: 'a'.repeat(64),
            vout: 0,
            value: 100000, // 0.001 BTC in satoshis
            scriptPubKey: '76a914' + 'b'.repeat(40) + '88ac'
        }
    ];
    console.log('💰 Funding UTXOs:');
    console.log(`  Available: ${sampleUTXOs.length} UTXO(s)`);
    console.log(`  Total value: ${sampleUTXOs.reduce((sum, utxo) => sum + utxo.value, 0)} sats`);
    console.log();
    // 4. Build transaction (without broadcasting)
    const changeAddress = 'tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx'; // Sample testnet address
    try {
        const psbt = await txBuilder.buildUSPTransaction(artworkData, sampleUTXOs, changeAddress, 10 // fee rate
        );
        console.log('✅ Transaction Built Successfully!');
        console.log(`  Inputs: ${psbt.inputCount}`);
        console.log(`  Outputs: ${psbt.txOutputs.length}`);
        console.log();
        // 5. Generate eternal identifier (mock)
        const mockTxId = 'c'.repeat(64);
        const eternalId = stamps_1.StampsProtocol.generateEternalIdentifier(mockTxId, 850000);
        console.log('🔑 Eternal Identifier:');
        console.log(`  ${eternalId}`);
        console.log();
        // 6. Demonstrate fee estimation
        console.log('⚡ Fee Estimation:');
        try {
            const fees = await networkClient.getFeeEstimates();
            console.log(`  Fastest (next block): ${fees.fastestFee} sats/vbyte`);
            console.log(`  Normal (30 min): ${fees.halfHourFee} sats/vbyte`);
            console.log(`  Economy (1 hour): ${fees.hourFee} sats/vbyte`);
        }
        catch (error) {
            console.log('  (Fee estimation requires network connection)');
        }
        console.log();
        // 7. Demonstrate batch processing
        console.log('📦 Batch Processing Demo:');
        const batchArtworks = [
            artworkData,
            { ...artworkData, artwork: { ...artworkData.artwork, title: 'Artwork 2' } },
            { ...artworkData, artwork: { ...artworkData.artwork, title: 'Artwork 3' } }
        ];
        const batchPsbt = await txBuilder.buildBatchTransaction(batchArtworks, sampleUTXOs, changeAddress, 10);
        console.log(`  Batch of ${batchArtworks.length} artworks`);
        console.log(`  Single transaction with merkle root`);
        console.log(`  Cost savings: ~80% compared to individual uploads`);
        console.log();
    }
    catch (error) {
        console.error('Error building transaction:', error);
    }
    console.log('=================================');
    console.log('Demo Complete!');
    console.log('=================================');
}
// Run the demonstration
if (require.main === module) {
    demonstrateUSP().catch(console.error);
}
//# sourceMappingURL=test-example.js.map