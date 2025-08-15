/**
 * Bitcoin Network Client
 * Handles connection to Bitcoin network (testnet/mainnet)
 */

import axios from 'axios';
import { UTXO } from './transaction-builder';

type AxiosInstance = any; // Type alias for axios instance

// Rate limiting interface
interface RateLimit {
  count: number;
  resetTime: number;
  requests: number[];
}

// Request deduplication cache
interface PendingRequest<T = any> {
  promise: Promise<T>;
  timestamp: number;
}

// Enhanced logging interface
interface RequestLog {
  endpoint: string;
  method: string;
  startTime: number;
  endTime?: number;
  error?: string;
  statusCode?: number;
}

// Simple circuit breaker implementation
class CircuitBreaker {
  private failures = 0;
  private lastFailureTime = 0;
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';
  
  constructor(
    private readonly failureThreshold = 5,
    private readonly timeout = 60000 // 1 minute
  ) {}

  async call<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime >= this.timeout) {
        this.state = 'HALF_OPEN';
      } else {
        throw new Error('Circuit breaker is OPEN - service temporarily unavailable');
      }
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess(): void {
    this.failures = 0;
    this.state = 'CLOSED';
  }

  private onFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();
    
    if (this.failures >= this.failureThreshold) {
      this.state = 'OPEN';
    }
  }

  getState(): string {
    return this.state;
  }
}

// Simple in-memory cache
class MemoryCache {
  private cache = new Map<string, { value: any; expiry: number }>();

  set(key: string, value: any, ttlMs: number = 300000): void { // 5 min default
    this.cache.set(key, {
      value,
      expiry: Date.now() + ttlMs
    });
  }

  get<T>(key: string): T | null {
    const item = this.cache.get(key);
    if (!item || Date.now() > item.expiry) {
      this.cache.delete(key);
      return null;
    }
    return item.value as T;
  }

  clear(): void {
    this.cache.clear();
  }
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

export class BitcoinNetworkClient {
  private connectionPool: Map<string, AxiosInstance> = new Map();
  private circuitBreaker: CircuitBreaker;
  private cache: MemoryCache;
  private network: 'mainnet' | 'testnet';
  private baseUrl: string;
  private readonly maxConnections = 10;

  // Rate limiting with sliding window
  private rateLimiter = new Map<string, RateLimit>();
  private readonly defaultRateLimit = 100; // requests per minute
  private readonly rateLimitWindow = 60000; // 1 minute

  // Request deduplication
  private pendingRequests = new Map<string, PendingRequest>();
  private readonly requestTimeout = 30000; // 30 seconds

  // Enhanced logging
  private requestLogs: RequestLog[] = [];
  private readonly maxLogEntries = 1000;

  // Exponential backoff configuration
  private readonly baseDelay = 1000; // 1 second
  private readonly maxDelay = 32000; // 32 seconds
  private readonly backoffMultiplier = 2;

  constructor(network: 'mainnet' | 'testnet' = 'testnet') {
    this.network = network;
    this.circuitBreaker = new CircuitBreaker();
    this.cache = new MemoryCache();
    
    // Using Blockstream API as default
    // In production, consider running your own node
    this.baseUrl = network === 'mainnet'
      ? 'https://blockstream.info/api'
      : 'https://blockstream.info/testnet/api';
  }

  /**
   * Check rate limit using sliding window algorithm
   */
  private checkRateLimit(endpoint: string, limit: number = this.defaultRateLimit): boolean {
    const now = Date.now();
    let rateLimit = this.rateLimiter.get(endpoint);
    
    if (!rateLimit) {
      rateLimit = { count: 0, resetTime: now + this.rateLimitWindow, requests: [] };
      this.rateLimiter.set(endpoint, rateLimit);
    }

    // Clean up old requests outside the window
    rateLimit.requests = rateLimit.requests.filter(requestTime => 
      now - requestTime < this.rateLimitWindow
    );

    // Check if we're over the limit
    if (rateLimit.requests.length >= limit) {
      const oldestRequest = Math.min(...rateLimit.requests);
      const timeUntilReset = this.rateLimitWindow - (now - oldestRequest);
      throw new Error(
        `Rate limit exceeded for ${endpoint}. Limit: ${limit} requests per minute. ` +
        `Try again in ${Math.ceil(timeUntilReset / 1000)} seconds.`
      );
    }

    // Add current request
    rateLimit.requests.push(now);
    rateLimit.count = rateLimit.requests.length;
    
    return true;
  }

  /**
   * Generate request key for deduplication
   */
  private generateRequestKey(method: string, url: string, data?: any): string {
    const dataHash = data ? JSON.stringify(data) : '';
    return `${method}:${url}:${dataHash}`;
  }

  /**
   * Execute request with deduplication
   */
  private async executeWithDeduplication<T>(
    key: string,
    requestFn: () => Promise<T>
  ): Promise<T> {
    const existing = this.pendingRequests.get(key);
    const now = Date.now();

    // Return existing request if it's still pending and not timed out
    if (existing && now - existing.timestamp < this.requestTimeout) {
      return existing.promise as Promise<T>;
    }

    // Clean up expired requests
    this.pendingRequests.forEach((request, reqKey) => {
      if (now - request.timestamp >= this.requestTimeout) {
        this.pendingRequests.delete(reqKey);
      }
    });

    // Create new request
    const promise = requestFn().finally(() => {
      this.pendingRequests.delete(key);
    });

    this.pendingRequests.set(key, { promise, timestamp: now });
    return promise;
  }

  /**
   * Calculate exponential backoff delay
   */
  private calculateBackoffDelay(attempt: number): number {
    const delay = this.baseDelay * Math.pow(this.backoffMultiplier, attempt);
    const jitter = Math.random() * 0.1 * delay; // Add 10% jitter
    return Math.min(delay + jitter, this.maxDelay);
  }

  /**
   * Execute with exponential backoff
   */
  private async executeWithBackoff<T>(
    fn: () => Promise<T>,
    maxAttempts: number = 3
  ): Promise<T> {
    let attempt = 0;
    let lastError: Error = new Error('No attempts made');

    while (attempt < maxAttempts) {
      try {
        return await fn();
      } catch (error) {
        lastError = error as Error;
        attempt++;

        if (attempt >= maxAttempts) {
          break;
        }

        // Don't retry on rate limit errors or client errors (4xx)
        if (error instanceof Error) {
          if (error.message.includes('Rate limit exceeded') ||
              error.message.includes('400') ||
              error.message.includes('401') ||
              error.message.includes('403') ||
              error.message.includes('404')) {
            throw error;
          }
        }

        const delay = this.calculateBackoffDelay(attempt - 1);
        this.logRequest('backoff', 'RETRY', Date.now(), Date.now(), 
          `Attempt ${attempt} failed, retrying in ${delay}ms: ${lastError.message}`);
        
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw new Error(
      `Request failed after ${maxAttempts} attempts. Last error: ${lastError.message}`
    );
  }

  /**
   * Enhanced request logging
   */
  private logRequest(
    endpoint: string,
    method: string,
    startTime: number,
    endTime?: number,
    error?: string,
    statusCode?: number
  ): void {
    const log: RequestLog = {
      endpoint,
      method,
      startTime,
      endTime,
      error,
      statusCode
    };

    this.requestLogs.push(log);

    // Keep only the most recent logs
    if (this.requestLogs.length > this.maxLogEntries) {
      this.requestLogs.shift();
    }

    // Console logging for debugging
    if (error) {
      console.error(`[BitcoinNetworkClient] ${method} ${endpoint} failed:`, error);
    } else if (endTime) {
      const duration = endTime - startTime;
      console.log(`[BitcoinNetworkClient] ${method} ${endpoint} completed in ${duration}ms`);
    }
  }

  /**
   * Get request logs for debugging
   */
  getRequestLogs(): RequestLog[] {
    return [...this.requestLogs];
  }

  /**
   * Get rate limit status for an endpoint
   */
  getRateLimitStatus(endpoint: string): { 
    current: number; 
    limit: number; 
    resetTime: number 
  } {
    const rateLimit = this.rateLimiter.get(endpoint);
    if (!rateLimit) {
      return { current: 0, limit: this.defaultRateLimit, resetTime: Date.now() + this.rateLimitWindow };
    }

    const now = Date.now();
    const validRequests = rateLimit.requests.filter(reqTime => 
      now - reqTime < this.rateLimitWindow
    );

    return {
      current: validRequests.length,
      limit: this.defaultRateLimit,
      resetTime: validRequests.length > 0 
        ? Math.min(...validRequests) + this.rateLimitWindow 
        : now
    };
  }

  /**
   * Get or create a connection from the pool
   */
  private getConnection(endpoint: string = 'default'): AxiosInstance {
    if (!this.connectionPool.has(endpoint)) {
      if (this.connectionPool.size >= this.maxConnections) {
        // Remove oldest connection if pool is full
        const oldestKey = this.connectionPool.keys().next().value;
        if (oldestKey !== undefined) {
          this.connectionPool.delete(oldestKey);
        }
      }

      const connection = axios.create({
        baseURL: this.baseUrl,
        timeout: 30000,
        headers: {
          'Content-Type': 'application/json'
        }
      });

      this.connectionPool.set(endpoint, connection);
    }

    return this.connectionPool.get(endpoint)!;
  }

  /**
   * Execute API call with circuit breaker, caching, rate limiting, and resilience features
   */
  private async executeWithResilience<T>(
    endpoint: string,
    method: string,
    apiCall: () => Promise<T>,
    cacheTtl: number = 300000, // 5 minutes
    rateLimit?: number
  ): Promise<T> {
    const startTime = Date.now();
    
    try {
      // Check cache first
      const cacheKey = `${method}:${endpoint}`;
      const cached = this.cache.get<T>(cacheKey);
      if (cached !== null) {
        this.logRequest(endpoint, method, startTime, Date.now(), undefined, 200);
        return cached;
      }

      // Check rate limit
      this.checkRateLimit(endpoint, rateLimit);

      // Generate request key for deduplication
      const requestKey = this.generateRequestKey(method, endpoint);

      // Execute with deduplication, backoff, and circuit breaker
      const result = await this.executeWithDeduplication(requestKey, async () => {
        return this.executeWithBackoff(async () => {
          return this.circuitBreaker.call(apiCall);
        });
      });
      
      // Cache the result
      this.cache.set(cacheKey, result, cacheTtl);
      
      const endTime = Date.now();
      this.logRequest(endpoint, method, startTime, endTime, undefined, 200);
      
      return result;
    } catch (error) {
      const endTime = Date.now();
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logRequest(endpoint, method, startTime, endTime, errorMessage);
      
      // Enhance error message with context
      throw new Error(
        `Bitcoin network request failed - Endpoint: ${endpoint}, Method: ${method}, ` +
        `Network: ${this.network}, Duration: ${endTime - startTime}ms, ` +
        `Error: ${errorMessage}`
      );
    }
  }

  /**
   * Get current blockchain height
   */
  async getBlockHeight(): Promise<number> {
    return this.executeWithResilience(
      '/blocks/tip/height',
      'GET',
      async () => {
        const api = this.getConnection('blocks');
        const response = await api.get('/blocks/tip/height');
        return response.data;
      },
      60000, // 1 minute cache for block height
      50 // Lower rate limit for frequently called endpoint
    );
  }

  /**
   * Get block information
   */
  async getBlockInfo(blockHash: string): Promise<BlockInfo> {
    return this.executeWithResilience(
      `/block/${blockHash}`,
      'GET',
      async () => {
        const api = this.getConnection('blocks');
        const response = await api.get(`/block/${blockHash}`);
        return {
          height: response.data.height,
          hash: response.data.id,
          time: response.data.timestamp,
          nTx: response.data.tx_count,
          size: response.data.size,
          weight: response.data.weight,
          merkleRoot: response.data.merkle_root
        };
      },
      600000 // 10 minutes cache for block info
    );
  }

  /**
   * Get transaction information
   */
  async getTransaction(txid: string): Promise<TransactionInfo> {
    return this.executeWithResilience(
      `/tx/${txid}`,
      'GET',
      async () => {
        const api = this.getConnection('transactions');
        const response = await api.get(`/tx/${txid}`);
        return {
          txid: response.data.txid,
          version: response.data.version,
          locktime: response.data.locktime,
          size: response.data.size,
          weight: response.data.weight,
          fee: response.data.fee,
          status: response.data.status
        };
      },
      600000 // 10 minutes cache for transactions
    );
  }

  /**
   * Get UTXOs for an address
   */
  async getUTXOs(address: string): Promise<UTXO[]> {
    return this.executeWithResilience(
      `/address/${address}/utxo`,
      'GET',
      async () => {
        const api = this.getConnection('addresses');
        const response = await api.get(`/address/${address}/utxo`);
        
        if (!response.data || !Array.isArray(response.data)) {
          throw new Error('Invalid UTXO response format');
        }
        
        return response.data
          .filter((utxo: any) => utxo.value >= 546) // Filter dust amounts
          .map((utxo: any) => ({
            txid: utxo.txid,
            vout: utxo.vout,
            value: utxo.value,
            scriptPubKey: utxo.script || ''
          }));
      },
      30000 // 30 seconds cache for UTXOs (they change frequently)
    );
  }

  /**
   * Broadcast transaction to network
   */
  async broadcastTransaction(txHex: string): Promise<string> {
    if (!txHex || typeof txHex !== 'string') {
      throw new Error('Invalid transaction hex provided');
    }

    // Don't cache broadcasts and use strict rate limiting
    return this.executeWithResilience(
      '/tx',
      'POST',
      async () => {
        const api = this.getConnection('broadcast');
        const response = await api.post('/tx', txHex, {
          headers: {
            'Content-Type': 'text/plain'
          },
          timeout: 30000 // 30 second timeout for broadcast
        });
        return response.data; // Returns txid
      },
      0, // No caching for broadcasts
      10 // Very strict rate limit for broadcasts
    );
  }

  /**
   * Get fee estimates with resilience and caching
   */
  async getFeeEstimates(): Promise<FeeEstimate> {
    return this.executeWithResilience(
      '/fees/recommended',
      'GET',
      async () => {
        try {
          // Using mempool.space API for fee estimates
          const mempoolUrl = this.network === 'mainnet'
            ? 'https://mempool.space/api/v1/fees/recommended'
            : 'https://mempool.space/testnet/api/v1/fees/recommended';
          
          const response = await axios.get(mempoolUrl, { timeout: 15000 });
          const data = response.data as any;
          return {
            fastestFee: data.fastestFee,
            halfHourFee: data.halfHourFee,
            hourFee: data.hourFee,
            economyFee: data.economyFee || data.hourFee,
            minimumFee: data.minimumFee || 1
          };
        } catch (error) {
          // Fallback to default fees if API fails
          console.warn('Failed to get fee estimates, using defaults:', error);
          return {
            fastestFee: 20,
            halfHourFee: 10,
            hourFee: 5,
            economyFee: 2,
            minimumFee: 1
          };
        }
      },
      120000, // 2 minutes cache for fee estimates
      30 // Reasonable rate limit for fee estimates
    );
  }

  /**
   * Wait for transaction confirmation
   */
  async waitForConfirmation(
    txid: string,
    confirmations: number = 1,
    timeoutMs: number = 600000 // 10 minutes default
  ): Promise<TransactionInfo> {
    const startTime = Date.now();
    const pollInterval = 10000; // 10 seconds
    
    while (Date.now() - startTime < timeoutMs) {
      try {
        const txInfo = await this.getTransaction(txid);
        
        if (txInfo.status.confirmed && txInfo.status.block_height) {
          const currentHeight = await this.getBlockHeight();
          const txConfirmations = currentHeight - txInfo.status.block_height + 1;
          
          if (txConfirmations >= confirmations) {
            return txInfo;
          }
        }
      } catch (error) {
        // Transaction might not be found yet
        console.log(`Waiting for transaction ${txid}...`);
      }
      
      await new Promise(resolve => setTimeout(resolve, pollInterval));
    }
    
    throw new Error(`Transaction confirmation timeout for ${txid}`);
  }

  /**
   * Get address balance
   */
  async getBalance(address: string): Promise<{ confirmed: number; unconfirmed: number }> {
    return this.executeWithResilience(
      `/address/${address}`,
      'GET',
      async () => {
        const api = this.getConnection('addresses');
        const response = await api.get(`/address/${address}`);
        
        if (!response.data?.chain_stats || !response.data?.mempool_stats) {
          throw new Error('Invalid balance response format');
        }
        
        return {
          confirmed: response.data.chain_stats.funded_txo_sum - response.data.chain_stats.spent_txo_sum,
          unconfirmed: response.data.mempool_stats.funded_txo_sum - response.data.mempool_stats.spent_txo_sum
        };
      },
      30000 // 30 second cache for balance
    );
  }

  /**
   * Get transaction history for address
   */
  async getTransactionHistory(address: string, limit: number = 50): Promise<string[]> {
    return this.executeWithResilience(
      `/address/${address}/txs`,
      'GET',
      async () => {
        const api = this.getConnection('addresses');
        const response = await api.get(`/address/${address}/txs`);
        
        if (!response.data || !Array.isArray(response.data)) {
          throw new Error('Invalid transaction history response format');
        }
        
        return response.data.slice(0, limit).map((tx: any) => tx.txid);
      },
      120000 // 2 minute cache for transaction history
    );
  }

  /**
   * Validate Bitcoin address
   */
  static validateAddress(address: string, network: 'mainnet' | 'testnet' = 'testnet'): boolean {
    try {
      // Basic validation - can be enhanced with bitcoinjs-lib
      const mainnetPrefixes = ['1', '3', 'bc1'];
      const testnetPrefixes = ['m', 'n', '2', 'tb1'];
      
      const prefixes = network === 'mainnet' ? mainnetPrefixes : testnetPrefixes;
      return prefixes.some(prefix => address.startsWith(prefix));
    } catch (error) {
      return false;
    }
  }

  /**
   * Estimate transaction size
   */
  static estimateTransactionSize(
    numInputs: number,
    numOutputs: number,
    inputType: 'P2PKH' | 'P2SH' | 'P2WPKH' = 'P2PKH'
  ): number {
    // Base transaction size
    let size = 10; // version (4) + locktime (4) + overhead (2)
    
    // Input sizes
    const inputSizes = {
      'P2PKH': 148,
      'P2SH': 91,
      'P2WPKH': 68
    };
    size += numInputs * inputSizes[inputType];
    
    // Output size (standard P2PKH/P2SH)
    size += numOutputs * 34;
    
    return size;
  }

  /**
   * Clear rate limits for all endpoints (for testing or manual reset)
   */
  clearRateLimits(): void {
    this.rateLimiter.clear();
  }

  /**
   * Clear rate limits for a specific endpoint
   */
  clearRateLimitForEndpoint(endpoint: string): void {
    this.rateLimiter.delete(endpoint);
  }

  /**
   * Get network health status including circuit breaker state and connection pool status
   */
  getNetworkHealth(): {
    circuitBreaker: string;
    connectionPoolSize: number;
    pendingRequests: number;
    cacheSize: number;
    rateLimitStatus: Array<{ endpoint: string; current: number; limit: number; resetTime: number }>;
  } {
    const rateLimitStatus: Array<{ endpoint: string; current: number; limit: number; resetTime: number }> = [];
    
    this.rateLimiter.forEach((_, endpoint) => {
      rateLimitStatus.push({
        endpoint,
        ...this.getRateLimitStatus(endpoint)
      });
    });

    return {
      circuitBreaker: this.circuitBreaker.getState(),
      connectionPoolSize: this.connectionPool.size,
      pendingRequests: this.pendingRequests.size,
      cacheSize: Object.keys(this.cache).length,
      rateLimitStatus
    };
  }

  /**
   * Clear all caches (useful for testing or forcing fresh data)
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Clear all pending requests (useful for cleanup)
   */
  clearPendingRequests(): void {
    this.pendingRequests.clear();
  }

  /**
   * Get performance metrics
   */
  getPerformanceMetrics(): {
    totalRequests: number;
    averageResponseTime: number;
    errorRate: number;
    recentErrors: string[];
  } {
    const logs = this.requestLogs;
    const totalRequests = logs.length;
    
    if (totalRequests === 0) {
      return {
        totalRequests: 0,
        averageResponseTime: 0,
        errorRate: 0,
        recentErrors: []
      };
    }

    const completedRequests = logs.filter(log => log.endTime && !log.error);
    const averageResponseTime = completedRequests.length > 0
      ? completedRequests.reduce((sum, log) => sum + (log.endTime! - log.startTime), 0) / completedRequests.length
      : 0;

    const errorLogs = logs.filter(log => log.error);
    const errorRate = errorLogs.length / totalRequests;
    const recentErrors = errorLogs
      .slice(-5) // Last 5 errors
      .map(log => `${log.endpoint}: ${log.error}`);

    return {
      totalRequests,
      averageResponseTime: Math.round(averageResponseTime),
      errorRate: Math.round(errorRate * 100) / 100,
      recentErrors
    };
  }
}