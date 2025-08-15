/**
 * Wallet Redux Slice
 * Manages wallet connection, provider management, and balance tracking
 */

import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import type { 
  WalletState, 
  WalletProvider, 
  WalletBalance, 
  ConnectWalletPayload,
  UpdateBalancePayload,
  RootState 
} from '../types';

// Mock wallet API service (replace with actual wallet integration)
const walletAPI = {
  getAvailableProviders: async (): Promise<WalletProvider[]> => {
    // Simulate checking installed wallets
    await new Promise(resolve => setTimeout(resolve, 200));
    
    const providers: WalletProvider[] = [
      {
        id: 'xverse',
        name: 'Xverse',
        icon: '/icons/xverse.png',
        installed: typeof window !== 'undefined' && !!(window as any).xverse,
        connected: false
      },
      {
        id: 'leather',
        name: 'Leather',
        icon: '/icons/leather.png',
        installed: typeof window !== 'undefined' && !!(window as any).hiro,
        connected: false
      },
      {
        id: 'unisat',
        name: 'UniSat',
        icon: '/icons/unisat.png',
        installed: typeof window !== 'undefined' && !!(window as any).unisat,
        connected: false
      }
    ];

    return providers;
  },

  connectWallet: async (providerId: string): Promise<{ address: string; publicKey: string }> => {
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Mock connection
    switch (providerId) {
      case 'xverse':
        if (!(window as any).xverse) throw new Error('Xverse not installed');
        return {
          address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
          publicKey: '02f6e1e37691b8ec906844c92f38b6b13b9d3f2d8a4b6a5c7e8f9a0b1c2d3e4f5'
        };
      
      case 'leather':
        if (!(window as any).hiro) throw new Error('Leather not installed');
        return {
          address: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
          publicKey: '03e2b7d1f8a6b3c7e9d2f5a8b4c6e1d3f7a9b2c5e8d1f4a7b9c3e6d2f5a8b1c4'
        };
      
      case 'unisat':
        if (!(window as any).unisat) throw new Error('UniSat not installed');
        return {
          address: 'bc1qrp33g0q4c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3qccfmv3',
          publicKey: '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798'
        };
      
      default:
        throw new Error(`Unknown provider: ${providerId}`);
    }
  },

  disconnectWallet: async (): Promise<void> => {
    await new Promise(resolve => setTimeout(resolve, 300));
  },

  getBalance: async (address: string): Promise<WalletBalance> => {
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Mock balance
    return {
      confirmed: Math.random() * 0.1,
      unconfirmed: Math.random() * 0.01,
      total: Math.random() * 0.11
    };
  }
};

// Initial state
const initialState: WalletState = {
  isConnected: false,
  provider: null,
  address: null,
  publicKey: null,
  balance: null,
  providers: [],
  connectionAttempts: 0,
  lastConnected: null,
  loading: false,
  error: null
};

// Async thunks
export const fetchAvailableProviders = createAsyncThunk(
  'wallet/fetchAvailableProviders',
  async () => {
    const providers = await walletAPI.getAvailableProviders();
    return providers;
  }
);

export const connectWallet = createAsyncThunk(
  'wallet/connectWallet',
  async (payload: ConnectWalletPayload, { getState, dispatch }) => {
    const state = getState() as RootState;
    const provider = state.wallet.providers.find(p => p.id === payload.providerId);
    
    if (!provider) {
      throw new Error('Provider not found');
    }
    
    if (!provider.installed) {
      throw new Error(`${provider.name} is not installed`);
    }

    const connection = await walletAPI.connectWallet(payload.providerId);
    
    // Fetch balance after connection
    dispatch(fetchBalance(connection.address));
    
    return {
      provider,
      connection,
      timestamp: new Date().toISOString()
    };
  }
);

export const disconnectWallet = createAsyncThunk(
  'wallet/disconnectWallet',
  async () => {
    await walletAPI.disconnectWallet();
  }
);

export const fetchBalance = createAsyncThunk(
  'wallet/fetchBalance',
  async (address: string) => {
    const balance = await walletAPI.getBalance(address);
    return balance;
  }
);

// Create slice
const walletSlice = createSlice({
  name: 'wallet',
  initialState,
  reducers: {
    // Synchronous actions
    updateBalance: (state, action: PayloadAction<UpdateBalancePayload>) => {
      state.balance = action.payload.balance;
    },

    clearError: (state) => {
      state.error = null;
    },

    incrementConnectionAttempts: (state) => {
      state.connectionAttempts += 1;
    },

    resetConnectionAttempts: (state) => {
      state.connectionAttempts = 0;
    },

    // Provider status updates
    updateProviderStatus: (state, action: PayloadAction<{ providerId: string; installed: boolean }>) => {
      const provider = state.providers.find(p => p.id === action.payload.providerId);
      if (provider) {
        provider.installed = action.payload.installed;
      }
    },

    // Real-time balance updates
    balanceUpdated: (state, action: PayloadAction<WalletBalance>) => {
      state.balance = action.payload;
    },

    // Connection state changes
    connectionStatusChanged: (state, action: PayloadAction<boolean>) => {
      if (!action.payload) {
        // Disconnected
        state.isConnected = false;
        state.provider = null;
        state.address = null;
        state.publicKey = null;
        state.balance = null;
      }
    }
  },
  extraReducers: (builder) => {
    // Fetch available providers
    builder
      .addCase(fetchAvailableProviders.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAvailableProviders.fulfilled, (state, action) => {
        state.loading = false;
        state.providers = action.payload;
      })
      .addCase(fetchAvailableProviders.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to fetch wallet providers';
      });

    // Connect wallet
    builder
      .addCase(connectWallet.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.connectionAttempts += 1;
      })
      .addCase(connectWallet.fulfilled, (state, action) => {
        state.loading = false;
        state.isConnected = true;
        state.provider = action.payload.provider;
        state.address = action.payload.connection.address;
        state.publicKey = action.payload.connection.publicKey;
        state.lastConnected = action.payload.timestamp;
        state.connectionAttempts = 0;
        
        // Update provider connection status
        const providerIndex = state.providers.findIndex(p => p.id === action.payload.provider.id);
        if (providerIndex !== -1) {
          state.providers[providerIndex].connected = true;
        }
      })
      .addCase(connectWallet.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to connect wallet';
        
        // Don't increment connection attempts on user rejection
        if (!action.error.message?.includes('rejected') && !action.error.message?.includes('cancelled')) {
          state.connectionAttempts += 1;
        }
      });

    // Disconnect wallet
    builder
      .addCase(disconnectWallet.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(disconnectWallet.fulfilled, (state) => {
        state.loading = false;
        state.isConnected = false;
        state.address = null;
        state.publicKey = null;
        state.balance = null;
        
        // Update all providers to disconnected
        state.providers.forEach(provider => {
          provider.connected = false;
        });
        
        if (state.provider) {
          state.provider.connected = false;
          state.provider = null;
        }
      })
      .addCase(disconnectWallet.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to disconnect wallet';
      });

    // Fetch balance
    builder
      .addCase(fetchBalance.pending, (state) => {
        // Don't set loading for balance updates to avoid UI flicker
      })
      .addCase(fetchBalance.fulfilled, (state, action) => {
        state.balance = action.payload;
      })
      .addCase(fetchBalance.rejected, (state, action) => {
        state.error = action.error.message || 'Failed to fetch balance';
      });
  }
});

// Export actions
export const {
  updateBalance,
  clearError,
  incrementConnectionAttempts,
  resetConnectionAttempts,
  updateProviderStatus,
  balanceUpdated,
  connectionStatusChanged
} = walletSlice.actions;

// Export reducer
export default walletSlice.reducer;

// Selectors
export const selectWalletConnected = (state: RootState) => state.wallet.isConnected;
export const selectWalletProvider = (state: RootState) => state.wallet.provider;
export const selectWalletAddress = (state: RootState) => state.wallet.address;
export const selectWalletPublicKey = (state: RootState) => state.wallet.publicKey;
export const selectWalletBalance = (state: RootState) => state.wallet.balance;
export const selectWalletProviders = (state: RootState) => state.wallet.providers;
export const selectWalletLoading = (state: RootState) => state.wallet.loading;
export const selectWalletError = (state: RootState) => state.wallet.error;
export const selectConnectionAttempts = (state: RootState) => state.wallet.connectionAttempts;
export const selectLastConnected = (state: RootState) => state.wallet.lastConnected;

// Derived selectors
export const selectInstalledProviders = (state: RootState) => 
  state.wallet.providers.filter(provider => provider.installed);

export const selectConnectedProvider = (state: RootState) => 
  state.wallet.providers.find(provider => provider.connected);

export const selectWalletConnectionState = (state: RootState) => ({
  isConnected: state.wallet.isConnected,
  isConnecting: state.wallet.loading,
  hasError: !!state.wallet.error,
  attempts: state.wallet.connectionAttempts,
  canRetry: state.wallet.connectionAttempts < 3
});

export const selectWalletSummary = (state: RootState) => {
  const { isConnected, provider, address, balance, loading, error } = state.wallet;
  
  return {
    isConnected,
    providerName: provider?.name || null,
    addressShort: address ? `${address.slice(0, 6)}...${address.slice(-4)}` : null,
    balanceFormatted: balance ? `${balance.total.toFixed(6)} BTC` : null,
    status: loading ? 'connecting' : error ? 'error' : isConnected ? 'connected' : 'disconnected'
  };
};