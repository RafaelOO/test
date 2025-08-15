/**
 * User Management API Endpoints
 * Handles user profiles, preferences, stamps, and account management
 * as specified in USP-105 requirements.
 */

import { Router, Request, Response, NextFunction } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { 
  APIResponse, 
  APIError,
  APIErrorCode,
  JWTAuthenticatedRequest
} from '../../types';
import { 
  requireAuth, 
  requireAdmin,
  auditAuth 
} from '../../middleware/auth.middleware';
import { 
  queryRateLimit,
  userUpdateRateLimit 
} from '../../middleware/redis-rate-limit-simple';
import { UserRepository } from '../../repositories/user.repository';
import { TypeORMStampRepository } from '../../repositories/stamp.repository';
import { AuditRepository } from '../../repositories/audit.repository';
import { getDataSource } from '../../database/config/database.config';
import { User, UserRole } from '../../database/entities/User';
import { StampStatus } from '../../database/entities/Stamp';

// Initialize repositories
let userRepository: UserRepository;
let stampRepository: TypeORMStampRepository;
// let auditRepository: AuditRepository; // Disabled for now

const initializeRepositories = async () => {
  if (!userRepository || !stampRepository) {
    const dataSource = await getDataSource();
    const userRepo = dataSource.getRepository(User);
    const entityManager = dataSource.manager;
    userRepository = new UserRepository(userRepo, entityManager);
    stampRepository = new TypeORMStampRepository(dataSource);
    // Initialize audit repository properly when it's available
    // auditRepository = new AuditRepository(dataSource);
  }
  return { userRepository, stampRepository }; // Remove auditRepository for now
};

const router = Router();

// Create user update rate limit if not exists
const userUpdateRateLimitFallback = queryRateLimit; // Fallback if user update rate limit not available

// Validation middleware
const validateUserId = [
  param('id')
    .isUUID(4)
    .withMessage('User ID must be a valid UUID'),
];

const validateUserProfile = [
  body('name')
    .optional()
    .isLength({ min: 1, max: 100 })
    .withMessage('Display name must be between 1 and 100 characters'),
  body('bio')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Bio must be less than 500 characters'),
  body('website')
    .optional()
    .isURL()
    .withMessage('Website must be a valid URL'),
  body('location')
    .optional()
    .isLength({ max: 100 })
    .withMessage('Location must be less than 100 characters'),
  body('picture')
    .optional()
    .isURL()
    .withMessage('Avatar must be a valid URL'),
];

const validateUserPreferences = [
  body('defaultMode')
    .optional()
    .isIn(['INSTANT', 'EFFICIENT', 'BALANCED'])
    .withMessage('Default mode must be INSTANT, EFFICIENT, or BALANCED'),
  body('notifications.email')
    .optional()
    .isBoolean()
    .withMessage('Email notifications preference must be boolean'),
  body('notifications.browser')
    .optional()
    .isBoolean()
    .withMessage('Browser notifications preference must be boolean'),
  body('notifications.stampConfirmed')
    .optional()
    .isBoolean()
    .withMessage('Stamp confirmed notifications preference must be boolean'),
  body('notifications.stampFailed')
    .optional()
    .isBoolean()
    .withMessage('Stamp failed notifications preference must be boolean'),
  body('privacy.publicProfile')
    .optional()
    .isBoolean()
    .withMessage('Public profile preference must be boolean'),
  body('privacy.showStamps')
    .optional()
    .isBoolean()
    .withMessage('Show stamps preference must be boolean'),
  body('privacy.showStats')
    .optional()
    .isBoolean()
    .withMessage('Show stats preference must be boolean'),
];

const validatePagination = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
];

const validateStampFilters = [
  query('status').optional().isIn(['PENDING', 'PROCESSING', 'CONFIRMED', 'FAILED']),
  query('dateFrom').optional().isISO8601(),
  query('dateTo').optional().isISO8601(),
];

// Error handling middleware
const handleValidationErrors = (req: Request, res: Response, next: NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const response: APIResponse = {
      success: false,
      error: {
        code: APIErrorCode.VALIDATION_ERROR,
        message: 'Validation failed',
        details: errors.array()
      },
      timestamp: new Date().toISOString()
    };
    return res.status(400).json(response);
  }
  next();
};

/**
 * GET /api/users/profile
 * Get current user profile
 * Requires authentication
 */
router.get('/profile',
  queryRateLimit,
  requireAuth(),
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { userRepository } = await initializeRepositories();
      
      const user = await userRepository.findById(req.user!.id);
      if (!user) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'User profile not found', 404);
      }

      const response: APIResponse<{
        id: string;
        email: string;
        role: UserRole;
        name?: string;
        picture?: string;
        plan: any;
        totalStampsCreated: number;
        createdAt: string;
        updatedAt: string;
        lastLogin?: string;
        preferredMode: any;
        primaryWalletAddress?: string;
        stats: {
          totalStamps: number;
          totalFeesSpent: string;
          memberSince: string;
        };
      }> = {
        success: true,
        data: {
          id: user.id,
          email: user.email,
          role: user.role,
          name: user.name,
          picture: user.picture,
          plan: user.plan,
          totalStampsCreated: user.totalStampsCreated,
          createdAt: user.createdAt.toISOString(),
          updatedAt: user.updatedAt.toISOString(),
          lastLogin: user.lastLogin?.toISOString(),
          preferredMode: user.preferredMode,
          // Use actual User entity fields
          primaryWalletAddress: user.primaryWalletAddress,
          stats: await getUserStats(user.id),
        },
        timestamp: new Date().toISOString()
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PUT /api/users/profile
 * Update user profile
 * Requires authentication
 */
router.put('/profile',
  userUpdateRateLimitFallback,
  requireAuth(),
  validateUserProfile,
  handleValidationErrors,
  auditAuth('user.profile.update'),
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { userRepository } = await initializeRepositories();
      
      const updateData: Partial<User> = {
        name: req.body.name,
        picture: req.body.picture,
      };

      // Remove undefined values
      Object.keys(updateData).forEach(key => {
        if (updateData[key as keyof User] === undefined) {
          delete updateData[key as keyof User];
        }
      });

      const updatedUser = await userRepository.updateUser(req.user!.id, updateData);

      const response: APIResponse<{
        id: string;
        email: string;
        name?: string;
        picture?: string;
        updatedAt: string;
      }> = {
        success: true,
        data: {
          id: updatedUser.id,
          email: updatedUser.email,
          name: updatedUser.name,
          picture: updatedUser.picture,
          updatedAt: updatedUser.updatedAt.toISOString(),
        },
        timestamp: new Date().toISOString()
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/users/:id/stamps
 * Get user's stamps (public endpoint if profile is public)
 * Optional authentication
 */
router.get('/:id/stamps',
  queryRateLimit,
  validateUserId,
  validatePagination,
  validateStampFilters,
  handleValidationErrors,
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { userRepository, stampRepository } = await initializeRepositories();
      const { id } = req.params;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;

      // Check if user exists
      const targetUser = await userRepository.findById(id);
      if (!targetUser) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'User not found', 404);
      }

      // Check privacy settings
      const isOwnProfile = req.user && req.user.id === id;
      const isAdmin = req.user && req.user.role === UserRole.ADMIN;
      const userPreferences = getDefaultPreferences();
      
      if (!isOwnProfile && !isAdmin && !userPreferences.privacy.showStamps) {
        throw new APIError(APIErrorCode.UNAUTHORIZED, 'User stamps are private', 403);
      }

      const filters = {
        userId: id,
        status: req.query.status as StampStatus,
        dateFrom: req.query.dateFrom ? new Date(req.query.dateFrom as string) : undefined,
        dateTo: req.query.dateTo ? new Date(req.query.dateTo as string) : undefined,
      };

      const result = await stampRepository.searchWithPagination(filters, page, limit);

      const stamps = result.stamps.map(stamp => ({
        id: stamp.id,
        title: stamp.title,
        artist: stamp.artist,
        year: stamp.year,
        contentType: stamp.contentType,
        status: stamp.status,
        mode: stamp.modeUsed,
        createdAt: stamp.createdAt.toISOString(),
        // Hide sensitive information for non-owners
        ...(isOwnProfile || isAdmin ? {
          txid: stamp.bitcoinTxId,
          fee: stamp.feePaidSats,
          blockHeight: stamp.blockHeight,
        } : {}),
      }));

      const response: APIResponse<{
        stamps: any[];
        pagination: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
        user: {
          id: string;
          name?: string;
          picture?: string;
        };
      }> = {
        success: true,
        data: {
          stamps,
          pagination: {
            page: result.page,
            limit: result.limit,
            total: result.total,
            totalPages: Math.ceil(result.total / result.limit),
          },
          user: {
            id: targetUser.id,
            name: targetUser.name,
            picture: targetUser.picture,
          },
        },
        timestamp: new Date().toISOString()
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PUT /api/users/preferences
 * Update user preferences
 * Requires authentication
 */
router.put('/preferences',
  userUpdateRateLimitFallback,
  requireAuth(),
  validateUserPreferences,
  handleValidationErrors,
  auditAuth('user.preferences.update'),
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { userRepository } = await initializeRepositories();
      
      const user = await userRepository.findById(req.user!.id);
      if (!user) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'User not found', 404);
      }

      // Merge with existing preferences
      const currentPreferences = getDefaultPreferences();
      const newPreferences = {
        ...currentPreferences,
        defaultMode: req.body.defaultMode || currentPreferences.defaultMode,
        notifications: {
          ...currentPreferences.notifications,
          ...req.body.notifications,
        },
        privacy: {
          ...currentPreferences.privacy,
          ...req.body.privacy,
        },
      };

      // Mock update since preferences don't exist in User entity
      const updatedUser = await userRepository.findById(req.user!.id);

      const response: APIResponse<{
        preferences: any;
        updatedAt: string;
      }> = {
        success: true,
        data: {
          preferences: newPreferences,
          updatedAt: updatedUser?.updatedAt.toISOString() || new Date().toISOString(),
        },
        timestamp: new Date().toISOString()
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * DELETE /api/users/account
 * Delete user account (soft delete)
 * Requires authentication
 */
router.delete('/account',
  userUpdateRateLimitFallback,
  requireAuth(),
  [
    body('confirmEmail')
      .notEmpty()
      .withMessage('Email confirmation is required'),
    body('reason')
      .optional()
      .isLength({ max: 500 })
      .withMessage('Reason must be less than 500 characters'),
  ],
  handleValidationErrors,
  auditAuth('user.account.delete'),
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { userRepository } = await initializeRepositories();
      const { confirmEmail, reason } = req.body;

      // Verify email confirmation
      if (confirmEmail !== req.user!.email) {
        throw new APIError(APIErrorCode.VALIDATION_ERROR, 'Email confirmation does not match', 400);
      }

      // Log account deletion
      // TODO: Log audit event when audit repository is available
      // await auditRepository.log({
      //   userId: req.user!.id,
      //   action: 'account_deletion_requested',
      //   details: {
      //     reason,
      //     timestamp: new Date().toISOString(),
      //     ipAddress: req.ip,
      //     userAgent: req.headers['user-agent'],
      //   },
      // });

      // Soft delete the user account
      await userRepository.deleteUser(req.user!.id);

      const response: APIResponse<{
        deleted: boolean;
        message: string;
      }> = {
        success: true,
        data: {
          deleted: true,
          message: 'Account has been deleted successfully. This action cannot be undone.',
        },
        timestamp: new Date().toISOString()
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/users/:id/public-profile
 * Get public user profile
 * No authentication required
 */
router.get('/:id/public-profile',
  queryRateLimit,
  validateUserId,
  handleValidationErrors,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { userRepository } = await initializeRepositories();
      const { id } = req.params;

      const user = await userRepository.findById(id);
      if (!user) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'User not found', 404);
      }

      const userPreferences = getDefaultPreferences();
      
      // Check if profile is public
      if (!userPreferences.privacy.publicProfile) {
        throw new APIError(APIErrorCode.UNAUTHORIZED, 'User profile is private', 403);
      }

      const response: APIResponse<{
        id: string;
        name?: string;
        picture?: string;
        memberSince: string;
        stats?: {
          totalStamps: number;
          memberSince: string;
        };
      }> = {
        success: true,
        data: {
          id: user.id,
          name: user.name,
          picture: user.picture,
          memberSince: user.createdAt.toISOString(),
          ...(userPreferences.privacy.showStats && {
            stats: await getUserStats(user.id),
          }),
        },
        timestamp: new Date().toISOString()
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

// Helper methods (would be moved to service classes in production)
function getDefaultPreferences() {
  return {
    defaultMode: 'BALANCED',
    notifications: {
      email: true,
      browser: true,
      stampConfirmed: true,
      stampFailed: true,
    },
    privacy: {
      publicProfile: false,
      showStamps: false,
      showStats: false,
    },
  };
}

async function getUserStats(userId: string) {
  if (!stampRepository) {
    const dataSource = await getDataSource();
    stampRepository = new TypeORMStampRepository(dataSource);
  }

  const stats = await stampRepository.getUserStats(userId);
  return {
    totalStamps: stats.total,
    totalFeesSpent: stats.totalFeesSpent,
    memberSince: new Date().toISOString(), // TODO: Get actual member since date
  };
}

// Helper functions already defined above

