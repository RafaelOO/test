/**
 * Wallet Authentication React Hook
 * Handles wallet-based authentication for React components
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { 
  WalletAuthManager, 
  type WalletAuthProvider, 
  XverseAuthProvider, 
  LeatherAuthProvider, 
  UniSatAuthProvider 
} from '@usp/wallet';

export type WalletProvider = 'xverse' | 'leather' | 'unisat';

export interface WalletInfo {
  address: string;
  provider: WalletProvider;
  network: string;
  publicKey?: string;
  isConnected: boolean;
}

export interface AuthSession {
  sessionId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  user?: {
    id: string;
    email?: string;
    name?: string;
  };
}

export interface WalletAuthState {
  isConnecting: boolean;
  isAuthenticated: boolean;
  connectedWallet: WalletInfo | null;
  availableWallets: Array<{
    name: WalletProvider;
    displayName: string;
    isAvailable: boolean;
  }>;
  session: AuthSession | null;
  error: string | null;
}

export interface WalletAuthActions {
  connectWallet: (provider: WalletProvider) => Promise<void>;
  disconnectWallet: () => Promise<void>;
  switchWallet: (provider: WalletProvider) => Promise<void>;
  refreshSession: () => Promise<void>;
  linkWallet: (provider: WalletProvider) => Promise<void>;
  unlinkWallet: (address: string) => Promise<void>;
  clearError: () => void;
}

interface WalletAuthConfig {
  baseUrl: string;
  autoReconnect: boolean;
  sessionStorageKey: string;
  onSessionExpired?: () => void;
  onError?: (error: string) => void;
}

const defaultConfig: WalletAuthConfig = {
  baseUrl: process.env.REACT_APP_API_URL || 'http://localhost:3000',
  autoReconnect: true,
  sessionStorageKey: 'wallet_auth_session',
};

/**
 * Wallet Authentication Hook
 * Provides wallet connection, authentication, and session management
 */
export const useWalletAuth = (config?: Partial<WalletAuthConfig>) => {
  const configuration = { ...defaultConfig, ...config };
  const [state, setState] = useState<WalletAuthState>({
    isConnecting: false,
    isAuthenticated: false,
    connectedWallet: null,
    availableWallets: [],
    session: null,
    error: null,
  });

  const authManagerRef = useRef<WalletAuthManager | null>(null);
  const providersRef = useRef<Map<WalletProvider, WalletAuthProvider>>(new Map());

  /**
   * Initialize wallet providers and auth manager
   */
  const initializeProviders = useCallback(() => {
    if (!authManagerRef.current) {
      authManagerRef.current = new WalletAuthManager();
      
      // Register providers
      const xverseProvider = new XverseAuthProvider();
      const leatherProvider = new LeatherAuthProvider();
      const unisatProvider = new UniSatAuthProvider();
      
      authManagerRef.current.registerProvider('xverse', xverseProvider);
      authManagerRef.current.registerProvider('leather', leatherProvider);
      authManagerRef.current.registerProvider('unisat', unisatProvider);
      
      providersRef.current.set('xverse', xverseProvider);
      providersRef.current.set('leather', leatherProvider);
      providersRef.current.set('unisat', unisatProvider);
    }

    // Check available wallets
    const availableWallets = [
      { name: 'xverse' as WalletProvider, displayName: 'Xverse' },
      { name: 'leather' as WalletProvider, displayName: 'Leather' },
      { name: 'unisat' as WalletProvider, displayName: 'UniSat' },
    ].map(wallet => ({
      ...wallet,
      isAvailable: providersRef.current.get(wallet.name)?.isAvailable?.() || false,
    }));

    setState(prev => ({ ...prev, availableWallets }));
  }, []);

  /**
   * Set error state
   */
  const setError = useCallback((error: string) => {
    setState(prev => ({ ...prev, error }));
    configuration.onError?.(error);
  }, [configuration]);

  /**
   * Clear error state
   */
  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  /**
   * API call helper
   */
  const apiCall = useCallback(async (endpoint: string, options: RequestInit = {}) => {
    const url = `${configuration.baseUrl}${endpoint}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (state.session?.accessToken) {
      headers['Authorization'] = `Bearer ${state.session.accessToken}`;
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `HTTP ${response.status}`);
    }

    return response.json();
  }, [configuration.baseUrl, state.session?.accessToken]);

  /**
   * Connect to a wallet
   */
  const connectWallet = useCallback(async (provider: WalletProvider) => {
    setState(prev => ({ ...prev, isConnecting: true, error: null }));

    try {
      const authProvider = providersRef.current.get(provider);
      if (!authProvider) {
        throw new Error(`Wallet provider ${provider} not found`);
      }

      if (!authProvider.isAvailable()) {
        throw new Error(`${provider} wallet is not available. Please install the extension.`);
      }

      // Step 1: Initiate authentication challenge
      const initiateResponse = await apiCall('/api/auth/wallet/initiate', {
        method: 'POST',
        body: JSON.stringify({ walletProvider: provider }),
      });

      const challenge = initiateResponse.data;

      // Step 2: Get wallet connection info
      let walletInfo: any;
      if (authProvider instanceof XverseAuthProvider ||
          authProvider instanceof LeatherAuthProvider ||
          authProvider instanceof UniSatAuthProvider) {
        walletInfo = await authProvider.requestConnection();
      } else {
        throw new Error('Unsupported wallet provider');
      }

      // Step 3: Sign the authentication message
      const signature = await authProvider.signAuthMessage(challenge.message);

      // Step 4: Complete authentication
      const verifyResponse = await apiCall('/api/auth/wallet/verify', {
        method: 'POST',
        body: JSON.stringify({
          walletProvider: provider,
          address: walletInfo.address,
          signature,
          message: challenge.message,
          nonce: challenge.nonce,
          challengeId: challenge.challengeId,
        }),
      });

      const authResult = verifyResponse.data;

      // Create session
      const session: AuthSession = {
        sessionId: authResult.session.sessionId,
        accessToken: authResult.tokens.accessToken,
        refreshToken: authResult.tokens.refreshToken,
        expiresAt: new Date(authResult.session.expiresAt).getTime(),
        user: authResult.user,
      };

      // Store session
      localStorage.setItem(configuration.sessionStorageKey, JSON.stringify(session));

      // Update state
      const connectedWallet: WalletInfo = {
        address: walletInfo.address,
        provider,
        network: walletInfo.network || 'mainnet',
        publicKey: walletInfo.publicKey,
        isConnected: true,
      };

      setState(prev => ({
        ...prev,
        isConnecting: false,
        isAuthenticated: true,
        connectedWallet,
        session,
        error: null,
      }));

    } catch (error: any) {
      setError(error.message || 'Failed to connect wallet');
      setState(prev => ({ ...prev, isConnecting: false }));
    }
  }, [apiCall, configuration.sessionStorageKey, setError]);

  /**
   * Disconnect wallet
   */
  const disconnectWallet = useCallback(async () => {
    try {
      // Revoke session if exists
      if (state.session) {
        try {
          await apiCall(`/api/auth/wallet/sessions/${state.session.sessionId}`, {
            method: 'DELETE',
          });
        } catch (error) {
          console.warn('Failed to revoke session:', error);
        }
      }

      // Clear local storage
      localStorage.removeItem(configuration.sessionStorageKey);

      // Reset state
      setState(prev => ({
        ...prev,
        isAuthenticated: false,
        connectedWallet: null,
        session: null,
        error: null,
      }));

    } catch (error: any) {
      setError(error.message || 'Failed to disconnect wallet');
    }
  }, [state.session, apiCall, configuration.sessionStorageKey, setError]);

  /**
   * Switch to a different wallet
   */
  const switchWallet = useCallback(async (provider: WalletProvider) => {
    await disconnectWallet();
    await connectWallet(provider);
  }, [disconnectWallet, connectWallet]);

  /**
   * Refresh authentication session
   */
  const refreshSession = useCallback(async () => {
    if (!state.session) {
      throw new Error('No active session to refresh');
    }

    try {
      const response = await apiCall('/api/auth/wallet/sessions/refresh', {
        method: 'POST',
        body: JSON.stringify({ sessionId: state.session.sessionId }),
      });

      const refreshedSession: AuthSession = {
        ...state.session,
        accessToken: response.data.accessToken,
        refreshToken: response.data.refreshToken,
        expiresAt: new Date(response.data.session.expiresAt).getTime(),
      };

      // Update stored session
      localStorage.setItem(configuration.sessionStorageKey, JSON.stringify(refreshedSession));

      setState(prev => ({ ...prev, session: refreshedSession }));

    } catch (error: any) {
      setError(error.message || 'Failed to refresh session');
      // If refresh fails, disconnect
      await disconnectWallet();
    }
  }, [state.session, apiCall, configuration.sessionStorageKey, setError, disconnectWallet]);

  /**
   * Link additional wallet to account
   */
  const linkWallet = useCallback(async (provider: WalletProvider) => {
    if (!state.isAuthenticated) {
      throw new Error('Must be authenticated to link additional wallets');
    }

    setState(prev => ({ ...prev, isConnecting: true, error: null }));

    try {
      const authProvider = providersRef.current.get(provider);
      if (!authProvider) {
        throw new Error(`Wallet provider ${provider} not found`);
      }

      // Create challenge for linking
      const timestamp = Date.now();
      const nonce = `link_${timestamp}_${Math.random().toString(36).substr(2, 9)}`;
      const message = `Link ${provider} wallet to Universal Stamps Protocol account at ${new Date(timestamp).toISOString()}. Nonce: ${nonce}`;

      // Get wallet info and sign message
      let walletInfo: any;
      if (authProvider instanceof XverseAuthProvider ||
          authProvider instanceof LeatherAuthProvider ||
          authProvider instanceof UniSatAuthProvider) {
        walletInfo = await authProvider.requestConnection();
      } else {
        throw new Error('Unsupported wallet provider');
      }

      const signature = await authProvider.signAuthMessage(message);

      // Link wallet via API
      await apiCall('/api/auth/wallet/link', {
        method: 'POST',
        body: JSON.stringify({
          walletProvider: provider,
          address: walletInfo.address,
          signature,
          message,
          nonce,
        }),
      });

      setState(prev => ({ ...prev, isConnecting: false }));

    } catch (error: any) {
      setError(error.message || 'Failed to link wallet');
      setState(prev => ({ ...prev, isConnecting: false }));
    }
  }, [state.isAuthenticated, apiCall, setError]);

  /**
   * Unlink wallet from account
   */
  const unlinkWallet = useCallback(async (address: string) => {
    if (!state.isAuthenticated) {
      throw new Error('Must be authenticated to unlink wallets');
    }

    try {
      await apiCall(`/api/auth/wallet/${address}`, {
        method: 'DELETE',
      });

      // If we unlinked the current wallet, disconnect
      if (state.connectedWallet?.address === address) {
        await disconnectWallet();
      }

    } catch (error: any) {
      setError(error.message || 'Failed to unlink wallet');
    }
  }, [state.isAuthenticated, state.connectedWallet?.address, apiCall, setError, disconnectWallet]);

  /**
   * Load session from storage on mount
   */
  useEffect(() => {
    initializeProviders();

    const storedSession = localStorage.getItem(configuration.sessionStorageKey);
    if (storedSession && configuration.autoReconnect) {
      try {
        const session: AuthSession = JSON.parse(storedSession);
        
        // Check if session is expired
        if (Date.now() < session.expiresAt) {
          setState(prev => ({
            ...prev,
            isAuthenticated: true,
            session,
          }));

          // Try to refresh session
          refreshSession().catch(() => {
            localStorage.removeItem(configuration.sessionStorageKey);
          });
        } else {
          localStorage.removeItem(configuration.sessionStorageKey);
        }
      } catch (error) {
        localStorage.removeItem(configuration.sessionStorageKey);
      }
    }
  }, [configuration.sessionStorageKey, configuration.autoReconnect, initializeProviders, refreshSession]);

  /**
   * Setup session expiry check
   */
  useEffect(() => {
    if (!state.session) return;

    const checkExpiry = () => {
      if (state.session && Date.now() >= state.session.expiresAt) {
        configuration.onSessionExpired?.();
        disconnectWallet();
      }
    };

    const interval = setInterval(checkExpiry, 60 * 1000); // Check every minute
    return () => clearInterval(interval);
  }, [state.session, configuration.onSessionExpired, disconnectWallet]);

  const actions: WalletAuthActions = {
    connectWallet,
    disconnectWallet,
    switchWallet,
    refreshSession,
    linkWallet,
    unlinkWallet,
    clearError,
  };

  return [state, actions] as const;
};

export default useWalletAuth;