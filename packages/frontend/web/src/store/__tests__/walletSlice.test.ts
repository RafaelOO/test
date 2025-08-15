/**
 * Unit tests for wallet slice
 */

import { configureStore } from '@reduxjs/toolkit';
import walletReducer, {
  updateBalance,
  clearError,
  incrementConnectionAttempts,
  resetConnectionAttempts,
  updateProviderStatus,
  balanceUpdated,
  connectionStatusChanged,
  fetchAvailableProviders,
  connectWallet,
  disconnectWallet,
  fetchBalance,
  selectWalletConnected,
  selectWalletProvider,
  selectWalletBalance,
  selectWalletProviders,
  selectInstalledProviders,
  selectWalletConnectionState,
  selectWalletSummary
} from '../wallet/walletSlice';
import type { WalletState, WalletProvider, WalletBalance, RootState } from '../types';

// Mock store for testing
const createMockStore = (initialState?: Partial<WalletState>) => {
  return configureStore({
    reducer: {
      wallet: walletReducer
    },
    preloadedState: {
      wallet: {
        isConnected: false,
        provider: null,
        address: null,
        publicKey: null,
        balance: null,
        providers: [],
        connectionAttempts: 0,
        lastConnected: null,
        loading: false,
        error: null,
        ...initialState
      }
    }
  });
};

const mockProvider: WalletProvider = {
  id: 'xverse',
  name: 'Xverse',
  icon: '/icons/xverse.png',
  installed: true,
  connected: false
};

const mockBalance: WalletBalance = {
  confirmed: 0.1,
  unconfirmed: 0.01,
  total: 0.11
};

describe('walletSlice', () => {
  describe('reducers', () => {
    it('should handle updateBalance', () => {
      const store = createMockStore();
      
      store.dispatch(updateBalance({ balance: mockBalance }));
      
      const state = store.getState().wallet;
      expect(state.balance).toEqual(mockBalance);
    });

    it('should handle clearError', () => {
      const store = createMockStore({ error: 'Test error' });
      
      store.dispatch(clearError());
      
      const state = store.getState().wallet;
      expect(state.error).toBeNull();
    });

    it('should handle incrementConnectionAttempts', () => {
      const store = createMockStore({ connectionAttempts: 1 });
      
      store.dispatch(incrementConnectionAttempts());
      
      const state = store.getState().wallet;
      expect(state.connectionAttempts).toBe(2);
    });

    it('should handle resetConnectionAttempts', () => {
      const store = createMockStore({ connectionAttempts: 3 });
      
      store.dispatch(resetConnectionAttempts());
      
      const state = store.getState().wallet;
      expect(state.connectionAttempts).toBe(0);
    });

    it('should handle updateProviderStatus', () => {
      const store = createMockStore({ providers: [mockProvider] });
      
      store.dispatch(updateProviderStatus({ providerId: 'xverse', installed: false }));
      
      const state = store.getState().wallet;
      expect(state.providers[0].installed).toBe(false);
    });

    it('should handle balanceUpdated', () => {
      const store = createMockStore();
      
      store.dispatch(balanceUpdated(mockBalance));
      
      const state = store.getState().wallet;
      expect(state.balance).toEqual(mockBalance);
    });

    it('should handle connectionStatusChanged - disconnected', () => {
      const store = createMockStore({
        isConnected: true,
        provider: mockProvider,
        address: 'bc1test',
        publicKey: 'pubkey',
        balance: mockBalance
      });
      
      store.dispatch(connectionStatusChanged(false));
      
      const state = store.getState().wallet;
      expect(state.isConnected).toBe(false);
      expect(state.provider).toBeNull();
      expect(state.address).toBeNull();
      expect(state.publicKey).toBeNull();
      expect(state.balance).toBeNull();
    });

    it('should not change state when connectionStatusChanged is true', () => {
      const store = createMockStore({ isConnected: false });
      
      store.dispatch(connectionStatusChanged(true));
      
      const state = store.getState().wallet;
      expect(state.isConnected).toBe(false); // Should not change
    });
  });

  describe('async thunks', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('should handle fetchAvailableProviders fulfilled', () => {
      const store = createMockStore();
      const providers = [mockProvider];
      
      store.dispatch(fetchAvailableProviders.fulfilled(providers, ''));
      
      const state = store.getState().wallet;
      expect(state.loading).toBe(false);
      expect(state.providers).toEqual(providers);
    });

    it('should handle fetchAvailableProviders rejected', () => {
      const store = createMockStore();
      const error = new Error('Failed to fetch providers');
      
      store.dispatch(fetchAvailableProviders.rejected(error, ''));
      
      const state = store.getState().wallet;
      expect(state.loading).toBe(false);
      expect(state.error).toBe('Failed to fetch providers');
    });

    it('should handle connectWallet pending', () => {
      const store = createMockStore();
      
      store.dispatch(connectWallet.pending('', { providerId: 'xverse' }));
      
      const state = store.getState().wallet;
      expect(state.loading).toBe(true);
      expect(state.error).toBeNull();
      expect(state.connectionAttempts).toBe(1);
    });

    it('should handle connectWallet fulfilled', () => {
      const store = createMockStore({ providers: [mockProvider] });
      const payload = {
        provider: mockProvider,
        connection: {
          address: 'bc1test',
          publicKey: 'pubkey'
        },
        timestamp: '2023-01-01T00:00:00Z'
      };
      
      store.dispatch(connectWallet.fulfilled(payload, '', { providerId: 'xverse' }));
      
      const state = store.getState().wallet;
      expect(state.loading).toBe(false);
      expect(state.isConnected).toBe(true);
      expect(state.provider).toEqual(mockProvider);
      expect(state.address).toBe('bc1test');
      expect(state.publicKey).toBe('pubkey');
      expect(state.lastConnected).toBe('2023-01-01T00:00:00Z');
      expect(state.connectionAttempts).toBe(0);
      expect(state.providers[0].connected).toBe(true);
    });

    it('should handle connectWallet rejected', () => {
      const store = createMockStore();
      const error = new Error('Connection failed');
      
      store.dispatch(connectWallet.rejected(error, '', { providerId: 'xverse' }));
      
      const state = store.getState().wallet;
      expect(state.loading).toBe(false);
      expect(state.error).toBe('Connection failed');
      expect(state.connectionAttempts).toBe(1);
    });

    it('should handle disconnectWallet fulfilled', () => {
      const store = createMockStore({
        isConnected: true,
        provider: { ...mockProvider, connected: true },
        address: 'bc1test',
        publicKey: 'pubkey',
        balance: mockBalance,
        providers: [{ ...mockProvider, connected: true }]
      });
      
      store.dispatch(disconnectWallet.fulfilled(undefined, ''));
      
      const state = store.getState().wallet;
      expect(state.loading).toBe(false);
      expect(state.isConnected).toBe(false);
      expect(state.address).toBeNull();
      expect(state.publicKey).toBeNull();
      expect(state.balance).toBeNull();
      expect(state.provider).toBeNull();
      expect(state.providers[0].connected).toBe(false);
    });

    it('should handle fetchBalance fulfilled', () => {
      const store = createMockStore();
      
      store.dispatch(fetchBalance.fulfilled(mockBalance, '', 'bc1test'));
      
      const state = store.getState().wallet;
      expect(state.balance).toEqual(mockBalance);
    });

    it('should handle fetchBalance rejected', () => {
      const store = createMockStore();
      const error = new Error('Failed to fetch balance');
      
      store.dispatch(fetchBalance.rejected(error, '', 'bc1test'));
      
      const state = store.getState().wallet;
      expect(state.error).toBe('Failed to fetch balance');
    });
  });

  describe('selectors', () => {
    const mockState: RootState = {
      wallet: {
        isConnected: true,
        provider: mockProvider,
        address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        publicKey: 'pubkey123',
        balance: mockBalance,
        providers: [
          mockProvider,
          { ...mockProvider, id: 'leather', name: 'Leather', installed: false }
        ],
        connectionAttempts: 0,
        lastConnected: '2023-01-01T00:00:00Z',
        loading: false,
        error: null
      },
      stamps: {} as any,
      transaction: {} as any,
      analytics: {} as any
    };

    it('should select wallet connected status', () => {
      expect(selectWalletConnected(mockState)).toBe(true);
    });

    it('should select wallet provider', () => {
      expect(selectWalletProvider(mockState)).toEqual(mockProvider);
    });

    it('should select wallet balance', () => {
      expect(selectWalletBalance(mockState)).toEqual(mockBalance);
    });

    it('should select wallet providers', () => {
      expect(selectWalletProviders(mockState)).toHaveLength(2);
    });

    it('should select installed providers', () => {
      const installedProviders = selectInstalledProviders(mockState);
      expect(installedProviders).toHaveLength(1);
      expect(installedProviders[0].id).toBe('xverse');
    });

    it('should select wallet connection state', () => {
      const connectionState = selectWalletConnectionState(mockState);
      expect(connectionState).toEqual({
        isConnected: true,
        isConnecting: false,
        hasError: false,
        attempts: 0,
        canRetry: true
      });
    });

    it('should select wallet summary', () => {
      const summary = selectWalletSummary(mockState);
      expect(summary).toEqual({
        isConnected: true,
        providerName: 'Xverse',
        addressShort: 'bc1qxy...0wlh',
        balanceFormatted: '0.110000 BTC',
        status: 'connected'
      });
    });

    it('should handle wallet summary with loading state', () => {
      const loadingState = {
        ...mockState,
        wallet: { ...mockState.wallet, loading: true }
      };
      const summary = selectWalletSummary(loadingState);
      expect(summary.status).toBe('connecting');
    });

    it('should handle wallet summary with error state', () => {
      const errorState = {
        ...mockState,
        wallet: { ...mockState.wallet, error: 'Connection failed' }
      };
      const summary = selectWalletSummary(errorState);
      expect(summary.status).toBe('error');
    });

    it('should handle wallet summary when disconnected', () => {
      const disconnectedState = {
        ...mockState,
        wallet: {
          ...mockState.wallet,
          isConnected: false,
          provider: null,
          address: null,
          balance: null
        }
      };
      const summary = selectWalletSummary(disconnectedState);
      expect(summary).toEqual({
        isConnected: false,
        providerName: null,
        addressShort: null,
        balanceFormatted: null,
        status: 'disconnected'
      });
    });
  });
});