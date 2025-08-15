import { RedisOptions } from 'ioredis';
/**
 * Security validation and monitoring for Redis configuration
 * Ensures secure connections and tracks security events
 */
export interface SecurityValidation {
    valid: boolean;
    issues: SecurityIssue[];
    warnings: SecurityWarning[];
    score: number;
}
export interface SecurityIssue {
    severity: 'critical' | 'high' | 'medium' | 'low';
    message: string;
    recommendation: string;
    code: string;
}
export interface SecurityWarning {
    message: string;
    recommendation: string;
    code: string;
}
export interface SecurityEvent {
    timestamp: Date;
    type: 'connection_attempt' | 'auth_failure' | 'suspicious_activity' | 'config_violation';
    severity: 'info' | 'warning' | 'error' | 'critical';
    message: string;
    metadata: Record<string, any>;
}
/**
 * Security monitoring state
 */
declare class SecurityMonitor {
    private events;
    private authFailures;
    private suspiciousIPs;
    logEvent(event: Omit<SecurityEvent, 'timestamp'>): void;
    getRecentEvents(minutes?: number): SecurityEvent[];
    isSuspiciousIP(ip: string): boolean;
    getSecurityStats(): {
        totalEvents: number;
        recentEvents: number;
        authFailures: [string, number][];
        suspiciousIPs: string[];
        eventsByType: Record<string, number>;
    };
}
export declare const securityMonitor: SecurityMonitor;
/**
 * Validate Redis configuration for security compliance
 * Environment-aware validation that adapts to development, test, staging, and production environments
 */
export declare function validateRedisSecurity(config: RedisOptions & {
    clusterMode?: boolean;
}): SecurityValidation;
/**
 * Security headers for Redis health endpoint
 */
export declare function getSecurityHeaders(): Record<string, string>;
/**
 * Check if connection attempt is from suspicious source
 */
export declare function checkSuspiciousActivity(clientInfo: {
    ip?: string;
    userAgent?: string;
}): boolean;
/**
 * Log Redis connection attempt
 */
export declare function logConnectionAttempt(success: boolean, config: RedisOptions, error?: Error): void;
/**
 * Log authentication failure
 */
export declare function logAuthFailure(host: string, ip: string, error: Error): void;
/**
 * Get comprehensive security status
 */
export declare function getSecurityStatus(): {
    overall: {
        status: string;
        score: number;
    };
    monitoring: {
        totalEvents: number;
        recentEvents: number;
        authFailures: [string, number][];
        suspiciousIPs: string[];
        eventsByType: Record<string, number>;
    };
    alerts: {
        criticalEvents: number;
        authFailures: number;
        suspiciousIPs: number;
    };
    recommendations: string[];
};
/**
 * Get test-specific Redis configuration that bypasses security restrictions
 * Only to be used in test environments
 */
export declare function getTestConfig(): RedisOptions;
export {};
//# sourceMappingURL=redis-security.d.ts.map