import { Request, Response, NextFunction } from 'express';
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
declare class SimpleRedisRateLimiter {
    private client;
    private isConnected;
    private fallbackStore;
    constructor();
    private initializeRedis;
    private checkRateLimitRedis;
    private checkRateLimitFallback;
    checkRateLimit(key: string, config: RateLimitConfig): Promise<RateLimitResult>;
    isHealthy(): Promise<boolean>;
    close(): Promise<void>;
    getFallbackStats(): {
        size: number;
        maxSize: number;
        oldestAccess?: number;
    };
}
declare function getRateLimiter(): SimpleRedisRateLimiter;
export declare const RATE_LIMIT_TIERS: {
    readonly general: {
        readonly maxRequests: 100;
        readonly windowMs: number;
    };
    readonly stamps: {
        readonly maxRequests: 10;
        readonly windowMs: number;
    };
    readonly bitcoin: {
        readonly maxRequests: 5;
        readonly windowMs: number;
    };
    readonly wallet: {
        readonly maxRequests: 20;
        readonly windowMs: number;
    };
    readonly query: {
        readonly maxRequests: 200;
        readonly windowMs: number;
    };
    readonly analytics: {
        readonly maxRequests: 50;
        readonly windowMs: number;
    };
    readonly userUpdate: {
        readonly maxRequests: 20;
        readonly windowMs: number;
    };
};
export declare function createRateLimitMiddleware(tier: keyof typeof RATE_LIMIT_TIERS, keyGenerator?: (req: Request) => string): (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const generalRateLimit: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const stampsRateLimit: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const bitcoinRateLimit: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const walletRateLimit: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const queryRateLimit: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const analyticsRateLimit: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const userUpdateRateLimit: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const walletAddressKeyGenerator: (req: Request) => string;
export declare const stampsRateLimitByWallet: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare function getRateLimitHealth(): Promise<{
    redis: boolean;
    fallback: boolean;
    fallbackStats: {
        size: number;
        maxSize: number;
        oldestAccess?: number;
    };
}>;
export declare function closeRateLimiter(): Promise<void>;
export default getRateLimiter;
//# sourceMappingURL=redis-rate-limit-simple.d.ts.map