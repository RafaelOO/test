/**
 * Universal Stamps Protocol - Wallet React Hook
 * Simplified but functional React integration with @usp/wallet package
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  WalletManager,
  WalletType,
  WalletConnection,
  WalletError
} from '@usp/wallet';

// Hook state interface
export interface WalletState {
  // Connection state
  isConnected: boolean;
  isConnecting: boolean;
  connection: WalletConnection | null;
  
  // Available wallets
  availableWallets: WalletType[];
  unavailableWallets: WalletType[];
  
  // Error handling
  error: WalletError | null;
  lastError: string | null;
  
  // Wallet capabilities
  currentWalletType: WalletType | null;
  balance: number | null;
  isLoading: boolean;
}

// Hook return interface
export interface UseWalletReturn extends WalletState {
  // Connection methods
  connect: (walletType: WalletType) => Promise<void>;
  disconnect: () => Promise<void>;
  
  // Utility methods
  checkWalletAvailability: () => void;
  clearError: () => void;
  refreshBalance: () => Promise<void>;
  
  // Helper methods
  isWalletAvailable: (walletType: WalletType) => boolean;
  getErrorMessage: (error?: WalletError | null) => string;
}

/**
 * Simplified React hook for wallet integration
 */
export function useWallet(): UseWalletReturn {
  // Wallet manager instance (persistent across re-renders)
  const walletManagerRef = useRef<WalletManager | null>(null);
  
  // Initialize wallet manager
  if (!walletManagerRef.current) {
    walletManagerRef.current = new WalletManager({
      defaultNetwork: 'testnet'
    });
  }
  
  const walletManager = walletManagerRef.current!;
  
  // Hook state
  const [state, setState] = useState<WalletState>({
    isConnected: false,
    isConnecting: false,
    connection: null,
    availableWallets: [],
    unavailableWallets: [],
    error: null,
    lastError: null,
    currentWalletType: null,
    balance: null,
    isLoading: false
  });
  
  // Check wallet availability
  const checkWalletAvailability = useCallback(() => {
    try {
      // Debug logging
      console.log('Checking wallet availability...');
      console.log('Window state:', {
        xverse: !!(window as any).XverseProviders?.BitcoinProvider,
        leather: !!window.LeatherProvider,
        unisat: !!window.unisat
      });
      
      const available = walletManager.detectAvailableWallets();
      console.log('Detected available wallets:', available);
      
      const allWallets = Object.values(WalletType);
      const unavailable = allWallets.filter(w => !available.includes(w));
      
      setState(prev => ({
        ...prev,
        availableWallets: available,
        unavailableWallets: unavailable
      }));
    } catch (error) {
      console.error('Error checking wallet availability:', error);
    }
  }, [walletManager]);
  
  // Connect to wallet
  const connect = useCallback(async (walletType: WalletType) => {
    setState(prev => ({ ...prev, isConnecting: true, error: null, lastError: null }));
    
    try {
      const connection = await walletManager.connectWallet(walletType);
      
      setState(prev => ({
        ...prev,
        isConnected: true,
        isConnecting: false,
        connection,
        currentWalletType: walletType,
        error: null
      }));
      
      // Try to get balance
      try {
        // Balance is available through the connection
        if (connection && connection.address) {
          // For now, we'll use the connection's balance if available
          // In a real implementation, we'd fetch from the provider
          setState(prev => ({ ...prev, balance: 0 }));
        }
      } catch (balanceError) {
        // Balance fetch is not critical, just log error
        console.warn('Could not fetch balance:', balanceError);
      }
      
    } catch (error) {
      const walletError = error as WalletError;
      
      setState(prev => ({
        ...prev,
        isConnecting: false,
        error: walletError,
        lastError: walletError.message || 'Connection failed'
      }));
      
      throw error;
    }
  }, [walletManager]);
  
  // Disconnect wallet
  const disconnect = useCallback(async () => {
    try {
      await walletManager.disconnect();
      
      setState(prev => ({
        ...prev,
        isConnected: false,
        connection: null,
        currentWalletType: null,
        balance: null,
        error: null,
        lastError: null
      }));
      
    } catch (error) {
      console.error('Wallet disconnect failed:', error);
      throw error;
    }
  }, [walletManager]);
  
  // Refresh balance
  const refreshBalance = useCallback(async () => {
    if (!state.isConnected || !state.currentWalletType) return;
    
    setState(prev => ({ ...prev, isLoading: true }));
    
    try {
      // Get balance through wallet manager's connection
      if (state.connection && state.connection.address) {
        // For now, set a default balance
        // In production, this would query the blockchain
        setState(prev => ({ ...prev, balance: 0, isLoading: false }));
      }
    } catch (error) {
      setState(prev => ({ ...prev, isLoading: false }));
      console.error('Balance refresh failed:', error);
    }
  }, [state.isConnected, state.currentWalletType, state.connection]);
  
  // Check if specific wallet is available
  const isWalletAvailable = useCallback((walletType: WalletType): boolean => {
    return state.availableWallets.includes(walletType);
  }, [state.availableWallets]);
  
  // Get user-friendly error message
  const getErrorMessage = useCallback((error?: WalletError | null): string => {
    if (!error) return '';
    
    // Basic error message mapping
    if (error.message?.includes('not found')) {
      return 'Wallet extension not found. Please install the wallet and refresh the page.';
    } else if (error.message?.includes('rejected')) {
      return 'Connection was rejected. Please try again and approve the connection.';
    } else if (error.message?.includes('locked')) {
      return 'Wallet is locked. Please unlock your wallet and try again.';
    }
    
    return error.message || 'An error occurred with the wallet.';
  }, []);
  
  // Clear error state
  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null, lastError: null }));
  }, []);
  
  // Periodic wallet availability checking
  useEffect(() => {
    // Initial check
    checkWalletAvailability();
    
    // Set up interval for periodic checking
    const interval = setInterval(() => {
      checkWalletAvailability();
    }, 5000);
    
    return () => clearInterval(interval);
  }, [checkWalletAvailability]);
  
  return {
    // State
    ...state,
    
    // Methods
    connect,
    disconnect,
    checkWalletAvailability,
    clearError,
    refreshBalance,
    isWalletAvailable,
    getErrorMessage
  };
}

// Re-export types for convenience
export { WalletType };
export type { WalletConnection, WalletError };