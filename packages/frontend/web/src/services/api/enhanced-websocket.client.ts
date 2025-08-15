import {
  WebSocketEvent,
  WebSocketEventType,
  WebSocketSubscription,
  StampUpdateEvent,
  TransactionUpdateEvent,
  NetworkUpdateEvent,
} from './types';
import authenticatedApiClient from './authenticated-client';
import authService from '../auth.service';

/**
 * Enhanced WebSocket Client with Authentication Integration
 * 
 * Features:
 * - Automatic authentication token management
 * - Token refresh handling for WebSocket connections
 * - Secure connection with auth headers
 * - Real-time updates with authentication context
 * - Automatic reconnection with auth state preservation
 */
export class EnhancedWebSocketClient {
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
  private authCheckInterval: NodeJS.Timeout | null = null;
  private isConnecting = false;
  private shouldReconnect = true;
  private lastAuthCheck = 0;
  private authCheckIntervalMs = 60000; // Check auth every minute

  // Connection state
  private connectionState: 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'auth-failed' = 'disconnected';

  constructor(wsUrl?: string) {
    this.url = wsUrl || this.getWebSocketUrl();
    this.setupAuthListener();
  }

  /**
   * Setup authentication event listeners
   */
  private setupAuthListener(): void {
    // Listen for token expiry events
    if (typeof window !== 'undefined') {
      window.addEventListener('auth:token-expired', () => {
        this.handleTokenExpiry();
      });

      window.addEventListener('auth:token-refreshed', () => {
        this.handleTokenRefresh();
      });

      window.addEventListener('auth:logout', () => {
        this.handleLogout();
      });
    }
  }

  /**
   * Connect to the WebSocket server with authentication
   */
  public connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        resolve();
        return;
      }

      if (this.isConnecting) {
        // If already connecting, wait for the current connection attempt
        const checkConnection = () => {
          if (this.connectionState === 'connected') {
            resolve();
          } else if (this.connectionState === 'disconnected' || this.connectionState === 'auth-failed') {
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
        // Check authentication before connecting
        if (!authenticatedApiClient.isAuthenticated()) {
          this.connectionState = 'auth-failed';
          this.isConnecting = false;
          reject(new Error('Authentication required for WebSocket connection'));
          return;
        }

        const tokens = authenticatedApiClient.getCurrentTokens();
        if (!tokens) {
          this.connectionState = 'auth-failed';
          this.isConnecting = false;
          reject(new Error('No authentication tokens available'));
          return;
        }

        // Create WebSocket URL with auth token
        const wsUrl = this.buildAuthenticatedUrl(tokens.accessToken);
        this.ws = new WebSocket(wsUrl);

        this.ws.onopen = () => {
          console.log('WebSocket connected');
          this.connectionState = 'connected';
          this.isConnecting = false;
          this.reconnectAttempts = 0;
          this.reconnectDelay = 1000;
          
          this.startHeartbeat();
          this.startAuthCheck();
          this.resubscribeAll();
          
          this.emit('connection', { type: 'connection', timestamp: new Date().toISOString(), data: { status: 'connected' } });
          resolve();
        };

        this.ws.onclose = (event) => {
          console.log('WebSocket disconnected:', event.code, event.reason);
          this.connectionState = 'disconnected';
          this.isConnecting = false;
          this.stopHeartbeat();
          this.stopAuthCheck();
          
          this.emit('connection', { 
            type: 'connection', 
            timestamp: new Date().toISOString(),
            data: { 
              status: 'disconnected',
              code: event.code,
              reason: event.reason
            } 
          });

          // Handle authentication-related disconnections
          if (event.code === 1008 || event.reason.includes('auth')) {
            this.connectionState = 'auth-failed';
            this.emit('auth-error', {
              type: 'auth-error',
              timestamp: new Date().toISOString(),
              data: { message: 'Authentication failed', code: event.code }
            });
          }

          // Attempt reconnection if should reconnect
          if (this.shouldReconnect && event.code !== 1000) {
            this.scheduleReconnect();
          }
        };

        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          this.connectionState = 'disconnected';
          this.isConnecting = false;
          
          this.emit('error', { 
            type: 'error', 
            timestamp: new Date().toISOString(),
            data: { 
              message: 'WebSocket connection error',
              error: error
            } 
          });
          
          reject(error);
        };

        this.ws.onmessage = (event) => {
          this.handleMessage(event);
        };

      } catch (error) {
        this.connectionState = 'disconnected';
        this.isConnecting = false;
        console.error('Failed to create WebSocket connection:', error);
        reject(error);
      }
    });
  }

  /**
   * Build authenticated WebSocket URL
   */
  private buildAuthenticatedUrl(accessToken: string): string {
    const url = new URL(this.url);
    url.searchParams.set('token', accessToken);
    url.searchParams.set('client', 'usp-web');
    url.searchParams.set('version', process.env.REACT_APP_VERSION || '1.0.0');
    return url.toString();
  }

  /**
   * Handle authentication token expiry
   */
  private handleTokenExpiry(): void {
    console.log('Auth token expired, attempting to refresh and reconnect WebSocket');
    this.connectionState = 'auth-failed';
    
    if (this.ws) {
      this.ws.close(1008, 'Token expired');
    }

    // Attempt to refresh token and reconnect
    this.attemptTokenRefreshAndReconnect();
  }

  /**
   * Handle successful token refresh
   */
  private handleTokenRefresh(): void {
    console.log('Auth token refreshed, reconnecting WebSocket with new token');
    
    if (this.connectionState === 'auth-failed') {
      this.reconnectWithNewAuth();
    }
  }

  /**
   * Handle user logout
   */
  private handleLogout(): void {
    console.log('User logged out, closing WebSocket connection');
    this.shouldReconnect = false;
    this.disconnect();
  }

  /**
   * Attempt to refresh token and reconnect
   */
  private async attemptTokenRefreshAndReconnect(): Promise<void> {
    try {
      await authenticatedApiClient.refreshTokens();
      await this.reconnectWithNewAuth();
    } catch (error) {
      console.error('Failed to refresh token for WebSocket:', error);
      this.emit('auth-error', {
        type: 'auth-error',
        timestamp: new Date().toISOString(),
        data: { message: 'Token refresh failed', error }
      });
    }
  }

  /**
   * Reconnect with new authentication
   */
  private async reconnectWithNewAuth(): Promise<void> {
    if (this.ws) {
      this.ws.close();
    }

    // Wait a bit before reconnecting
    await new Promise(resolve => setTimeout(resolve, 1000));

    try {
      await this.connect();
      console.log('WebSocket reconnected with new authentication');
    } catch (error) {
      console.error('Failed to reconnect WebSocket with new auth:', error);
      this.scheduleReconnect();
    }
  }

  /**
   * Start periodic authentication check
   */
  private startAuthCheck(): void {
    this.stopAuthCheck();
    
    this.authCheckInterval = setInterval(() => {
      this.checkAuthStatus();
    }, this.authCheckIntervalMs);
  }

  /**
   * Stop periodic authentication check
   */
  private stopAuthCheck(): void {
    if (this.authCheckInterval) {
      clearInterval(this.authCheckInterval);
      this.authCheckInterval = null;
    }
  }

  /**
   * Check authentication status and handle token expiry
   */
  private checkAuthStatus(): void {
    const now = Date.now();
    
    // Throttle auth checks
    if (now - this.lastAuthCheck < 30000) return; // Max once per 30 seconds
    this.lastAuthCheck = now;

    if (!authenticatedApiClient.isAuthenticated()) {
      console.log('Authentication lost during WebSocket session');
      this.handleTokenExpiry();
    } else {
      // Check if token is about to expire (within 2 minutes)
      const tokens = authenticatedApiClient.getCurrentTokens();
      if (tokens && tokens.expiresAt - now < 2 * 60 * 1000) {
        console.log('WebSocket auth token expiring soon, proactively refreshing');
        this.attemptTokenRefreshAndReconnect();
      }
    }
  }

  /**
   * Disconnect from WebSocket
   */
  public disconnect(): void {
    this.shouldReconnect = false;
    this.stopHeartbeat();
    this.stopAuthCheck();
    
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    if (this.ws) {
      this.ws.close(1000, 'Client initiated disconnect');
      this.ws = null;
    }

    this.connectionState = 'disconnected';
    this.subscriptions.clear();
  }

  /**
   * Schedule reconnection attempt
   */
  private scheduleReconnect(): void {
    if (!this.shouldReconnect || this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log('Max reconnection attempts reached or reconnection disabled');
      return;
    }

    this.connectionState = 'reconnecting';
    this.reconnectAttempts++;

    const delay = Math.min(this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1), this.maxReconnectDelay);
    
    console.log(`Scheduling WebSocket reconnection attempt ${this.reconnectAttempts} in ${delay}ms`);

    this.reconnectTimeout = setTimeout(() => {
      console.log(`Attempting WebSocket reconnection (attempt ${this.reconnectAttempts})`);
      this.connect().catch(error => {
        console.error('Reconnection attempt failed:', error);
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
          this.scheduleReconnect();
        }
      });
    }, delay);
  }

  /**
   * Subscribe to events with authentication context
   */
  public subscribe(subscription: WebSocketSubscription): void {
    if (!this.isConnected()) {
      throw new Error('WebSocket not connected');
    }

    if (!authenticatedApiClient.isAuthenticated()) {
      throw new Error('Authentication required for subscription');
    }

    const tokens = authenticatedApiClient.getCurrentTokens();
    if (!tokens) {
      throw new Error('No authentication tokens available');
    }

    // Add auth context to subscription
    const authenticatedSubscription = {
      ...subscription,
      auth: {
        userId: authService.getUser()?.id,
        walletAddress: authService.getUser()?.walletAddress,
        timestamp: Date.now()
      }
    };

    this.subscriptions.set(subscription.id, authenticatedSubscription);
    this.send({
      type: 'subscribe',
      data: authenticatedSubscription
    });
  }

  /**
   * Unsubscribe from events
   */
  public unsubscribe(subscriptionId: string): void {
    if (this.subscriptions.has(subscriptionId)) {
      this.subscriptions.delete(subscriptionId);
      
      if (this.isConnected()) {
        this.send({
          type: 'unsubscribe',
          data: { id: subscriptionId }
        });
      }
    }
  }

  /**
   * Subscribe to stamp updates
   */
  public subscribeToStampUpdates(
    stampId: string,
    callback: (event: StampUpdateEvent) => void
  ): string {
    const subscriptionId = `stamp-${stampId}-${Date.now()}`;
    
    this.addEventListener('stamp-update', callback);
    this.subscribe({
      id: subscriptionId,
      type: 'stamp-updates',
      filters: { stampId }
    });

    return subscriptionId;
  }

  /**
   * Subscribe to transaction updates
   */
  public subscribeToTransactionUpdates(
    txid: string,
    callback: (event: TransactionUpdateEvent) => void
  ): string {
    const subscriptionId = `tx-${txid}-${Date.now()}`;
    
    this.addEventListener('transaction-update', callback);
    this.subscribe({
      id: subscriptionId,
      type: 'transaction-updates',
      filters: { txid }
    });

    return subscriptionId;
  }

  /**
   * Subscribe to network updates
   */
  public subscribeToNetworkUpdates(
    callback: (event: NetworkUpdateEvent) => void
  ): string {
    const subscriptionId = `network-${Date.now()}`;
    
    this.addEventListener('network-update', callback);
    this.subscribe({
      id: subscriptionId,
      type: 'network-updates',
      filters: {}
    });

    return subscriptionId;
  }

  /**
   * Subscribe to user-specific updates
   */
  public subscribeToUserUpdates(
    walletAddress: string,
    callback: (event: WebSocketEvent) => void
  ): string {
    const subscriptionId = `user-${walletAddress}-${Date.now()}`;
    
    this.addEventListener('user-update', callback);
    this.subscribe({
      id: subscriptionId,
      type: 'user-updates',
      filters: { walletAddress }
    });

    return subscriptionId;
  }

  /**
   * Add event listener
   */
  public addEventListener(
    eventType: string,
    callback: (event: any) => void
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
    eventType: string,
    callback: (event: any) => void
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
   * Send message to server
   */
  private send(message: any): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      console.warn('WebSocket not connected, cannot send message:', message);
    }
  }

  /**
   * Handle incoming messages
   */
  private handleMessage(event: MessageEvent): void {
    try {
      const message: WebSocketEvent = JSON.parse(event.data);
      this.emit(message.type, message);

      // Handle specific event types
      switch (message.type) {
        case 'ping':
          this.send({ type: 'pong', data: { timestamp: Date.now() } });
          break;
        case 'auth-challenge':
          this.handleAuthChallenge(message.data);
          break;
        case 'subscription-error':
          console.error('Subscription error:', message.data);
          break;
        default:
          // Forward to specific event listeners
          break;
      }
    } catch (error) {
      console.error('Failed to parse WebSocket message:', error);
    }
  }

  /**
   * Handle authentication challenge from server
   */
  private async handleAuthChallenge(challengeData: any): Promise<void> {
    try {
      const tokens = authenticatedApiClient.getCurrentTokens();
      if (!tokens) {
        throw new Error('No tokens available for auth challenge');
      }

      // Respond to auth challenge
      this.send({
        type: 'auth-response',
        data: {
          token: tokens.accessToken,
          challengeId: challengeData.challengeId,
          timestamp: Date.now()
        }
      });
    } catch (error) {
      console.error('Failed to respond to auth challenge:', error);
      this.handleTokenExpiry();
    }
  }

  /**
   * Emit event to listeners
   */
  private emit(eventType: string, event: WebSocketEvent): void {
    const listeners = this.eventListeners.get(eventType);
    if (listeners) {
      listeners.forEach(listener => {
        try {
          listener(event);
        } catch (error) {
          console.error('Error in WebSocket event listener:', error);
        }
      });
    }
  }

  /**
   * Start heartbeat to keep connection alive
   */
  private startHeartbeat(): void {
    this.stopHeartbeat();
    
    this.heartbeatInterval = setInterval(() => {
      if (this.isConnected()) {
        this.send({ type: 'ping', data: { timestamp: Date.now() } });
      }
    }, 30000); // Ping every 30 seconds
  }

  /**
   * Stop heartbeat
   */
  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  /**
   * Resubscribe to all active subscriptions
   */
  private resubscribeAll(): void {
    if (!this.isConnected()) return;

    this.subscriptions.forEach(subscription => {
      this.send({
        type: 'subscribe',
        data: subscription
      });
    });
  }

  /**
   * Get WebSocket URL from environment or default
   */
  private getWebSocketUrl(): string {
    const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001';
    const wsUrl = baseUrl.replace(/^http/, 'ws');
    return `${wsUrl}/ws`;
  }

  // Public getters
  public isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  public getConnectionState(): string {
    return this.connectionState;
  }

  public getReconnectAttempts(): number {
    return this.reconnectAttempts;
  }

  public getSubscriptions(): WebSocketSubscription[] {
    return Array.from(this.subscriptions.values());
  }
}

// Create and export singleton instance
export const enhancedWebSocketClient = new EnhancedWebSocketClient();
export default enhancedWebSocketClient;