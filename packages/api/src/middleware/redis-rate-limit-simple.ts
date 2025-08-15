import { Request, Response, NextFunction } from 'express';
import { getRedisClient, checkRedisHealth, RedisClient } from '../config/redis';
import { APIError, APIErrorCode } from '../types';

interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
  keyGenerator?: (req: Request) => string;
}

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetTime: number;
  totalHits: number;
}

interface FallbackEntry {
  count: number;
  resetTime: number;
  lastAccess: number;
}


/**
 * LRU Fallback Store with memory leak protection
 * Implements size limits and automatic cleanup of expired entries
 */
class LRUFallbackStore {
  private maxSize = 10000; // Maximum number of entries
  private store = new Map<string, FallbackEntry>();
  private accessOrder: string[] = [];
  private cleanupInterval: NodeJS.Timeout | null = null;
  
  constructor() {
    // Start periodic cleanup of expired entries
    this.startCleanup();
  }
  
  set(key: string, value: Omit<FallbackEntry, 'lastAccess'>): void {
    const entry: FallbackEntry = {
      ...value,
      lastAccess: Date.now()
    };
    
    // If at max capacity and key doesn't exist, evict oldest
    if (this.store.size >= this.maxSize && !this.store.has(key)) {
      this.evictOldest();
    }
    
    // Remove from access order if exists
    const existingIndex = this.accessOrder.indexOf(key);
    if (existingIndex !== -1) {
      this.accessOrder.splice(existingIndex, 1);
    }
    
    // Add to store and mark as most recently accessed
    this.store.set(key, entry);
    this.accessOrder.push(key);
  }
  
  get(key: string): FallbackEntry | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      return undefined;
    }
    
    // Update access time and order
    entry.lastAccess = Date.now();
    const index = this.accessOrder.indexOf(key);
    if (index !== -1) {
      this.accessOrder.splice(index, 1);
      this.accessOrder.push(key);
    }
    
    return entry;
  }
  
  private evictOldest(): void {
    if (this.accessOrder.length === 0) {
      return;
    }
    
    const oldestKey = this.accessOrder.shift();
    if (oldestKey) {
      this.store.delete(oldestKey);
    }
  }
  
  private startCleanup(): void {
    // Clean up expired entries every minute
    this.cleanupInterval = setInterval(() => {
      const now = Date.now();
      const keysToDelete: string[] = [];
      
      // Find expired entries
      for (const [key, entry] of this.store.entries()) {
        if (entry.resetTime < now) {
          keysToDelete.push(key);
        }
      }
      
      // Remove expired entries
      keysToDelete.forEach(key => {
        this.store.delete(key);
        const index = this.accessOrder.indexOf(key);
        if (index !== -1) {
          this.accessOrder.splice(index, 1);
        }
      });
      
      if (keysToDelete.length > 0) {
        console.log(`Cleaned up ${keysToDelete.length} expired rate limit entries`);
      }
    }, 60000); // Every minute
  }
  
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.store.clear();
    this.accessOrder = [];
  }
  
  getStats(): { size: number; maxSize: number; oldestAccess?: number } {
    let oldestAccess: number | undefined;
    if (this.store.size > 0) {
      const entries = Array.from(this.store.values());
      oldestAccess = Math.min(...entries.map(e => e.lastAccess));
    }
    
    return {
      size: this.store.size,
      maxSize: this.maxSize,
      oldestAccess
    };
  }
}

class SimpleRedisRateLimiter {
  private client: RedisClient | null = null;
  private isConnected = false;
  private fallbackStore = new LRUFallbackStore();
  
  constructor() {
    this.initializeRedis();
  }

  private async initializeRedis(): Promise<void> {
    try {
      // Use the centralized Redis client from config
      this.client = getRedisClient();
      
      if (this.client) {
        this.isConnected = true;
        console.log('Redis rate limiter using shared client');
        
        // Monitor connection status
        this.client.on('error', (err) => {
          console.warn('Redis rate limiter error, using fallback:', err.message);
          this.isConnected = false;
        });

        this.client.on('connect', () => {
          console.log('Redis rate limiter connected');
          this.isConnected = true;
        });

        this.client.on('ready', () => {
          this.isConnected = true;
        });

        this.client.on('end', () => {
          this.isConnected = false;
        });
      } else {
        console.warn('Redis client not available, using fallback mode');
        this.isConnected = false;
      }
    } catch (error) {
      console.warn('Redis rate limiter initialization failed:', error);
      this.isConnected = false;
    }
  }

  private async checkRateLimitRedis(key: string, config: RateLimitConfig): Promise<RateLimitResult> {
    if (!this.client || !this.isConnected) {
      throw new Error('Redis not available');
    }

    const now = Date.now();
    const windowStart = now - config.windowMs;
    const resetTime = now + config.windowMs;
    const prefixedKey = `rate_limit:${key}`;

    try {
      // Remove expired entries
      await this.client.zremrangebyscore(prefixedKey, 0, windowStart);
      
      // Add current request
      await this.client.zadd(prefixedKey, now, `${now}-${Math.random()}`);
      
      // Count requests in window
      const count = await this.client.zcard(prefixedKey);
      
      // Set expiration
      await this.client.expire(prefixedKey, Math.ceil(config.windowMs / 1000) + 60);

      return {
        allowed: count <= config.maxRequests,
        remaining: Math.max(0, config.maxRequests - count),
        resetTime,
        totalHits: count
      };
    } catch (error) {
      throw new Error(`Redis operation failed: ${error}`);
    }
  }

  private checkRateLimitFallback(key: string, config: RateLimitConfig): RateLimitResult {
    const now = Date.now();
    const clientData = this.fallbackStore.get(key);
    
    if (!clientData || now > clientData.resetTime) {
      this.fallbackStore.set(key, { count: 1, resetTime: now + config.windowMs });
      return {
        allowed: true,
        remaining: config.maxRequests - 1,
        resetTime: now + config.windowMs,
        totalHits: 1
      };
    }
    
    const allowed = clientData.count < config.maxRequests;
    if (allowed) {
      clientData.count++;
      // Update the entry in the store
      this.fallbackStore.set(key, {
        count: clientData.count,
        resetTime: clientData.resetTime
      });
    }
    
    return {
      allowed,
      remaining: Math.max(0, config.maxRequests - clientData.count),
      resetTime: clientData.resetTime,
      totalHits: clientData.count
    };
  }

  async checkRateLimit(key: string, config: RateLimitConfig): Promise<RateLimitResult> {
    try {
      return await this.checkRateLimitRedis(key, config);
    } catch (error) {
      console.warn('Using fallback rate limiting:', error);
      return this.checkRateLimitFallback(key, config);
    }
  }

  async isHealthy(): Promise<boolean> {
    try {
      if (!this.client || !this.isConnected) return false;
      // Use the centralized health check and extract healthy status
      const healthResult = await checkRedisHealth(this.client);
      return healthResult.healthy;
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    // Don't close the shared client - it's managed centrally
    this.isConnected = false;
    // Clean up fallback store
    this.fallbackStore.destroy();
    console.log('Redis rate limiter disconnected from shared client');
  }
  
  getFallbackStats(): { size: number; maxSize: number; oldestAccess?: number } {
    return this.fallbackStore.getStats();
  }
}

// Singleton instance
let rateLimiter: SimpleRedisRateLimiter | null = null;

function getRateLimiter(): SimpleRedisRateLimiter {
  if (!rateLimiter) {
    rateLimiter = new SimpleRedisRateLimiter();
  }
  return rateLimiter;
}

// Rate limit tiers
export const RATE_LIMIT_TIERS = {
  general: { maxRequests: 100, windowMs: 15 * 60 * 1000 },
  stamps: { maxRequests: 10, windowMs: 15 * 60 * 1000 },
  bitcoin: { maxRequests: 5, windowMs: 15 * 60 * 1000 },
  wallet: { maxRequests: 20, windowMs: 15 * 60 * 1000 },
  query: { maxRequests: 200, windowMs: 15 * 60 * 1000 },
  analytics: { maxRequests: 50, windowMs: 15 * 60 * 1000 },
  userUpdate: { maxRequests: 20, windowMs: 15 * 60 * 1000 },
} as const;

export function createRateLimitMiddleware(
  tier: keyof typeof RATE_LIMIT_TIERS,
  keyGenerator?: (req: Request) => string
) {
  const config = RATE_LIMIT_TIERS[tier];
  
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const limiter = getRateLimiter();
      const key = keyGenerator ? keyGenerator(req) : (req.ip || 'unknown');
      const prefixedKey = `${tier}:${key}`;
      
      const result = await limiter.checkRateLimit(prefixedKey, config);
      
      // Add rate limit headers
      res.set({
        'X-RateLimit-Limit': config.maxRequests.toString(),
        'X-RateLimit-Remaining': result.remaining.toString(),
        'X-RateLimit-Reset': new Date(result.resetTime).toISOString(),
        'X-RateLimit-Policy': `${config.maxRequests};w=${config.windowMs}`
      });
      
      if (!result.allowed) {
        throw new APIError(
          APIErrorCode.RATE_LIMIT,
          `Too many ${tier} requests. Please try again later.`,
          429,
          { 
            resetTime: result.resetTime,
            remaining: result.remaining,
            limit: config.maxRequests
          }
        );
      }
      
      next();
    } catch (error) {
      if (error instanceof APIError) {
        next(error);
      } else {
        console.error('Rate limiting error:', error);
        // Allow request through on rate limiting system failure
        next();
      }
    }
  };
}

// Export middleware functions
export const generalRateLimit = createRateLimitMiddleware('general');
export const stampsRateLimit = createRateLimitMiddleware('stamps');
export const bitcoinRateLimit = createRateLimitMiddleware('bitcoin');
export const walletRateLimit = createRateLimitMiddleware('wallet');
export const queryRateLimit = createRateLimitMiddleware('query');
export const analyticsRateLimit = createRateLimitMiddleware('analytics');
export const userUpdateRateLimit = createRateLimitMiddleware('userUpdate');

// Custom key generators
export const walletAddressKeyGenerator = (req: Request): string => {
  const walletAddress = req.headers['x-wallet-address'] || req.body?.walletAddress;
  return walletAddress ? `wallet:${walletAddress}` : (req.ip || 'unknown');
};

export const stampsRateLimitByWallet = createRateLimitMiddleware('stamps', walletAddressKeyGenerator);

// Health check helper
export async function getRateLimitHealth(): Promise<{ 
  redis: boolean; 
  fallback: boolean;
  fallbackStats: { size: number; maxSize: number; oldestAccess?: number };
}> {
  const limiter = getRateLimiter();
  return {
    redis: await limiter.isHealthy(),
    fallback: true,
    fallbackStats: limiter.getFallbackStats()
  };
}

// Cleanup helper
export async function closeRateLimiter(): Promise<void> {
  if (rateLimiter) {
    await rateLimiter.close();
    rateLimiter = null;
  }
}

export default getRateLimiter;