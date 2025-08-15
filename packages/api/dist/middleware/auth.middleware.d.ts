/**
 * Authentication Middleware for Universal Stamps Protocol
 *
 * This module provides JWT-based authentication middleware with role-based access control,
 * session management, and user context injection for API routes.
 */
import { Response, NextFunction } from 'express';
import { JWTService } from '../services/auth/jwt.service';
import { SessionService } from '../services/auth/session.service';
import { AuthDatabaseService } from '../services/auth/auth.database.service';
import { UserRole } from '../database/entities/User';
import { JWTAuthenticatedRequest } from '../types';
type AuthRequest = JWTAuthenticatedRequest;
export interface AuthMiddlewareOptions {
    required?: boolean;
    roles?: UserRole[];
    permissions?: string[];
    skipSessionCheck?: boolean;
    allowExpiredTokens?: boolean;
}
/**
 * Main authentication middleware
 */
export declare class AuthMiddleware {
    private readonly jwtService;
    private readonly sessionService;
    private readonly databaseService;
    constructor(jwtService?: JWTService, sessionService?: SessionService, databaseService?: AuthDatabaseService);
    /**
     * Create authentication middleware
     * @param options Middleware configuration options
     * @returns Express middleware function
     */
    authenticate(options?: AuthMiddlewareOptions): (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
    /**
     * Require authentication middleware (shorthand)
     */
    requireAuth(): (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
    /**
     * Optional authentication middleware (shorthand)
     */
    optionalAuth(): (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
    /**
     * Require specific role middleware
     * @param roles Required roles
     */
    requireRole(...roles: UserRole[]): (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
    /**
     * Require admin role middleware
     */
    requireAdmin(): (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
    /**
     * Require premium user middleware
     */
    requirePremium(): (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
    /**
     * Extract JWT token from request headers
     * @param req Express request object
     * @returns JWT token or null
     */
    private extractToken;
    /**
     * Create auth context from request
     * @param req Express request object
     * @returns Auth context
     */
    private createAuthContext;
    /**
     * Get client IP address from request
     * @param req Express request object
     * @returns Client IP address
     */
    private getClientIpAddress;
    /**
     * Get user permissions (placeholder for future implementation)
     * @param user User object
     * @returns Array of permissions
     */
    private getUserPermissions;
    /**
     * Send unauthorized response
     * @param res Express response object
     * @param message Error message
     */
    private sendUnauthorizedResponse;
    /**
     * Send forbidden response
     * @param res Express response object
     * @param message Error message
     */
    private sendForbiddenResponse;
}
/**
 * Default auth middleware instance
 */
export declare const authMiddleware: AuthMiddleware;
export declare const requireAuth: (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
export declare const optionalAuth: (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
export declare const requireAdmin: (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
export declare const requirePremium: (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
export declare const requireRole: (...roles: UserRole[]) => (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
/**
 * Rate limiting middleware for authenticated users
 * @param maxRequests Maximum requests per window
 * @param windowMs Window size in milliseconds
 */
export declare const authRateLimit: (maxRequests: number, windowMs: number) => (req: AuthRequest, res: Response, next: NextFunction) => void;
/**
 * Audit middleware to log authenticated actions
 * @param action Action being performed
 */
export declare const auditAuth: (action: string) => (req: AuthRequest, res: Response, next: NextFunction) => void;
export {};
//# sourceMappingURL=auth.middleware.d.ts.map