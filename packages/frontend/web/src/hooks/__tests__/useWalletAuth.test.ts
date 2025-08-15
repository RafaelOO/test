/**
 * Wallet Authentication React Hook Tests
 */

import { renderHook, act } from '@testing-library/react';
import { useWalletAuth, WalletProvider } from '../useWalletAuth';

// Mock the wallet providers
jest.mock('@usp/wallet', () => ({
  XverseAuthProvider: jest.fn(),
  LeatherAuthProvider: jest.fn(), 
  UniSatAuthProvider: jest.fn(),
  WalletAuthManager: jest.fn()
}));

import { XverseAuthProvider, LeatherAuthProvider, UniSatAuthProvider } from '@usp/wallet';

// Mock fetch
global.fetch = jest.fn();

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
};
Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
  writable: true,
});

// Mock providers
const MockXverseAuthProvider = XverseAuthProvider as jest.MockedClass<typeof XverseAuthProvider>;
const MockLeatherAuthProvider = LeatherAuthProvider as jest.MockedClass<typeof LeatherAuthProvider>;
const MockUniSatAuthProvider = UniSatAuthProvider as jest.MockedClass<typeof UniSatAuthProvider>;

describe('useWalletAuth', () => {
  let mockXverseProvider: jest.Mocked<XverseAuthProvider>;
  let mockLeatherProvider: jest.Mocked<LeatherAuthProvider>;
  let mockUnisatProvider: jest.Mocked<UniSatAuthProvider>;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();

    // Setup mock providers
    mockXverseProvider = {
      isAvailable: jest.fn().mockReturnValue(true),
      requestConnection: jest.fn().mockResolvedValue({
        address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        network: 'mainnet',
        publicKey: '0279BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798'
      }),
      signAuthMessage: jest.fn().mockResolvedValue('mock-signature'),
    } as any;

    mockLeatherProvider = {
      isAvailable: jest.fn().mockReturnValue(true),
      requestConnection: jest.fn().mockResolvedValue({
        address: 'bc1qother-address',
        network: 'testnet',
      }),
      signAuthMessage: jest.fn().mockResolvedValue('leather-signature'),
    } as any;

    mockUnisatProvider = {
      isAvailable: jest.fn().mockReturnValue(true),
      requestConnection: jest.fn().mockResolvedValue({
        address: 'bc1qunisat-address',
        network: 'mainnet',
      }),
      signAuthMessage: jest.fn().mockResolvedValue('unisat-signature'),
    } as any;

    MockXverseAuthProvider.mockImplementation(() => mockXverseProvider);
    MockLeatherAuthProvider.mockImplementation(() => mockLeatherProvider);
    MockUniSatAuthProvider.mockImplementation(() => mockUnisatProvider);

    // Mock successful API responses
    (fetch as jest.Mock).mockImplementation((url, options) => {
      if (url.includes('/auth/wallet/initiate')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            data: {
              nonce: 'test-nonce',
              message: 'test-message',
              timestamp: Date.now(),
              challengeId: 'test-challenge-id',
              expiresAt: Date.now() + 5 * 60 * 1000
            }
          })
        });
      }

      if (url.includes('/auth/wallet/verify')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            data: {
              user: { id: 'user-123', email: 'test@example.com' },
              tokens: {
                accessToken: 'access-token-123',
                refreshToken: 'refresh-token-123'
              },
              session: {
                sessionId: 'session-123',
                expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
              },
              wallet: {
                address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
                provider: 'xverse'
              }
            }
          })
        });
      }

      if (url.includes('/auth/wallet/sessions/refresh')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            data: {
              accessToken: 'new-access-token',
              refreshToken: 'new-refresh-token',
              session: {
                expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
              }
            }
          })
        });
      }

      if (url.includes('/auth/wallet/link')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            message: 'Wallet linked successfully'
          })
        });
      }

      if (url.includes('/sessions/') && options?.method === 'DELETE') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            message: 'Session revoked successfully'
          })
        });
      }

      return Promise.resolve({
        ok: false,
        json: () => Promise.resolve({ error: 'Not found' })
      });
    });

    mockLocalStorage.getItem.mockReturnValue(null);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('initialization', () => {
    it('should initialize with default state', () => {
      const { result } = renderHook(() => useWalletAuth());
      const [state] = result.current;

      expect(state).toEqual({
        isConnecting: false,
        isAuthenticated: false,
        connectedWallet: null,
        availableWallets: [
          { name: 'xverse', displayName: 'Xverse', isAvailable: true },
          { name: 'leather', displayName: 'Leather', isAvailable: true },
          { name: 'unisat', displayName: 'UniSat', isAvailable: true }
        ],
        session: null,
        error: null,
      });
    });

    it('should initialize with custom config', () => {
      const config = {
        baseUrl: 'https://custom-api.com',
        autoReconnect: false,
        sessionStorageKey: 'custom_session_key',
      };

      const { result } = renderHook(() => useWalletAuth(config));
      const [state] = result.current;

      expect(state.isAuthenticated).toBe(false);
    });

    it('should detect unavailable wallets', () => {
      mockXverseProvider.isAvailable.mockReturnValue(false);
      mockLeatherProvider.isAvailable.mockReturnValue(true);
      mockUnisatProvider.isAvailable.mockReturnValue(false);

      const { result } = renderHook(() => useWalletAuth());
      const [state] = result.current;

      expect(state.availableWallets).toEqual([
        { name: 'xverse', displayName: 'Xverse', isAvailable: false },
        { name: 'leather', displayName: 'Leather', isAvailable: true },
        { name: 'unisat', displayName: 'UniSat', isAvailable: false }
      ]);
    });
  });

  describe('connectWallet', () => {
    it('should connect to Xverse wallet successfully', async () => {
      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      await act(async () => {
        await actions.connectWallet('xverse');
      });

      const [state] = result.current;

      expect(state.isConnecting).toBe(false);
      expect(state.isAuthenticated).toBe(true);
      expect(state.connectedWallet).toEqual({
        address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        provider: 'xverse',
        network: 'mainnet',
        publicKey: '0279BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798',
        isConnected: true
      });
      expect(state.session).toMatchObject({
        sessionId: 'session-123',
        accessToken: 'access-token-123',
        refreshToken: 'refresh-token-123'
      });
      expect(state.error).toBeNull();
    });

    it('should connect to Leather wallet successfully', async () => {
      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      await act(async () => {
        await actions.connectWallet('leather');
      });

      const [state] = result.current;

      expect(state.isConnecting).toBe(false);
      expect(state.isAuthenticated).toBe(true);
      expect(state.connectedWallet?.provider).toBe('leather');
    });

    it('should handle unavailable wallet error', async () => {
      mockXverseProvider.isAvailable.mockReturnValue(false);

      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      await act(async () => {
        await actions.connectWallet('xverse');
      });

      const [state] = result.current;

      expect(state.isConnecting).toBe(false);
      expect(state.isAuthenticated).toBe(false);
      expect(state.error).toContain('xverse wallet is not available');
    });

    it('should handle API errors during connection', async () => {
      (fetch as jest.Mock).mockImplementationOnce(() => 
        Promise.resolve({
          ok: false,
          json: () => Promise.resolve({
            message: 'API Error'
          })
        })
      );

      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      await act(async () => {
        await actions.connectWallet('xverse');
      });

      const [state] = result.current;

      expect(state.error).toContain('HTTP 400');
    });

    it('should handle wallet signing rejection', async () => {
      mockXverseProvider.signAuthMessage.mockRejectedValue(new Error('User rejected'));

      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      await act(async () => {
        await actions.connectWallet('xverse');
      });

      const [state] = result.current;

      expect(state.error).toBe('User rejected');
    });

    it('should set connecting state during connection', async () => {
      let resolveConnection: (value: any) => void;
      const connectionPromise = new Promise((resolve) => {
        resolveConnection = resolve;
      });

      mockXverseProvider.requestConnection.mockReturnValue(connectionPromise as any);

      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      act(() => {
        actions.connectWallet('xverse');
      });

      // Should be connecting
      expect(result.current[0].isConnecting).toBe(true);

      // Complete the connection
      await act(async () => {
        resolveConnection!({
          address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
          network: 'mainnet'
        });
      });

      expect(result.current[0].isConnecting).toBe(false);
    });
  });

  describe('disconnectWallet', () => {
    it('should disconnect wallet and clear session', async () => {
      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      // First connect
      await act(async () => {
        await actions.connectWallet('xverse');
      });

      expect(result.current[0].isAuthenticated).toBe(true);

      // Then disconnect
      await act(async () => {
        await actions.disconnectWallet();
      });

      const [state] = result.current;

      expect(state.isAuthenticated).toBe(false);
      expect(state.connectedWallet).toBeNull();
      expect(state.session).toBeNull();
      expect(mockLocalStorage.removeItem).toHaveBeenCalled();
    });

    it('should handle disconnect errors gracefully', async () => {
      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      // First connect
      await act(async () => {
        await actions.connectWallet('xverse');
      });

      // Mock API error for session revocation
      (fetch as jest.Mock).mockImplementationOnce(() => 
        Promise.resolve({
          ok: false,
          json: () => Promise.resolve({ error: 'Server error' })
        })
      );

      await act(async () => {
        await actions.disconnectWallet();
      });

      // Should still disconnect locally despite API error
      const [state] = result.current;
      expect(state.isAuthenticated).toBe(false);
    });
  });

  describe('switchWallet', () => {
    it('should switch from one wallet to another', async () => {
      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      // Connect to Xverse first
      await act(async () => {
        await actions.connectWallet('xverse');
      });

      expect(result.current[0].connectedWallet?.provider).toBe('xverse');

      // Switch to Leather
      await act(async () => {
        await actions.switchWallet('leather');
      });

      const [state] = result.current;
      expect(state.connectedWallet?.provider).toBe('leather');
    });
  });

  describe('refreshSession', () => {
    it('should refresh active session', async () => {
      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      // Connect first
      await act(async () => {
        await actions.connectWallet('xverse');
      });

      const originalToken = result.current[0].session?.accessToken;

      // Refresh session
      await act(async () => {
        await actions.refreshSession();
      });

      const [state] = result.current;
      expect(state.session?.accessToken).toBe('new-access-token');
      expect(state.session?.accessToken).not.toBe(originalToken);
    });

    it('should handle refresh errors by disconnecting', async () => {
      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      // Connect first
      await act(async () => {
        await actions.connectWallet('xverse');
      });

      expect(result.current[0].isAuthenticated).toBe(true);

      // Mock refresh failure
      (fetch as jest.Mock).mockImplementationOnce(() => 
        Promise.resolve({
          ok: false,
          json: () => Promise.resolve({ error: 'Refresh failed' })
        })
      );

      await act(async () => {
        await actions.refreshSession();
      });

      const [state] = result.current;
      expect(state.isAuthenticated).toBe(false);
    });

    it('should throw error when no active session', async () => {
      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      await act(async () => {
        try {
          await actions.refreshSession();
        } catch (error) {
          expect(error.message).toBe('No active session to refresh');
        }
      });
    });
  });

  describe('linkWallet', () => {
    it('should link additional wallet to account', async () => {
      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      // Connect first
      await act(async () => {
        await actions.connectWallet('xverse');
      });

      // Link Leather wallet
      await act(async () => {
        await actions.linkWallet('leather');
      });

      const [state] = result.current;
      expect(state.error).toBeNull();
    });

    it('should throw error when not authenticated', async () => {
      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      await act(async () => {
        try {
          await actions.linkWallet('leather');
        } catch (error) {
          expect(error.message).toBe('Must be authenticated to link additional wallets');
        }
      });
    });
  });

  describe('unlinkWallet', () => {
    it('should unlink wallet from account', async () => {
      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      // Connect first
      await act(async () => {
        await actions.connectWallet('xverse');
      });

      const walletAddress = result.current[0].connectedWallet?.address;

      await act(async () => {
        await actions.unlinkWallet(walletAddress!);
      });

      // Should disconnect if unlinking current wallet
      const [state] = result.current;
      expect(state.isAuthenticated).toBe(false);
    });

    it('should throw error when not authenticated', async () => {
      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      await act(async () => {
        try {
          await actions.unlinkWallet('some-address');
        } catch (error) {
          expect(error.message).toBe('Must be authenticated to unlink wallets');
        }
      });
    });
  });

  describe('clearError', () => {
    it('should clear error state', async () => {
      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      // Cause an error
      mockXverseProvider.isAvailable.mockReturnValue(false);
      await act(async () => {
        await actions.connectWallet('xverse');
      });

      expect(result.current[0].error).not.toBeNull();

      // Clear error
      act(() => {
        actions.clearError();
      });

      expect(result.current[0].error).toBeNull();
    });
  });

  describe('session persistence', () => {
    it('should load session from localStorage on mount', () => {
      const mockSession = {
        sessionId: 'stored-session',
        accessToken: 'stored-token',
        refreshToken: 'stored-refresh',
        expiresAt: Date.now() + 24 * 60 * 60 * 1000,
        user: { id: 'user-123' }
      };

      mockLocalStorage.getItem.mockReturnValue(JSON.stringify(mockSession));

      const { result } = renderHook(() => useWalletAuth());
      const [state] = result.current;

      expect(state.isAuthenticated).toBe(true);
      expect(state.session).toMatchObject({
        sessionId: 'stored-session',
        accessToken: 'stored-token'
      });
    });

    it('should not load expired session from localStorage', () => {
      const expiredSession = {
        sessionId: 'expired-session',
        accessToken: 'expired-token',
        refreshToken: 'expired-refresh',
        expiresAt: Date.now() - 60 * 1000, // Expired 1 minute ago
        user: { id: 'user-123' }
      };

      mockLocalStorage.getItem.mockReturnValue(JSON.stringify(expiredSession));

      const { result } = renderHook(() => useWalletAuth());
      const [state] = result.current;

      expect(state.isAuthenticated).toBe(false);
      expect(mockLocalStorage.removeItem).toHaveBeenCalled();
    });

    it('should handle invalid session data in localStorage', () => {
      mockLocalStorage.getItem.mockReturnValue('invalid-json');

      const { result } = renderHook(() => useWalletAuth());
      const [state] = result.current;

      expect(state.isAuthenticated).toBe(false);
      expect(mockLocalStorage.removeItem).toHaveBeenCalled();
    });

    it('should save session to localStorage on successful connection', async () => {
      const { result } = renderHook(() => useWalletAuth());
      const [, actions] = result.current;

      await act(async () => {
        await actions.connectWallet('xverse');
      });

      expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
        'wallet_auth_session',
        expect.stringContaining('session-123')
      );
    });
  });

  describe('session expiry monitoring', () => {
    it('should monitor session expiry and disconnect when expired', async () => {
      const onSessionExpired = jest.fn();
      
      const { result } = renderHook(() => useWalletAuth({ onSessionExpired }));
      const [, actions] = result.current;

      // Connect with short expiry
      const shortExpiryResponse = {
        data: {
          user: { id: 'user-123' },
          tokens: { accessToken: 'token', refreshToken: 'refresh' },
          session: {
            sessionId: 'session-123',
            expiresAt: new Date(Date.now() + 1000).toISOString() // 1 second
          }
        }
      };

      (fetch as jest.Mock).mockImplementation((url) => {
        if (url.includes('/auth/wallet/verify')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(shortExpiryResponse)
          });
        }
        return Promise.resolve({ ok: false });
      });

      await act(async () => {
        await actions.connectWallet('xverse');
      });

      expect(result.current[0].isAuthenticated).toBe(true);

      // Fast forward time to expire session
      act(() => {
        jest.advanceTimersByTime(65 * 1000); // 65 seconds
      });

      expect(onSessionExpired).toHaveBeenCalled();
      expect(result.current[0].isAuthenticated).toBe(false);
    });
  });

  describe('error callbacks', () => {
    it('should call onError callback when error occurs', async () => {
      const onError = jest.fn();
      
      const { result } = renderHook(() => useWalletAuth({ onError }));
      const [, actions] = result.current;

      mockXverseProvider.isAvailable.mockReturnValue(false);

      await act(async () => {
        await actions.connectWallet('xverse');
      });

      expect(onError).toHaveBeenCalledWith(
        expect.stringContaining('xverse wallet is not available')
      );
    });
  });

  describe('config options', () => {
    it('should respect custom base URL', async () => {
      const customBaseUrl = 'https://custom-api.example.com';
      
      const { result } = renderHook(() => useWalletAuth({ baseUrl: customBaseUrl }));
      const [, actions] = result.current;

      await act(async () => {
        await actions.connectWallet('xverse');
      });

      expect(fetch).toHaveBeenCalledWith(
        `${customBaseUrl}/api/auth/wallet/initiate`,
        expect.any(Object)
      );
    });

    it('should respect custom session storage key', async () => {
      const customKey = 'my_custom_session_key';
      
      const { result } = renderHook(() => useWalletAuth({ sessionStorageKey: customKey }));
      const [, actions] = result.current;

      await act(async () => {
        await actions.connectWallet('xverse');
      });

      expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
        customKey,
        expect.any(String)
      );
    });

    it('should respect autoReconnect setting', () => {
      mockLocalStorage.getItem.mockReturnValue(JSON.stringify({
        sessionId: 'test',
        accessToken: 'token',
        refreshToken: 'refresh',
        expiresAt: Date.now() + 24 * 60 * 60 * 1000
      }));

      renderHook(() => useWalletAuth({ autoReconnect: false }));

      // Should not attempt to refresh session when autoReconnect is false
      expect(fetch).not.toHaveBeenCalledWith(
        expect.stringContaining('/sessions/refresh'),
        expect.any(Object)
      );
    });
  });
});