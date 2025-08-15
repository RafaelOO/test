/**
 * Transaction Redux Slice
 * Manages transaction queue, status tracking, and error handling
 */

import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import type { 
  TransactionState, 
  Transaction, 
  TransactionFee,
  CreateTransactionPayload,
  UpdateTransactionStatusPayload,
  RootState 
} from '../types';

// Mock transaction API service (replace with actual Bitcoin/API integration)
const transactionAPI = {
  getFeeEstimates: async (): Promise<TransactionFee> => {
    await new Promise(resolve => setTimeout(resolve, 300));
    
    // Mock fee estimates (satoshis per byte)
    return {
      slow: Math.floor(Math.random() * 5) + 1,     // 1-5 sat/byte
      standard: Math.floor(Math.random() * 10) + 5, // 5-15 sat/byte
      fast: Math.floor(Math.random() * 20) + 15     // 15-35 sat/byte
    };
  },

  createTransaction: async (payload: CreateTransactionPayload): Promise<Transaction> => {
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const transaction: Transaction = {
      id: Math.random().toString(36).substr(2, 9),
      type: payload.type,
      status: 'queued',
      confirmations: 0,
      fee: payload.fee,
      amount: payload.amount,
      stampId: payload.stampId,
      fromAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', // Mock from address
      toAddress: payload.toAddress,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      retryCount: 0,
      maxRetries: 3
    };

    return transaction;
  },

  broadcastTransaction: async (transactionId: string): Promise<{ txid: string }> => {
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Simulate potential broadcast failure
    if (Math.random() < 0.1) {
      throw new Error('Network error: Failed to broadcast transaction');
    }

    return {
      txid: Math.random().toString(36).substr(2, 64) // Mock txid
    };
  },

  retryTransaction: async (transactionId: string): Promise<{ txid: string }> => {
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    return {
      txid: Math.random().toString(36).substr(2, 64)
    };
  },

  cancelTransaction: async (transactionId: string): Promise<void> => {
    await new Promise(resolve => setTimeout(resolve, 300));
  },

  getTransactionStatus: async (txid: string): Promise<{ 
    status: Transaction['status']; 
    confirmations: number; 
    blockHeight?: number 
  }> => {
    await new Promise(resolve => setTimeout(resolve, 400));
    
    // Mock status check
    const confirmations = Math.floor(Math.random() * 7);
    const status: Transaction['status'] = confirmations === 0 ? 'pending' : 'confirmed';
    
    return {
      status,
      confirmations,
      blockHeight: confirmations > 0 ? 800000 + Math.floor(Math.random() * 1000) : undefined
    };
  }
};

// Initial state
const initialState: TransactionState = {
  transactions: [],
  queue: [],
  currentTransaction: null,
  fees: null,
  estimatedConfirmationTime: 10, // minutes
  loading: false,
  error: null
};

// Async thunks
export const fetchFeeEstimates = createAsyncThunk(
  'transaction/fetchFeeEstimates',
  async () => {
    const fees = await transactionAPI.getFeeEstimates();
    return fees;
  }
);

export const createTransaction = createAsyncThunk(
  'transaction/createTransaction',
  async (payload: CreateTransactionPayload) => {
    const transaction = await transactionAPI.createTransaction(payload);
    return transaction;
  }
);

export const broadcastTransaction = createAsyncThunk(
  'transaction/broadcastTransaction',
  async (transactionId: string, { getState, rejectWithValue }) => {
    try {
      const result = await transactionAPI.broadcastTransaction(transactionId);
      return { transactionId, txid: result.txid };
    } catch (error) {
      return rejectWithValue({
        transactionId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

export const retryTransaction = createAsyncThunk(
  'transaction/retryTransaction',
  async (transactionId: string, { getState, rejectWithValue }) => {
    const state = getState() as RootState;
    const transaction = state.transaction.transactions.find(t => t.id === transactionId);
    
    if (!transaction) {
      return rejectWithValue({ transactionId, error: 'Transaction not found' });
    }
    
    if (transaction.retryCount >= transaction.maxRetries) {
      return rejectWithValue({ transactionId, error: 'Maximum retries exceeded' });
    }
    
    try {
      const result = await transactionAPI.retryTransaction(transactionId);
      return { transactionId, txid: result.txid };
    } catch (error) {
      return rejectWithValue({
        transactionId,
        error: error instanceof Error ? error.message : 'Retry failed'
      });
    }
  }
);

export const cancelTransaction = createAsyncThunk(
  'transaction/cancelTransaction',
  async (transactionId: string) => {
    await transactionAPI.cancelTransaction(transactionId);
    return transactionId;
  }
);

export const checkTransactionStatus = createAsyncThunk(
  'transaction/checkTransactionStatus',
  async (txid: string) => {
    const status = await transactionAPI.getTransactionStatus(txid);
    return { txid, ...status };
  }
);

// Process transaction queue
export const processQueue = createAsyncThunk(
  'transaction/processQueue',
  async (_, { getState, dispatch }) => {
    const state = getState() as RootState;
    const queuedTransaction = state.transaction.queue[0];
    
    if (queuedTransaction && !state.transaction.currentTransaction) {
      // Start processing the next transaction
      dispatch(broadcastTransaction(queuedTransaction.id));
    }
  }
);

// Create slice
const transactionSlice = createSlice({
  name: 'transaction',
  initialState,
  reducers: {
    // Synchronous actions
    updateTransactionStatus: (state, action: PayloadAction<UpdateTransactionStatusPayload>) => {
      const transaction = state.transactions.find(t => t.id === action.payload.id);
      if (transaction) {
        transaction.status = action.payload.status;
        transaction.updatedAt = new Date().toISOString();
        
        if (action.payload.txid) transaction.txid = action.payload.txid;
        if (action.payload.blockHeight) transaction.blockHeight = action.payload.blockHeight;
        if (action.payload.confirmations !== undefined) transaction.confirmations = action.payload.confirmations;
        if (action.payload.errorMessage) transaction.errorMessage = action.payload.errorMessage;
      }
    },

    clearError: (state) => {
      state.error = null;
    },

    clearCompletedTransactions: (state) => {
      state.transactions = state.transactions.filter(
        t => t.status !== 'confirmed' && t.status !== 'failed'
      );
    },

    setCurrentTransaction: (state, action: PayloadAction<string | null>) => {
      if (action.payload) {
        const transaction = state.transactions.find(t => t.id === action.payload);
        state.currentTransaction = transaction || null;
      } else {
        state.currentTransaction = null;
      }
    },

    // Real-time status updates from WebSocket
    transactionConfirmed: (state, action: PayloadAction<{ 
      txid: string; 
      blockHeight: number; 
      confirmations: number 
    }>) => {
      const transaction = state.transactions.find(t => t.txid === action.payload.txid);
      if (transaction) {
        transaction.status = 'confirmed';
        transaction.blockHeight = action.payload.blockHeight;
        transaction.confirmations = action.payload.confirmations;
        transaction.updatedAt = new Date().toISOString();
        
        // Remove from current if it's the current transaction
        if (state.currentTransaction?.txid === action.payload.txid) {
          state.currentTransaction = null;
        }
      }
    },

    transactionFailed: (state, action: PayloadAction<{ 
      txid: string; 
      errorMessage: string 
    }>) => {
      const transaction = state.transactions.find(t => t.txid === action.payload.txid);
      if (transaction) {
        transaction.status = 'failed';
        transaction.errorMessage = action.payload.errorMessage;
        transaction.updatedAt = new Date().toISOString();
        
        // Remove from current if it's the current transaction
        if (state.currentTransaction?.txid === action.payload.txid) {
          state.currentTransaction = null;
        }
      }
    },

    // Queue management
    removeFromQueue: (state, action: PayloadAction<string>) => {
      state.queue = state.queue.filter(t => t.id !== action.payload);
    },

    reorderQueue: (state, action: PayloadAction<{ from: number; to: number }>) => {
      const { from, to } = action.payload;
      const [removed] = state.queue.splice(from, 1);
      state.queue.splice(to, 0, removed);
    }
  },
  extraReducers: (builder) => {
    // Fetch fee estimates
    builder
      .addCase(fetchFeeEstimates.fulfilled, (state, action) => {
        state.fees = action.payload;
        
        // Update estimated confirmation time based on network congestion
        const averageFee = (action.payload.slow + action.payload.standard + action.payload.fast) / 3;
        state.estimatedConfirmationTime = Math.max(5, Math.min(60, Math.floor(30 / (averageFee / 10))));
      })
      .addCase(fetchFeeEstimates.rejected, (state, action) => {
        state.error = action.error.message || 'Failed to fetch fee estimates';
      });

    // Create transaction
    builder
      .addCase(createTransaction.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createTransaction.fulfilled, (state, action) => {
        state.loading = false;
        state.transactions.push(action.payload);
        state.queue.push(action.payload);
      })
      .addCase(createTransaction.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to create transaction';
      });

    // Broadcast transaction
    builder
      .addCase(broadcastTransaction.pending, (state, action) => {
        const transaction = state.transactions.find(t => t.id === action.meta.arg);
        if (transaction) {
          transaction.status = 'broadcasting';
          transaction.updatedAt = new Date().toISOString();
          state.currentTransaction = transaction;
        }
        
        // Remove from queue
        state.queue = state.queue.filter(t => t.id !== action.meta.arg);
      })
      .addCase(broadcastTransaction.fulfilled, (state, action) => {
        const transaction = state.transactions.find(t => t.id === action.payload.transactionId);
        if (transaction) {
          transaction.status = 'pending';
          transaction.txid = action.payload.txid;
          transaction.updatedAt = new Date().toISOString();
        }
      })
      .addCase(broadcastTransaction.rejected, (state, action) => {
        const payload = action.payload as { transactionId: string; error: string };
        const transaction = state.transactions.find(t => t.id === payload.transactionId);
        
        if (transaction) {
          transaction.status = 'failed';
          transaction.errorMessage = payload.error;
          transaction.retryCount += 1;
          transaction.updatedAt = new Date().toISOString();
          
          // Add back to queue if retries available
          if (transaction.retryCount < transaction.maxRetries) {
            state.queue.unshift(transaction);
          }
        }
        
        state.currentTransaction = null;
      });

    // Retry transaction
    builder
      .addCase(retryTransaction.pending, (state, action) => {
        const transaction = state.transactions.find(t => t.id === action.meta.arg);
        if (transaction) {
          transaction.status = 'broadcasting';
          transaction.retryCount += 1;
          transaction.updatedAt = new Date().toISOString();
          state.currentTransaction = transaction;
        }
      })
      .addCase(retryTransaction.fulfilled, (state, action) => {
        const transaction = state.transactions.find(t => t.id === action.payload.transactionId);
        if (transaction) {
          transaction.status = 'pending';
          transaction.txid = action.payload.txid;
          transaction.errorMessage = undefined;
          transaction.updatedAt = new Date().toISOString();
        }
      })
      .addCase(retryTransaction.rejected, (state, action) => {
        const payload = action.payload as { transactionId: string; error: string };
        const transaction = state.transactions.find(t => t.id === payload.transactionId);
        
        if (transaction) {
          transaction.status = 'failed';
          transaction.errorMessage = payload.error;
          transaction.updatedAt = new Date().toISOString();
        }
        
        state.currentTransaction = null;
      });

    // Cancel transaction
    builder
      .addCase(cancelTransaction.fulfilled, (state, action) => {
        const transactionId = action.payload;
        
        // Remove from transactions
        state.transactions = state.transactions.filter(t => t.id !== transactionId);
        
        // Remove from queue
        state.queue = state.queue.filter(t => t.id !== transactionId);
        
        // Clear current if it's the cancelled transaction
        if (state.currentTransaction?.id === transactionId) {
          state.currentTransaction = null;
        }
      });

    // Check transaction status
    builder
      .addCase(checkTransactionStatus.fulfilled, (state, action) => {
        const transaction = state.transactions.find(t => t.txid === action.payload.txid);
        if (transaction) {
          transaction.status = action.payload.status;
          transaction.confirmations = action.payload.confirmations;
          if (action.payload.blockHeight) {
            transaction.blockHeight = action.payload.blockHeight;
          }
          transaction.updatedAt = new Date().toISOString();
        }
      });
  }
});

// Export actions
export const {
  updateTransactionStatus,
  clearError,
  clearCompletedTransactions,
  setCurrentTransaction,
  transactionConfirmed,
  transactionFailed,
  removeFromQueue,
  reorderQueue
} = transactionSlice.actions;

// Export reducer
export default transactionSlice.reducer;

// Selectors
export const selectTransactions = (state: RootState) => state.transaction.transactions;
export const selectTransactionQueue = (state: RootState) => state.transaction.queue;
export const selectCurrentTransaction = (state: RootState) => state.transaction.currentTransaction;
export const selectTransactionFees = (state: RootState) => state.transaction.fees;
export const selectEstimatedConfirmationTime = (state: RootState) => state.transaction.estimatedConfirmationTime;
export const selectTransactionLoading = (state: RootState) => state.transaction.loading;
export const selectTransactionError = (state: RootState) => state.transaction.error;

// Derived selectors
export const selectTransactionById = (state: RootState, id: string) =>
  state.transaction.transactions.find(t => t.id === id);

export const selectTransactionByTxid = (state: RootState, txid: string) =>
  state.transaction.transactions.find(t => t.txid === txid);

export const selectTransactionsByStatus = (state: RootState, status: Transaction['status']) =>
  state.transaction.transactions.filter(t => t.status === status);

export const selectTransactionsByType = (state: RootState, type: Transaction['type']) =>
  state.transaction.transactions.filter(t => t.type === type);

export const selectPendingTransactions = (state: RootState) =>
  state.transaction.transactions.filter(t => 
    t.status === 'queued' || t.status === 'broadcasting' || t.status === 'pending'
  );

export const selectFailedTransactions = (state: RootState) =>
  state.transaction.transactions.filter(t => t.status === 'failed');

export const selectRetryableTransactions = (state: RootState) =>
  state.transaction.transactions.filter(t => 
    t.status === 'failed' && t.retryCount < t.maxRetries
  );

export const selectTransactionStats = (state: RootState) => {
  const transactions = state.transaction.transactions;
  
  return {
    total: transactions.length,
    queued: transactions.filter(t => t.status === 'queued').length,
    broadcasting: transactions.filter(t => t.status === 'broadcasting').length,
    pending: transactions.filter(t => t.status === 'pending').length,
    confirmed: transactions.filter(t => t.status === 'confirmed').length,
    failed: transactions.filter(t => t.status === 'failed').length,
    queueLength: state.transaction.queue.length,
    processing: !!state.transaction.currentTransaction
  };
};

export const selectQueueStatus = (state: RootState) => ({
  isEmpty: state.transaction.queue.length === 0,
  length: state.transaction.queue.length,
  isProcessing: !!state.transaction.currentTransaction,
  nextTransaction: state.transaction.queue[0] || null
});