import { enhancedWebSocketClient } from '../enhanced-websocket.client';
import authenticatedApiClient from '../authenticated-client';
import authService from '../../auth.service';

// Mock dependencies
jest.mock('../authenticated-client');
jest.mock('../../auth.service');

const mockedAuthenticatedApiClient = authenticatedApiClient as jest.Mocked<typeof authenticatedApiClient>;
const mockedAuthService = authService as jest.Mocked<typeof authService>;

// Mock WebSocket
class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  readyState = MockWebSocket.CONNECTING;
  url: string;
  onopen?: (event: Event) => void;
  onclose?: (event: CloseEvent) => void;
  onerror?: (event: Event) => void;
  onmessage?: (event: MessageEvent) => void;

  constructor(url: string) {
    this.url = url;
    // Simulate connection opening asynchronously
    setTimeout(() => {
      this.readyState = MockWebSocket.OPEN;
      this.onopen?.(new Event('open'));
    }, 10);
  }

  send(data: string) {
    if (this.readyState !== MockWebSocket.OPEN) {
      throw new Error('WebSocket is not open');
    }
  }

  close(code?: number, reason?: string) {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.(new CloseEvent('close', { code: code || 1000, reason: reason || '' }));
  }

  // Helper methods for testing
  simulateMessage(data: any) {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(data) }));
  }

  simulateError() {
    this.onerror?.(new Event('error'));
  }

  simulateAuthFailure() {
    this.close(1008, 'Authentication failed');
  }
}

// Replace global WebSocket with mock
global.WebSocket = MockWebSocket as any;

// Mock window events
const mockWindowAddEventListener = jest.fn();
const mockWindowDispatchEvent = jest.fn();
Object.defineProperty(window, 'addEventListener', {
  value: mockWindowAddEventListener,
});
Object.defineProperty(window, 'dispatchEvent', {
  value: mockWindowDispatchEvent,
});

describe('EnhancedWebSocketClient', () => {
  const mockTokens = {
    accessToken: 'mock-access-token',
    refreshToken: 'mock-refresh-token',
    expiresAt: Date.now() + 3600000,
  };

  const mockUser = {
    id: 'user-123',
    email: 'test@example.com',
    walletAddress: 'bc1qtest123',
    role: 'user' as const,
    isEmailVerified: true,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.clearAllTimers();
    jest.useFakeTimers();

    // Setup default mocks
    mockedAuthenticatedApiClient.isAuthenticated.mockReturnValue(true);
    mockedAuthenticatedApiClient.getCurrentTokens.mockReturnValue(mockTokens);
    mockedAuthService.getUser.mockReturnValue(mockUser);

    // Reset WebSocket client state
    enhancedWebSocketClient.disconnect();
  });

  afterEach(() => {
    jest.useRealTimers();
    enhancedWebSocketClient.disconnect();
  });

  describe('Authentication Integration', () => {
    test('should require authentication to connect', async () => {
      mockedAuthenticatedApiClient.isAuthenticated.mockReturnValue(false);

      await expect(enhancedWebSocketClient.connect()).rejects.toThrow(
        'Authentication required for WebSocket connection'
      );
    });

    test('should require tokens to connect', async () => {
      mockedAuthenticatedApiClient.getCurrentTokens.mockReturnValue(null);

      await expect(enhancedWebSocketClient.connect()).rejects.toThrow(
        'No authentication tokens available'
      );
    });

    test('should connect with authentication token in URL', async () => {
      const connectPromise = enhancedWebSocketClient.connect();
      
      // Advance timers to trigger WebSocket connection
      jest.advanceTimersByTime(20);

      await connectPromise;

      expect(enhancedWebSocketClient.isConnected()).toBe(true);
      expect(enhancedWebSocketClient.getConnectionState()).toBe('connected');
    });

    test('should include auth context in subscriptions', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      const subscription = {
        id: 'test-sub',
        type: 'stamp-updates' as const,
        filters: { stampId: 'stamp-123' },
      };

      enhancedWebSocketClient.subscribe(subscription);

      // Verify subscription includes auth context
      const subscriptions = enhancedWebSocketClient.getSubscriptions();
      expect(subscriptions[0]).toMatchObject({
        ...subscription,
        auth: {
          userId: mockUser.id,
          walletAddress: mockUser.walletAddress,
          timestamp: expect.any(Number),
        },
      });
    });
  });

  describe('Token Management', () => {
    test('should handle token expiry events', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      expect(enhancedWebSocketClient.isConnected()).toBe(true);

      // Mock token refresh
      const newTokens = {
        ...mockTokens,
        accessToken: 'new-access-token',
      };
      mockedAuthenticatedApiClient.refreshTokens.mockResolvedValue(newTokens);
      mockedAuthenticatedApiClient.getCurrentTokens.mockReturnValue(newTokens);

      // Simulate token expiry event
      const tokenExpiredEvent = new CustomEvent('auth:token-expired');
      const eventListener = mockWindowAddEventListener.mock.calls.find(
        call => call[0] === 'auth:token-expired'
      )?.[1];

      expect(eventListener).toBeDefined();
      eventListener(tokenExpiredEvent);

      // Advance timers to handle async token refresh
      await jest.advanceTimersByTime(1100);

      expect(mockedAuthenticatedApiClient.refreshTokens).toHaveBeenCalled();
    });

    test('should handle token refresh events', async () => {
      enhancedWebSocketClient['connectionState'] = 'auth-failed';

      // Simulate token refresh event
      const tokenRefreshedEvent = new CustomEvent('auth:token-refreshed');
      const eventListener = mockWindowAddEventListener.mock.calls.find(
        call => call[0] === 'auth:token-refreshed'
      )?.[1];

      expect(eventListener).toBeDefined();
      eventListener(tokenRefreshedEvent);

      // Should attempt to reconnect
      await jest.advanceTimersByTime(1100);
      expect(enhancedWebSocketClient.getConnectionState()).toBe('connected');
    });

    test('should handle logout events', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      expect(enhancedWebSocketClient.isConnected()).toBe(true);

      // Simulate logout event
      const logoutEvent = new CustomEvent('auth:logout');
      const eventListener = mockWindowAddEventListener.mock.calls.find(
        call => call[0] === 'auth:logout'
      )?.[1];

      expect(eventListener).toBeDefined();
      eventListener(logoutEvent);

      expect(enhancedWebSocketClient.isConnected()).toBe(false);
      expect(enhancedWebSocketClient.getConnectionState()).toBe('disconnected');
    });

    test('should check auth status periodically', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      // Fast forward to trigger auth check
      jest.advanceTimersByTime(61000); // 61 seconds

      expect(mockedAuthenticatedApiClient.isAuthenticated).toHaveBeenCalled();
    });

    test('should handle auth loss during session', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      // Simulate auth loss
      mockedAuthenticatedApiClient.isAuthenticated.mockReturnValue(false);

      // Trigger auth check
      jest.advanceTimersByTime(61000);

      expect(enhancedWebSocketClient.getConnectionState()).toBe('auth-failed');
    });

    test('should proactively refresh expiring tokens', async () => {
      const soonToExpireTokens = {
        ...mockTokens,
        expiresAt: Date.now() + 90000, // Expires in 90 seconds
      };
      mockedAuthenticatedApiClient.getCurrentTokens.mockReturnValue(soonToExpireTokens);

      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      // Trigger auth check
      jest.advanceTimersByTime(61000);

      expect(mockedAuthenticatedApiClient.refreshTokens).toHaveBeenCalled();
    });
  });

  describe('Message Handling', () => {
    test('should handle ping messages with pong response', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      const mockWs = (enhancedWebSocketClient as any).ws as MockWebSocket;
      const sendSpy = jest.spyOn(mockWs, 'send');

      mockWs.simulateMessage({ type: 'ping', data: { timestamp: Date.now() } });

      expect(sendSpy).toHaveBeenCalledWith(
        JSON.stringify({
          type: 'pong',
          data: { timestamp: expect.any(Number) },
        })
      );
    });

    test('should handle auth challenges', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      const mockWs = (enhancedWebSocketClient as any).ws as MockWebSocket;
      const sendSpy = jest.spyOn(mockWs, 'send');

      mockWs.simulateMessage({
        type: 'auth-challenge',
        data: { challengeId: 'challenge-123' },
      });

      expect(sendSpy).toHaveBeenCalledWith(
        JSON.stringify({
          type: 'auth-response',
          data: {
            token: mockTokens.accessToken,
            challengeId: 'challenge-123',
            timestamp: expect.any(Number),
          },
        })
      );
    });

    test('should emit events to listeners', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      const eventListener = jest.fn();
      enhancedWebSocketClient.addEventListener('custom-event', eventListener);

      const mockWs = (enhancedWebSocketClient as any).ws as MockWebSocket;
      const testEvent = { type: 'custom-event', data: { test: 'data' } };

      mockWs.simulateMessage(testEvent);

      expect(eventListener).toHaveBeenCalledWith(testEvent);
    });
  });

  describe('Subscription Management', () => {
    test('should subscribe to stamp updates', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      const callback = jest.fn();
      const subscriptionId = enhancedWebSocketClient.subscribeToStampUpdates('stamp-123', callback);

      expect(subscriptionId).toMatch(/^stamp-stamp-123-\d+$/);
      
      const subscriptions = enhancedWebSocketClient.getSubscriptions();
      expect(subscriptions).toHaveLength(1);
      expect(subscriptions[0].type).toBe('stamp-updates');
      expect(subscriptions[0].filters).toEqual({ stampId: 'stamp-123' });
    });

    test('should subscribe to transaction updates', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      const callback = jest.fn();
      const subscriptionId = enhancedWebSocketClient.subscribeToTransactionUpdates('tx-123', callback);

      expect(subscriptionId).toMatch(/^tx-tx-123-\d+$/);
      
      const subscriptions = enhancedWebSocketClient.getSubscriptions();
      expect(subscriptions).toHaveLength(1);
      expect(subscriptions[0].type).toBe('transaction-updates');
      expect(subscriptions[0].filters).toEqual({ txid: 'tx-123' });
    });

    test('should subscribe to network updates', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      const callback = jest.fn();
      const subscriptionId = enhancedWebSocketClient.subscribeToNetworkUpdates(callback);

      expect(subscriptionId).toMatch(/^network-\d+$/);
      
      const subscriptions = enhancedWebSocketClient.getSubscriptions();
      expect(subscriptions).toHaveLength(1);
      expect(subscriptions[0].type).toBe('network-updates');
    });

    test('should subscribe to user updates', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      const callback = jest.fn();
      const subscriptionId = enhancedWebSocketClient.subscribeToUserUpdates('bc1qtest123', callback);

      expect(subscriptionId).toMatch(/^user-bc1qtest123-\d+$/);
      
      const subscriptions = enhancedWebSocketClient.getSubscriptions();
      expect(subscriptions).toHaveLength(1);
      expect(subscriptions[0].type).toBe('user-updates');
      expect(subscriptions[0].filters).toEqual({ walletAddress: 'bc1qtest123' });
    });

    test('should unsubscribe from events', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      const callback = jest.fn();
      const subscriptionId = enhancedWebSocketClient.subscribeToStampUpdates('stamp-123', callback);

      expect(enhancedWebSocketClient.getSubscriptions()).toHaveLength(1);

      enhancedWebSocketClient.unsubscribe(subscriptionId);

      expect(enhancedWebSocketClient.getSubscriptions()).toHaveLength(0);
    });

    test('should require authentication for subscriptions', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      mockedAuthenticatedApiClient.isAuthenticated.mockReturnValue(false);

      expect(() => {
        enhancedWebSocketClient.subscribe({
          id: 'test-sub',
          type: 'stamp-updates',
          filters: {},
        });
      }).toThrow('Authentication required for subscription');
    });
  });

  describe('Reconnection Logic', () => {
    test('should attempt reconnection on unexpected disconnect', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      const mockWs = (enhancedWebSocketClient as any).ws as MockWebSocket;
      
      // Simulate unexpected disconnect
      mockWs.close(1006, 'Connection lost');

      expect(enhancedWebSocketClient.getConnectionState()).toBe('reconnecting');
      expect(enhancedWebSocketClient.getReconnectAttempts()).toBe(1);

      // Fast forward reconnection delay
      jest.advanceTimersByTime(2000);

      expect(enhancedWebSocketClient.isConnected()).toBe(true);
    });

    test('should not reconnect on normal close', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      const mockWs = (enhancedWebSocketClient as any).ws as MockWebSocket;
      
      // Simulate normal close
      mockWs.close(1000, 'Normal close');

      expect(enhancedWebSocketClient.getConnectionState()).toBe('disconnected');
      expect(enhancedWebSocketClient.getReconnectAttempts()).toBe(0);
    });

    test('should handle authentication failures during reconnection', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      const mockWs = (enhancedWebSocketClient as any).ws as MockWebSocket;
      
      // Simulate auth failure
      mockWs.simulateAuthFailure();

      expect(enhancedWebSocketClient.getConnectionState()).toBe('auth-failed');
    });

    test('should resubscribe after reconnection', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      // Add subscription
      const callback = jest.fn();
      enhancedWebSocketClient.subscribeToStampUpdates('stamp-123', callback);

      const mockWs = (enhancedWebSocketClient as any).ws as MockWebSocket;
      const sendSpy = jest.spyOn(mockWs, 'send');
      
      // Clear previous send calls
      sendSpy.mockClear();

      // Simulate disconnect and reconnect
      mockWs.close(1006, 'Connection lost');
      jest.advanceTimersByTime(2000);

      // Should resubscribe
      expect(sendSpy).toHaveBeenCalledWith(
        expect.stringContaining('"type":"subscribe"')
      );
    });
  });

  describe('Heartbeat', () => {
    test('should send ping messages periodically', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      const mockWs = (enhancedWebSocketClient as any).ws as MockWebSocket;
      const sendSpy = jest.spyOn(mockWs, 'send');

      // Clear initial connection messages
      sendSpy.mockClear();

      // Fast forward to trigger heartbeat
      jest.advanceTimersByTime(30000);

      expect(sendSpy).toHaveBeenCalledWith(
        JSON.stringify({
          type: 'ping',
          data: { timestamp: expect.any(Number) },
        })
      );
    });

    test('should stop heartbeat on disconnect', async () => {
      await enhancedWebSocketClient.connect();
      jest.advanceTimersByTime(20);

      enhancedWebSocketClient.disconnect();

      const mockWs = (enhancedWebSocketClient as any).ws as MockWebSocket;
      const sendSpy = jest.spyOn(mockWs, 'send');

      // Fast forward past heartbeat interval
      jest.advanceTimersByTime(35000);

      // Should not send ping after disconnect
      expect(sendSpy).not.toHaveBeenCalled();
    });
  });

  describe('Event Listeners', () => {
    test('should add and remove event listeners', () => {
      const listener1 = jest.fn();
      const listener2 = jest.fn();

      enhancedWebSocketClient.addEventListener('test-event', listener1);
      enhancedWebSocketClient.addEventListener('test-event', listener2);

      // Simulate event
      enhancedWebSocketClient['emit']('test-event', { type: 'test-event', data: {} });

      expect(listener1).toHaveBeenCalled();
      expect(listener2).toHaveBeenCalled();

      // Remove one listener
      enhancedWebSocketClient.removeEventListener('test-event', listener1);

      listener1.mockClear();
      listener2.mockClear();

      // Simulate event again
      enhancedWebSocketClient['emit']('test-event', { type: 'test-event', data: {} });

      expect(listener1).not.toHaveBeenCalled();
      expect(listener2).toHaveBeenCalled();
    });
  });
});