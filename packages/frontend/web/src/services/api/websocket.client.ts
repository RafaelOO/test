import {
  WebSocketEvent,
  WebSocketEventType,
  WebSocketSubscription,
  StampUpdateEvent,
  TransactionUpdateEvent,
  NetworkUpdateEvent,
} from './types';

/**
 * Universal Stamps WebSocket Client
 * 
 * Handles real-time updates for stamps, transactions, and network events
 * with automatic reconnection, subscription management, and error handling.
 */
export class WebSocketClient {
  private ws: WebSocket | null = null;
  private url: string;
  private subscriptions: Map<string, WebSocketSubscription> = new Map();
  private eventListeners: Map<string, Array<(event: WebSocketEvent) => void>> = new Map();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private reconnectDelay = 1000; // Start with 1 second
  private maxReconnectDelay = 30000; // Max 30 seconds
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private isConnecting = false;
  private shouldReconnect = true;
  private authToken: string | null = null;

  // Connection state
  private connectionState: 'disconnected' | 'connecting' | 'connected' | 'reconnecting' = 'disconnected';

  constructor(wsUrl?: string) {
    this.url = wsUrl || this.getWebSocketUrl();
  }

  /**
   * Connect to the WebSocket server
   */
  public connect(authToken?: string): Promise<void> {
    if (authToken) {
      this.authToken = authToken;
    }

    return new Promise((resolve, reject) => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        resolve();
        return;
      }

      if (this.isConnecting) {
        // Wait for existing connection attempt
        const checkConnection = () => {
          if (this.connectionState === 'connected') {
            resolve();
          } else if (this.connectionState === 'disconnected') {
            reject(new Error('Connection failed'));
          } else {
            setTimeout(checkConnection, 100);
          }
        };
        checkConnection();
        return;
      }

      this.isConnecting = true;
      this.connectionState = 'connecting';

      try {
        const wsUrl = this.authToken 
          ? `${this.url}?token=${encodeURIComponent(this.authToken)}`
          : this.url;

        this.ws = new WebSocket(wsUrl);

        this.ws.onopen = () => {
          console.log('WebSocket connected');
          this.connectionState = 'connected';
          this.isConnecting = false;
          this.reconnectAttempts = 0;
          this.reconnectDelay = 1000;
          
          // Resubscribe to all channels
          this.resubscribeAll();
          
          // Start heartbeat
          this.startHeartbeat();
          
          this.emit('connected', { type: 'connected', timestamp: new Date().toISOString(), data: null });
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data) as WebSocketEvent;
            this.handleMessage(data);
          } catch (error) {
            console.error('Failed to parse WebSocket message:', error);
          }
        };

        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          this.emit('error', { 
            type: 'error', 
            timestamp: new Date().toISOString(), 
            data: { error: 'WebSocket error' } 
          });
          
          if (this.isConnecting) {
            this.isConnecting = false;
            reject(new Error('WebSocket connection failed'));
          }
        };

        this.ws.onclose = (event) => {
          console.log('WebSocket disconnected:', event.code, event.reason);
          this.connectionState = 'disconnected';
          this.isConnecting = false;
          
          this.stopHeartbeat();
          
          this.emit('disconnected', { 
            type: 'error', 
            timestamp: new Date().toISOString(), 
            data: { code: event.code, reason: event.reason } 
          });

          // Attempt reconnection if needed
          if (this.shouldReconnect && event.code !== 1000) { // 1000 = normal closure
            this.scheduleReconnect();
          }
        };

      } catch (error) {
        this.isConnecting = false;
        this.connectionState = 'disconnected';
        reject(error);
      }
    });
  }

  /**
   * Disconnect from the WebSocket server
   */
  public disconnect(): void {
    this.shouldReconnect = false;
    
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    this.stopHeartbeat();

    if (this.ws) {
      this.ws.close(1000, 'Client disconnect');
      this.ws = null;
    }

    this.connectionState = 'disconnected';
    this.subscriptions.clear();
  }

  /**
   * Subscribe to a channel or event type
   */
  public subscribe(subscription: WebSocketSubscription): Promise<boolean> {
    return new Promise((resolve) => {
      const subscriptionId = this.generateSubscriptionId(subscription);
      this.subscriptions.set(subscriptionId, subscription);

      if (this.ws?.readyState === WebSocket.OPEN) {
        this.sendSubscription(subscription);
        resolve(true);
      } else {
        // Will be sent when connected
        resolve(false);
      }
    });
  }

  /**
   * Unsubscribe from a channel or event type
   */
  public unsubscribe(subscription: WebSocketSubscription): Promise<boolean> {
    return new Promise((resolve) => {
      const subscriptionId = this.generateSubscriptionId(subscription);
      this.subscriptions.delete(subscriptionId);

      if (this.ws?.readyState === WebSocket.OPEN) {
        this.sendUnsubscription(subscription);
        resolve(true);
      } else {
        resolve(false);
      }
    });
  }

  /**
   * Subscribe to stamp updates for a specific wallet
   */
  public subscribeToStampUpdates(
    walletAddress: string,
    callback: (event: StampUpdateEvent) => void
  ): Promise<() => void> {
    return this.subscribeToEventType('stamp_created', callback, { walletAddress })
      .then(() => this.subscribeToEventType('stamp_processing', callback, { walletAddress }))
      .then(() => this.subscribeToEventType('stamp_confirmed', callback, { walletAddress }))
      .then(() => this.subscribeToEventType('stamp_failed', callback, { walletAddress }))
      .then(() => {
        // Return unsubscribe function
        return () => {
          this.unsubscribeFromEventType('stamp_created', callback);
          this.unsubscribeFromEventType('stamp_processing', callback);
          this.unsubscribeFromEventType('stamp_confirmed', callback);
          this.unsubscribeFromEventType('stamp_failed', callback);
        };
      });
  }

  /**
   * Subscribe to transaction updates
   */
  public subscribeToTransactionUpdates(
    txid: string,
    callback: (event: TransactionUpdateEvent) => void
  ): Promise<() => void> {
    return this.subscribeToEventType('transaction_broadcast', callback, { txid })
      .then(() => this.subscribeToEventType('transaction_confirmed', callback, { txid }))
      .then(() => {
        // Return unsubscribe function
        return () => {
          this.unsubscribeFromEventType('transaction_broadcast', callback);
          this.unsubscribeFromEventType('transaction_confirmed', callback);
        };
      });
  }

  /**
   * Subscribe to network updates
   */
  public subscribeToNetworkUpdates(
    callback: (event: NetworkUpdateEvent) => void
  ): Promise<() => void> {
    return this.subscribeToEventType('network_update', callback).then(() => {
      return () => this.unsubscribeFromEventType('network_update', callback);
    });
  }

  /**
   * Subscribe to a specific event type
   */
  public subscribeToEventType(
    eventType: WebSocketEventType,
    callback: (data: any) => void,
    filters?: { walletAddress?: string; stampId?: string; txid?: string }
  ): Promise<void> {
    const subscription: WebSocketSubscription = {
      id: `${eventType}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'event-subscription',
      channel: eventType,
      filters: {
        eventTypes: [eventType],
        ...filters,
      },
    };

    this.addEventListener(eventType, callback);
    return this.subscribe(subscription).then(() => {});
  }

  /**
   * Unsubscribe from a specific event type
   */
  public unsubscribeFromEventType(
    eventType: WebSocketEventType,
    callback: (data: any) => void
  ): void {
    this.removeEventListener(eventType, callback);
    
    const subscription: WebSocketSubscription = {
      id: `${eventType}-unsubscribe`,
      type: 'event-unsubscription',
      channel: eventType,
      filters: { eventTypes: [eventType] },
    };
    
    this.unsubscribe(subscription);
  }

  /**
   * Add event listener
   */
  public addEventListener(
    eventType: WebSocketEventType | 'connected' | 'disconnected' | 'error',
    callback: (event: WebSocketEvent) => void
  ): void {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, []);
    }
    this.eventListeners.get(eventType)!.push(callback);
  }

  /**
   * Remove event listener
   */
  public removeEventListener(
    eventType: WebSocketEventType | 'connected' | 'disconnected' | 'error',
    callback: (event: WebSocketEvent) => void
  ): void {
    const listeners = this.eventListeners.get(eventType);
    if (listeners) {
      const index = listeners.indexOf(callback);
      if (index > -1) {
        listeners.splice(index, 1);
      }
    }
  }

  /**
   * Get connection status
   */
  public getConnectionState(): 'disconnected' | 'connecting' | 'connected' | 'reconnecting' {
    return this.connectionState;
  }

  /**
   * Check if connected
   */
  public isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  /**
   * Get active subscriptions
   */
  public getActiveSubscriptions(): WebSocketSubscription[] {
    return Array.from(this.subscriptions.values());
  }

  /**
   * Private methods
   */

  private getWebSocketUrl(): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = process.env.REACT_APP_WS_URL || `${protocol}//${window.location.host}`;
    return `${host}/ws`;
  }

  private handleMessage(event: WebSocketEvent): void {
    // Handle heartbeat responses
    if (event.type === 'heartbeat') {
      return;
    }

    // Emit to specific event listeners
    this.emit(event.type, event);

    // Emit to generic listeners
    this.emit('message', event);
  }

  private emit(eventType: string, event: WebSocketEvent): void {
    const listeners = this.eventListeners.get(eventType);
    if (listeners) {
      listeners.forEach(callback => {
        try {
          callback(event);
        } catch (error) {
          console.error(`Error in WebSocket event listener for ${eventType}:`, error);
        }
      });
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnection attempts reached');
      return;
    }

    this.connectionState = 'reconnecting';
    this.reconnectAttempts++;

    const delay = Math.min(this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1), this.maxReconnectDelay);
    
    console.log(`Scheduling reconnection attempt ${this.reconnectAttempts} in ${delay}ms`);

    this.reconnectTimeout = setTimeout(() => {
      console.log(`Attempting WebSocket reconnection (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
      this.connect(this.authToken || undefined).catch(error => {
        console.error('Reconnection failed:', error);
      });
    }, delay);
  }

  private resubscribeAll(): void {
    this.subscriptions.forEach(subscription => {
      this.sendSubscription(subscription);
    });
  }

  private sendSubscription(subscription: WebSocketSubscription): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'subscribe',
        data: subscription,
      }));
    }
  }

  private sendUnsubscription(subscription: WebSocketSubscription): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'unsubscribe',
        data: subscription,
      }));
    }
  }

  private generateSubscriptionId(subscription: WebSocketSubscription): string {
    const filtersStr = subscription.filters ? JSON.stringify(subscription.filters) : '';
    return `${subscription.channel}_${btoa(filtersStr).replace(/[^a-zA-Z0-9]/g, '')}`;
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatInterval = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({
          type: 'ping',
          timestamp: new Date().toISOString(),
        }));
      }
    }, 30000); // Send heartbeat every 30 seconds
  }

  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }
}

// Singleton instance
let wsClient: WebSocketClient | null = null;

/**
 * Get the singleton WebSocket client instance
 */
export function getWebSocketClient(): WebSocketClient {
  if (!wsClient) {
    wsClient = new WebSocketClient();
  }
  return wsClient;
}

/**
 * Initialize WebSocket client with authentication
 */
export function initializeWebSocketClient(authToken?: string): Promise<WebSocketClient> {
  const client = getWebSocketClient();
  return client.connect(authToken).then(() => client);
}

/**
 * Cleanup WebSocket client
 */
export function cleanupWebSocketClient(): void {
  if (wsClient) {
    wsClient.disconnect();
    wsClient = null;
  }
}

/**
 * React Hook for WebSocket connection
 */
export function useWebSocket(autoConnect = true) {
  const [client] = React.useState(() => getWebSocketClient());
  const [connectionState, setConnectionState] = React.useState(client.getConnectionState());
  const [isConnected, setIsConnected] = React.useState(client.isConnected());

  React.useEffect(() => {
    const handleConnectionChange = () => {
      setConnectionState(client.getConnectionState());
      setIsConnected(client.isConnected());
    };

    client.addEventListener('connected', handleConnectionChange);
    client.addEventListener('disconnected', handleConnectionChange);
    client.addEventListener('error', handleConnectionChange);

    if (autoConnect && !client.isConnected()) {
      client.connect().catch((error: any) => {
        console.error('Failed to auto-connect WebSocket:', error);
      });
    }

    return () => {
      client.removeEventListener('connected', handleConnectionChange);
      client.removeEventListener('disconnected', handleConnectionChange);
      client.removeEventListener('error', handleConnectionChange);
    };
  }, [client, autoConnect]);

  return {
    client,
    connectionState,
    isConnected,
    connect: (authToken?: string) => client.connect(authToken),
    disconnect: () => client.disconnect(),
  };
}

// Add React import for the hook
declare const React: any;

export default WebSocketClient;