import WebSocket from 'ws';
import { WSMessage, TransactionUpdate, APIError, APIErrorCode } from '../types';
import { bitcoinService } from '../services/bitcoin';

export class TransactionUpdateService {
  private subscriptions = new Map<string, Set<WebSocket>>();
  private updateInterval: NodeJS.Timeout | null = null;

  constructor() {
    // Start periodic update checking (unless in test environment)
    if (process.env.NODE_ENV !== 'test' && process.env.DISABLE_SERVER_START !== 'true') {
      this.startUpdateMonitoring();
    }
  }

  /**
   * Subscribe a WebSocket client to transaction updates
   */
  subscribe(ws: WebSocket, txid: string): void {
    if (!this.subscriptions.has(txid)) {
      this.subscriptions.set(txid, new Set());
    }
    
    this.subscriptions.get(txid)!.add(ws);
    
    // Send confirmation
    const confirmMessage: WSMessage = {
      type: 'SUBSCRIPTION',
      data: { 
        txid, 
        subscribed: true,
        message: `Subscribed to transaction ${txid}` 
      },
      timestamp: new Date().toISOString()
    };
    
    this.sendToClient(ws, confirmMessage);
  }

  /**
   * Unsubscribe a WebSocket client from transaction updates
   */
  unsubscribe(ws: WebSocket, txid: string): void {
    const subscribers = this.subscriptions.get(txid);
    if (subscribers) {
      subscribers.delete(ws);
      
      // Clean up empty subscription sets
      if (subscribers.size === 0) {
        this.subscriptions.delete(txid);
      }
    }

    // Send confirmation
    const confirmMessage: WSMessage = {
      type: 'SUBSCRIPTION',
      data: { 
        txid, 
        subscribed: false,
        message: `Unsubscribed from transaction ${txid}` 
      },
      timestamp: new Date().toISOString()
    };
    
    this.sendToClient(ws, confirmMessage);
  }

  /**
   * Unsubscribe a WebSocket client from all transactions
   */
  unsubscribeAll(ws: WebSocket): void {
    const txidsToCleanup: string[] = [];
    
    for (const [txid, subscribers] of this.subscriptions) {
      if (subscribers.has(ws)) {
        subscribers.delete(ws);
        if (subscribers.size === 0) {
          txidsToCleanup.push(txid);
        }
      }
    }

    // Clean up empty subscriptions
    txidsToCleanup.forEach(txid => {
      this.subscriptions.delete(txid);
    });
  }

  /**
   * Broadcast an update to all subscribers of a transaction
   */
  broadcastUpdate(txid: string, update: TransactionUpdate): void {
    const subscribers = this.subscriptions.get(txid);
    if (!subscribers || subscribers.size === 0) {
      return;
    }

    const message: WSMessage = {
      type: 'TRANSACTION_UPDATE',
      data: update,
      timestamp: new Date().toISOString()
    };

    const messageStr = JSON.stringify(message);
    const deadConnections: WebSocket[] = [];

    subscribers.forEach(ws => {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(messageStr);
        } catch (error) {
          console.error('Error sending WebSocket message:', error);
          deadConnections.push(ws);
        }
      } else {
        deadConnections.push(ws);
      }
    });

    // Remove dead connections
    deadConnections.forEach(ws => {
      subscribers.delete(ws);
    });

    // Clean up empty subscription
    if (subscribers.size === 0) {
      this.subscriptions.delete(txid);
    }
  }

  /**
   * Get subscription statistics
   */
  getStats(): {
    totalSubscriptions: number;
    uniqueTransactions: number;
    activeConnections: number;
  } {
    let totalConnections = 0;
    let activeConnections = 0;

    for (const subscribers of this.subscriptions.values()) {
      totalConnections += subscribers.size;
      
      subscribers.forEach(ws => {
        if (ws.readyState === WebSocket.OPEN) {
          activeConnections++;
        }
      });
    }

    return {
      totalSubscriptions: totalConnections,
      uniqueTransactions: this.subscriptions.size,
      activeConnections
    };
  }

  /**
   * Send message to a specific client
   */
  private sendToClient(ws: WebSocket, message: WSMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(message));
      } catch (error) {
        console.error('Error sending WebSocket message to client:', error);
      }
    }
  }

  /**
   * Start monitoring for transaction updates
   */
  private startUpdateMonitoring(): void {
    // Check for updates every 30 seconds
    this.updateInterval = setInterval(async () => {
      await this.checkForUpdates();
    }, 30000);
  }

  /**
   * Check all subscribed transactions for updates
   */
  private async checkForUpdates(): Promise<void> {
    if (this.subscriptions.size === 0) {
      return;
    }

    const txids = Array.from(this.subscriptions.keys());
    
    for (const txid of txids) {
      try {
        const status = await bitcoinService.getTransactionStatus(txid);
        
        if (status) {
          const update: TransactionUpdate = {
            txid: status.txid,
            status: status.status,
            confirmations: status.confirmations,
            blockHeight: status.blockHeight
          };

          // Only broadcast if there are actual changes
          // In a real implementation, you'd compare against last known state
          if (this.hasSignificantChange(update)) {
            this.broadcastUpdate(txid, update);
          }
        }
      } catch (error) {
        console.error(`Error checking transaction ${txid}:`, error);
        
        // Send error to subscribers
        const errorMessage: WSMessage = {
          type: 'ERROR',
          data: {
            txid,
            error: 'Failed to check transaction status',
            code: APIErrorCode.BITCOIN_ERROR
          },
          timestamp: new Date().toISOString()
        };

        const subscribers = this.subscriptions.get(txid);
        if (subscribers) {
          subscribers.forEach(ws => {
            this.sendToClient(ws, errorMessage);
          });
        }
      }
    }
  }

  /**
   * Determine if a transaction update has significant changes
   */
  private hasSignificantChange(update: TransactionUpdate): boolean {
    // In production, compare against stored state
    // For now, always return true for demo purposes
    return true;
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
    
    this.subscriptions.clear();
  }
}

// Singleton instance
export const transactionUpdateService = new TransactionUpdateService();