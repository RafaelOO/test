import Redis, { RedisOptions, ClusterNode, Cluster } from 'ioredis';
import { SecurityValidation } from './redis-security';
export type RedisClient = Redis | Cluster;
/**
 * Redis configuration for both local development and AWS ElastiCache
 * Supports automatic failover and connection pooling with security validation
 */
interface RedisConfig extends RedisOptions {
    clusterMode?: boolean;
    clusterNodes?: ClusterNode[];
}
interface RedisValidationResult {
    isValid: boolean;
    errors: string[];
    warnings: string[];
    mode: 'elasticache-serverless' | 'elasticache-cluster' | 'redis-standard' | 'none';
    security: SecurityValidation;
}
/**
 * Get Redis configuration based on environment
 */
export declare function getRedisConfig(): RedisConfig;
/**
 * Create Redis client with appropriate configuration and security validation
 */
export declare function createRedisClient(): RedisClient | null;
/**
 * Enhanced health check for Redis connection with security monitoring
 */
export declare function checkRedisHealth(client: RedisClient | null): Promise<{
    healthy: boolean;
    security: any;
    performance: {
        latency: number;
    };
}>;
export declare function getRedisClient(): RedisClient | null;
/**
 * Validate Redis configuration with enhanced security validation
 */
export declare function validateRedisConfig(): RedisValidationResult;
export declare function closeRedisConnection(): void;
export {};
//# sourceMappingURL=redis.d.ts.map