"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.transactionUpdateService = exports.TransactionUpdateService = void 0;
const ws_1 = __importDefault(require("ws"));
const types_1 = require("../types");
const bitcoin_1 = require("../services/bitcoin");
class TransactionUpdateService {
    constructor() {
        this.subscriptions = new Map();
        this.updateInterval = null;
        // Start periodic update checking (unless in test environment)
        if (process.env.NODE_ENV !== 'test' && process.env.DISABLE_SERVER_START !== 'true') {
            this.startUpdateMonitoring();
        }
    }
    /**
     * Subscribe a WebSocket client to transaction updates
     */
    subscribe(ws, txid) {
        if (!this.subscriptions.has(txid)) {
            this.subscriptions.set(txid, new Set());
        }
        this.subscriptions.get(txid).add(ws);
        // Send confirmation
        const confirmMessage = {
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
    unsubscribe(ws, txid) {
        const subscribers = this.subscriptions.get(txid);
        if (subscribers) {
            subscribers.delete(ws);
            // Clean up empty subscription sets
            if (subscribers.size === 0) {
                this.subscriptions.delete(txid);
            }
        }
        // Send confirmation
        const confirmMessage = {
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
    unsubscribeAll(ws) {
        const txidsToCleanup = [];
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
    broadcastUpdate(txid, update) {
        const subscribers = this.subscriptions.get(txid);
        if (!subscribers || subscribers.size === 0) {
            return;
        }
        const message = {
            type: 'TRANSACTION_UPDATE',
            data: update,
            timestamp: new Date().toISOString()
        };
        const messageStr = JSON.stringify(message);
        const deadConnections = [];
        subscribers.forEach(ws => {
            if (ws.readyState === ws_1.default.OPEN) {
                try {
                    ws.send(messageStr);
                }
                catch (error) {
                    console.error('Error sending WebSocket message:', error);
                    deadConnections.push(ws);
                }
            }
            else {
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
    getStats() {
        let totalConnections = 0;
        let activeConnections = 0;
        for (const subscribers of this.subscriptions.values()) {
            totalConnections += subscribers.size;
            subscribers.forEach(ws => {
                if (ws.readyState === ws_1.default.OPEN) {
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
    sendToClient(ws, message) {
        if (ws.readyState === ws_1.default.OPEN) {
            try {
                ws.send(JSON.stringify(message));
            }
            catch (error) {
                console.error('Error sending WebSocket message to client:', error);
            }
        }
    }
    /**
     * Start monitoring for transaction updates
     */
    startUpdateMonitoring() {
        // Check for updates every 30 seconds
        this.updateInterval = setInterval(async () => {
            await this.checkForUpdates();
        }, 30000);
    }
    /**
     * Check all subscribed transactions for updates
     */
    async checkForUpdates() {
        if (this.subscriptions.size === 0) {
            return;
        }
        const txids = Array.from(this.subscriptions.keys());
        for (const txid of txids) {
            try {
                const status = await bitcoin_1.bitcoinService.getTransactionStatus(txid);
                if (status) {
                    const update = {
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
            }
            catch (error) {
                console.error(`Error checking transaction ${txid}:`, error);
                // Send error to subscribers
                const errorMessage = {
                    type: 'ERROR',
                    data: {
                        txid,
                        error: 'Failed to check transaction status',
                        code: types_1.APIErrorCode.BITCOIN_ERROR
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
    hasSignificantChange(update) {
        // In production, compare against stored state
        // For now, always return true for demo purposes
        return true;
    }
    /**
     * Cleanup resources
     */
    destroy() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
            this.updateInterval = null;
        }
        this.subscriptions.clear();
    }
}
exports.TransactionUpdateService = TransactionUpdateService;
// Singleton instance
exports.transactionUpdateService = new TransactionUpdateService();
//# sourceMappingURL=transaction-updates.js.map