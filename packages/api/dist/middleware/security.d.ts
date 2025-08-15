import { Request, Response, NextFunction } from 'express';
/**
 * Security middleware for Redis and general API security
 */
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
export declare function securityHeaders(req: Request, res: Response, next: NextFunction): void;
/**
 * Check for suspicious activity based on IP and user agent
 */
export declare function suspiciousActivityCheck(req: Request, res: Response, next: NextFunction): void;
/**
 * Enhanced health check endpoint with security information
 */
export declare function enhancedHealthCheck(req: Request, res: Response): void;
/**
 * Rate limiting with security tracking
 */
export declare function securityRateLimit(req: Request, res: Response, next: NextFunction): void;
/**
 * Security audit log for sensitive operations
 */
export declare function auditLog(operation: string): (req: Request, res: Response, next: NextFunction) => void;
/**
 * Security monitoring dashboard data
 */
export declare function getSecurityDashboard(req: Request, res: Response): void;
//# sourceMappingURL=security.d.ts.map