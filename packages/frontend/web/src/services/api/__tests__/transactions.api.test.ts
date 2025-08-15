import TransactionsAPIService from '../transactions.api';
import apiClient from '../client';
import {
  TransactionResponse,
  TransactionBroadcastRequest,
  TransactionBroadcastResponse,
  BalanceResponse,
  NetworkStatus,
  UTXO
} from '../types';

// Mock the API client
jest.mock('../client');
const mockedApiClient = apiClient as jest.Mocked<typeof apiClient>;

describe('TransactionsAPIService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getTransaction', () => {
    const validTxid = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    
    const mockTransactionResponse: TransactionResponse = {
      txid: validTxid,
      status: 'confirmed',
      confirmations: 6,
      blockHeight: 800000,
      blockHash: 'block-hash',
      timestamp: '2024-01-01T00:00:00Z',
      fee: {
        btc: 0.0001,
        satoshis: 10000,
        feeRate: 10
      },
      inputs: [{
        txid: validTxid,
        vout: 0,
        value: 100000,
        address: 'bc1test123'
      }],
      outputs: [{
        value: 90000,
        address: 'bc1test456',
        scriptPubKey: 'script'
      }],
      size: 225,
      virtualSize: 144,
      weight: 576
    };

    it('should get transaction by valid txid', async () => {
      mockedApiClient.get.mockResolvedValue({
        success: true,
        data: mockTransactionResponse
      });

      const result = await TransactionsAPIService.getTransaction(validTxid);

      expect(mockedApiClient.get).toHaveBeenCalledWith(
        `/transactions/${validTxid}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      expect(result.data).toEqual(mockTransactionResponse);
    });

    it('should throw error for invalid txid format', async () => {
      await expect(TransactionsAPIService.getTransaction('invalid-txid'))
        .rejects
        .toThrow('Valid transaction ID is required');
    });

    it('should throw error for empty txid', async () => {
      await expect(TransactionsAPIService.getTransaction(''))
        .rejects
        .toThrow('Valid transaction ID is required');
    });
  });

  describe('getTransactionStatus', () => {
    const validTxid = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

    it('should get transaction status', async () => {
      const mockStatusResponse = {
        txid: validTxid,
        status: 'confirmed',
        confirmations: 3,
        blockHeight: 800000,
        estimatedConfirmationTime: '~10 minutes'
      };

      mockedApiClient.get.mockResolvedValue({
        success: true,
        data: mockStatusResponse
      });

      const result = await TransactionsAPIService.getTransactionStatus(validTxid);

      expect(mockedApiClient.get).toHaveBeenCalledWith(
        `/transactions/${validTxid}/status`,
        undefined,
        { retries: 5, retryDelay: 500 }
      );

      expect(result.data).toEqual(mockStatusResponse);
    });
  });

  describe('monitorTransaction', () => {
    const validTxid = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should monitor transaction status with polling', async () => {
      const onStatusUpdate = jest.fn();
      const mockTransaction: TransactionResponse = {
        txid: validTxid,
        status: 'pending',
        confirmations: 0,
        fee: { btc: 0.0001, satoshis: 10000, feeRate: 10 },
        inputs: [],
        outputs: [],
        size: 225,
        virtualSize: 144,
        weight: 576
      };

      mockedApiClient.get.mockResolvedValue({
        success: true,
        data: mockTransaction
      });

      const { stop } = await TransactionsAPIService.monitorTransaction(
        validTxid,
        onStatusUpdate,
        { interval: 1000, stopOnConfirmed: false }
      );

      // Fast forward time to trigger polling
      jest.advanceTimersByTime(2000);

      expect(onStatusUpdate).toHaveBeenCalledWith(mockTransaction);
      
      // Clean up
      stop();
    });

    it('should stop monitoring when transaction is confirmed', async () => {
      const onStatusUpdate = jest.fn();
      const confirmedTransaction: TransactionResponse = {
        txid: validTxid,
        status: 'confirmed',
        confirmations: 1,
        fee: { btc: 0.0001, satoshis: 10000, feeRate: 10 },
        inputs: [],
        outputs: [],
        size: 225,
        virtualSize: 144,
        weight: 576
      };

      mockedApiClient.get.mockResolvedValue({
        success: true,
        data: confirmedTransaction
      });

      const { stop } = await TransactionsAPIService.monitorTransaction(
        validTxid,
        onStatusUpdate,
        { interval: 1000, stopOnConfirmed: true }
      );

      // Should stop automatically when confirmed
      expect(onStatusUpdate).toHaveBeenCalledWith(confirmedTransaction);
    });
  });

  describe('broadcastTransaction', () => {
    const mockBroadcastRequest: TransactionBroadcastRequest = {
      rawTransaction: '0200000001abcdef...',
      walletAddress: 'bc1test123',
      metadata: {
        purpose: 'stamp creation',
        notes: 'Test transaction'
      }
    };

    const mockBroadcastResponse: TransactionBroadcastResponse = {
      txid: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      success: true,
      message: 'Transaction broadcast successfully',
      estimatedConfirmationTime: '~20 minutes'
    };

    it('should broadcast transaction successfully', async () => {
      mockedApiClient.post.mockResolvedValue({
        success: true,
        data: mockBroadcastResponse
      });

      const result = await TransactionsAPIService.broadcastTransaction(mockBroadcastRequest);

      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/transactions/broadcast',
        mockBroadcastRequest,
        undefined,
        { retries: 2, retryDelay: 2000 }
      );

      expect(result.data).toEqual(mockBroadcastResponse);
    });

    it('should validate broadcast request', async () => {
      const invalidRequest = {
        ...mockBroadcastRequest,
        rawTransaction: '' // Invalid: empty raw transaction
      };

      await expect(TransactionsAPIService.broadcastTransaction(invalidRequest))
        .rejects
        .toThrow('Validation failed: Raw transaction is required');
    });

    it('should validate hex format of raw transaction', async () => {
      const invalidRequest = {
        ...mockBroadcastRequest,
        rawTransaction: 'invalid-hex-string'
      };

      await expect(TransactionsAPIService.broadcastTransaction(invalidRequest))
        .rejects
        .toThrow('Raw transaction must be in hexadecimal format');
    });
  });

  describe('getWalletBalance', () => {
    const walletAddress = 'bc1test123';
    const mockBalanceResponse: BalanceResponse = {
      confirmed: 100000,
      unconfirmed: 50000,
      total: 150000,
      btc: {
        confirmed: 0.001,
        unconfirmed: 0.0005,
        total: 0.0015
      },
      usd: {
        confirmed: 45,
        unconfirmed: 22.5,
        total: 67.5
      },
      utxos: []
    };

    it('should get wallet balance', async () => {
      mockedApiClient.get.mockResolvedValue({
        success: true,
        data: mockBalanceResponse
      });

      const result = await TransactionsAPIService.getWalletBalance(walletAddress);

      expect(mockedApiClient.get).toHaveBeenCalledWith(
        `/wallet/${walletAddress}/balance`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      expect(result.data).toEqual(mockBalanceResponse);
    });

    it('should throw error for empty wallet address', async () => {
      await expect(TransactionsAPIService.getWalletBalance(''))
        .rejects
        .toThrow('Wallet address is required');
    });
  });

  describe('getUTXOs', () => {
    const walletAddress = 'bc1test123';
    const mockUTXOs: UTXO[] = [
      {
        txid: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        vout: 0,
        value: 100000,
        scriptPubKey: 'script',
        address: walletAddress,
        confirmations: 6,
        spendable: true
      }
    ];

    it('should get UTXOs with default options', async () => {
      mockedApiClient.get.mockResolvedValue({
        success: true,
        data: mockUTXOs
      });

      const result = await TransactionsAPIService.getUTXOs(walletAddress);

      expect(mockedApiClient.get).toHaveBeenCalledWith(
        expect.stringContaining(`/wallet/${walletAddress}/utxos`),
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      expect(result.data).toEqual(mockUTXOs);
    });

    it('should get UTXOs with filters', async () => {
      mockedApiClient.get.mockResolvedValue({
        success: true,
        data: mockUTXOs
      });

      const options = {
        minConfirmations: 3,
        includeMempool: false,
        minValue: 10000,
        maxValue: 1000000
      };

      const result = await TransactionsAPIService.getUTXOs(walletAddress, options);

      const callArgs = mockedApiClient.get.mock.calls[0];
      const url = callArgs[0];
      expect(url).toContain('minConfirmations=3');
      expect(url).toContain('includeMempool=false');
      expect(url).toContain('minValue=10000');
      expect(url).toContain('maxValue=1000000');
    });
  });

  describe('getNetworkStatus', () => {
    const mockNetworkStatus: NetworkStatus = {
      connected: true,
      network: 'testnet',
      blockHeight: 800000,
      blockHash: 'block-hash',
      difficulty: 123456789,
      hashRate: 987654321,
      mempoolSize: 5000,
      feeEstimates: {
        fast: 20,
        medium: 10,
        slow: 5,
        minimum: 1
      },
      averageBlockTime: 600,
      nodeVersion: '0.21.1',
      protocolVersion: 70016,
      lastBlockTime: '2024-01-01T00:00:00Z'
    };

    it('should get network status', async () => {
      mockedApiClient.get.mockResolvedValue({
        success: true,
        data: mockNetworkStatus
      });

      const result = await TransactionsAPIService.getNetworkStatus();

      expect(mockedApiClient.get).toHaveBeenCalledWith(
        '/wallet/network/status',
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      expect(result.data).toEqual(mockNetworkStatus);
    });
  });

  describe('estimateTransactionFee', () => {
    const inputs = [
      { txid: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef', vout: 0, value: 100000 }
    ];
    const outputs = [
      { address: 'bc1test456', value: 90000 }
    ];

    it('should estimate transaction fee', async () => {
      const mockEstimate = {
        estimatedFee: 2250,
        estimatedSize: 225,
        feeRate: 10,
        recommendation: 'medium' as const
      };

      mockedApiClient.post.mockResolvedValue({
        success: true,
        data: mockEstimate
      });

      const result = await TransactionsAPIService.estimateTransactionFee(inputs, outputs, 10);

      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/transactions/estimate-fee',
        { inputs, outputs, feeRate: 10 },
        undefined,
        { retries: 2, retryDelay: 1000 }
      );

      expect(result.data).toEqual(mockEstimate);
    });

    it('should throw error for empty inputs', async () => {
      await expect(TransactionsAPIService.estimateTransactionFee([], outputs))
        .rejects
        .toThrow('At least one input is required');
    });

    it('should throw error for empty outputs', async () => {
      await expect(TransactionsAPIService.estimateTransactionFee(inputs, []))
        .rejects
        .toThrow('At least one output is required');
    });
  });

  describe('validateAddress', () => {
    it('should validate Bitcoin address', async () => {
      const address = 'bc1test123';
      const mockValidation = {
        isValid: true,
        isScript: false,
        isWitness: true,
        scriptType: 'witness_v0_keyhash',
        network: 'testnet' as const
      };

      mockedApiClient.post.mockResolvedValue({
        success: true,
        data: mockValidation
      });

      const result = await TransactionsAPIService.validateAddress(address);

      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/wallet/validate-address',
        { address },
        undefined,
        { retries: 2, retryDelay: 500 }
      );

      expect(result.data).toEqual(mockValidation);
    });

    it('should throw error for empty address', async () => {
      await expect(TransactionsAPIService.validateAddress(''))
        .rejects
        .toThrow('Address is required');
    });
  });

  describe('batchGetTransactions', () => {
    const validTxids = [
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      '1123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
    ];

    it('should get multiple transactions in batch', async () => {
      const mockBatchResponse = {
        [validTxids[0]]: { txid: validTxids[0], status: 'confirmed' },
        [validTxids[1]]: { txid: validTxids[1], status: 'pending' }
      };

      mockedApiClient.post.mockResolvedValue({
        success: true,
        data: mockBatchResponse
      });

      const result = await TransactionsAPIService.batchGetTransactions(validTxids);

      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/transactions/batch',
        { txids: validTxids },
        undefined,
        { retries: 2, retryDelay: 2000 }
      );

      expect(result.data).toEqual(mockBatchResponse);
    });

    it('should throw error for empty txids array', async () => {
      await expect(TransactionsAPIService.batchGetTransactions([]))
        .rejects
        .toThrow('At least one transaction ID is required');
    });

    it('should throw error for too many txids', async () => {
      const tooManyTxids = Array.from({ length: 101 }, (_, i) => 
        `0${i.toString().padStart(63, '0')}`
      );

      await expect(TransactionsAPIService.batchGetTransactions(tooManyTxids))
        .rejects
        .toThrow('Maximum 100 transactions can be queried in a batch');
    });

    it('should throw error for invalid txids', async () => {
      const invalidTxids = ['invalid-txid-1', 'invalid-txid-2'];

      await expect(TransactionsAPIService.batchGetTransactions(invalidTxids))
        .rejects
        .toThrow('Invalid transaction IDs');
    });
  });

  describe('Utility Methods', () => {
    describe('satoshisToBTC', () => {
      it('should convert satoshis to BTC', () => {
        expect(TransactionsAPIService.satoshisToBTC(100000000)).toBe(1);
        expect(TransactionsAPIService.satoshisToBTC(50000000)).toBe(0.5);
        expect(TransactionsAPIService.satoshisToBTC(1)).toBe(0.00000001);
      });
    });

    describe('btcToSatoshis', () => {
      it('should convert BTC to satoshis', () => {
        expect(TransactionsAPIService.btcToSatoshis(1)).toBe(100000000);
        expect(TransactionsAPIService.btcToSatoshis(0.5)).toBe(50000000);
        expect(TransactionsAPIService.btcToSatoshis(0.00000001)).toBe(1);
      });
    });

    describe('formatTransactionValue', () => {
      it('should format value in BTC', () => {
        const result = TransactionsAPIService.formatTransactionValue(100000000, 'BTC');
        expect(result).toBe('1.00000000 BTC');
      });

      it('should format value in satoshis', () => {
        const result = TransactionsAPIService.formatTransactionValue(100000000, 'sats');
        expect(result).toBe('100,000,000 sats');
      });

      it('should format value in both formats', () => {
        const result = TransactionsAPIService.formatTransactionValue(100000000, 'both');
        expect(result).toBe('1.00000000 BTC (100,000,000 sats)');
      });
    });

    describe('estimateConfirmationTime', () => {
      it('should estimate confirmation time based on fee rate', () => {
        expect(TransactionsAPIService.estimateConfirmationTime(50)).toBe('~10 minutes (next block)');
        expect(TransactionsAPIService.estimateConfirmationTime(20)).toBe('~20 minutes (1-2 blocks)');
        expect(TransactionsAPIService.estimateConfirmationTime(10)).toBe('~30 minutes (2-3 blocks)');
        expect(TransactionsAPIService.estimateConfirmationTime(1)).toBe('~6+ hours (12+ blocks)');
      });
    });

    describe('getTransactionPriority', () => {
      it('should determine transaction priority from fee rate', () => {
        expect(TransactionsAPIService.getTransactionPriority(25)).toBe('high');
        expect(TransactionsAPIService.getTransactionPriority(15)).toBe('medium');
        expect(TransactionsAPIService.getTransactionPriority(5)).toBe('low');
      });
    });
  });
});