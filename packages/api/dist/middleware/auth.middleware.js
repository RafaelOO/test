"use strict";
/**
 * Authentication Middleware for Universal Stamps Protocol
 *
 * This module provides JWT-based authentication middleware with role-based access control,
 * session management, and user context injection for API routes.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.auditAuth = exports.authRateLimit = exports.requireRole = exports.requirePremium = exports.requireAdmin = exports.optionalAuth = exports.requireAuth = exports.authMiddleware = exports.AuthMiddleware = void 0;
const jwt_service_1 = require("../services/auth/jwt.service");
const session_service_1 = require("../services/auth/session.service");
const auth_database_service_1 = require("../services/auth/auth.database.service");
const User_1 = require("../database/entities/User");
/**
 * Main authentication middleware
 */
class AuthMiddleware {
    constructor(jwtService, sessionService, databaseService) {
        this.jwtService = jwtService || new jwt_service_1.JWTService();
        this.sessionService = sessionService || new session_service_1.SessionService();
        this.databaseService = databaseService || new auth_database_service_1.AuthDatabaseService();
    }
    /**
     * Create authentication middleware
     * @param options Middleware configuration options
     * @returns Express middleware function
     */
    authenticate(options = {}) {
        return async (req, res, next) => {
            try {
                // Extract auth context
                req.authContext = this.createAuthContext(req);
                // Extract token from request
                const token = this.extractToken(req);
                if (!token) {
                    if (options.required !== false) {
                        this.sendUnauthorizedResponse(res, 'No authentication token provided');
                        return;
                    }
                    else {
                        // Optional authentication - continue without user context
                        return next();
                    }
                }
                // Verify JWT token
                let tokenPayload;
                try {
                    tokenPayload = this.jwtService.verifyAccessToken(token);
                    req.tokenPayload = tokenPayload;
                }
                catch (error) {
                    if (options.required !== false) {
                        this.sendUnauthorizedResponse(res, `Invalid token: ${error.message}`);
                        return;
                    }
                    else {
                        // Optional authentication - continue without user context
                        return next();
                    }
                }
                // Check if token is blacklisted
                if (await this.jwtService.isTokenBlacklisted(token)) {
                    this.sendUnauthorizedResponse(res, 'Token has been revoked');
                    return;
                }
                // Validate session (unless skipped)
                if (!options.skipSessionCheck) {
                    const sessionExists = await this.sessionService.getSession(tokenPayload.sessionId);
                    if (!sessionExists) {
                        this.sendUnauthorizedResponse(res, 'Session not found or expired');
                        return;
                    }
                    req.session = {
                        id: tokenPayload.sessionId,
                        userId: tokenPayload.userId,
                        data: sessionExists,
                    };
                }
                // Get user from database
                const user = await this.databaseService.getUserById(tokenPayload.userId);
                if (!user) {
                    this.sendUnauthorizedResponse(res, 'User not found');
                    return;
                }
                // Attach user to request
                req.user = user;
                // Check role-based access
                if (options.roles && options.roles.length > 0) {
                    if (!options.roles.includes(user.role)) {
                        this.sendForbiddenResponse(res, `Insufficient privileges. Required roles: ${options.roles.join(', ')}`);
                        return;
                    }
                }
                // Check permission-based access (if implemented)
                if (options.permissions && options.permissions.length > 0) {
                    const userPermissions = await this.getUserPermissions(user);
                    const hasPermission = options.permissions.some(permission => userPermissions.includes(permission));
                    if (!hasPermission) {
                        this.sendForbiddenResponse(res, `Insufficient permissions. Required: ${options.permissions.join(', ')}`);
                        return;
                    }
                }
                // Authentication successful - continue to next middleware
                next();
            }
            catch (error) {
                console.error('Authentication middleware error:', error);
                res.status(500).json({
                    error: 'INTERNAL_AUTH_ERROR',
                    message: 'Internal server error during authentication',
                });
            }
        };
    }
    /**
     * Require authentication middleware (shorthand)
     */
    requireAuth() {
        return this.authenticate({ required: true });
    }
    /**
     * Optional authentication middleware (shorthand)
     */
    optionalAuth() {
        return this.authenticate({ required: false });
    }
    /**
     * Require specific role middleware
     * @param roles Required roles
     */
    requireRole(...roles) {
        return this.authenticate({ required: true, roles });
    }
    /**
     * Require admin role middleware
     */
    requireAdmin() {
        return this.authenticate({ required: true, roles: [User_1.UserRole.ADMIN] });
    }
    /**
     * Require premium user middleware
     */
    requirePremium() {
        return this.authenticate({
            required: true,
            roles: [User_1.UserRole.PREMIUM_USER, User_1.UserRole.ENTERPRISE_USER, User_1.UserRole.ADMIN]
        });
    }
    /**
     * Extract JWT token from request headers
     * @param req Express request object
     * @returns JWT token or null
     */
    extractToken(req) {
        // Check Authorization header
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            return authHeader.substring(7); // Remove 'Bearer ' prefix
        }
        // Check cookies (if using cookie-based auth)
        const cookieToken = req.cookies?.access_token;
        if (cookieToken) {
            return cookieToken;
        }
        // Check query parameter (not recommended for production)
        const queryToken = req.query.token;
        if (queryToken) {
            return queryToken;
        }
        return null;
    }
    /**
     * Create auth context from request
     * @param req Express request object
     * @returns Auth context
     */
    createAuthContext(req) {
        return {
            ipAddress: this.getClientIpAddress(req),
            userAgent: req.headers['user-agent'],
            origin: req.headers.origin,
            referer: req.headers.referer,
            acceptLanguage: req.headers['accept-language'],
        };
    }
    /**
     * Get client IP address from request
     * @param req Express request object
     * @returns Client IP address
     */
    getClientIpAddress(req) {
        return (req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
            req.headers['x-real-ip'] ||
            req.connection?.remoteAddress ||
            req.socket?.remoteAddress ||
            undefined);
    }
    /**
     * Get user permissions (placeholder for future implementation)
     * @param user User object
     * @returns Array of permissions
     */
    async getUserPermissions(user) {
        // TODO: Implement permission system
        // This could query a permissions table or calculate permissions based on role
        const permissions = [];
        // Basic role-based permissions
        switch (user.role) {
            case User_1.UserRole.ADMIN:
                permissions.push('admin.*', 'user.manage', 'stamp.manage', 'system.configure', 'audit.view');
                break;
            case User_1.UserRole.ENTERPRISE_USER:
                permissions.push('stamp.create.unlimited', 'api.advanced', 'webhook.configure', 'analytics.view');
                break;
            case User_1.UserRole.PREMIUM_USER:
                permissions.push('stamp.create.premium', 'api.standard', 'priority.support');
                break;
            case User_1.UserRole.FREE_USER:
                permissions.push('stamp.create.limited', 'api.basic');
                break;
        }
        return permissions;
    }
    /**
     * Send unauthorized response
     * @param res Express response object
     * @param message Error message
     */
    sendUnauthorizedResponse(res, message) {
        res.status(401).json({
            error: 'UNAUTHORIZED',
            message,
            details: {
                timestamp: new Date().toISOString(),
                required_auth: true,
                auth_methods: ['Bearer token', 'Cookie'],
            },
        });
    }
    /**
     * Send forbidden response
     * @param res Express response object
     * @param message Error message
     */
    sendForbiddenResponse(res, message) {
        res.status(403).json({
            error: 'FORBIDDEN',
            message,
            details: {
                timestamp: new Date().toISOString(),
                access_denied: true,
            },
        });
    }
}
exports.AuthMiddleware = AuthMiddleware;
/**
 * Default auth middleware instance
 */
exports.authMiddleware = new AuthMiddleware();
// Convenience middleware functions
exports.requireAuth = exports.authMiddleware.requireAuth();
exports.optionalAuth = exports.authMiddleware.optionalAuth();
exports.requireAdmin = exports.authMiddleware.requireAdmin();
exports.requirePremium = exports.authMiddleware.requirePremium();
const requireRole = (...roles) => exports.authMiddleware.requireRole(...roles);
exports.requireRole = requireRole;
/**
 * Rate limiting middleware for authenticated users
 * @param maxRequests Maximum requests per window
 * @param windowMs Window size in milliseconds
 */
const authRateLimit = (maxRequests, windowMs) => {
    const requestCounts = new Map();
    return (req, res, next) => {
        // Only apply rate limiting to authenticated users
        if (!req.user) {
            return next();
        }
        const userId = req.user.id;
        const now = Date.now();
        const record = requestCounts.get(userId);
        if (!record || now > record.resetTime) {
            // Reset or create new record
            requestCounts.set(userId, {
                count: 1,
                resetTime: now + windowMs,
            });
            return next();
        }
        if (record.count >= maxRequests) {
            res.status(429).json({
                error: 'RATE_LIMIT_EXCEEDED',
                message: 'Too many requests from this user',
                details: {
                    maxRequests,
                    windowMs,
                    resetTime: record.resetTime,
                },
            });
            return;
        }
        record.count++;
        next();
    };
};
exports.authRateLimit = authRateLimit;
/**
 * Audit middleware to log authenticated actions
 * @param action Action being performed
 */
const auditAuth = (action) => {
    return (req, res, next) => {
        if (req.user) {
            // Log the authenticated action
            console.log(`[AUTH-AUDIT] User ${req.user.id} (${req.user.email}) performed action: ${action} from IP: ${req.authContext?.ipAddress}`);
            // TODO: Store in audit log database
            // await auditLogService.log({
            //   userId: req.user.id,
            //   action,
            //   ipAddress: req.authContext?.ipAddress,
            //   userAgent: req.authContext?.userAgent,
            //   timestamp: new Date(),
            // });
        }
        next();
    };
};
exports.auditAuth = auditAuth;
//# sourceMappingURL=auth.middleware.js.map