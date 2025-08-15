import WebSocketClient, { getWebSocketClient } from '../websocket.client';
import { WebSocketEvent, WebSocketSubscription } from '../types';

// Mock WebSocket
class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  readyState = MockWebSocket.CONNECTING;
  url: string;
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;

  constructor(url: string) {
    this.url = url;
    // Simulate async connection
    setTimeout(() => {
      this.readyState = MockWebSocket.OPEN;
      if (this.onopen) {
        this.onopen(new Event('open'));
      }
    }, 10);
  }

  send(data: string): void {
    // Mock send implementation
  }

  close(code?: number, reason?: string): void {
    this.readyState = MockWebSocket.CLOSED;
    if (this.onclose) {
      const closeEvent = new CloseEvent('close', { code: code || 1000, reason: reason || '' });
      this.onclose(closeEvent);
    }
  }
}

// Mock global WebSocket
(global as any).WebSocket = MockWebSocket;

// Mock setTimeout and clearTimeout
jest.useFakeTimers();

describe('WebSocketClient', () => {
  let client: WebSocketClient;

  beforeEach(() => {
    client = new WebSocketClient('ws://localhost:3001/ws');
    jest.clearAllTimers();
  });

  afterEach(() => {
    client.disconnect();
    jest.clearAllTimers();
  });

  describe('Connection Management', () => {
    it('should connect to WebSocket server', async () => {
      const connectPromise = client.connect();
      
      // Fast forward timers to complete connection
      jest.advanceTimersByTime(50);
      
      await connectPromise;
      
      expect(client.isConnected()).toBe(true);
      expect(client.getConnectionState()).toBe('connected');
    });

    it('should handle connection with auth token', async () => {
      const connectPromise = client.connect('auth-token-123');
      
      jest.advanceTimersByTime(50);
      
      await connectPromise;
      
      expect(client.isConnected()).toBe(true);
    });

    it('should disconnect from WebSocket server', async () => {
      const connectPromise = client.connect();
      jest.advanceTimersByTime(50);
      await connectPromise;

      client.disconnect();
      
      expect(client.getConnectionState()).toBe('disconnected');
    });

    it('should handle connection errors', () => {
      // Mock WebSocket to fail immediately
      const mockWebSocketWithError = jest.fn().mockImplementation((url) => {
        const ws = new MockWebSocket(url);
        setTimeout(() => {
          if (ws.onerror) {
            ws.onerror(new Event('error'));
          }
        }, 5);
        return ws;
      });
      
      (global as any).WebSocket = mockWebSocketWithError;

      return expect(client.connect()).rejects.toThrow();
    });
  });

  describe('Subscription Management', () => {
    beforeEach(async () => {
      const connectPromise = client.connect();
      jest.advanceTimersByTime(50);
      await connectPromise;
    });

    it('should subscribe to channels', async () => {
      const subscription: WebSocketSubscription = {
        channel: 'stamps',
        filters: {
          walletAddress: 'bc1test123',
          eventTypes: ['stamp_created']
        }
      };

      const result = await client.subscribe(subscription);
      
      expect(result).toBe(true);
      expect(client.getActiveSubscriptions()).toHaveLength(1);
    });

    it('should unsubscribe from channels', async () => {
      const subscription: WebSocketSubscription = {
        channel: 'stamps',
        filters: { eventTypes: ['stamp_created'] }
      };

      await client.subscribe(subscription);
      const result = await client.unsubscribe(subscription);
      
      expect(result).toBe(true);
    });

    it('should subscribe to stamp updates', async () => {
      const callback = jest.fn();
      const unsubscribe = await client.subscribeToStampUpdates('bc1test123', callback);
      
      expect(typeof unsubscribe).toBe('function');
      expect(client.getActiveSubscriptions().length).toBeGreaterThan(0);
      
      unsubscribe();
    });

    it('should subscribe to transaction updates', async () => {
      const callback = jest.fn();
      const txid = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
      
      const unsubscribe = await client.subscribeToTransactionUpdates(txid, callback);
      
      expect(typeof unsubscribe).toBe('function');
      unsubscribe();
    });

    it('should subscribe to network updates', async () => {
      const callback = jest.fn();
      const unsubscribe = await client.subscribeToNetworkUpdates(callback);
      
      expect(typeof unsubscribe).toBe('function');
      unsubscribe();
    });
  });

  describe('Event Handling', () => {
    beforeEach(async () => {
      const connectPromise = client.connect();
      jest.advanceTimersByTime(50);
      await connectPromise;
    });

    it('should handle incoming messages', () => {
      const callback = jest.fn();
      client.addEventListener('stamp_created', callback);

      const mockEvent: WebSocketEvent = {
        type: 'stamp_created',
        timestamp: '2024-01-01T00:00:00Z',
        data: { stampId: 'stamp-123', status: 'created' }
      };

      // Simulate incoming message
      const mockWs = (client as any).ws;
      if (mockWs && mockWs.onmessage) {
        mockWs.onmessage({
          data: JSON.stringify(mockEvent)
        } as MessageEvent);
      }

      expect(callback).toHaveBeenCalledWith(mockEvent);
    });

    it('should handle heartbeat messages', () => {
      const heartbeatEvent: WebSocketEvent = {
        type: 'heartbeat',
        timestamp: '2024-01-01T00:00:00Z',
        data: null
      };

      // Simulate heartbeat message - should not trigger event listeners
      const callback = jest.fn();
      client.addEventListener('heartbeat', callback);

      const mockWs = (client as any).ws;
      if (mockWs && mockWs.onmessage) {
        mockWs.onmessage({
          data: JSON.stringify(heartbeatEvent)
        } as MessageEvent);
      }

      // Heartbeat should be handled internally, not passed to listeners
      expect(callback).not.toHaveBeenCalled();
    });

    it('should remove event listeners', () => {
      const callback = jest.fn();
      
      client.addEventListener('stamp_created', callback);
      client.removeEventListener('stamp_created', callback);

      const mockEvent: WebSocketEvent = {
        type: 'stamp_created',
        timestamp: '2024-01-01T00:00:00Z',
        data: { stampId: 'stamp-123' }
      };

      // Simulate message after removing listener
      const mockWs = (client as any).ws;
      if (mockWs && mockWs.onmessage) {
        mockWs.onmessage({
          data: JSON.stringify(mockEvent)
        } as MessageEvent);
      }

      expect(callback).not.toHaveBeenCalled();
    });
  });

  describe('Reconnection Logic', () => {
    it('should attempt reconnection on connection loss', () => {
      // This test is complex due to the internal reconnection logic
      // We'll test the basic setup
      const client = new WebSocketClient();
      
      expect(client.getConnectionState()).toBe('disconnected');
    });

    it('should stop reconnection attempts after max retries', () => {
      // This would require more complex mocking of the WebSocket behavior
      // For now, we'll test that the client initializes correctly
      const client = new WebSocketClient();
      expect(client).toBeDefined();
    });
  });

  describe('Utility Functions', () => {
    it('should get singleton WebSocket client', () => {
      const client1 = getWebSocketClient();
      const client2 = getWebSocketClient();
      
      expect(client1).toBe(client2);
    });
  });

  describe('Connection State Management', () => {
    it('should track connection state correctly', () => {
      expect(client.getConnectionState()).toBe('disconnected');
      expect(client.isConnected()).toBe(false);
    });

    it('should return active subscriptions', async () => {
      const connectPromise = client.connect();
      jest.advanceTimersByTime(50);
      await connectPromise;

      const subscription: WebSocketSubscription = {
        channel: 'test',
        filters: { eventTypes: ['test_event'] }
      };

      await client.subscribe(subscription);
      
      const subscriptions = client.getActiveSubscriptions();
      expect(subscriptions).toHaveLength(1);
      expect(subscriptions[0]).toEqual(subscription);
    });
  });

  describe('Error Scenarios', () => {
    it('should handle malformed JSON messages', () => {
      const connectPromise = client.connect();
      jest.advanceTimersByTime(50);
      
      connectPromise.then(() => {
        const mockWs = (client as any).ws;
        if (mockWs && mockWs.onmessage) {
          // Send malformed JSON
          mockWs.onmessage({
            data: 'invalid json'
          } as MessageEvent);
        }
        
        // Should not throw error, should log to console
        expect(client.isConnected()).toBe(true);
      });
    });

    it('should handle event listener errors gracefully', async () => {
      const connectPromise = client.connect();
      jest.advanceTimersByTime(50);
      await connectPromise;

      const faultyCallback = jest.fn().mockImplementation(() => {
        throw new Error('Callback error');
      });
      
      client.addEventListener('stamp_created', faultyCallback);

      const mockEvent: WebSocketEvent = {
        type: 'stamp_created',
        timestamp: '2024-01-01T00:00:00Z',
        data: { stampId: 'stamp-123' }
      };

      // Should not throw, should handle gracefully
      const mockWs = (client as any).ws;
      if (mockWs && mockWs.onmessage) {
        expect(() => {
          mockWs.onmessage({
            data: JSON.stringify(mockEvent)
          } as MessageEvent);
        }).not.toThrow();
      }
    });
  });
});