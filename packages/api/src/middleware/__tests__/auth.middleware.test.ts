/**
 * Authentication Middleware Tests
 * Tests for JWT authentication, RBAC, and middleware functionality
 */

import { Request, Response, NextFunction } from 'express';
import { AuthMiddleware, requireAuth, requireAdmin, requirePremium } from '../auth.middleware';
import { JWTService } from '../../services/auth/jwt.service';
import { SessionService } from '../../services/auth/session.service';
import { AuthDatabaseService } from '../../services/auth/auth.database.service';
import { User, UserRole, UserPlan, StampMode } from '../../database/entities/User';
import { TokenPayload } from '../../services/auth/auth.types';

// Mock the services
jest.mock('../../services/auth/jwt.service');
jest.mock('../../services/auth/session.service');
jest.mock('../../services/auth/auth.database.service');

describe('AuthMiddleware', () => {
  let authMiddleware: AuthMiddleware;
  let mockJwtService: jest.Mocked<JWTService>;
  let mockSessionService: jest.Mocked<SessionService>;
  let mockDatabaseService: jest.Mocked<AuthDatabaseService>;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  const mockUser: User = {
    id: 'user-123',
    cognitoSub: 'cognito-123',
    email: 'test@example.com',
    name: 'Test User',
    role: UserRole.FREE_USER,
    plan: UserPlan.FREE,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastLogin: new Date(),
    preferredMode: StampMode.BALANCED,
    totalStampsCreated: 0,
    totalFeesPaidSats: '0',
    sessions: [],
    auditLogs: [],
    walletAuths: [],
    stamps: [],
    updateLastLogin: () => {},
    hasRole: () => false,
    isAdmin: () => false,
    hasPremiumFeatures: () => false,
    getMonthlyStampLimit: () => 10,
    getPrimaryWallet: () => null,
    getActiveWallets: () => [],
    hasLinkedWallets: () => false,
    getWalletByAddress: () => null,
    incrementStampCount: () => {},
    addFeesPaid: () => {},
    updateProcessingTimePreference: () => {},
    getMonthlyStampUsage: async () => 0,
    hasReachedMonthlyLimit: async () => false,
    getRecommendedMode: () => StampMode.BALANCED,
    updateModePreferences: () => {},
    getEfficiencyMetrics: () => ({ avgFeePerStamp: 0, totalStamps: 0, totalFees: '0' }),
    toPublicJSON: () => ({}),
    toStatsJSON: () => ({}),
  } as User;

  const mockTokenPayload: TokenPayload = {
    userId: 'user-123',
    email: 'test@example.com',
    role: UserRole.FREE_USER,
    sessionId: 'session-456',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 900,
    jti: 'token-789',
  };

  beforeEach(() => {
    // Create mocked services
    mockJwtService = new JWTService() as jest.Mocked<JWTService>;
    mockSessionService = new SessionService() as jest.Mocked<SessionService>;
    mockDatabaseService = new AuthDatabaseService() as jest.Mocked<AuthDatabaseService>;

    // Create middleware with mocked services
    authMiddleware = new AuthMiddleware(mockJwtService, mockSessionService, mockDatabaseService);

    // Setup request and response mocks
    mockRequest = {
      headers: {},
      cookies: {},
      query: {},
      ip: '127.0.0.1',
      connection: { remoteAddress: '127.0.0.1' },
    };

    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };

    mockNext = jest.fn();

    // Setup default mock implementations
    mockJwtService.verifyAccessToken.mockReturnValue(mockTokenPayload);
    mockJwtService.isTokenBlacklisted.mockResolvedValue(false);
    mockSessionService.getSession.mockResolvedValue({
      userId: 'user-123',
      refreshToken: 'refresh-token',
      refreshTokenHash: 'hash',
      expiresAt: new Date(Date.now() + 3600000),
    });
    mockDatabaseService.getUserById.mockResolvedValue(mockUser);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Token Extraction', () => {
    it('should extract token from Authorization header', async () => {
      mockRequest.headers = {
        authorization: 'Bearer valid-jwt-token',
      };

      const middleware = authMiddleware.authenticate({ required: true });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockJwtService.verifyAccessToken).toHaveBeenCalledWith('valid-jwt-token');
      expect(mockNext).toHaveBeenCalled();
    });

    it('should extract token from cookies', async () => {
      mockRequest.cookies = {
        access_token: 'cookie-jwt-token',
      };

      const middleware = authMiddleware.authenticate({ required: true });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockJwtService.verifyAccessToken).toHaveBeenCalledWith('cookie-jwt-token');
      expect(mockNext).toHaveBeenCalled();
    });

    it('should extract token from query parameter', async () => {
      mockRequest.query = {
        token: 'query-jwt-token',
      };

      const middleware = authMiddleware.authenticate({ required: true });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockJwtService.verifyAccessToken).toHaveBeenCalledWith('query-jwt-token');
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('Required Authentication', () => {
    it('should reject requests without token when authentication is required', async () => {
      const middleware = authMiddleware.authenticate({ required: true });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'UNAUTHORIZED',
          message: 'No authentication token provided',
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should allow requests without token when authentication is optional', async () => {
      const middleware = authMiddleware.authenticate({ required: false });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });
  });

  describe('Token Validation', () => {
    beforeEach(() => {
      mockRequest.headers = {
        authorization: 'Bearer valid-jwt-token',
      };
    });

    it('should reject invalid tokens', async () => {
      mockJwtService.verifyAccessToken.mockImplementation(() => {
        throw new Error('Invalid token');
      });

      const middleware = authMiddleware.authenticate({ required: true });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'UNAUTHORIZED',
          message: 'Invalid token: Invalid token',
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should reject blacklisted tokens', async () => {
      mockJwtService.isTokenBlacklisted.mockResolvedValue(true);

      const middleware = authMiddleware.authenticate({ required: true });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'UNAUTHORIZED',
          message: 'Token has been revoked',
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('Session Validation', () => {
    beforeEach(() => {
      mockRequest.headers = {
        authorization: 'Bearer valid-jwt-token',
      };
    });

    it('should validate session by default', async () => {
      const middleware = authMiddleware.authenticate({ required: true });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockSessionService.getSession).toHaveBeenCalledWith('session-456');
      expect(mockNext).toHaveBeenCalled();
    });

    it('should reject requests with invalid sessions', async () => {
      mockSessionService.getSession.mockResolvedValue(null);

      const middleware = authMiddleware.authenticate({ required: true });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'UNAUTHORIZED',
          message: 'Session not found or expired',
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should skip session check when configured', async () => {
      const middleware = authMiddleware.authenticate({ 
        required: true, 
        skipSessionCheck: true 
      });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockSessionService.getSession).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('User Context', () => {
    beforeEach(() => {
      mockRequest.headers = {
        authorization: 'Bearer valid-jwt-token',
      };
    });

    it('should attach user to request', async () => {
      const middleware = authMiddleware.authenticate({ required: true });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockRequest.user).toBe(mockUser);
      expect(mockRequest.tokenPayload).toBe(mockTokenPayload);
      expect(mockNext).toHaveBeenCalled();
    });

    it('should reject requests for non-existent users', async () => {
      mockDatabaseService.getUserById.mockResolvedValue(null);

      const middleware = authMiddleware.authenticate({ required: true });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'UNAUTHORIZED',
          message: 'User not found',
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should create auth context', async () => {
      mockRequest.headers = {
        authorization: 'Bearer valid-jwt-token',
        'user-agent': 'Test Browser',
        origin: 'https://example.com',
      };

      const middleware = authMiddleware.authenticate({ required: true });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockRequest.authContext).toBeDefined();
      expect(mockRequest.authContext?.userAgent).toBe('Test Browser');
      expect(mockRequest.authContext?.origin).toBe('https://example.com');
    });
  });

  describe('Role-Based Access Control', () => {
    beforeEach(() => {
      mockRequest.headers = {
        authorization: 'Bearer valid-jwt-token',
      };
    });

    it('should allow access for users with required roles', async () => {
      const middleware = authMiddleware.authenticate({ 
        required: true, 
        roles: [UserRole.FREE_USER] 
      });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should deny access for users without required roles', async () => {
      const middleware = authMiddleware.authenticate({ 
        required: true, 
        roles: [UserRole.ADMIN] 
      });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'FORBIDDEN',
          message: expect.stringContaining('Insufficient privileges'),
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should allow multiple acceptable roles', async () => {
      const middleware = authMiddleware.authenticate({ 
        required: true, 
        roles: [UserRole.FREE_USER, UserRole.PREMIUM_USER] 
      });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('Permission-Based Access Control', () => {
    beforeEach(() => {
      mockRequest.headers = {
        authorization: 'Bearer valid-jwt-token',
      };
    });

    it('should check permissions for users', async () => {
      const middleware = authMiddleware.authenticate({ 
        required: true, 
        permissions: ['stamp.create.limited'] 
      });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      // Should pass for free user with basic permissions
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('Convenience Middleware Functions', () => {
    beforeEach(() => {
      mockRequest.headers = {
        authorization: 'Bearer valid-jwt-token',
      };
    });

    it('should work with requireAuth function', async () => {
      // Need to add auth header for requireAuth to work
      mockRequest.headers = {
        authorization: 'Bearer valid-jwt-token',
      };
      
      // Use the mocked authMiddleware instance instead of the global one
      const middleware = authMiddleware.requireAuth();
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);
      expect(mockNext).toHaveBeenCalled();
    });

    it('should work with requireAdmin function', async () => {
      // Need to add auth header for requireAdmin to work, but should fail for free user
      mockRequest.headers = {
        authorization: 'Bearer valid-jwt-token',
      };
      
      // Use the mocked authMiddleware instance instead of the global one
      const middleware = authMiddleware.requireAdmin();
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);
      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should work with requirePremium function', async () => {
      // Need to add auth header for requirePremium to work, but should fail for free user
      mockRequest.headers = {
        authorization: 'Bearer valid-jwt-token',
      };
      
      // Use the mocked authMiddleware instance instead of the global one
      const middleware = authMiddleware.requirePremium();
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);
      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    it('should handle internal errors gracefully', async () => {
      mockRequest.headers = {
        authorization: 'Bearer valid-jwt-token',
      };

      // Mock a database error that would cause internal error
      mockDatabaseService.getUserById.mockRejectedValue(new Error('Database connection failed'));

      const middleware = authMiddleware.authenticate({ required: true });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'INTERNAL_AUTH_ERROR',
          message: 'Internal server error during authentication',
        })
      );
    });

    it('should handle database errors', async () => {
      mockRequest.headers = {
        authorization: 'Bearer valid-jwt-token',
      };

      mockDatabaseService.getUserById.mockRejectedValue(new Error('Database error'));

      const middleware = authMiddleware.authenticate({ required: true });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
    });
  });

  describe('IP Address Extraction', () => {
    it('should extract IP from x-forwarded-for header', async () => {
      mockRequest.headers = {
        authorization: 'Bearer valid-jwt-token',
        'x-forwarded-for': '192.168.1.1, 127.0.0.1',
      };

      const middleware = authMiddleware.authenticate({ required: true });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockRequest.authContext?.ipAddress).toBe('192.168.1.1');
    });

    it('should extract IP from x-real-ip header', async () => {
      mockRequest.headers = {
        authorization: 'Bearer valid-jwt-token',
        'x-real-ip': '10.0.0.1',
      };

      const middleware = authMiddleware.authenticate({ required: true });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockRequest.authContext?.ipAddress).toBe('10.0.0.1');
    });

    it('should fall back to connection remote address', async () => {
      mockRequest.headers = {
        authorization: 'Bearer valid-jwt-token',
      };
      mockRequest.connection = { remoteAddress: '172.16.0.1' } as any;

      const middleware = authMiddleware.authenticate({ required: true });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockRequest.authContext?.ipAddress).toBe('172.16.0.1');
    });
  });

  describe('Session Context', () => {
    beforeEach(() => {
      mockRequest.headers = {
        authorization: 'Bearer valid-jwt-token',
      };
    });

    it('should attach session data to request', async () => {
      const mockSessionData = {
        userId: 'user-123',
        refreshToken: 'refresh-token',
        refreshTokenHash: 'hash',
        expiresAt: new Date(Date.now() + 3600000),
      };
      mockSessionService.getSession.mockResolvedValue(mockSessionData);

      const middleware = authMiddleware.authenticate({ required: true });
      await middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockRequest.session).toBeDefined();
      expect(mockRequest.session?.id).toBe('session-456');
      expect(mockRequest.session?.userId).toBe('user-123');
      expect(mockRequest.session?.data).toBe(mockSessionData);
    });
  });
});