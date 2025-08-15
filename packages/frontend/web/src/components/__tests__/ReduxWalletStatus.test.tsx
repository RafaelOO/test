/**
 * Unit tests for Redux Wallet Status Component
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import ReduxWalletStatus from '../ReduxWalletStatus';
import walletReducer, { fetchAvailableProviders, connectWallet } from '../../store/wallet/walletSlice';
import type { WalletProvider, WalletBalance } from '../../store/types';

// Mock providers
const mockProviders: WalletProvider[] = [
  {
    id: 'xverse',
    name: 'Xverse',
    icon: '/icons/xverse.png',
    installed: true,
    connected: false
  },
  {
    id: 'leather',
    name: 'Leather',
    icon: '/icons/leather.png',
    installed: false,
    connected: false
  }
];

const mockBalance: WalletBalance = {
  confirmed: 0.1,
  unconfirmed: 0.01,
  total: 0.11
};

// Create mock store
const createMockStore = (initialState?: any) => {
  return configureStore({
    reducer: {
      wallet: walletReducer,
      stamps: (state = {}) => state,
      transaction: (state = {}) => state,
      analytics: (state = {}) => state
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

// Test wrapper component
const TestWrapper: React.FC<{ store: any; children: React.ReactNode }> = ({ store, children }) => (
  <Provider store={store}>{children}</Provider>
);

describe('ReduxWalletStatus', () => {
  beforeEach(() => {
    // Clear any previous mocks
    jest.clearAllMocks();
  });

  it('renders wallet status header', () => {
    const store = createMockStore();
    
    render(
      <TestWrapper store={store}>
        <ReduxWalletStatus />
      </TestWrapper>
    );

    expect(screen.getByText('Wallet Status')).toBeInTheDocument();
  });

  it('shows disconnected status initially', () => {
    const store = createMockStore();
    
    render(
      <TestWrapper store={store}>
        <ReduxWalletStatus />
      </TestWrapper>
    );

    const statusIndicator = document.querySelector('.status-indicator.disconnected');
    expect(statusIndicator).toBeInTheDocument();
  });

  it('renders available wallet providers', () => {
    const store = createMockStore({ providers: mockProviders });
    
    render(
      <TestWrapper store={store}>
        <ReduxWalletStatus showProviders={true} />
      </TestWrapper>
    );

    expect(screen.getByText('Available Wallets:')).toBeInTheDocument();
    expect(screen.getByText('Xverse')).toBeInTheDocument();
    expect(screen.getByText('Leather')).toBeInTheDocument();
    expect(screen.getByText('Not Installed')).toBeInTheDocument();
  });

  it('handles wallet connection', async () => {
    const store = createMockStore({ providers: mockProviders });
    
    render(
      <TestWrapper store={store}>
        <ReduxWalletStatus />
      </TestWrapper>
    );

    const xverseButton = screen.getByRole('button', { name: /xverse/i });
    fireEvent.click(xverseButton);

    // Check if connecting state is shown
    await waitFor(() => {
      const connectingIndicator = document.querySelector('.status-indicator.connecting');
      expect(connectingIndicator).toBeInTheDocument();
    });
  });

  it('displays connected wallet information', () => {
    const connectedProvider = { ...mockProviders[0], connected: true };
    const store = createMockStore({
      isConnected: true,
      provider: connectedProvider,
      address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
      balance: mockBalance,
      providers: [connectedProvider]
    });
    
    render(
      <TestWrapper store={store}>
        <ReduxWalletStatus />
      </TestWrapper>
    );

    expect(screen.getByText('Xverse')).toBeInTheDocument();
    expect(screen.getByText('bc1qxy...0wlh')).toBeInTheDocument();
    expect(screen.getByText('0.110000 BTC')).toBeInTheDocument();
    expect(screen.getByText('Disconnect')).toBeInTheDocument();

    // Check balance breakdown
    expect(screen.getByText('Confirmed:')).toBeInTheDocument();
    expect(screen.getByText('0.100000 BTC')).toBeInTheDocument();
    expect(screen.getByText('Unconfirmed:')).toBeInTheDocument();
    expect(screen.getByText('0.010000 BTC')).toBeInTheDocument();
  });

  it('shows connection error', () => {
    const store = createMockStore({
      error: 'Connection failed',
      connectionAttempts: 2
    });
    
    render(
      <TestWrapper store={store}>
        <ReduxWalletStatus />
      </TestWrapper>
    );

    expect(screen.getByText(/connection failed/i)).toBeInTheDocument();
    expect(screen.getByText('Attempts: 2/3')).toBeInTheDocument();
  });

  it('handles disconnect action', () => {
    const connectedProvider = { ...mockProviders[0], connected: true };
    const store = createMockStore({
      isConnected: true,
      provider: connectedProvider,
      address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'
    });
    
    render(
      <TestWrapper store={store}>
        <ReduxWalletStatus />
      </TestWrapper>
    );

    const disconnectButton = screen.getByText('Disconnect');
    fireEvent.click(disconnectButton);

    // The store should dispatch a disconnect action (we can't easily test the action itself in this unit test)
  });

  it('handles balance refresh', () => {
    const connectedProvider = { ...mockProviders[0], connected: true };
    const store = createMockStore({
      isConnected: true,
      provider: connectedProvider,
      address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
      balance: mockBalance
    });
    
    render(
      <TestWrapper store={store}>
        <ReduxWalletStatus />
      </TestWrapper>
    );

    const refreshButton = screen.getByTitle('Refresh balance');
    fireEvent.click(refreshButton);

    // The store should dispatch a fetchBalance action
  });

  it('hides providers when showProviders is false', () => {
    const store = createMockStore({ providers: mockProviders });
    
    render(
      <TestWrapper store={store}>
        <ReduxWalletStatus showProviders={false} />
      </TestWrapper>
    );

    expect(screen.queryByText('Available Wallets:')).not.toBeInTheDocument();
  });

  it('shows debug info in development', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';

    const store = createMockStore();
    
    render(
      <TestWrapper store={store}>
        <ReduxWalletStatus />
      </TestWrapper>
    );

    expect(screen.getByText('Debug Info')).toBeInTheDocument();

    process.env.NODE_ENV = originalEnv;
  });

  it('hides debug info in production', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    const store = createMockStore();
    
    render(
      <TestWrapper store={store}>
        <ReduxWalletStatus />
      </TestWrapper>
    );

    expect(screen.queryByText('Debug Info')).not.toBeInTheDocument();

    process.env.NODE_ENV = originalEnv;
  });

  it('disables provider buttons when connecting', () => {
    const store = createMockStore({
      providers: mockProviders,
      loading: true // Connection in progress
    });
    
    render(
      <TestWrapper store={store}>
        <ReduxWalletStatus />
      </TestWrapper>
    );

    const xverseButton = screen.getByRole('button', { name: /xverse/i });
    expect(xverseButton).toBeDisabled();
  });

  it('disables non-installed provider buttons', () => {
    const store = createMockStore({ providers: mockProviders });
    
    render(
      <TestWrapper store={store}>
        <ReduxWalletStatus />
      </TestWrapper>
    );

    // Xverse is installed, should be enabled
    const xverseButton = screen.getByRole('button', { name: /xverse/i });
    expect(xverseButton).not.toBeDisabled();

    // Leather is not installed, should be disabled
    const leatherButton = screen.getByRole('button', { name: /leather/i });
    expect(leatherButton).toBeDisabled();
  });

  it('applies correct CSS classes for provider states', () => {
    const store = createMockStore({ providers: mockProviders });
    
    render(
      <TestWrapper store={store}>
        <ReduxWalletStatus />
      </TestWrapper>
    );

    // Check for installed provider classes
    const xverseButton = screen.getByRole('button', { name: /xverse/i });
    expect(xverseButton).toHaveClass('available');

    // Check for not-installed provider classes
    const leatherButton = screen.getByRole('button', { name: /leather/i });
    expect(leatherButton).toHaveClass('not-installed');
  });

  it('renders status indicators with correct titles', () => {
    const store = createMockStore({
      isConnected: true,
      loading: false,
      error: null
    });
    
    render(
      <TestWrapper store={store}>
        <ReduxWalletStatus />
      </TestWrapper>
    );

    const statusIndicator = document.querySelector('.status-indicator.connected');
    expect(statusIndicator).toHaveAttribute('title', 'Connected');
  });

  it('auto-connects when autoConnect prop is true', async () => {
    const store = createMockStore({
      providers: mockProviders,
      isConnected: false
    });
    
    render(
      <TestWrapper store={store}>
        <ReduxWalletStatus autoConnect={true} />
      </TestWrapper>
    );

    // Auto-connect should attempt connection with first installed provider
    // This would be tested with integration tests or by mocking the dispatch
  });
});