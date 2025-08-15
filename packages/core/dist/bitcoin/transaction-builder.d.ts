/**
 * Bitcoin UTXO Transaction Builder
 * Handles creation of Bitcoin transactions for USP data storage
 */
import * as bitcoin from 'bitcoinjs-lib';
import { USPData } from '../protocol/stamps';
import { BitcoinNetworkClient } from './network-client';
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
export declare class UTXOTransactionBuilder {
    private network;
    private psbt;
    private networkClient;
    private static readonly DUST_THRESHOLD;
    constructor(network?: 'mainnet' | 'testnet', networkClient?: BitcoinNetworkClient);
    /**
     * Build a transaction for storing USP data
     */
    buildUSPTransaction(data: USPData, fundingUTXOs: UTXO[], changeAddress: string, feeRate?: number): Promise<bitcoin.Psbt>;
    /**
     * Create data outputs for UTXO storage
     */
    private createDataOutputs;
    /**
     * Create a data storage script using OP_FALSE OP_IF pattern (pruning-resistant)
     */
    private createDataScript;
    /**
     * Build a batch transaction for multiple artworks
     */
    buildBatchTransaction(artworks: USPData[], fundingUTXOs: UTXO[], changeAddress: string, feeRate?: number): Promise<bitcoin.Psbt>;
    /**
     * Fetch UTXOs for an address automatically
     */
    fetchUTXOs(address: string): Promise<UTXO[]>;
    /**
     * Estimate transaction fee
     */
    estimateFee(numInputs: number, numDataOutputs: number, hasChangeOutput?: boolean, feeRate?: number): Promise<{
        fee: number;
        feeRate: number;
        estimatedSize: number;
    }>;
    /**
     * Sign and broadcast transaction
     */
    signAndBroadcast(privateKey: string): Promise<string>;
    /**
     * Wait for transaction confirmation
     */
    waitForConfirmation(txid: string, confirmations?: number, timeoutMs?: number): Promise<import("./network-client").TransactionInfo>;
    /**
     * Create merkle root from multiple artworks
     */
    private createMerkleRoot;
    /**
     * Estimate transaction size in vbytes
     */
    private estimateTransactionSize;
    /**
     * Determine operating mode from data
     */
    private getOperatingMode;
    /**
     * Get feature flags from data
     */
    private getFeatureFlags;
    /**
     * Sign transaction with private key
     */
    signTransaction(privateKey: string): Promise<bitcoin.Transaction>;
    /**
     * Get transaction hex for broadcasting
     */
    getTransactionHex(): string;
    /**
     * Validate transaction inputs and parameters
     */
    private validateInputs;
    /**
     * Get dust threshold based on output type (P2SH for OP_FALSE OP_IF scripts)
     */
    static getDustThreshold(): number;
    /**
     * Validate if amount meets dust threshold
     */
    static isDustAmount(amount: number): boolean;
    /**
     * Get network client instance
     */
    getNetworkClient(): BitcoinNetworkClient;
    /**
     * Reset PSBT for new transaction
     */
    reset(): void;
}
//# sourceMappingURL=transaction-builder.d.ts.map