/**
 * Authentication Middleware for Universal Stamps Protocol
 * 
 * This module provides JWT-based authentication middleware with role-based access control,
 * session management, and user context injection for API routes.
 */

import { Request, Response, NextFunction } from 'express';
import { JWTService } from '../services/auth/jwt.service';
import { SessionService } from '../services/auth/session.service';
import { AuthDatabaseService } from '../services/auth/auth.database.service';
import { User, UserRole } from '../database/entities/User';
import { TokenPayload, AuthContext } from '../services/auth/auth.types';

// Use the JWTAuthenticatedRequest type from our types
import { JWTAuthenticatedRequest } from '../types';

// Type alias for cleaner code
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
export class AuthMiddleware {
  private readonly jwtService: JWTService;
  private readonly sessionService: SessionService;
  private readonly databaseService: AuthDatabaseService;

  constructor(
    jwtService?: JWTService,
    sessionService?: SessionService,
    databaseService?: AuthDatabaseService
  ) {
    this.jwtService = jwtService || new JWTService();
    this.sessionService = sessionService || new SessionService();
    this.databaseService = databaseService || new AuthDatabaseService();
  }

  /**
   * Create authentication middleware
   * @param options Middleware configuration options
   * @returns Express middleware function
   */
  authenticate(options: AuthMiddlewareOptions = {}): (req: AuthRequest, res: Response, next: NextFunction) => Promise<void> {
    return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
      try {
        // Extract auth context
        req.authContext = this.createAuthContext(req);

        // Extract token from request
        const token = this.extractToken(req);
        
        if (!token) {
          if (options.required !== false) {
            this.sendUnauthorizedResponse(res, 'No authentication token provided');
            return;
          } else {
            // Optional authentication - continue without user context
            return next();
          }
        }

        // Verify JWT token
        let tokenPayload: TokenPayload;
        try {
          tokenPayload = this.jwtService.verifyAccessToken(token);
          req.tokenPayload = tokenPayload;
        } catch (error) {
          if (options.required !== false) {
            this.sendUnauthorizedResponse(res, `Invalid token: ${(error as Error).message}`);
            return;
          } else {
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
          if (!tokenPayload.sessionId) {
            this.sendUnauthorizedResponse(res, 'Session ID not found in token');
            return;
          }
          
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
          const hasPermission = options.permissions.some(permission => 
            userPermissions.includes(permission)
          );
          
          if (!hasPermission) {
            this.sendForbiddenResponse(res, `Insufficient permissions. Required: ${options.permissions.join(', ')}`);
            return;
          }
        }

        // Authentication successful - continue to next middleware
        next();
      } catch (error) {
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
  requireAuth(): (req: AuthRequest, res: Response, next: NextFunction) => Promise<void> {
    return this.authenticate({ required: true });
  }

  /**
   * Optional authentication middleware (shorthand)
   */
  optionalAuth(): (req: AuthRequest, res: Response, next: NextFunction) => Promise<void> {
    return this.authenticate({ required: false });
  }

  /**
   * Require specific role middleware
   * @param roles Required roles
   */
  requireRole(...roles: UserRole[]): (req: AuthRequest, res: Response, next: NextFunction) => Promise<void> {
    return this.authenticate({ required: true, roles });
  }

  /**
   * Require admin role middleware
   */
  requireAdmin(): (req: AuthRequest, res: Response, next: NextFunction) => Promise<void> {
    return this.authenticate({ required: true, roles: [UserRole.ADMIN] });
  }

  /**
   * Require premium user middleware
   */
  requirePremium(): (req: AuthRequest, res: Response, next: NextFunction) => Promise<void> {
    return this.authenticate({ 
      required: true, 
      roles: [UserRole.PREMIUM_USER, UserRole.ENTERPRISE_USER, UserRole.ADMIN] 
    });
  }

  /**
   * Extract JWT token from request headers
   * @param req Express request object
   * @returns JWT token or null
   */
  private extractToken(req: AuthRequest): string | null {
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
    const queryToken = req.query.token as string;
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
  private createAuthContext(req: AuthRequest): AuthContext {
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
  private getClientIpAddress(req: AuthRequest): string | undefined {
    return (
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.headers['x-real-ip'] as string ||
      req.connection?.remoteAddress ||
      req.socket?.remoteAddress ||
      undefined
    );
  }

  /**
   * Get user permissions (placeholder for future implementation)
   * @param user User object
   * @returns Array of permissions
   */
  private async getUserPermissions(user: User): Promise<string[]> {
    // TODO: Implement permission system
    // This could query a permissions table or calculate permissions based on role
    const permissions: string[] = [];
    
    // Basic role-based permissions
    switch (user.role) {
      case UserRole.ADMIN:
        permissions.push(
          'admin.*',
          'user.manage',
          'stamp.manage',
          'system.configure',
          'audit.view'
        );
        break;
      case UserRole.ENTERPRISE_USER:
        permissions.push(
          'stamp.create.unlimited',
          'api.advanced',
          'webhook.configure',
          'analytics.view'
        );
        break;
      case UserRole.PREMIUM_USER:
        permissions.push(
          'stamp.create.premium',
          'api.standard',
          'priority.support'
        );
        break;
      case UserRole.FREE_USER:
        permissions.push(
          'stamp.create.limited',
          'api.basic'
        );
        break;
    }

    return permissions;
  }

  /**
   * Send unauthorized response
   * @param res Express response object
   * @param message Error message
   */
  private sendUnauthorizedResponse(res: Response, message: string): void {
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
  private sendForbiddenResponse(res: Response, message: string): void {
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

/**
 * Default auth middleware instance
 */
export const authMiddleware = new AuthMiddleware();

// Convenience middleware functions with lazy evaluation for testability
export const requireAuth = () => authMiddleware.requireAuth();
export const optionalAuth = () => authMiddleware.optionalAuth();
export const requireAdmin = () => authMiddleware.requireAdmin();
export const requirePremium = () => authMiddleware.requirePremium();
export const requireRole = (...roles: UserRole[]) => authMiddleware.requireRole(...roles);

/**
 * Rate limiting middleware for authenticated users
 * @param maxRequests Maximum requests per window
 * @param windowMs Window size in milliseconds
 */
export const authRateLimit = (maxRequests: number, windowMs: number) => {
  const requestCounts = new Map<string, { count: number; resetTime: number }>();
  
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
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

/**
 * Audit middleware to log authenticated actions
 * @param action Action being performed
 */
export const auditAuth = (action: string) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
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