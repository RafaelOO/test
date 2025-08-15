"use strict";
/**
 * Bitcoin UTXO Transaction Builder
 * Handles creation of Bitcoin transactions for USP data storage
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.UTXOTransactionBuilder = void 0;
const bitcoin = __importStar(require("bitcoinjs-lib"));
const ECPair = __importStar(require("ecpair"));
const ecc = __importStar(require("tiny-secp256k1"));
const stamps_1 = require("../protocol/stamps");
const network_client_1 = require("./network-client");
// Initialize ECPair factory
const ECPairFactory = ECPair.ECPairFactory(ecc);
class UTXOTransactionBuilder {
    network;
    psbt;
    networkClient;
    static DUST_THRESHOLD = 546; // Standard dust limit in satoshis
    constructor(network = 'testnet', networkClient) {
        this.network = network === 'mainnet'
            ? bitcoin.networks.bitcoin
            : bitcoin.networks.testnet;
        this.psbt = new bitcoin.Psbt({ network: this.network });
        this.networkClient = networkClient || new network_client_1.BitcoinNetworkClient(network);
    }
    /**
     * Build a transaction for storing USP data
     */
    async buildUSPTransaction(data, fundingUTXOs, changeAddress, feeRate // If not provided, will fetch from network
    ) {
        // Comprehensive validation with detailed error reporting
        const validationResult = stamps_1.StampsProtocol.validateUSPData(data);
        if (!validationResult.isValid) {
            const errorMessage = `USP data validation failed:\n${validationResult.errors.join('\n')}`;
            throw new Error(errorMessage);
        }
        // Get fee rate if not provided
        if (feeRate === undefined || feeRate === null) {
            const feeEstimates = await this.networkClient.getFeeEstimates();
            feeRate = feeEstimates.halfHourFee; // Use 30-minute confirmation target
        }
        // Validate inputs
        this.validateInputs(fundingUTXOs, changeAddress, feeRate);
        // Determine operating mode
        const mode = this.getOperatingMode(data);
        // Create header
        const header = stamps_1.StampsProtocol.createHeader(mode, this.getFeatureFlags(data));
        const headerBytes = stamps_1.StampsProtocol.serializeHeader(header);
        // Encode artwork data
        const dataChunks = stamps_1.StampsProtocol.encodeArtworkData(data);
        // Create outputs for data storage
        const dataOutputs = this.createDataOutputs(headerBytes, dataChunks);
        // Calculate total output value (dust amounts for data outputs)
        const dustAmount = UTXOTransactionBuilder.DUST_THRESHOLD;
        const totalDataOutputValue = dataOutputs.length * dustAmount;
        // Add funding inputs
        let totalInputValue = 0;
        for (const utxo of fundingUTXOs) {
            this.psbt.addInput({
                hash: utxo.txid,
                index: utxo.vout,
                witnessUtxo: {
                    script: Buffer.from(utxo.scriptPubKey, 'hex'),
                    value: utxo.value
                }
            });
            totalInputValue += utxo.value;
        }
        // Add data outputs
        for (const output of dataOutputs) {
            this.psbt.addOutput({
                script: output.script,
                value: output.value
            });
        }
        // Calculate fee
        const estimatedSize = this.estimateTransactionSize(fundingUTXOs.length, dataOutputs.length + 1 // +1 for change output
        );
        const fee = Math.ceil(estimatedSize * feeRate);
        // Add change output if needed
        const changeAmount = totalInputValue - totalDataOutputValue - fee;
        if (changeAmount > UTXOTransactionBuilder.DUST_THRESHOLD) {
            this.psbt.addOutput({
                address: changeAddress,
                value: changeAmount
            });
        }
        else if (changeAmount > 0) {
            // If change is positive but below dust threshold, add it to fee
            // This prevents creating dust outputs
            console.warn(`Change amount ${changeAmount} below dust threshold, adding to fee`);
        }
        return this.psbt;
    }
    /**
     * Create data outputs for UTXO storage
     */
    createDataOutputs(header, dataChunks) {
        const outputs = [];
        const dustAmount = UTXOTransactionBuilder.DUST_THRESHOLD;
        // Header output
        const headerScript = this.createDataScript(header);
        outputs.push({
            script: headerScript,
            value: dustAmount
        });
        // Data chunk outputs
        for (const chunk of dataChunks) {
            const chunkScript = this.createDataScript(chunk);
            outputs.push({
                script: chunkScript,
                value: dustAmount
            });
        }
        return outputs;
    }
    /**
     * Create a data storage script using OP_FALSE OP_IF pattern (pruning-resistant)
     */
    createDataScript(data) {
        // Use OP_FALSE OP_IF pattern for pruning-resistant data storage
        // This creates valid Bitcoin script that stores data permanently in UTXO set
        const script = bitcoin.script.compile([
            bitcoin.opcodes.OP_FALSE,
            bitcoin.opcodes.OP_IF,
            data,
            bitcoin.opcodes.OP_ENDIF
        ]);
        return script;
    }
    /**
     * Build a batch transaction for multiple artworks
     */
    async buildBatchTransaction(artworks, fundingUTXOs, changeAddress, feeRate) {
        // Validate all artworks in batch
        const validationErrors = [];
        artworks.forEach((artwork, index) => {
            const validationResult = stamps_1.StampsProtocol.validateUSPData(artwork);
            if (!validationResult.isValid) {
                validationErrors.push(`Artwork ${index + 1}: ${validationResult.errors.join(', ')}`);
            }
        });
        if (validationErrors.length > 0) {
            const errorMessage = `Batch validation failed:\n${validationErrors.join('\n')}`;
            throw new Error(errorMessage);
        }
        // Create merkle tree of artwork hashes
        const merkleRoot = this.createMerkleRoot(artworks);
        // Create batch header
        const batchData = {
            protocol: 'USP/1.0',
            mode: 'EFFICIENT',
            timestamp: Date.now(),
            artwork: {
                title: `Batch of ${artworks.length} artworks`,
                artist: 'Multiple Artists',
                year: new Date().getFullYear(),
                thumbnail: merkleRoot,
                metadata: {
                    title: 'Batch',
                    artist: 'Multiple',
                    year: new Date().getFullYear(),
                    hash_original: merkleRoot.toString('hex'),
                    type: 'other',
                    description: `Merkle root of ${artworks.length} artworks`
                }
            }
        };
        return this.buildUSPTransaction(batchData, fundingUTXOs, changeAddress, feeRate);
    }
    /**
     * Fetch UTXOs for an address automatically
     */
    async fetchUTXOs(address) {
        try {
            const utxos = await this.networkClient.getUTXOs(address);
            // Filter out dust UTXOs and sort by value (largest first for efficiency)
            return utxos
                .filter(utxo => utxo.value >= UTXOTransactionBuilder.DUST_THRESHOLD)
                .sort((a, b) => b.value - a.value);
        }
        catch (error) {
            throw new Error(`Failed to fetch UTXOs for address ${address}: ${error}`);
        }
    }
    /**
     * Estimate transaction fee
     */
    async estimateFee(numInputs, numDataOutputs, hasChangeOutput = true, feeRate) {
        // Get fee rate if not provided
        if (!feeRate) {
            const feeEstimates = await this.networkClient.getFeeEstimates();
            feeRate = feeEstimates.halfHourFee;
        }
        const numOutputs = numDataOutputs + (hasChangeOutput ? 1 : 0);
        const estimatedSize = this.estimateTransactionSize(numInputs, numOutputs);
        const fee = Math.ceil(estimatedSize * feeRate);
        return {
            fee,
            feeRate,
            estimatedSize
        };
    }
    /**
     * Sign and broadcast transaction
     */
    async signAndBroadcast(privateKey) {
        try {
            // Sign the transaction
            const tx = await this.signTransaction(privateKey);
            // Get transaction hex
            const txHex = tx.toHex();
            // Broadcast to network
            const txid = await this.networkClient.broadcastTransaction(txHex);
            return txid;
        }
        catch (error) {
            throw new Error(`Failed to sign and broadcast transaction: ${error}`);
        }
    }
    /**
     * Wait for transaction confirmation
     */
    async waitForConfirmation(txid, confirmations = 1, timeoutMs = 600000) {
        return this.networkClient.waitForConfirmation(txid, confirmations, timeoutMs);
    }
    /**
     * Create merkle root from multiple artworks
     */
    createMerkleRoot(artworks) {
        const hashes = artworks.map(artwork => {
            const data = Buffer.from(JSON.stringify(artwork), 'utf8');
            return bitcoin.crypto.sha256(data);
        });
        // Simple merkle tree implementation
        while (hashes.length > 1) {
            const newLevel = [];
            for (let i = 0; i < hashes.length; i += 2) {
                const left = hashes[i];
                const right = hashes[i + 1] || left;
                const combined = Buffer.concat([left, right]);
                newLevel.push(bitcoin.crypto.sha256(combined));
            }
            hashes.length = 0;
            hashes.push(...newLevel);
        }
        return hashes[0];
    }
    /**
     * Estimate transaction size in vbytes
     */
    estimateTransactionSize(numInputs, numOutputs) {
        // Rough estimation: 
        // - 10 bytes for header
        // - 148 bytes per input (P2PKH)
        // - 34 bytes per output
        // - 10 bytes for other fields
        const baseSize = 10;
        const inputSize = 148 * numInputs;
        const outputSize = 34 * numOutputs;
        const otherSize = 10;
        return baseSize + inputSize + outputSize + otherSize;
    }
    /**
     * Determine operating mode from data
     */
    getOperatingMode(data) {
        switch (data.mode) {
            case 'SIMPLE':
                return stamps_1.OperatingMode.SIMPLE;
            case 'EFFICIENT':
                return stamps_1.OperatingMode.EFFICIENT;
            case 'ADVANCED':
                return stamps_1.OperatingMode.ADVANCED;
            default:
                return stamps_1.OperatingMode.SIMPLE;
        }
    }
    /**
     * Get feature flags from data
     */
    getFeatureFlags(data) {
        let flags = 0;
        if (data.privacy?.encrypted) {
            flags |= 1 << 0; // ENCRYPTION_ENABLED
        }
        if (data.privacy?.reveal_time) {
            flags |= 1 << 1; // TIME_LOCK_ACTIVE
        }
        if (data.mode === 'EFFICIENT') {
            flags |= 1 << 3; // BATCH_MODE
        }
        if (data.privacy) {
            flags |= 1 << 4; // PRIVACY_MODE
        }
        return flags;
    }
    /**
     * Sign transaction with private key
     */
    async signTransaction(privateKey) {
        const keyPair = ECPairFactory.fromWIF(privateKey, this.network);
        // Sign all inputs
        for (let i = 0; i < this.psbt.inputCount; i++) {
            this.psbt.signInput(i, keyPair);
        }
        // Finalize and extract transaction
        this.psbt.finalizeAllInputs();
        return this.psbt.extractTransaction();
    }
    /**
     * Get transaction hex for broadcasting
     */
    getTransactionHex() {
        const tx = this.psbt.extractTransaction();
        return tx.toHex();
    }
    /**
     * Validate transaction inputs and parameters
     */
    validateInputs(utxos, changeAddress, feeRate) {
        if (!utxos || utxos.length === 0) {
            throw new Error('No UTXOs provided for transaction');
        }
        if (!changeAddress) {
            throw new Error('Change address is required');
        }
        // Validate address using network client
        const isTestnet = this.network === bitcoin.networks.testnet;
        const networkName = isTestnet ? 'testnet' : 'mainnet';
        if (!network_client_1.BitcoinNetworkClient.validateAddress(changeAddress, networkName)) {
            throw new Error('Invalid change address format');
        }
        if (feeRate <= 0 || feeRate > 1000) {
            throw new Error('Fee rate must be between 1 and 1000 sat/vB');
        }
        // Validate individual UTXOs meet dust threshold
        const dustThreshold = UTXOTransactionBuilder.DUST_THRESHOLD;
        const invalidUTXOs = utxos.filter(utxo => utxo.value < dustThreshold);
        if (invalidUTXOs.length > 0) {
            throw new Error(`Found ${invalidUTXOs.length} UTXOs below dust threshold ${dustThreshold}`);
        }
        const totalValue = utxos.reduce((sum, utxo) => sum + utxo.value, 0);
        if (totalValue < dustThreshold) {
            throw new Error(`Total UTXO value ${totalValue} below minimum threshold ${dustThreshold}`);
        }
    }
    /**
     * Get dust threshold based on output type (P2SH for OP_FALSE OP_IF scripts)
     */
    static getDustThreshold() {
        // P2SH outputs have dust threshold of 546 satoshis
        // This accounts for OP_FALSE OP_IF pattern scripts
        return UTXOTransactionBuilder.DUST_THRESHOLD;
    }
    /**
     * Validate if amount meets dust threshold
     */
    static isDustAmount(amount) {
        return amount < UTXOTransactionBuilder.DUST_THRESHOLD;
    }
    /**
     * Get network client instance
     */
    getNetworkClient() {
        return this.networkClient;
    }
    /**
     * Reset PSBT for new transaction
     */
    reset() {
        this.psbt = new bitcoin.Psbt({ network: this.network });
    }
}
exports.UTXOTransactionBuilder = UTXOTransactionBuilder;
//# sourceMappingURL=transaction-builder.js.map