/**
 * Unit tests for transaction slice
 */

import { configureStore } from '@reduxjs/toolkit';
import transactionReducer, {
  updateTransactionStatus,
  clearError,
  clearCompletedTransactions,
  setCurrentTransaction,
  transactionConfirmed,
  transactionFailed,
  removeFromQueue,
  reorderQueue,
  fetchFeeEstimates,
  createTransaction,
  broadcastTransaction,
  retryTransaction,
  cancelTransaction,
  checkTransactionStatus,
  selectTransactions,
  selectTransactionQueue,
  selectCurrentTransaction,
  selectTransactionFees,
  selectTransactionById,
  selectTransactionStats,
  selectQueueStatus
} from '../transaction/transactionSlice';
import type { TransactionState, Transaction, TransactionFee, RootState } from '../types';

// Mock store for testing
const createMockStore = (initialState?: Partial<TransactionState>) => {
  return configureStore({
    reducer: {
      transaction: transactionReducer
    },
    preloadedState: {
      transaction: {
        transactions: [],
        queue: [],
        currentTransaction: null,
        fees: null,
        estimatedConfirmationTime: 10,
        loading: false,
        error: null,
        ...initialState
      }
    }
  });
};

const mockTransaction: Transaction = {
  id: '1',
  type: 'stamp',
  status: 'queued',
  confirmations: 0,
  fee: 0.0001,
  amount: 0,
  stampId: 'stamp123',
  fromAddress: 'bc1qtest',
  createdAt: '2023-01-01T00:00:00Z',
  updatedAt: '2023-01-01T00:00:00Z',
  retryCount: 0,
  maxRetries: 3
};

const mockFees: TransactionFee = {
  slow: 1,
  standard: 5,
  fast: 15
};

describe('transactionSlice', () => {
  describe('reducers', () => {
    it('should handle updateTransactionStatus', () => {
      const store = createMockStore({ transactions: [mockTransaction] });
      
      store.dispatch(updateTransactionStatus({
        id: '1',
        status: 'confirmed',
        txid: 'abc123',
        blockHeight: 800000,
        confirmations: 6
      }));
      
      const state = store.getState().transaction;
      expect(state.transactions[0].status).toBe('confirmed');
      expect(state.transactions[0].txid).toBe('abc123');
      expect(state.transactions[0].blockHeight).toBe(800000);
      expect(state.transactions[0].confirmations).toBe(6);
    });

    it('should handle clearError', () => {
      const store = createMockStore({ error: 'Test error' });
      
      store.dispatch(clearError());
      
      const state = store.getState().transaction;
      expect(state.error).toBeNull();
    });

    it('should handle clearCompletedTransactions', () => {
      const transactions = [
        { ...mockTransaction, id: '1', status: 'confirmed' as const },
        { ...mockTransaction, id: '2', status: 'failed' as const },
        { ...mockTransaction, id: '3', status: 'pending' as const }
      ];
      const store = createMockStore({ transactions });
      
      store.dispatch(clearCompletedTransactions());
      
      const state = store.getState().transaction;
      expect(state.transactions).toHaveLength(1);
      expect(state.transactions[0].id).toBe('3');
    });

    it('should handle setCurrentTransaction', () => {
      const store = createMockStore({ transactions: [mockTransaction] });
      
      store.dispatch(setCurrentTransaction('1'));
      
      const state = store.getState().transaction;
      expect(state.currentTransaction).toEqual(mockTransaction);
    });

    it('should handle setCurrentTransaction with null', () => {
      const store = createMockStore({ 
        transactions: [mockTransaction],
        currentTransaction: mockTransaction 
      });
      
      store.dispatch(setCurrentTransaction(null));
      
      const state = store.getState().transaction;
      expect(state.currentTransaction).toBeNull();
    });

    it('should handle transactionConfirmed', () => {
      const transactionWithTxid = { ...mockTransaction, txid: 'abc123' };
      const store = createMockStore({ 
        transactions: [transactionWithTxid],
        currentTransaction: transactionWithTxid
      });
      
      store.dispatch(transactionConfirmed({
        txid: 'abc123',
        blockHeight: 800000,
        confirmations: 6
      }));
      
      const state = store.getState().transaction;
      expect(state.transactions[0].status).toBe('confirmed');
      expect(state.transactions[0].blockHeight).toBe(800000);
      expect(state.transactions[0].confirmations).toBe(6);
      expect(state.currentTransaction).toBeNull();
    });

    it('should handle transactionFailed', () => {
      const transactionWithTxid = { ...mockTransaction, txid: 'abc123' };
      const store = createMockStore({ 
        transactions: [transactionWithTxid],
        currentTransaction: transactionWithTxid
      });
      
      store.dispatch(transactionFailed({
        txid: 'abc123',
        errorMessage: 'Transaction failed'
      }));
      
      const state = store.getState().transaction;
      expect(state.transactions[0].status).toBe('failed');
      expect(state.transactions[0].errorMessage).toBe('Transaction failed');
      expect(state.currentTransaction).toBeNull();
    });

    it('should handle removeFromQueue', () => {
      const store = createMockStore({ queue: [mockTransaction] });
      
      store.dispatch(removeFromQueue('1'));
      
      const state = store.getState().transaction;
      expect(state.queue).toHaveLength(0);
    });

    it('should handle reorderQueue', () => {
      const queue = [
        { ...mockTransaction, id: '1' },
        { ...mockTransaction, id: '2' },
        { ...mockTransaction, id: '3' }
      ];
      const store = createMockStore({ queue });
      
      store.dispatch(reorderQueue({ from: 0, to: 2 }));
      
      const state = store.getState().transaction;
      expect(state.queue[0].id).toBe('2');
      expect(state.queue[1].id).toBe('3');
      expect(state.queue[2].id).toBe('1');
    });
  });

  describe('async thunks', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('should handle fetchFeeEstimates fulfilled', () => {
      const store = createMockStore();
      
      store.dispatch(fetchFeeEstimates.fulfilled(mockFees, ''));
      
      const state = store.getState().transaction;
      expect(state.fees).toEqual(mockFees);
      expect(state.estimatedConfirmationTime).toBeGreaterThanOrEqual(5);
      expect(state.estimatedConfirmationTime).toBeLessThanOrEqual(60);
    });

    it('should handle fetchFeeEstimates rejected', () => {
      const store = createMockStore();
      const error = new Error('Failed to fetch fees');
      
      store.dispatch(fetchFeeEstimates.rejected(error, ''));
      
      const state = store.getState().transaction;
      expect(state.error).toBe('Failed to fetch fees');
    });

    it('should handle createTransaction fulfilled', () => {
      const store = createMockStore();
      
      store.dispatch(createTransaction.fulfilled(mockTransaction, '', {
        type: 'stamp',
        stampId: 'stamp123',
        fee: 0.0001
      }));
      
      const state = store.getState().transaction;
      expect(state.loading).toBe(false);
      expect(state.transactions).toContain(mockTransaction);
      expect(state.queue).toContain(mockTransaction);
    });

    it('should handle broadcastTransaction pending', () => {
      const store = createMockStore({ 
        transactions: [mockTransaction],
        queue: [mockTransaction] 
      });
      
      store.dispatch(broadcastTransaction.pending('', '1'));
      
      const state = store.getState().transaction;
      expect(state.transactions[0].status).toBe('broadcasting');
      expect(state.currentTransaction).toEqual({
        ...mockTransaction,
        status: 'broadcasting',
        updatedAt: expect.any(String)
      });
      expect(state.queue).toHaveLength(0);
    });

    it('should handle broadcastTransaction fulfilled', () => {
      const transaction = { ...mockTransaction, status: 'broadcasting' as const };
      const store = createMockStore({ transactions: [transaction] });
      
      store.dispatch(broadcastTransaction.fulfilled(
        { transactionId: '1', txid: 'abc123' },
        '',
        '1'
      ));
      
      const state = store.getState().transaction;
      expect(state.transactions[0].status).toBe('pending');
      expect(state.transactions[0].txid).toBe('abc123');
    });

    it('should handle broadcastTransaction rejected', () => {
      const transaction = { ...mockTransaction, status: 'broadcasting' as const };
      const store = createMockStore({ transactions: [transaction] });
      
      const error = { transactionId: '1', error: 'Broadcast failed' };
      store.dispatch(broadcastTransaction.rejected(null, '', '1', error));
      
      const state = store.getState().transaction;
      expect(state.transactions[0].status).toBe('failed');
      expect(state.transactions[0].errorMessage).toBe('Broadcast failed');
      expect(state.transactions[0].retryCount).toBe(1);
      expect(state.currentTransaction).toBeNull();
      expect(state.queue).toContain(state.transactions[0]); // Added back to queue
    });

    it('should handle retryTransaction fulfilled', () => {
      const transaction = { ...mockTransaction, retryCount: 1, status: 'failed' as const };
      const store = createMockStore({ transactions: [transaction] });
      
      store.dispatch(retryTransaction.fulfilled(
        { transactionId: '1', txid: 'abc123' },
        '',
        '1'
      ));
      
      const state = store.getState().transaction;
      expect(state.transactions[0].status).toBe('pending');
      expect(state.transactions[0].txid).toBe('abc123');
      expect(state.transactions[0].errorMessage).toBeUndefined();
    });

    it('should handle cancelTransaction fulfilled', () => {
      const store = createMockStore({ 
        transactions: [mockTransaction],
        queue: [mockTransaction],
        currentTransaction: mockTransaction
      });
      
      store.dispatch(cancelTransaction.fulfilled('1', '', '1'));
      
      const state = store.getState().transaction;
      expect(state.transactions).toHaveLength(0);
      expect(state.queue).toHaveLength(0);
      expect(state.currentTransaction).toBeNull();
    });

    it('should handle checkTransactionStatus fulfilled', () => {
      const transactionWithTxid = { ...mockTransaction, txid: 'abc123' };
      const store = createMockStore({ transactions: [transactionWithTxid] });
      
      store.dispatch(checkTransactionStatus.fulfilled({
        txid: 'abc123',
        status: 'confirmed',
        confirmations: 6,
        blockHeight: 800000
      }, '', 'abc123'));
      
      const state = store.getState().transaction;
      expect(state.transactions[0].status).toBe('confirmed');
      expect(state.transactions[0].confirmations).toBe(6);
      expect(state.transactions[0].blockHeight).toBe(800000);
    });
  });

  describe('selectors', () => {
    const mockState: RootState = {
      transaction: {
        transactions: [
          { ...mockTransaction, id: '1', status: 'queued' },
          { ...mockTransaction, id: '2', status: 'pending' },
          { ...mockTransaction, id: '3', status: 'confirmed' },
          { ...mockTransaction, id: '4', status: 'failed', retryCount: 1 }
        ],
        queue: [{ ...mockTransaction, id: '1' }],
        currentTransaction: { ...mockTransaction, id: '2' },
        fees: mockFees,
        estimatedConfirmationTime: 15,
        loading: false,
        error: null
      },
      stamps: {} as any,
      wallet: {} as any,
      analytics: {} as any
    };

    it('should select transactions', () => {
      expect(selectTransactions(mockState)).toHaveLength(4);
    });

    it('should select transaction queue', () => {
      expect(selectTransactionQueue(mockState)).toHaveLength(1);
    });

    it('should select current transaction', () => {
      expect(selectCurrentTransaction(mockState)?.id).toBe('2');
    });

    it('should select transaction fees', () => {
      expect(selectTransactionFees(mockState)).toEqual(mockFees);
    });

    it('should select transaction by id', () => {
      expect(selectTransactionById(mockState, '3')?.status).toBe('confirmed');
      expect(selectTransactionById(mockState, 'nonexistent')).toBeUndefined();
    });

    it('should select transaction stats', () => {
      const stats = selectTransactionStats(mockState);
      expect(stats).toEqual({
        total: 4,
        queued: 1,
        broadcasting: 0,
        pending: 1,
        confirmed: 1,
        failed: 1,
        queueLength: 1,
        processing: true
      });
    });

    it('should select queue status', () => {
      const queueStatus = selectQueueStatus(mockState);
      expect(queueStatus).toEqual({
        isEmpty: false,
        length: 1,
        isProcessing: true,
        nextTransaction: { ...mockTransaction, id: '1' }
      });
    });

    it('should select empty queue status', () => {
      const emptyQueueState = {
        ...mockState,
        transaction: {
          ...mockState.transaction,
          queue: [],
          currentTransaction: null
        }
      };
      
      const queueStatus = selectQueueStatus(emptyQueueState);
      expect(queueStatus).toEqual({
        isEmpty: true,
        length: 0,
        isProcessing: false,
        nextTransaction: null
      });
    });
  });
});