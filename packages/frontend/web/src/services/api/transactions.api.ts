import authenticatedApiClient from './authenticated-client';
import {
  TransactionResponse,
  TransactionStatus,
  TransactionBroadcastRequest,
  TransactionBroadcastResponse,
  UTXO,
  BalanceResponse,
  NetworkStatus,
  ApiResponse,
  PaginatedResponse,
} from './types';

/**
 * Transactions API Service
 * 
 * Handles all Bitcoin transaction operations including status monitoring,
 * broadcasting, UTXO management, and balance queries.
 */
export class TransactionsAPIService {
  private static readonly BASE_PATH = '/transactions';
  private static readonly WALLET_PATH = '/wallet';

  /**
   * Get transaction details by transaction ID
   */
  static async getTransaction(txid: string): Promise<ApiResponse<TransactionResponse>> {
    try {
      if (!txid || !this.isValidTxid(txid)) {
        throw new Error('Valid transaction ID is required');
      }

      const response = await authenticatedApiClient.get<TransactionResponse>(
        `${this.BASE_PATH}/${txid}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error(`Failed to get transaction ${txid}:`, error);
      throw error;
    }
  }

  /**
   * Get transaction status (lightweight version)
   */
  static async getTransactionStatus(txid: string): Promise<ApiResponse<{
    txid: string;
    status: TransactionStatus;
    confirmations: number;
    blockHeight?: number;
    estimatedConfirmationTime?: string;
  }>> {
    try {
      if (!txid || !this.isValidTxid(txid)) {
        throw new Error('Valid transaction ID is required');
      }

      const response = await authenticatedApiClient.get(
        `${this.BASE_PATH}/${txid}/status`,
        undefined,
        { retries: 5, retryDelay: 500 } // More aggressive retries for status checks
      );

      return response;
    } catch (error) {
      console.error(`Failed to get transaction status for ${txid}:`, error);
      throw error;
    }
  }

  /**
   * Monitor transaction status with polling
   */
  static async monitorTransaction(
    txid: string,
    onStatusUpdate: (status: TransactionResponse) => void,
    options: {
      interval?: number; // Polling interval in milliseconds (default: 30000)
      timeout?: number; // Total monitoring timeout in milliseconds (default: 3600000)
      stopOnConfirmed?: boolean; // Stop monitoring when confirmed (default: true)
      minConfirmations?: number; // Minimum confirmations to consider complete (default: 1)
    } = {}
  ): Promise<{ stop: () => void }> {
    const {
      interval = 30000, // 30 seconds
      timeout = 3600000, // 1 hour
      stopOnConfirmed = true,
      minConfirmations = 1,
    } = options;

    let intervalId: NodeJS.Timeout;
    let timeoutId: NodeJS.Timeout;
    let stopped = false;

    const stop = () => {
      stopped = true;
      if (intervalId) clearInterval(intervalId);
      if (timeoutId) clearTimeout(timeoutId);
    };

    const checkStatus = async () => {
      if (stopped) return;

      try {
        const response = await this.getTransaction(txid);
        const transaction = response.data;

        onStatusUpdate(transaction);

        // Stop monitoring if conditions are met
        if (stopOnConfirmed && transaction.status === 'confirmed' && 
            transaction.confirmations >= minConfirmations) {
          stop();
        }
        
        if (transaction.status === 'failed' || transaction.status === 'cancelled') {
          stop();
        }
      } catch (error) {
        console.warn(`Error monitoring transaction ${txid}:`, error);
        // Continue monitoring unless it's a critical error
      }
    };

    // Start immediate check
    checkStatus();

    // Set up polling
    intervalId = setInterval(checkStatus, interval);

    // Set up timeout
    timeoutId = setTimeout(() => {
      console.warn(`Transaction monitoring timeout reached for ${txid}`);
      stop();
    }, timeout);

    return { stop };
  }

  /**
   * Broadcast a raw transaction to the network
   */
  static async broadcastTransaction(
    request: TransactionBroadcastRequest
  ): Promise<ApiResponse<TransactionBroadcastResponse>> {
    try {
      this.validateBroadcastRequest(request);

      const response = await authenticatedApiClient.post<TransactionBroadcastResponse>(
        `${this.BASE_PATH}/broadcast`,
        request,
        undefined,
        { retries: 2, retryDelay: 2000 }
      );

      return response;
    } catch (error) {
      console.error('Failed to broadcast transaction:', error);
      throw error;
    }
  }

  /**
   * Get wallet balance and UTXOs
   */
  static async getWalletBalance(walletAddress: string): Promise<ApiResponse<BalanceResponse>> {
    try {
      if (!walletAddress || walletAddress.trim().length === 0) {
        throw new Error('Wallet address is required');
      }

      const response = await authenticatedApiClient.get<BalanceResponse>(
        `${this.WALLET_PATH}/${walletAddress}/balance`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error(`Failed to get wallet balance for ${walletAddress}:`, error);
      throw error;
    }
  }

  /**
   * Get UTXOs for a wallet address
   */
  static async getUTXOs(
    walletAddress: string,
    options: {
      minConfirmations?: number;
      includeMempool?: boolean;
      minValue?: number; // in satoshis
      maxValue?: number; // in satoshis
    } = {}
  ): Promise<ApiResponse<UTXO[]>> {
    try {
      if (!walletAddress || walletAddress.trim().length === 0) {
        throw new Error('Wallet address is required');
      }

      const params = new URLSearchParams();
      if (options.minConfirmations !== undefined) {
        params.append('minConfirmations', options.minConfirmations.toString());
      }
      if (options.includeMempool !== undefined) {
        params.append('includeMempool', options.includeMempool.toString());
      }
      if (options.minValue !== undefined) {
        params.append('minValue', options.minValue.toString());
      }
      if (options.maxValue !== undefined) {
        params.append('maxValue', options.maxValue.toString());
      }

      const response = await authenticatedApiClient.get<UTXO[]>(
        `${this.WALLET_PATH}/${walletAddress}/utxos?${params.toString()}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error(`Failed to get UTXOs for ${walletAddress}:`, error);
      throw error;
    }
  }

  /**
   * Get transaction history for a wallet
   */
  static async getWalletTransactions(
    walletAddress: string,
    options: {
      page?: number;
      limit?: number;
      status?: TransactionStatus;
      sortBy?: 'timestamp' | 'value' | 'confirmations';
      sortOrder?: 'asc' | 'desc';
      fromDate?: string;
      toDate?: string;
    } = {}
  ): Promise<PaginatedResponse<TransactionResponse>> {
    try {
      if (!walletAddress || walletAddress.trim().length === 0) {
        throw new Error('Wallet address is required');
      }

      const params = new URLSearchParams();
      if (options.page) params.append('page', options.page.toString());
      if (options.limit) params.append('limit', options.limit.toString());
      if (options.status) params.append('status', options.status);
      if (options.sortBy) params.append('sortBy', options.sortBy);
      if (options.sortOrder) params.append('sortOrder', options.sortOrder);
      if (options.fromDate) params.append('fromDate', options.fromDate);
      if (options.toDate) params.append('toDate', options.toDate);

      const response = await authenticatedApiClient.get<TransactionResponse[]>(
        `${this.WALLET_PATH}/${walletAddress}/transactions?${params.toString()}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response as PaginatedResponse<TransactionResponse>;
    } catch (error) {
      console.error(`Failed to get wallet transactions for ${walletAddress}:`, error);
      throw error;
    }
  }

  /**
   * Get network status and fee estimates
   */
  static async getNetworkStatus(): Promise<ApiResponse<NetworkStatus>> {
    try {
      const response = await authenticatedApiClient.get<NetworkStatus>(
        `${this.WALLET_PATH}/network/status`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error('Failed to get network status:', error);
      throw error;
    }
  }

  /**
   * Get current fee estimates
   */
  static async getFeeEstimates(): Promise<ApiResponse<{
    fast: number; // sats/vB
    medium: number;
    slow: number;
    minimum: number;
    timestamp: string;
  }>> {
    try {
      const response = await authenticatedApiClient.get(
        `${this.WALLET_PATH}/network/fees`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error('Failed to get fee estimates:', error);
      throw error;
    }
  }

  /**
   * Estimate transaction fee for a given transaction
   */
  static async estimateTransactionFee(
    inputs: Array<{ txid: string; vout: number; value: number }>,
    outputs: Array<{ address: string; value: number }>,
    feeRate?: number // sats/vB, if not provided, uses recommended rate
  ): Promise<ApiResponse<{
    estimatedFee: number; // in satoshis
    estimatedSize: number; // in bytes
    feeRate: number; // sats/vB used
    recommendation: 'low' | 'medium' | 'high';
  }>> {
    try {
      if (!inputs || inputs.length === 0) {
        throw new Error('At least one input is required');
      }
      if (!outputs || outputs.length === 0) {
        throw new Error('At least one output is required');
      }

      const response = await authenticatedApiClient.post(
        `${this.BASE_PATH}/estimate-fee`,
        { inputs, outputs, feeRate },
        undefined,
        { retries: 2, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error('Failed to estimate transaction fee:', error);
      throw error;
    }
  }

  /**
   * Get mempool information
   */
  static async getMempoolInfo(): Promise<ApiResponse<{
    size: number; // number of transactions
    bytes: number; // total size in bytes
    usage: number; // memory usage in bytes
    maxmempool: number; // maximum memory pool size
    mempoolminfee: number; // minimum relay fee
    minrelaytxfee: number; // minimum relay fee rate
  }>> {
    try {
      const response = await authenticatedApiClient.get(
        `${this.WALLET_PATH}/network/mempool`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error('Failed to get mempool info:', error);
      throw error;
    }
  }

  /**
   * Check if an address is valid
   */
  static async validateAddress(address: string): Promise<ApiResponse<{
    isValid: boolean;
    isScript: boolean;
    isWitness: boolean;
    scriptType?: string;
    network: 'mainnet' | 'testnet' | 'regtest';
  }>> {
    try {
      if (!address || address.trim().length === 0) {
        throw new Error('Address is required');
      }

      const response = await authenticatedApiClient.post(
        `${this.WALLET_PATH}/validate-address`,
        { address },
        undefined,
        { retries: 2, retryDelay: 500 }
      );

      return response;
    } catch (error) {
      console.error(`Failed to validate address ${address}:`, error);
      throw error;
    }
  }

  /**
   * Batch operations for multiple transactions
   */
  static async batchGetTransactions(
    txids: string[]
  ): Promise<ApiResponse<Record<string, TransactionResponse>>> {
    try {
      if (!txids || txids.length === 0) {
        throw new Error('At least one transaction ID is required');
      }

      if (txids.length > 100) {
        throw new Error('Maximum 100 transactions can be queried in a batch');
      }

      // Validate all txids
      const invalidTxids = txids.filter(txid => !this.isValidTxid(txid));
      if (invalidTxids.length > 0) {
        throw new Error(`Invalid transaction IDs: ${invalidTxids.join(', ')}`);
      }

      const response = await authenticatedApiClient.post<Record<string, TransactionResponse>>(
        `${this.BASE_PATH}/batch`,
        { txids },
        undefined,
        { retries: 2, retryDelay: 2000 }
      );

      return response;
    } catch (error) {
      console.error('Failed to batch get transactions:', error);
      throw error;
    }
  }

  /**
   * Get transaction confirmation probability
   */
  static async getConfirmationProbability(
    txid: string,
    blocks: number[] = [1, 3, 6, 12, 24]
  ): Promise<ApiResponse<Record<number, number>>> {
    try {
      if (!txid || !this.isValidTxid(txid)) {
        throw new Error('Valid transaction ID is required');
      }

      const response = await authenticatedApiClient.post(
        `${this.BASE_PATH}/${txid}/confirmation-probability`,
        { blocks },
        undefined,
        { retries: 2, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error(`Failed to get confirmation probability for ${txid}:`, error);
      throw error;
    }
  }

  /**
   * Replace-by-fee (RBF) - increase transaction fee
   */
  static async replaceByFee(
    originalTxid: string,
    newFeeRate: number, // sats/vB
    walletSignature: string
  ): Promise<ApiResponse<TransactionBroadcastResponse>> {
    try {
      if (!originalTxid || !this.isValidTxid(originalTxid)) {
        throw new Error('Valid original transaction ID is required');
      }
      if (!newFeeRate || newFeeRate <= 0) {
        throw new Error('Valid new fee rate is required');
      }
      if (!walletSignature) {
        throw new Error('Wallet signature is required for RBF');
      }

      const response = await authenticatedApiClient.post<TransactionBroadcastResponse>(
        `${this.BASE_PATH}/${originalTxid}/rbf`,
        { newFeeRate, signature: walletSignature },
        undefined,
        { retries: 1, retryDelay: 2000 }
      );

      return response;
    } catch (error) {
      console.error(`Failed to replace transaction ${originalTxid} by fee:`, error);
      throw error;
    }
  }

  /**
   * Private helper methods
   */

  private static validateBroadcastRequest(request: TransactionBroadcastRequest): void {
    const errors: string[] = [];

    if (!request.rawTransaction || request.rawTransaction.trim().length === 0) {
      errors.push('Raw transaction is required');
    }

    if (!request.walletAddress || request.walletAddress.trim().length === 0) {
      errors.push('Wallet address is required');
    }

    // Validate hex format of raw transaction
    if (!/^[0-9A-Fa-f]+$/.test(request.rawTransaction)) {
      errors.push('Raw transaction must be in hexadecimal format');
    }

    if (errors.length > 0) {
      throw new Error(`Validation failed: ${errors.join(', ')}`);
    }
  }

  private static isValidTxid(txid: string): boolean {
    // Bitcoin transaction IDs are 64-character hexadecimal strings
    return /^[0-9A-Fa-f]{64}$/.test(txid);
  }

  /**
   * Utility methods
   */

  /**
   * Convert satoshis to BTC
   */
  static satoshisToBTC(satoshis: number): number {
    return satoshis / 100000000;
  }

  /**
   * Convert BTC to satoshis
   */
  static btcToSatoshis(btc: number): number {
    return Math.round(btc * 100000000);
  }

  /**
   * Format transaction value for display
   */
  static formatTransactionValue(
    satoshis: number,
    format: 'BTC' | 'sats' | 'both' = 'both'
  ): string {
    const btc = this.satoshisToBTC(satoshis);
    
    switch (format) {
      case 'BTC':
        return `${btc.toFixed(8)} BTC`;
      case 'sats':
        return `${satoshis.toLocaleString()} sats`;
      case 'both':
        return `${btc.toFixed(8)} BTC (${satoshis.toLocaleString()} sats)`;
      default:
        return `${btc.toFixed(8)} BTC`;
    }
  }

  /**
   * Estimate confirmation time based on fee rate
   */
  static estimateConfirmationTime(feeRate: number): string {
    if (feeRate >= 50) return '~10 minutes (next block)';
    if (feeRate >= 20) return '~20 minutes (1-2 blocks)';
    if (feeRate >= 10) return '~30 minutes (2-3 blocks)';
    if (feeRate >= 5) return '~1 hour (3-6 blocks)';
    if (feeRate >= 2) return '~2 hours (6-12 blocks)';
    return '~6+ hours (12+ blocks)';
  }

  /**
   * Get transaction priority based on fee rate
   */
  static getTransactionPriority(feeRate: number): 'low' | 'medium' | 'high' {
    if (feeRate >= 20) return 'high';
    if (feeRate >= 10) return 'medium';
    return 'low';
  }
}

export default TransactionsAPIService;