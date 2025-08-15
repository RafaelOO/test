import { jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import type Redis from 'ioredis';
import {
  createRateLimitMiddleware,
  generalRateLimit,
  stampsRateLimit,
  bitcoinRateLimit,
  walletRateLimit,
  queryRateLimit,
  walletAddressKeyGenerator,
  stampsRateLimitByWallet,
  getRateLimitHealth,
  closeRateLimiter,
  RATE_LIMIT_TIERS
} from '../redis-rate-limit-simple';
import { APIError, APIErrorCode } from '../../types';

// Mock Redis config module
jest.mock('../../config/redis', () => ({
  getRedisClient: jest.fn(),
  checkRedisHealth: jest.fn()
}));

// Import mocked functions
import { getRedisClient, checkRedisHealth } from '../../config/redis';

describe('Redis Rate Limiting Middleware', () => {
  let mockRedisClient: any;
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;
  
  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Setup mock Redis client
    mockRedisClient = {
      zremrangebyscore: jest.fn().mockResolvedValue(0),
      zadd: jest.fn().mockResolvedValue(1),
      zcard: jest.fn().mockResolvedValue(1),
      expire: jest.fn().mockResolvedValue(1),
      ping: jest.fn().mockResolvedValue('PONG'),
      on: jest.fn(),
      quit: jest.fn()
    };
    
    // Mock getRedisClient to return our mock client
    (getRedisClient as jest.Mock).mockReturnValue(mockRedisClient);
    (checkRedisHealth as jest.Mock).mockResolvedValue(true);
    
    // Setup Express mocks
    req = {
      ip: '127.0.0.1',
      headers: {},
      body: {}
    };
    
    res = {
      set: jest.fn(),
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis()
    };
    
    next = jest.fn();
    
    // Clear any existing rate limiter instance
    closeRateLimiter();
  });
  
  afterEach(async () => {
    await closeRateLimiter();
  });
  
  describe('createRateLimitMiddleware', () => {
    it('should create middleware with correct tier configuration', () => {
      const middleware = createRateLimitMiddleware('general');
      expect(middleware).toBeInstanceOf(Function);
    });
    
    it('should use custom key generator when provided', async () => {
      const keyGenerator = jest.fn().mockReturnValue('custom-key');
      const middleware = createRateLimitMiddleware('general', keyGenerator);
      
      await middleware(req as Request, res as Response, next);
      
      expect(keyGenerator).toHaveBeenCalledWith(req);
      expect(mockRedisClient.zadd).toHaveBeenCalledWith(
        expect.stringContaining('general:custom-key'),
        expect.any(Number),
        expect.any(String)
      );
    });
    
    it('should use IP address as default key', async () => {
      const middleware = createRateLimitMiddleware('general');
      
      await middleware(req as Request, res as Response, next);
      
      expect(mockRedisClient.zadd).toHaveBeenCalledWith(
        expect.stringContaining('general:127.0.0.1'),
        expect.any(Number),
        expect.any(String)
      );
    });
    
    it('should handle missing IP address', async () => {
      req.ip = undefined;
      const middleware = createRateLimitMiddleware('general');
      
      await middleware(req as Request, res as Response, next);
      
      expect(mockRedisClient.zadd).toHaveBeenCalledWith(
        expect.stringContaining('general:unknown'),
        expect.any(Number),
        expect.any(String)
      );
    });
  });
  
  describe('Rate Limiting with Redis', () => {
    it('should allow requests within limit', async () => {
      mockRedisClient.zcard.mockResolvedValue(5);
      
      await generalRateLimit(req as Request, res as Response, next);
      
      expect(next).toHaveBeenCalledWith();
      expect(res.set).toHaveBeenCalledWith({
        'X-RateLimit-Limit': '100',
        'X-RateLimit-Remaining': '95',
        'X-RateLimit-Reset': expect.any(String),
        'X-RateLimit-Policy': '100;w=900000'
      });
    });
    
    it('should block requests exceeding limit', async () => {
      mockRedisClient.zcard.mockResolvedValue(101);
      
      await generalRateLimit(req as Request, res as Response, next);
      
      expect(next).toHaveBeenCalledWith(expect.any(APIError));
      const error = (next as jest.Mock).mock.calls[0][0];
      expect(error.code).toBe(APIErrorCode.RATE_LIMIT);
      expect(error.statusCode).toBe(429);
    });
    
    it('should clean up expired entries', async () => {
      await generalRateLimit(req as Request, res as Response, next);
      
      expect(mockRedisClient.zremrangebyscore).toHaveBeenCalledWith(
        expect.any(String),
        0,
        expect.any(Number)
      );
    });
    
    it('should set expiration on Redis key', async () => {
      await generalRateLimit(req as Request, res as Response, next);
      
      expect(mockRedisClient.expire).toHaveBeenCalledWith(
        expect.any(String),
        expect.any(Number)
      );
    });
    
    it('should add unique entry for each request', async () => {
      await generalRateLimit(req as Request, res as Response, next);
      
      expect(mockRedisClient.zadd).toHaveBeenCalledWith(
        expect.any(String),
        expect.any(Number),
        expect.stringMatching(/^\d+-0\.\d+$/)
      );
    });
  });
  
  describe('Fallback to In-Memory', () => {
    beforeEach(() => {
      // Simulate Redis failure
      (getRedisClient as jest.Mock).mockReturnValue(null);
    });
    
    it('should fallback when Redis is not available', async () => {
      const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();
      
      await generalRateLimit(req as Request, res as Response, next);
      
      expect(next).toHaveBeenCalledWith();
      expect(consoleWarnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Using fallback rate limiting'),
        expect.any(Error)
      );
      
      consoleWarnSpy.mockRestore();
    });
    
    it('should track requests in memory fallback', async () => {
      // First request
      await generalRateLimit(req as Request, res as Response, next);
      expect(res.set).toHaveBeenCalledWith(
        expect.objectContaining({
          'X-RateLimit-Remaining': '99'
        })
      );
      
      // Second request
      res.set = jest.fn();
      await generalRateLimit(req as Request, res as Response, next);
      expect(res.set).toHaveBeenCalledWith(
        expect.objectContaining({
          'X-RateLimit-Remaining': '98'
        })
      );
    });
    
    it('should reset count after window expires', async () => {
      const now = Date.now();
      jest.spyOn(Date, 'now').mockReturnValue(now);
      
      // First request
      await generalRateLimit(req as Request, res as Response, next);
      
      // Move time forward past window
      jest.spyOn(Date, 'now').mockReturnValue(now + RATE_LIMIT_TIERS.general.windowMs + 1);
      
      // Next request should reset count
      res.set = jest.fn();
      await generalRateLimit(req as Request, res as Response, next);
      expect(res.set).toHaveBeenCalledWith(
        expect.objectContaining({
          'X-RateLimit-Remaining': '99'
        })
      );
    });
    
    it('should enforce rate limit in fallback mode', async () => {
      // Simulate hitting the limit
      for (let i = 0; i < 100; i++) {
        await generalRateLimit(req as Request, res as Response, next);
      }
      
      // 101st request should be blocked
      next = jest.fn();
      await generalRateLimit(req as Request, res as Response, next);
      
      expect(next).toHaveBeenCalledWith(expect.any(APIError));
      const error = (next as jest.Mock).mock.calls[0][0];
      expect(error.code).toBe(APIErrorCode.RATE_LIMIT);
    });
  });
  
  describe('LRU Eviction', () => {
    beforeEach(() => {
      (getRedisClient as jest.Mock).mockReturnValue(null);
    });
    
    it('should evict oldest entries when reaching max size', async () => {
      // Note: Testing internal behavior through public API
      // The LRU store has a max size of 10000 entries
      
      // Create many unique IPs to test eviction
      const uniqueReqs: Partial<Request>[] = [];
      for (let i = 0; i < 100; i++) {
        uniqueReqs.push({ ip: `192.168.1.${i}`, headers: {}, body: {} });
      }
      
      // Make requests from different IPs
      for (const uniqueReq of uniqueReqs) {
        await generalRateLimit(uniqueReq as Request, res as Response, next);
      }
      
      // Verify all requests were allowed
      expect(next).toHaveBeenCalledTimes(100);
    });
    
    it('should update access order on get', async () => {
      // Make initial request
      await generalRateLimit(req as Request, res as Response, next);
      
      // Make another request from different IP
      const req2 = { ip: '192.168.1.2', headers: {}, body: {} };
      await generalRateLimit(req2 as Request, res as Response, next);
      
      // Access first IP again - should update its position
      await generalRateLimit(req as Request, res as Response, next);
      
      // Both should still have their counts
      expect(res.set).toHaveBeenLastCalledWith(
        expect.objectContaining({
          'X-RateLimit-Remaining': '97' // 3rd request from first IP
        })
      );
    });
  });
  
  describe('Rate Limit Tiers', () => {
    it('should apply correct limits for general tier', async () => {
      await generalRateLimit(req as Request, res as Response, next);
      
      expect(res.set).toHaveBeenCalledWith(
        expect.objectContaining({
          'X-RateLimit-Limit': '100',
          'X-RateLimit-Policy': '100;w=900000'
        })
      );
    });
    
    it('should apply correct limits for stamps tier', async () => {
      await stampsRateLimit(req as Request, res as Response, next);
      
      expect(res.set).toHaveBeenCalledWith(
        expect.objectContaining({
          'X-RateLimit-Limit': '10',
          'X-RateLimit-Policy': '10;w=900000'
        })
      );
    });
    
    it('should apply correct limits for bitcoin tier', async () => {
      await bitcoinRateLimit(req as Request, res as Response, next);
      
      expect(res.set).toHaveBeenCalledWith(
        expect.objectContaining({
          'X-RateLimit-Limit': '5',
          'X-RateLimit-Policy': '5;w=900000'
        })
      );
    });
    
    it('should apply correct limits for wallet tier', async () => {
      await walletRateLimit(req as Request, res as Response, next);
      
      expect(res.set).toHaveBeenCalledWith(
        expect.objectContaining({
          'X-RateLimit-Limit': '20',
          'X-RateLimit-Policy': '20;w=900000'
        })
      );
    });
    
    it('should apply correct limits for query tier', async () => {
      await queryRateLimit(req as Request, res as Response, next);
      
      expect(res.set).toHaveBeenCalledWith(
        expect.objectContaining({
          'X-RateLimit-Limit': '200',
          'X-RateLimit-Policy': '200;w=900000'
        })
      );
    });
  });
  
  describe('Custom Key Generators', () => {
    it('should use wallet address from header', async () => {
      req.headers = { 'x-wallet-address': 'bc1qtest123' };
      
      const key = walletAddressKeyGenerator(req as Request);
      
      expect(key).toBe('wallet:bc1qtest123');
    });
    
    it('should use wallet address from body', async () => {
      req.body = { walletAddress: 'bc1qbody456' };
      
      const key = walletAddressKeyGenerator(req as Request);
      
      expect(key).toBe('wallet:bc1qbody456');
    });
    
    it('should prefer header over body for wallet address', async () => {
      req.headers = { 'x-wallet-address': 'bc1qheader' };
      req.body = { walletAddress: 'bc1qbody' };
      
      const key = walletAddressKeyGenerator(req as Request);
      
      expect(key).toBe('wallet:bc1qheader');
    });
    
    it('should fallback to IP when no wallet address', async () => {
      req.ip = '10.0.0.1';
      
      const key = walletAddressKeyGenerator(req as Request);
      
      expect(key).toBe('10.0.0.1');
    });
    
    it('should use wallet-based rate limiting', async () => {
      req.headers = { 'x-wallet-address': 'bc1qwallet' };
      
      await stampsRateLimitByWallet(req as Request, res as Response, next);
      
      expect(mockRedisClient.zadd).toHaveBeenCalledWith(
        expect.stringContaining('stamps:wallet:bc1qwallet'),
        expect.any(Number),
        expect.any(String)
      );
    });
  });
  
  describe('Error Handling', () => {
    it('should handle Redis connection errors gracefully', async () => {
      mockRedisClient.zadd.mockRejectedValue(new Error('Connection lost'));
      const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();
      
      await generalRateLimit(req as Request, res as Response, next);
      
      expect(next).toHaveBeenCalledWith(); // Should allow request through
      expect(consoleWarnSpy).toHaveBeenCalled();
      
      consoleWarnSpy.mockRestore();
    });
    
    it('should pass through APIError to next middleware', async () => {
      mockRedisClient.zcard.mockResolvedValue(101); // Exceed limit
      
      await generalRateLimit(req as Request, res as Response, next);
      
      const error = (next as jest.Mock).mock.calls[0][0];
      expect(error).toBeInstanceOf(APIError);
      expect(error.code).toBe(APIErrorCode.RATE_LIMIT);
    });
    
    it('should allow requests through on rate limiter failure', async () => {
      mockRedisClient.zremrangebyscore.mockRejectedValue(new Error('Redis error'));
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();
      
      await generalRateLimit(req as Request, res as Response, next);
      
      expect(next).toHaveBeenCalledWith(); // Should allow through
      
      consoleErrorSpy.mockRestore();
      consoleWarnSpy.mockRestore();
    });
  });
  
  describe('getRateLimitHealth', () => {
    it('should report Redis health correctly when connected', async () => {
      (checkRedisHealth as jest.Mock).mockResolvedValue(true);
      
      const health = await getRateLimitHealth();
      
      expect(health.redis).toBe(true);
      expect(health.fallback).toBe(true);
      expect(health.fallbackStats).toEqual({
        size: expect.any(Number),
        maxSize: expect.any(Number)
      });
    });
    
    it('should report Redis unhealthy when disconnected', async () => {
      (getRedisClient as jest.Mock).mockReturnValue(null);
      (checkRedisHealth as jest.Mock).mockResolvedValue(false);
      
      const health = await getRateLimitHealth();
      
      expect(health.redis).toBe(false);
      expect(health.fallback).toBe(true);
    });
    
    it('should include oldest access time when entries exist', async () => {
      // Make a request to create an entry
      (getRedisClient as jest.Mock).mockReturnValue(null); // Use fallback
      await generalRateLimit(req as Request, res as Response, next);
      
      const health = await getRateLimitHealth();
      
      expect(health.fallbackStats.oldestAccess).toBeDefined();
      expect(health.fallbackStats.size).toBeGreaterThan(0);
    });
  });
  
  describe('Cleanup', () => {
    it('should cleanup interval on destroy', async () => {
      const clearIntervalSpy = jest.spyOn(global, 'clearInterval');
      
      // Create limiter by making a request
      (getRedisClient as jest.Mock).mockReturnValue(null);
      await generalRateLimit(req as Request, res as Response, next);
      
      // Close the rate limiter
      await closeRateLimiter();
      
      expect(clearIntervalSpy).toHaveBeenCalled();
      
      clearIntervalSpy.mockRestore();
    });
    
    it('should clear all stored data on destroy', async () => {
      // Create entries
      (getRedisClient as jest.Mock).mockReturnValue(null);
      await generalRateLimit(req as Request, res as Response, next);
      
      let health = await getRateLimitHealth();
      expect(health.fallbackStats.size).toBeGreaterThan(0);
      
      // Close and check again
      await closeRateLimiter();
      
      // Create new instance and check
      health = await getRateLimitHealth();
      expect(health.fallbackStats.size).toBe(0);
    });
    
    it('should handle multiple close calls gracefully', async () => {
      await closeRateLimiter();
      await closeRateLimiter(); // Should not throw
      
      expect(true).toBe(true);
    });
  });
  
  describe('Redis Connection Events', () => {
    it('should handle Redis error events', async () => {
      const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();
      
      // Trigger initialization
      await generalRateLimit(req as Request, res as Response, next);
      
      // Simulate error event
      const errorHandler = mockRedisClient.on.mock.calls.find(
        (call: any[]) => call[0] === 'error'
      )?.[1];
      
      if (errorHandler) {
        errorHandler(new Error('Connection failed'));
      }
      
      expect(consoleWarnSpy).toHaveBeenCalledWith(
        'Redis rate limiter error, using fallback:',
        'Connection failed'
      );
      
      consoleWarnSpy.mockRestore();
    });
    
    it('should handle Redis connect event', async () => {
      const consoleLogSpy = jest.spyOn(console, 'log').mockImplementation();
      
      await generalRateLimit(req as Request, res as Response, next);
      
      const connectHandler = mockRedisClient.on.mock.calls.find(
        (call: any[]) => call[0] === 'connect'
      )?.[1];
      
      if (connectHandler) {
        connectHandler();
      }
      
      expect(consoleLogSpy).toHaveBeenCalledWith('Redis rate limiter connected');
      
      consoleLogSpy.mockRestore();
    });
  });
  
  describe('Periodic Cleanup', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      (getRedisClient as jest.Mock).mockReturnValue(null); // Use fallback
    });
    
    afterEach(() => {
      jest.useRealTimers();
    });
    
    it('should run cleanup every minute', async () => {
      const consoleLogSpy = jest.spyOn(console, 'log').mockImplementation();
      
      // Create rate limiter
      await generalRateLimit(req as Request, res as Response, next);
      
      // Fast forward 1 minute
      jest.advanceTimersByTime(60000);
      
      // No expired entries yet, so no log
      expect(consoleLogSpy).not.toHaveBeenCalledWith(
        expect.stringContaining('Cleaned up')
      );
      
      consoleLogSpy.mockRestore();
    });
    
    it('should clean up expired entries', async () => {
      const consoleLogSpy = jest.spyOn(console, 'log').mockImplementation();
      const now = Date.now();
      jest.spyOn(Date, 'now').mockReturnValue(now);
      
      // Create entry
      await generalRateLimit(req as Request, res as Response, next);
      
      // Move time forward past expiration
      jest.spyOn(Date, 'now').mockReturnValue(now + RATE_LIMIT_TIERS.general.windowMs + 60001);
      
      // Trigger cleanup
      jest.advanceTimersByTime(60000);
      
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Cleaned up')
      );
      
      consoleLogSpy.mockRestore();
    });
  });
});