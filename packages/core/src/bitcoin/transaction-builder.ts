/**
 * Bitcoin UTXO Transaction Builder
 * Handles creation of Bitcoin transactions for USP data storage
 */

import * as bitcoin from 'bitcoinjs-lib';
import * as ECPair from 'ecpair';
import * as ecc from 'tiny-secp256k1';
import { USPHeader, USPData, StampsProtocol, OperatingMode } from '../protocol/stamps';
import { BitcoinNetworkClient } from './network-client';

// Initialize ECPair factory
const ECPairFactory = ECPair.ECPairFactory(ecc);

export interface UTXO {
  txid: string;
  vout: number;
  value: number;
  scriptPubKey: string;
}

export interface TransactionOutput {
  script: Buffer;
  value: number;
}

export class UTXOTransactionBuilder {
  private network: bitcoin.Network;
  private psbt: bitcoin.Psbt;
  private networkClient: BitcoinNetworkClient;
  private static readonly DUST_THRESHOLD = 546; // Standard dust limit in satoshis

  constructor(
    network: 'mainnet' | 'testnet' = 'testnet',
    networkClient?: BitcoinNetworkClient
  ) {
    this.network = network === 'mainnet' 
      ? bitcoin.networks.bitcoin 
      : bitcoin.networks.testnet;
    this.psbt = new bitcoin.Psbt({ network: this.network });
    this.networkClient = networkClient || new BitcoinNetworkClient(network);
  }

  /**
   * Build a transaction for storing USP data
   */
  async buildUSPTransaction(
    data: USPData,
    fundingUTXOs: UTXO[],
    changeAddress: string,
    feeRate?: number // If not provided, will fetch from network
  ): Promise<bitcoin.Psbt> {
    // Comprehensive validation with detailed error reporting
    const validationResult = StampsProtocol.validateUSPData(data);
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
    const header = StampsProtocol.createHeader(mode, this.getFeatureFlags(data));
    const headerBytes = StampsProtocol.serializeHeader(header);
    
    // Encode artwork data
    const dataChunks = StampsProtocol.encodeArtworkData(data);
    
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
    const estimatedSize = this.estimateTransactionSize(
      fundingUTXOs.length,
      dataOutputs.length + 1 // +1 for change output
    );
    const fee = Math.ceil(estimatedSize * feeRate);
    
    // Add change output if needed
    const changeAmount = totalInputValue - totalDataOutputValue - fee;
    if (changeAmount > UTXOTransactionBuilder.DUST_THRESHOLD) {
      this.psbt.addOutput({
        address: changeAddress,
        value: changeAmount
      });
    } else if (changeAmount > 0) {
      // If change is positive but below dust threshold, add it to fee
      // This prevents creating dust outputs
      console.warn(`Change amount ${changeAmount} below dust threshold, adding to fee`);
    }
    
    return this.psbt;
  }

  /**
   * Create data outputs for UTXO storage
   */
  private createDataOutputs(header: Buffer, dataChunks: Buffer[]): TransactionOutput[] {
    const outputs: TransactionOutput[] = [];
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
  private createDataScript(data: Buffer): Buffer {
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
  async buildBatchTransaction(
    artworks: USPData[],
    fundingUTXOs: UTXO[],
    changeAddress: string,
    feeRate?: number
  ): Promise<bitcoin.Psbt> {
    // Validate all artworks in batch
    const validationErrors: string[] = [];
    artworks.forEach((artwork, index) => {
      const validationResult = StampsProtocol.validateUSPData(artwork);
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
    const batchData: USPData = {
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
  async fetchUTXOs(address: string): Promise<UTXO[]> {
    try {
      const utxos = await this.networkClient.getUTXOs(address);
      
      // Filter out dust UTXOs and sort by value (largest first for efficiency)
      return utxos
        .filter(utxo => utxo.value >= UTXOTransactionBuilder.DUST_THRESHOLD)
        .sort((a, b) => b.value - a.value);
    } catch (error) {
      throw new Error(`Failed to fetch UTXOs for address ${address}: ${error}`);
    }
  }

  /**
   * Estimate transaction fee
   */
  async estimateFee(
    numInputs: number,
    numDataOutputs: number,
    hasChangeOutput: boolean = true,
    feeRate?: number
  ): Promise<{ fee: number; feeRate: number; estimatedSize: number }> {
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
  async signAndBroadcast(privateKey: string): Promise<string> {
    try {
      // Sign the transaction
      const tx = await this.signTransaction(privateKey);
      
      // Get transaction hex
      const txHex = tx.toHex();
      
      // Broadcast to network
      const txid = await this.networkClient.broadcastTransaction(txHex);
      
      return txid;
    } catch (error) {
      throw new Error(`Failed to sign and broadcast transaction: ${error}`);
    }
  }

  /**
   * Wait for transaction confirmation
   */
  async waitForConfirmation(
    txid: string,
    confirmations: number = 1,
    timeoutMs: number = 600000
  ) {
    return this.networkClient.waitForConfirmation(txid, confirmations, timeoutMs);
  }

  /**
   * Create merkle root from multiple artworks
   */
  private createMerkleRoot(artworks: USPData[]): Buffer {
    const hashes = artworks.map(artwork => {
      const data = Buffer.from(JSON.stringify(artwork), 'utf8');
      return bitcoin.crypto.sha256(data);
    });
    
    // Simple merkle tree implementation
    while (hashes.length > 1) {
      const newLevel: Buffer[] = [];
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
  private estimateTransactionSize(numInputs: number, numOutputs: number): number {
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
  private getOperatingMode(data: USPData): OperatingMode {
    switch (data.mode) {
      case 'SIMPLE':
        return OperatingMode.SIMPLE;
      case 'EFFICIENT':
        return OperatingMode.EFFICIENT;
      case 'ADVANCED':
        return OperatingMode.ADVANCED;
      default:
        return OperatingMode.SIMPLE;
    }
  }

  /**
   * Get feature flags from data
   */
  private getFeatureFlags(data: USPData): number {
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
  async signTransaction(privateKey: string): Promise<bitcoin.Transaction> {
    const keyPair = ECPairFactory.fromWIF(privateKey, this.network);
    
    // Sign all inputs
    for (let i = 0; i < this.psbt.inputCount; i++) {
      this.psbt.signInput(i, keyPair as any);
    }
    
    // Finalize and extract transaction
    this.psbt.finalizeAllInputs();
    return this.psbt.extractTransaction();
  }

  /**
   * Get transaction hex for broadcasting
   */
  getTransactionHex(): string {
    const tx = this.psbt.extractTransaction();
    return tx.toHex();
  }

  /**
   * Validate transaction inputs and parameters
   */
  private validateInputs(utxos: UTXO[], changeAddress: string, feeRate: number): void {
    if (!utxos || utxos.length === 0) {
      throw new Error('No UTXOs provided for transaction');
    }

    if (!changeAddress) {
      throw new Error('Change address is required');
    }
    
    // Validate address using network client
    const isTestnet = this.network === bitcoin.networks.testnet;
    const networkName = isTestnet ? 'testnet' : 'mainnet';
    if (!BitcoinNetworkClient.validateAddress(changeAddress, networkName)) {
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
  static getDustThreshold(): number {
    // P2SH outputs have dust threshold of 546 satoshis
    // This accounts for OP_FALSE OP_IF pattern scripts
    return UTXOTransactionBuilder.DUST_THRESHOLD;
  }

  /**
   * Validate if amount meets dust threshold
   */
  static isDustAmount(amount: number): boolean {
    return amount < UTXOTransactionBuilder.DUST_THRESHOLD;
  }

  /**
   * Get network client instance
   */
  getNetworkClient(): BitcoinNetworkClient {
    return this.networkClient;
  }

  /**
   * Reset PSBT for new transaction
   */
  reset(): void {
    this.psbt = new bitcoin.Psbt({ network: this.network });
  }
}