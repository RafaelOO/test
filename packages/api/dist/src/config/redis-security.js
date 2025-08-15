"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.securityMonitor = void 0;
exports.validateRedisSecurity = validateRedisSecurity;
exports.getSecurityHeaders = getSecurityHeaders;
exports.checkSuspiciousActivity = checkSuspiciousActivity;
exports.logConnectionAttempt = logConnectionAttempt;
exports.logAuthFailure = logAuthFailure;
exports.getSecurityStatus = getSecurityStatus;
exports.getTestConfig = getTestConfig;
/**
 * Security monitoring state
 */
class SecurityMonitor {
    constructor() {
        this.events = [];
        this.authFailures = new Map();
        this.suspiciousIPs = new Set();
    }
    logEvent(event) {
        this.events.push({
            ...event,
            timestamp: new Date()
        });
        // Track auth failures
        if (event.type === 'auth_failure') {
            const ip = event.metadata.ip || 'unknown';
            const failures = this.authFailures.get(ip) || 0;
            this.authFailures.set(ip, failures + 1);
            // Mark as suspicious after 3 failures
            if (failures + 1 >= 3) {
                this.suspiciousIPs.add(ip);
                this.logEvent({
                    type: 'suspicious_activity',
                    severity: 'warning',
                    message: `IP ${ip} marked as suspicious after ${failures + 1} auth failures`,
                    metadata: { ip, failureCount: failures + 1 }
                });
            }
        }
        // Keep only last 1000 events
        if (this.events.length > 1000) {
            this.events = this.events.slice(-1000);
        }
    }
    getRecentEvents(minutes = 60) {
        const cutoff = new Date(Date.now() - minutes * 60 * 1000);
        return this.events.filter(event => event.timestamp >= cutoff);
    }
    isSuspiciousIP(ip) {
        return this.suspiciousIPs.has(ip);
    }
    getSecurityStats() {
        const recentEvents = this.getRecentEvents(60);
        return {
            totalEvents: this.events.length,
            recentEvents: recentEvents.length,
            authFailures: Array.from(this.authFailures.entries()),
            suspiciousIPs: Array.from(this.suspiciousIPs),
            eventsByType: recentEvents.reduce((acc, event) => {
                acc[event.type] = (acc[event.type] || 0) + 1;
                return acc;
            }, {})
        };
    }
}
// Singleton security monitor
exports.securityMonitor = new SecurityMonitor();
/**
 * Validate Redis configuration for security compliance
 * Environment-aware validation that adapts to development, test, staging, and production environments
 */
function validateRedisSecurity(config) {
    const issues = [];
    const warnings = [];
    let score = 100;
    const env = process.env.NODE_ENV || 'development';
    const isProduction = env === 'production';
    const isStaging = env === 'staging';
    const isTesting = env === 'test';
    const isDevelopment = env === 'development';
    const isSecureEnvironment = isProduction || isStaging;
    // Skip most validations in test environment for development ease
    if (isTesting) {
        // Log that we're in test mode but don't enforce strict security
        exports.securityMonitor.logEvent({
            type: 'config_violation',
            severity: 'info',
            message: 'Security validation running in test mode - relaxed rules applied',
            metadata: {
                environment: env,
                hasAuth: !!config.password,
                hasTLS: !!config.tls,
                host: config.host
            }
        });
        return {
            valid: true,
            issues: [],
            warnings: [],
            score: 100
        };
    }
    // TLS validation - environment aware
    const isRemoteConnection = config.host && config.host !== 'localhost' && config.host !== '127.0.0.1';
    if (!config.tls) {
        if (isSecureEnvironment && isRemoteConnection) {
            // Critical in production/staging for remote connections
            issues.push({
                severity: 'critical',
                message: 'TLS encryption is not enabled for remote connection in secure environment',
                recommendation: 'Set ELASTICACHE_USE_TLS=true or configure TLS options',
                code: 'TLS_REQUIRED'
            });
            score -= 30;
        }
        else if (isSecureEnvironment) {
            // High priority for localhost in production (still concerning)
            issues.push({
                severity: 'high',
                message: 'TLS encryption is not enabled in production environment',
                recommendation: 'Enable TLS even for localhost in production for consistency',
                code: 'TLS_RECOMMENDED_PROD'
            });
            score -= 15;
        }
        else if (isDevelopment && isRemoteConnection) {
            // Warning for remote connections in development
            warnings.push({
                message: 'TLS not enabled for remote connection in development',
                recommendation: 'Enable TLS for remote connections to match production environment',
                code: 'DEV_REMOTE_NO_TLS'
            });
        }
    }
    // Authentication validation - environment aware
    if (!config.password) {
        if (isSecureEnvironment && isRemoteConnection) {
            // Critical for remote connections in production/staging
            issues.push({
                severity: 'critical',
                message: 'No authentication configured for remote Redis connection in secure environment',
                recommendation: 'Set ELASTICACHE_AUTH_TOKEN or REDIS_PASSWORD',
                code: 'AUTH_REQUIRED'
            });
            score -= 25;
        }
        else if (isSecureEnvironment) {
            // High priority for localhost in production
            issues.push({
                severity: 'high',
                message: 'No authentication configured in production environment',
                recommendation: 'Set authentication even for localhost in production',
                code: 'AUTH_RECOMMENDED_PROD'
            });
            score -= 10;
        }
        else if (isDevelopment && isRemoteConnection) {
            // Warning for remote connections in development
            warnings.push({
                message: 'No authentication for remote connection in development',
                recommendation: 'Consider using authentication for remote connections',
                code: 'DEV_REMOTE_NO_AUTH'
            });
        }
    }
    // High: Production should not use default port
    if (isProduction && config.port === 6379) {
        issues.push({
            severity: 'high',
            message: 'Using default Redis port in production',
            recommendation: 'Use a non-standard port for production deployments',
            code: 'DEFAULT_PORT'
        });
        score -= 15;
    }
    // Password strength validation - environment aware
    if (config.password) {
        if (isSecureEnvironment && config.password.length < 32) {
            // Strict requirements for production/staging
            issues.push({
                severity: 'high',
                message: 'Redis password is too short for secure environment',
                recommendation: 'Use a password with at least 32 characters in production/staging',
                code: 'WEAK_PASSWORD_SECURE'
            });
            score -= 15;
        }
        else if (config.password.length < 16) {
            // General recommendation for development
            if (isDevelopment) {
                warnings.push({
                    message: 'Redis password is shorter than recommended',
                    recommendation: 'Consider using at least 16 characters for better security',
                    code: 'WEAK_PASSWORD_DEV'
                });
            }
            else {
                issues.push({
                    severity: 'medium',
                    message: 'Redis password is shorter than recommended',
                    recommendation: 'Use a password with at least 16 characters',
                    code: 'WEAK_PASSWORD'
                });
                score -= 5;
            }
        }
    }
    // Connection configuration validation - environment aware
    if (!config.connectTimeout) {
        if (isSecureEnvironment) {
            issues.push({
                severity: 'medium',
                message: 'Connection timeout not configured in secure environment',
                recommendation: 'Set connectTimeout to prevent hanging connections (recommended: 10000ms)',
                code: 'NO_CONNECT_TIMEOUT_SECURE'
            });
            score -= 5;
        }
        else if (isDevelopment) {
            warnings.push({
                message: 'Connection timeout not configured',
                recommendation: 'Consider setting connectTimeout for consistency with production',
                code: 'NO_CONNECT_TIMEOUT_DEV'
            });
        }
    }
    // Retry configuration validation - environment aware
    if (!config.maxRetriesPerRequest || config.maxRetriesPerRequest > 10) {
        if (isSecureEnvironment) {
            issues.push({
                severity: 'medium',
                message: 'Unlimited or excessive retry attempts configured in secure environment',
                recommendation: 'Set maxRetriesPerRequest to a reasonable value (recommended: 3)',
                code: 'EXCESSIVE_RETRIES_SECURE'
            });
            score -= 5;
        }
        else if (isDevelopment && (!config.maxRetriesPerRequest || config.maxRetriesPerRequest > 20)) {
            warnings.push({
                message: 'Unlimited or excessive retry attempts configured',
                recommendation: 'Consider limiting retries to prevent long delays in development',
                code: 'EXCESSIVE_RETRIES_DEV'
            });
        }
    }
    // Additional development environment considerations
    if (isDevelopment) {
        // Only add general warnings if no authentication and localhost connection
        if (!config.password && !isRemoteConnection) {
            warnings.push({
                message: 'No authentication configured for local development',
                recommendation: 'Consider using authentication for consistency with production',
                code: 'DEV_LOCAL_NO_AUTH'
            });
        }
        if (!config.tls && !isRemoteConnection) {
            warnings.push({
                message: 'TLS not enabled for local development',
                recommendation: 'Consider enabling TLS to match production environment',
                code: 'DEV_LOCAL_NO_TLS'
            });
        }
    }
    // Warning: Debug mode in production
    if (isProduction && process.env.DEBUG) {
        warnings.push({
            message: 'Debug mode enabled in production',
            recommendation: 'Disable DEBUG environment variable in production',
            code: 'PROD_DEBUG'
        });
        score -= 5;
    }
    // Log security validation event
    exports.securityMonitor.logEvent({
        type: 'config_violation',
        severity: issues.length > 0 ? 'error' : 'info',
        message: `Redis security validation completed with score ${score}`,
        metadata: {
            score,
            issuesCount: issues.length,
            warningsCount: warnings.length,
            environment: env,
            hasAuth: !!config.password,
            hasTLS: !!config.tls
        }
    });
    return {
        valid: issues.filter(i => i.severity === 'critical' || i.severity === 'high').length === 0,
        issues,
        warnings,
        score: Math.max(0, score)
    };
}
/**
 * Security headers for Redis health endpoint
 */
function getSecurityHeaders() {
    return {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'X-XSS-Protection': '1; mode=block',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
    };
}
/**
 * Check if connection attempt is from suspicious source
 */
function checkSuspiciousActivity(clientInfo) {
    const { ip, userAgent } = clientInfo;
    // Check suspicious IP
    if (ip && exports.securityMonitor.isSuspiciousIP(ip)) {
        exports.securityMonitor.logEvent({
            type: 'suspicious_activity',
            severity: 'warning',
            message: `Connection attempt from suspicious IP: ${ip}`,
            metadata: { ip, userAgent }
        });
        return true;
    }
    // Check for bot patterns in user agent
    if (userAgent) {
        const botPatterns = /bot|crawler|spider|scraper|scanner|curl|wget/i;
        if (botPatterns.test(userAgent)) {
            exports.securityMonitor.logEvent({
                type: 'suspicious_activity',
                severity: 'info',
                message: `Bot-like user agent detected: ${userAgent}`,
                metadata: { ip, userAgent }
            });
        }
    }
    return false;
}
/**
 * Log Redis connection attempt
 */
function logConnectionAttempt(success, config, error) {
    exports.securityMonitor.logEvent({
        type: 'connection_attempt',
        severity: success ? 'info' : 'warning',
        message: success ? 'Redis connection successful' : `Redis connection failed: ${error?.message}`,
        metadata: {
            success,
            host: config.host,
            port: config.port,
            hasAuth: !!config.password,
            hasTLS: !!config.tls,
            error: error?.message
        }
    });
}
/**
 * Log authentication failure
 */
function logAuthFailure(host, ip, error) {
    exports.securityMonitor.logEvent({
        type: 'auth_failure',
        severity: 'error',
        message: `Redis authentication failed from ${ip}`,
        metadata: {
            host,
            ip,
            error: error.message
        }
    });
}
/**
 * Get comprehensive security status
 */
function getSecurityStatus() {
    const stats = exports.securityMonitor.getSecurityStats();
    const recentCritical = exports.securityMonitor.getRecentEvents(60)
        .filter(e => e.severity === 'critical');
    const recentAuthFailures = exports.securityMonitor.getRecentEvents(60)
        .filter(e => e.type === 'auth_failure');
    return {
        overall: {
            status: recentCritical.length > 0 ? 'critical' :
                recentAuthFailures.length > 5 ? 'warning' : 'healthy',
            score: 100 - (recentCritical.length * 20) - (recentAuthFailures.length * 2)
        },
        monitoring: stats,
        alerts: {
            criticalEvents: recentCritical.length,
            authFailures: recentAuthFailures.length,
            suspiciousIPs: stats.suspiciousIPs.length
        },
        recommendations: generateSecurityRecommendations(stats)
    };
}
/**
 * Generate security recommendations based on current state
 */
function generateSecurityRecommendations(stats) {
    const recommendations = [];
    if (stats.authFailures.length > 0) {
        recommendations.push('Consider implementing IP-based rate limiting');
        recommendations.push('Review authentication logs for patterns');
    }
    if (stats.suspiciousIPs.length > 0) {
        recommendations.push('Consider blocking suspicious IP addresses');
        recommendations.push('Enable additional monitoring for suspicious activity');
    }
    if (stats.recentEvents > 100) {
        recommendations.push('High activity detected, consider scaling monitoring');
    }
    const env = process.env.NODE_ENV || 'development';
    if (env === 'production') {
        recommendations.push('Ensure all security best practices are enabled');
        recommendations.push('Regular security audits are recommended');
    }
    return recommendations;
}
/**
 * Get test-specific Redis configuration that bypasses security restrictions
 * Only to be used in test environments
 */
function getTestConfig() {
    if (process.env.NODE_ENV !== 'test') {
        throw new Error('getTestConfig() can only be used in test environment');
    }
    return {
        host: 'localhost',
        port: 6379,
        // No password or TLS for tests to avoid setup complexity
        connectTimeout: 5000,
        maxRetriesPerRequest: 1,
        enableReadyCheck: false,
        lazyConnect: true
    };
}
//# sourceMappingURL=redis-security.js.map