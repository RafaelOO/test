/**
 * Bitcoin Network Client
 * Handles connection to Bitcoin network (testnet/mainnet)
 */
import { UTXO } from './transaction-builder';
interface RequestLog {
    endpoint: string;
    method: string;
    startTime: number;
    endTime?: number;
    error?: string;
    statusCode?: number;
}
export interface BlockInfo {
    height: number;
    hash: string;
    time: number;
    nTx: number;
    size: number;
    weight: number;
    merkleRoot: string;
}
export interface TransactionInfo {
    txid: string;
    version: number;
    locktime: number;
    size: number;
    weight: number;
    fee: number;
    status: {
        confirmed: boolean;
        block_height?: number;
        block_hash?: string;
        block_time?: number;
    };
}
export interface FeeEstimate {
    fastestFee: number;
    halfHourFee: number;
    hourFee: number;
    economyFee: number;
    minimumFee: number;
}
export declare class BitcoinNetworkClient {
    private connectionPool;
    private circuitBreaker;
    private cache;
    private network;
    private baseUrl;
    private readonly maxConnections;
    private rateLimiter;
    private readonly defaultRateLimit;
    private readonly rateLimitWindow;
    private pendingRequests;
    private readonly requestTimeout;
    private requestLogs;
    private readonly maxLogEntries;
    private readonly baseDelay;
    private readonly maxDelay;
    private readonly backoffMultiplier;
    constructor(network?: 'mainnet' | 'testnet');
    /**
     * Check rate limit using sliding window algorithm
     */
    private checkRateLimit;
    /**
     * Generate request key for deduplication
     */
    private generateRequestKey;
    /**
     * Execute request with deduplication
     */
    private executeWithDeduplication;
    /**
     * Calculate exponential backoff delay
     */
    private calculateBackoffDelay;
    /**
     * Execute with exponential backoff
     */
    private executeWithBackoff;
    /**
     * Enhanced request logging
     */
    private logRequest;
    /**
     * Get request logs for debugging
     */
    getRequestLogs(): RequestLog[];
    /**
     * Get rate limit status for an endpoint
     */
    getRateLimitStatus(endpoint: string): {
        current: number;
        limit: number;
        resetTime: number;
    };
    /**
     * Get or create a connection from the pool
     */
    private getConnection;
    /**
     * Execute API call with circuit breaker, caching, rate limiting, and resilience features
     */
    private executeWithResilience;
    /**
     * Get current blockchain height
     */
    getBlockHeight(): Promise<number>;
    /**
     * Get block information
     */
    getBlockInfo(blockHash: string): Promise<BlockInfo>;
    /**
     * Get transaction information
     */
    getTransaction(txid: string): Promise<TransactionInfo>;
    /**
     * Get UTXOs for an address
     */
    getUTXOs(address: string): Promise<UTXO[]>;
    /**
     * Broadcast transaction to network
     */
    broadcastTransaction(txHex: string): Promise<string>;
    /**
     * Get fee estimates with resilience and caching
     */
    getFeeEstimates(): Promise<FeeEstimate>;
    /**
     * Wait for transaction confirmation
     */
    waitForConfirmation(txid: string, confirmations?: number, timeoutMs?: number): Promise<TransactionInfo>;
    /**
     * Get address balance
     */
    getBalance(address: string): Promise<{
        confirmed: number;
        unconfirmed: number;
    }>;
    /**
     * Get transaction history for address
     */
    getTransactionHistory(address: string, limit?: number): Promise<string[]>;
    /**
     * Validate Bitcoin address
     */
    static validateAddress(address: string, network?: 'mainnet' | 'testnet'): boolean;
    /**
     * Estimate transaction size
     */
    static estimateTransactionSize(numInputs: number, numOutputs: number, inputType?: 'P2PKH' | 'P2SH' | 'P2WPKH'): number;
    /**
     * Clear rate limits for all endpoints (for testing or manual reset)
     */
    clearRateLimits(): void;
    /**
     * Clear rate limits for a specific endpoint
     */
    clearRateLimitForEndpoint(endpoint: string): void;
    /**
     * Get network health status including circuit breaker state and connection pool status
     */
    getNetworkHealth(): {
        circuitBreaker: string;
        connectionPoolSize: number;
        pendingRequests: number;
        cacheSize: number;
        rateLimitStatus: Array<{
            endpoint: string;
            current: number;
            limit: number;
            resetTime: number;
        }>;
    };
    /**
     * Clear all caches (useful for testing or forcing fresh data)
     */
    clearCache(): void;
    /**
     * Clear all pending requests (useful for cleanup)
     */
    clearPendingRequests(): void;
    /**
     * Get performance metrics
     */
    getPerformanceMetrics(): {
        totalRequests: number;
        averageResponseTime: number;
        errorRate: number;
        recentErrors: string[];
    };
}
export {};
//# sourceMappingURL=network-client.d.ts.map