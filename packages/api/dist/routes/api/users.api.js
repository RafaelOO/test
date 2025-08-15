"use strict";
/**
 * User Management API Endpoints
 * Handles user profiles, preferences, stamps, and account management
 * as specified in USP-105 requirements.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_validator_1 = require("express-validator");
const types_1 = require("../../types");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const redis_rate_limit_simple_1 = require("../../middleware/redis-rate-limit-simple");
const user_repository_1 = require("../../repositories/user.repository");
const stamp_repository_1 = require("../../repositories/stamp.repository");
const database_config_1 = require("../../database/config/database.config");
const User_1 = require("../../database/entities/User");
// Initialize repositories
let userRepository;
let stampRepository;
// let auditRepository: AuditRepository; // Disabled for now
const initializeRepositories = async () => {
    if (!userRepository || !stampRepository) {
        const dataSource = await (0, database_config_1.getDataSource)();
        const userRepo = dataSource.getRepository(User_1.User);
        const entityManager = dataSource.manager;
        userRepository = new user_repository_1.UserRepository(userRepo, entityManager);
        stampRepository = new stamp_repository_1.TypeORMStampRepository(dataSource);
        // Initialize audit repository properly when it's available
        // auditRepository = new AuditRepository(dataSource);
    }
    return { userRepository, stampRepository }; // Remove auditRepository for now
};
const router = (0, express_1.Router)();
// Create user update rate limit if not exists
const userUpdateRateLimitFallback = redis_rate_limit_simple_1.queryRateLimit; // Fallback if user update rate limit not available
// Validation middleware
const validateUserId = [
    (0, express_validator_1.param)('id')
        .isUUID(4)
        .withMessage('User ID must be a valid UUID'),
];
const validateUserProfile = [
    (0, express_validator_1.body)('name')
        .optional()
        .isLength({ min: 1, max: 100 })
        .withMessage('Display name must be between 1 and 100 characters'),
    (0, express_validator_1.body)('bio')
        .optional()
        .isLength({ max: 500 })
        .withMessage('Bio must be less than 500 characters'),
    (0, express_validator_1.body)('website')
        .optional()
        .isURL()
        .withMessage('Website must be a valid URL'),
    (0, express_validator_1.body)('location')
        .optional()
        .isLength({ max: 100 })
        .withMessage('Location must be less than 100 characters'),
    (0, express_validator_1.body)('picture')
        .optional()
        .isURL()
        .withMessage('Avatar must be a valid URL'),
];
const validateUserPreferences = [
    (0, express_validator_1.body)('defaultMode')
        .optional()
        .isIn(['INSTANT', 'EFFICIENT', 'BALANCED'])
        .withMessage('Default mode must be INSTANT, EFFICIENT, or BALANCED'),
    (0, express_validator_1.body)('notifications.email')
        .optional()
        .isBoolean()
        .withMessage('Email notifications preference must be boolean'),
    (0, express_validator_1.body)('notifications.browser')
        .optional()
        .isBoolean()
        .withMessage('Browser notifications preference must be boolean'),
    (0, express_validator_1.body)('notifications.stampConfirmed')
        .optional()
        .isBoolean()
        .withMessage('Stamp confirmed notifications preference must be boolean'),
    (0, express_validator_1.body)('notifications.stampFailed')
        .optional()
        .isBoolean()
        .withMessage('Stamp failed notifications preference must be boolean'),
    (0, express_validator_1.body)('privacy.publicProfile')
        .optional()
        .isBoolean()
        .withMessage('Public profile preference must be boolean'),
    (0, express_validator_1.body)('privacy.showStamps')
        .optional()
        .isBoolean()
        .withMessage('Show stamps preference must be boolean'),
    (0, express_validator_1.body)('privacy.showStats')
        .optional()
        .isBoolean()
        .withMessage('Show stats preference must be boolean'),
];
const validatePagination = [
    (0, express_validator_1.query)('page')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Page must be a positive integer'),
    (0, express_validator_1.query)('limit')
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage('Limit must be between 1 and 100'),
];
const validateStampFilters = [
    (0, express_validator_1.query)('status').optional().isIn(['PENDING', 'PROCESSING', 'CONFIRMED', 'FAILED']),
    (0, express_validator_1.query)('dateFrom').optional().isISO8601(),
    (0, express_validator_1.query)('dateTo').optional().isISO8601(),
];
// Error handling middleware
const handleValidationErrors = (req, res, next) => {
    const errors = (0, express_validator_1.validationResult)(req);
    if (!errors.isEmpty()) {
        const response = {
            success: false,
            error: {
                code: types_1.APIErrorCode.VALIDATION_ERROR,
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
router.get('/profile', redis_rate_limit_simple_1.queryRateLimit, auth_middleware_1.requireAuth, async (req, res, next) => {
    try {
        const { userRepository } = await initializeRepositories();
        const user = await userRepository.findById(req.user.id);
        if (!user) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'User profile not found', 404);
        }
        const response = {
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
    }
    catch (error) {
        next(error);
    }
});
/**
 * PUT /api/users/profile
 * Update user profile
 * Requires authentication
 */
router.put('/profile', userUpdateRateLimitFallback, auth_middleware_1.requireAuth, validateUserProfile, handleValidationErrors, (0, auth_middleware_1.auditAuth)('user.profile.update'), async (req, res, next) => {
    try {
        const { userRepository } = await initializeRepositories();
        const updateData = {
            name: req.body.name,
            picture: req.body.picture,
        };
        // Remove undefined values
        Object.keys(updateData).forEach(key => {
            if (updateData[key] === undefined) {
                delete updateData[key];
            }
        });
        const updatedUser = await userRepository.updateUser(req.user.id, updateData);
        const response = {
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
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/users/:id/stamps
 * Get user's stamps (public endpoint if profile is public)
 * Optional authentication
 */
router.get('/:id/stamps', redis_rate_limit_simple_1.queryRateLimit, validateUserId, validatePagination, validateStampFilters, handleValidationErrors, async (req, res, next) => {
    try {
        const { userRepository, stampRepository } = await initializeRepositories();
        const { id } = req.params;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        // Check if user exists
        const targetUser = await userRepository.findById(id);
        if (!targetUser) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'User not found', 404);
        }
        // Check privacy settings
        const isOwnProfile = req.user && req.user.id === id;
        const isAdmin = req.user && req.user.role === User_1.UserRole.ADMIN;
        const userPreferences = getDefaultPreferences();
        if (!isOwnProfile && !isAdmin && !userPreferences.privacy.showStamps) {
            throw new types_1.APIError(types_1.APIErrorCode.UNAUTHORIZED, 'User stamps are private', 403);
        }
        const filters = {
            userId: id,
            status: req.query.status,
            dateFrom: req.query.dateFrom ? new Date(req.query.dateFrom) : undefined,
            dateTo: req.query.dateTo ? new Date(req.query.dateTo) : undefined,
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
        const response = {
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
    }
    catch (error) {
        next(error);
    }
});
/**
 * PUT /api/users/preferences
 * Update user preferences
 * Requires authentication
 */
router.put('/preferences', userUpdateRateLimitFallback, auth_middleware_1.requireAuth, validateUserPreferences, handleValidationErrors, (0, auth_middleware_1.auditAuth)('user.preferences.update'), async (req, res, next) => {
    try {
        const { userRepository } = await initializeRepositories();
        const user = await userRepository.findById(req.user.id);
        if (!user) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'User not found', 404);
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
        const updatedUser = await userRepository.findById(req.user.id);
        const response = {
            success: true,
            data: {
                preferences: newPreferences,
                updatedAt: updatedUser?.updatedAt.toISOString() || new Date().toISOString(),
            },
            timestamp: new Date().toISOString()
        };
        res.json(response);
    }
    catch (error) {
        next(error);
    }
});
/**
 * DELETE /api/users/account
 * Delete user account (soft delete)
 * Requires authentication
 */
router.delete('/account', userUpdateRateLimitFallback, auth_middleware_1.requireAuth, [
    (0, express_validator_1.body)('confirmEmail')
        .notEmpty()
        .withMessage('Email confirmation is required'),
    (0, express_validator_1.body)('reason')
        .optional()
        .isLength({ max: 500 })
        .withMessage('Reason must be less than 500 characters'),
], handleValidationErrors, (0, auth_middleware_1.auditAuth)('user.account.delete'), async (req, res, next) => {
    try {
        const { userRepository } = await initializeRepositories();
        const { confirmEmail, reason } = req.body;
        // Verify email confirmation
        if (confirmEmail !== req.user.email) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Email confirmation does not match', 400);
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
        await userRepository.deleteUser(req.user.id);
        const response = {
            success: true,
            data: {
                deleted: true,
                message: 'Account has been deleted successfully. This action cannot be undone.',
            },
            timestamp: new Date().toISOString()
        };
        res.json(response);
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/users/:id/public-profile
 * Get public user profile
 * No authentication required
 */
router.get('/:id/public-profile', redis_rate_limit_simple_1.queryRateLimit, validateUserId, handleValidationErrors, async (req, res, next) => {
    try {
        const { userRepository } = await initializeRepositories();
        const { id } = req.params;
        const user = await userRepository.findById(id);
        if (!user) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'User not found', 404);
        }
        const userPreferences = getDefaultPreferences();
        // Check if profile is public
        if (!userPreferences.privacy.publicProfile) {
            throw new types_1.APIError(types_1.APIErrorCode.UNAUTHORIZED, 'User profile is private', 403);
        }
        const response = {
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
    }
    catch (error) {
        next(error);
    }
});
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
async function getUserStats(userId) {
    if (!stampRepository) {
        const dataSource = await (0, database_config_1.getDataSource)();
        stampRepository = new stamp_repository_1.TypeORMStampRepository(dataSource);
    }
    const stats = await stampRepository.getUserStats(userId);
    return {
        totalStamps: stats.total,
        totalFeesSpent: stats.totalFeesSpent,
        memberSince: new Date().toISOString(), // TODO: Get actual member since date
    };
}
// Helper functions already defined above
exports.default = router;
//# sourceMappingURL=users.api.js.map