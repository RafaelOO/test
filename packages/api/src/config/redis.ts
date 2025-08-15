import Redis, { RedisOptions, ClusterNode, ClusterOptions, Cluster } from 'ioredis';
import { 
  validateRedisSecurity, 
  logConnectionAttempt, 
  logAuthFailure,
  securityMonitor,
  SecurityValidation 
} from './redis-security';

// Type union for Redis client that can be either standard Redis or Cluster
export type RedisClient = Redis | Cluster;

/**
 * Redis configuration for both local development and AWS ElastiCache
 * Supports automatic failover and connection pooling with security validation
 */

interface RedisConfig extends RedisOptions {
  // AWS ElastiCache specific options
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
export function getRedisConfig(): RedisConfig {
  const env = process.env.NODE_ENV || 'development';
  
  // AWS ElastiCache Serverless configuration
  if (process.env.ELASTICACHE_ENDPOINT) {
    const [host, port] = process.env.ELASTICACHE_ENDPOINT.split(':');
    
    return {
      host,
      port: parseInt(port || '6379'),
      password: process.env.ELASTICACHE_AUTH_TOKEN,
      tls: process.env.ELASTICACHE_USE_TLS === 'true' ? {} : undefined,
      connectTimeout: 10000, // 10 seconds
      retryStrategy: (times: number) => {
        if (times > 10) return undefined;
        return Math.min(times * 100, 3000);
      },
      enableReadyCheck: true,
      maxRetriesPerRequest: 3,
    };
  }
  
  // AWS ElastiCache Cluster Mode
  if (process.env.ELASTICACHE_CLUSTER_ENDPOINTS) {
    const endpoints = process.env.ELASTICACHE_CLUSTER_ENDPOINTS.split(',');
    const clusterNodes = endpoints.map(endpoint => {
      const [host, port] = endpoint.split(':');
      return { host, port: parseInt(port || '6379') };
    });
    
    return {
      clusterMode: true,
      clusterNodes,
      password: process.env.ELASTICACHE_AUTH_TOKEN,
      tls: process.env.ELASTICACHE_USE_TLS === 'true' ? {} : undefined,
      connectTimeout: 10000, // 10 seconds
      retryStrategy: (times: number) => {
        if (times > 10) return undefined;
        return Math.min(times * 100, 3000);
      },
      maxRetriesPerRequest: 3,
    };
  }
  
  // Standard Redis configuration (local or standard ElastiCache)
  return {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD,
    db: parseInt(process.env.REDIS_DB || '0'),
    connectTimeout: 5000, // 5 seconds for local connections
    retryStrategy: (times: number) => {
      if (times > 10) return undefined;
      return Math.min(times * 100, 3000);
    },
    enableReadyCheck: true,
    maxRetriesPerRequest: 3,
  };
}

/**
 * Create Redis client with appropriate configuration and security validation
 */
export function createRedisClient(): RedisClient | null {
  try {
    const config = getRedisConfig();
    
    // Validate security before creating client - environment aware
    const securityValidation = validateRedisSecurity(config);
    const env = process.env.NODE_ENV || 'development';
    const isProduction = env === 'production';
    
    if (!securityValidation.valid) {
      const criticalIssues = securityValidation.issues.filter(i => i.severity === 'critical');
      const highIssues = securityValidation.issues.filter(i => i.severity === 'high');
      
      // Always fail on critical issues
      if (criticalIssues.length > 0) {
        console.error('Redis security validation failed with critical issues:', criticalIssues.map(i => i.message));
        logConnectionAttempt(false, config, new Error(`Security validation failed: ${criticalIssues.length} critical issues`));
        return null;
      }
      
      // Fail on high-severity issues only in production
      if (isProduction && highIssues.length > 0) {
        console.error('Redis security validation failed with high-severity issues in production:', highIssues.map(i => i.message));
        logConnectionAttempt(false, config, new Error(`Security validation failed: ${highIssues.length} high-severity issues in production`));
        return null;
      }
      
      // Log warnings but don't fail in development/staging
      if (highIssues.length > 0) {
        console.warn('Redis security validation warnings:', highIssues.map(i => i.message));
      }
    }
    
    // Log security warnings but don't block startup
    if (securityValidation.warnings.length > 0) {
      console.warn('Redis security recommendations:', securityValidation.warnings.map(w => w.message));
    }
    
    let client: RedisClient;
    
    // Handle cluster mode for ElastiCache
    if (config.clusterMode && config.clusterNodes) {
      const clusterOptions: ClusterOptions = {
        redisOptions: {
          password: config.password,
          tls: config.tls,
          connectTimeout: config.connectTimeout,
        },
        retryDelayOnFailover: 100,
        retryDelayOnClusterDown: 300,
        slotsRefreshTimeout: 2000,
        clusterRetryStrategy: config.retryStrategy,
      };
      
      // Create Redis Cluster instance - properly typed as Cluster
      client = new Redis.Cluster(config.clusterNodes, clusterOptions);
    } else {
      // Standard Redis client - remove clusterMode and clusterNodes from config
      const { clusterMode, clusterNodes, ...redisConfig } = config;
      client = new Redis(redisConfig);
    }
    
    // Enhanced error handling with security logging
    client.on('error', (err: Error) => {
      console.error('Redis connection error:', err);
      
      // Check for authentication errors
      if (err.message.includes('NOAUTH') || err.message.includes('AUTH')) {
        logAuthFailure(config.host || 'unknown', 'localhost', err);
      } else {
        logConnectionAttempt(false, config, err);
      }
    });
    
    client.on('connect', () => {
      console.log('Redis connected successfully');
      logConnectionAttempt(true, config);
    });
    
    client.on('ready', () => {
      console.log('Redis ready to accept commands');
      securityMonitor.logEvent({
        type: 'connection_attempt',
        severity: 'info',
        message: 'Redis client ready and operational',
        metadata: {
          host: config.host,
          port: config.port,
          hasAuth: !!config.password,
          hasTLS: !!config.tls,
          securityScore: securityValidation.score
        }
      });
    });
    
    client.on('close', () => {
      securityMonitor.logEvent({
        type: 'connection_attempt',
        severity: 'info',
        message: 'Redis connection closed',
        metadata: { host: config.host, port: config.port }
      });
    });
    
    return client;
  } catch (error) {
    console.error('Failed to create Redis client:', error);
    const config = getRedisConfig();
    logConnectionAttempt(false, config, error as Error);
    return null;
  }
}

/**
 * Enhanced health check for Redis connection with security monitoring
 */
export async function checkRedisHealth(client: RedisClient | null): Promise<{
  healthy: boolean;
  security: any;
  performance: { latency: number };
}> {
  const startTime = Date.now();
  
  if (!client) {
    return {
      healthy: false,
      security: { status: 'no_connection', score: 0 },
      performance: { latency: -1 }
    };
  }
  
  try {
    const result = await client.ping();
    const latency = Date.now() - startTime;
    const isHealthy = result === 'PONG';
    
    if (isHealthy) {
      securityMonitor.logEvent({
        type: 'connection_attempt',
        severity: 'info',
        message: 'Redis health check successful',
        metadata: { latency, result }
      });
    }
    
    return {
      healthy: isHealthy,
      security: securityMonitor.getSecurityStats(),
      performance: { latency }
    };
  } catch (error) {
    console.error('Redis health check failed:', error);
    
    securityMonitor.logEvent({
      type: 'connection_attempt',
      severity: 'error',
      message: `Redis health check failed: ${(error as Error).message}`,
      metadata: { error: (error as Error).message }
    });
    
    return {
      healthy: false,
      security: { status: 'unhealthy', error: (error as Error).message },
      performance: { latency: Date.now() - startTime }
    };
  }
}

// Export singleton instance
let redisClient: RedisClient | null = null;

export function getRedisClient(): RedisClient | null {
  if (!redisClient) {
    redisClient = createRedisClient();
  }
  return redisClient;
}

/**
 * Validate Redis configuration with enhanced security validation
 */
export function validateRedisConfig(): RedisValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  let mode: RedisValidationResult['mode'] = 'none';
  
  // Get current configuration and run security validation
  const config = getRedisConfig();
  const securityValidation = validateRedisSecurity(config);
  
  // Check for ElastiCache Serverless configuration
  if (process.env.ELASTICACHE_ENDPOINT) {
    mode = 'elasticache-serverless';
    const [host, port] = process.env.ELASTICACHE_ENDPOINT.split(':');
    
    if (!host) {
      errors.push('ELASTICACHE_ENDPOINT host is missing');
    }
    
    if (port && isNaN(parseInt(port))) {
      errors.push('ELASTICACHE_ENDPOINT port is not a valid number');
    }
    
    if (process.env.ELASTICACHE_USE_TLS === 'true' && !process.env.ELASTICACHE_AUTH_TOKEN) {
      warnings.push('TLS is enabled but no auth token provided');
    }
  }
  // Check for ElastiCache Cluster configuration
  else if (process.env.ELASTICACHE_CLUSTER_ENDPOINTS) {
    mode = 'elasticache-cluster';
    const endpoints = process.env.ELASTICACHE_CLUSTER_ENDPOINTS.split(',');
    
    if (endpoints.length === 0) {
      errors.push('ELASTICACHE_CLUSTER_ENDPOINTS is empty');
    }
    
    endpoints.forEach((endpoint, index) => {
      const [host, port] = endpoint.trim().split(':');
      if (!host) {
        errors.push(`Cluster endpoint ${index + 1}: host is missing`);
      }
      if (port && isNaN(parseInt(port))) {
        errors.push(`Cluster endpoint ${index + 1}: port is not a valid number`);
      }
    });
    
    if (process.env.ELASTICACHE_USE_TLS === 'true' && !process.env.ELASTICACHE_AUTH_TOKEN) {
      warnings.push('TLS is enabled but no auth token provided');
    }
  }
  // Check for standard Redis configuration
  else if (process.env.REDIS_HOST || process.env.REDIS_URL) {
    mode = 'redis-standard';
    
    if (process.env.REDIS_PORT && isNaN(parseInt(process.env.REDIS_PORT))) {
      errors.push('REDIS_PORT is not a valid number');
    }
    
    if (process.env.REDIS_DB && isNaN(parseInt(process.env.REDIS_DB))) {
      errors.push('REDIS_DB is not a valid number');
    }
  }
  else {
    warnings.push('No Redis configuration found, will use fallback mode only');
  }
  
  // Add security errors to validation errors
  securityValidation.issues.forEach(issue => {
    if (issue.severity === 'critical' || issue.severity === 'high') {
      errors.push(`Security: ${issue.message}`);
    } else {
      warnings.push(`Security: ${issue.message}`);
    }
  });
  
  // Add security warnings
  securityValidation.warnings.forEach(warning => {
    warnings.push(`Security: ${warning.message}`);
  });
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    mode,
    security: securityValidation
  };
}

export function closeRedisConnection(): void {
  if (redisClient) {
    redisClient.quit();
    redisClient = null;
  }
}