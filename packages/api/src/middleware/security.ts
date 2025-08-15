/// <reference path="../types/express.d.ts" />
import { Request, Response, NextFunction } from 'express';
import { 
  checkSuspiciousActivity, 
  getSecurityHeaders, 
  getSecurityStatus,
  securityMonitor 
} from '../config/redis-security';

/**
 * Security middleware for Redis and general API security
 */

// Security types for Express extension
export interface SecurityContext {
  riskLevel: 'low' | 'medium' | 'high';
  threats: string[];
  clientInfo: {
    ip: string;
    userAgent: string;
  };
}

export interface SecurityMetrics {
  requestCount: number;
  suspiciousAttempts: number;
  lastActivity: Date;
}

/**
 * Apply security headers to all responses
 */
export function securityHeaders(req: Request, res: Response, next: NextFunction): void {
  const headers = getSecurityHeaders();
  
  // Apply all security headers
  Object.entries(headers).forEach(([key, value]) => {
    res.setHeader(key, value);
  });
  
  next();
}

/**
 * Check for suspicious activity based on IP and user agent
 */
export function suspiciousActivityCheck(req: Request, res: Response, next: NextFunction): void {
  const clientInfo = {
    ip: req.ip || req.connection.remoteAddress || 'unknown',
    userAgent: req.get('User-Agent') || 'unknown'
  };
  
  const isSuspicious = checkSuspiciousActivity(clientInfo);
  
  if (isSuspicious) {
    securityMonitor.logEvent({
      type: 'suspicious_activity',
      severity: 'warning',
      message: `Suspicious request from ${clientInfo.ip}`,
      metadata: {
        ...clientInfo,
        path: req.path,
        method: req.method
      }
    });
    
    // Add warning header but don't block the request
    res.setHeader('X-Security-Warning', 'Suspicious activity detected');
  }
  
  next();
}

/**
 * Enhanced health check endpoint with security information
 */
export function enhancedHealthCheck(req: Request, res: Response): void {
  try {
    const securityStatus = getSecurityStatus();
    const clientInfo = {
      ip: req.ip || req.connection.remoteAddress || 'unknown',
      userAgent: req.get('User-Agent') || 'unknown'
    };
    
    // Log health check request
    securityMonitor.logEvent({
      type: 'connection_attempt',
      severity: 'info',
      message: 'Health check endpoint accessed',
      metadata: {
        ...clientInfo,
        timestamp: new Date().toISOString()
      }
    });
    
    const healthResponse = {
      status: 'ok',
      uptime: process.uptime(),
      version: process.env.npm_package_version || '1.0.0',
      services: {
        bitcoin: 'healthy',
        websocket: 'healthy',
        rateLimit: {
          mode: 'fallback',
          fallback: 'available'
        }
      },
      rateLimits: {
        general: '100 requests per 15 minutes',
        stamps: '10 stamps per 15 minutes',
        bitcoin: '5 bitcoin operations per 15 minutes'
      },
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      security: {
        status: securityStatus.overall.status,
        score: securityStatus.overall.score,
        alerts: securityStatus.alerts,
        recommendations: securityStatus.recommendations.slice(0, 3) // Limit to top 3
      },
      monitoring: {
        recentEvents: securityStatus.monitoring.recentEvents,
        eventTypes: securityStatus.monitoring.eventsByType
      }
    };
    
    // Set appropriate status code based on security status
    let statusCode = 200;
    if (securityStatus.overall.status === 'critical') {
      statusCode = 503; // Service Unavailable
    } else if (securityStatus.overall.status === 'warning') {
      statusCode = 200; // OK but with warnings
    }
    
    res.status(statusCode).json(healthResponse);
  } catch (error) {
    console.error('Health check failed:', error);
    
    securityMonitor.logEvent({
      type: 'connection_attempt',
      severity: 'error',
      message: `Health check endpoint error: ${(error as Error).message}`,
      metadata: {
        error: (error as Error).message,
        stack: (error as Error).stack
      }
    });
    
    res.status(500).json({
      status: 'error',
      message: 'Health check failed',
      timestamp: new Date().toISOString()
    });
  }
}

/**
 * Rate limiting with security tracking
 */
export function securityRateLimit(req: Request, res: Response, next: NextFunction): void {
  const clientInfo = {
    ip: req.ip || req.connection.remoteAddress || 'unknown',
    userAgent: req.get('User-Agent') || 'unknown'
  };
  
  // Check if this IP has been rate limited recently
  const recentEvents = securityMonitor.getRecentEvents(60);
  const rateLimitEvents = recentEvents.filter(
    event => event.type === 'suspicious_activity' && 
    event.metadata?.ip === clientInfo.ip
  );
  
  if (rateLimitEvents.length > 10) {
    securityMonitor.logEvent({
      type: 'suspicious_activity',
      severity: 'error',
      message: `Rate limit exceeded for IP ${clientInfo.ip}`,
      metadata: {
        ...clientInfo,
        eventCount: rateLimitEvents.length,
        path: req.path
      }
    });
    
    res.status(429).json({
      error: 'Too Many Requests',
      message: 'Rate limit exceeded',
      retryAfter: 60
    });
    return;
  }
  
  next();
}

/**
 * Security audit log for sensitive operations
 */
export function auditLog(operation: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const clientInfo = {
      ip: req.ip || req.connection.remoteAddress || 'unknown',
      userAgent: req.get('User-Agent') || 'unknown'
    };
    
    securityMonitor.logEvent({
      type: 'connection_attempt',
      severity: 'info',
      message: `Audit: ${operation} operation attempted`,
      metadata: {
        ...clientInfo,
        operation,
        path: req.path,
        method: req.method,
        timestamp: new Date().toISOString()
      }
    });
    
    // Log response status after request completes
    res.on('finish', () => {
      securityMonitor.logEvent({
        type: 'connection_attempt',
        severity: res.statusCode >= 400 ? 'warning' : 'info',
        message: `Audit: ${operation} operation completed with status ${res.statusCode}`,
        metadata: {
          ...clientInfo,
          operation,
          statusCode: res.statusCode,
          responseTime: Date.now() - (req.startTime || Date.now())
        }
      });
    });
    
    req.startTime = Date.now();
    next();
  };
}

/**
 * Security monitoring dashboard data
 */
export function getSecurityDashboard(req: Request, res: Response): void {
  try {
    const securityStatus = getSecurityStatus();
    const recentEvents = securityMonitor.getRecentEvents(60);
    
    const dashboard = {
      overview: {
        status: securityStatus.overall.status,
        score: securityStatus.overall.score,
        lastUpdated: new Date().toISOString()
      },
      alerts: securityStatus.alerts,
      recentActivity: recentEvents.slice(-10).map(event => ({
        timestamp: event.timestamp,
        type: event.type,
        severity: event.severity,
        message: event.message
      })),
      statistics: {
        totalEvents: securityStatus.monitoring.totalEvents,
        recentEvents: securityStatus.monitoring.recentEvents,
        eventDistribution: securityStatus.monitoring.eventsByType
      },
      recommendations: securityStatus.recommendations,
      environment: {
        nodeEnv: process.env.NODE_ENV || 'development',
        hasRedis: !!process.env.REDIS_HOST || !!process.env.ELASTICACHE_ENDPOINT,
        tlsEnabled: process.env.ELASTICACHE_USE_TLS === 'true'
      }
    };
    
    res.json(dashboard);
  } catch (error) {
    console.error('Security dashboard error:', error);
    res.status(500).json({
      error: 'Failed to generate security dashboard',
      message: (error as Error).message
    });
  }
}