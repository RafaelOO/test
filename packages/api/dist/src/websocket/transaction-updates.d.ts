import WebSocket from 'ws';
import { TransactionUpdate } from '../types';
export declare class TransactionUpdateService {
    private subscriptions;
    private updateInterval;
    constructor();
    /**
     * Subscribe a WebSocket client to transaction updates
     */
    subscribe(ws: WebSocket, txid: string): void;
    /**
     * Unsubscribe a WebSocket client from transaction updates
     */
    unsubscribe(ws: WebSocket, txid: string): void;
    /**
     * Unsubscribe a WebSocket client from all transactions
     */
    unsubscribeAll(ws: WebSocket): void;
    /**
     * Broadcast an update to all subscribers of a transaction
     */
    broadcastUpdate(txid: string, update: TransactionUpdate): void;
    /**
     * Get subscription statistics
     */
    getStats(): {
        totalSubscriptions: number;
        uniqueTransactions: number;
        activeConnections: number;
    };
    /**
     * Send message to a specific client
     */
    private sendToClient;
    /**
     * Start monitoring for transaction updates
     */
    private startUpdateMonitoring;
    /**
     * Check all subscribed transactions for updates
     */
    private checkForUpdates;
    /**
     * Determine if a transaction update has significant changes
     */
    private hasSignificantChange;
    /**
     * Cleanup resources
     */
    destroy(): void;
}
export declare const transactionUpdateService: TransactionUpdateService;
//# sourceMappingURL=transaction-updates.d.ts.map