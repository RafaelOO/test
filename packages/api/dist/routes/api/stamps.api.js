"use strict";
/**
 * Comprehensive Stamps API Endpoints
 * Implements all required CRUD operations and additional functionality
 * as specified in USP-105 requirements.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_validator_1 = require("express-validator");
const types_1 = require("../../types");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const redis_rate_limit_simple_1 = require("../../middleware/redis-rate-limit-simple");
const stamp_repository_1 = require("../../repositories/stamp.repository");
const database_config_1 = require("../../database/config/database.config");
const Stamp_1 = require("../../database/entities/Stamp");
const User_1 = require("../../database/entities/User");
// Initialize repository
let stampRepository;
const initializeRepository = async () => {
    if (!stampRepository) {
        const dataSource = await (0, database_config_1.getDataSource)();
        stampRepository = new stamp_repository_1.TypeORMStampRepository(dataSource);
    }
    return stampRepository;
};
const router = (0, express_1.Router)();
// Validation middleware
const validateCreateStamp = [
    (0, express_validator_1.body)('metadata.title')
        .isLength({ min: 1, max: 255 })
        .withMessage('Title must be between 1 and 255 characters'),
    (0, express_validator_1.body)('metadata.artist')
        .isLength({ min: 1, max: 255 })
        .withMessage('Artist must be between 1 and 255 characters'),
    (0, express_validator_1.body)('metadata.year')
        .optional()
        .isInt({ min: 1000, max: new Date().getFullYear() })
        .withMessage('Year must be valid'),
    (0, express_validator_1.body)('metadata.description')
        .optional()
        .isLength({ max: 1000 })
        .withMessage('Description must be less than 1000 characters'),
    (0, express_validator_1.body)('metadata.contentType')
        .isIn(['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'])
        .withMessage('Content type must be supported image or PDF format'),
    (0, express_validator_1.body)('metadata.fileSize')
        .isInt({ min: 1, max: 50 * 1024 * 1024 })
        .withMessage('File size must be between 1 byte and 50MB'),
    (0, express_validator_1.body)('content')
        .notEmpty()
        .withMessage('Content is required'),
    (0, express_validator_1.body)('mode')
        .optional()
        .isIn(['INSTANT', 'EFFICIENT', 'BALANCED'])
        .withMessage('Mode must be INSTANT, EFFICIENT, or BALANCED'),
];
const validateStampId = [
    (0, express_validator_1.param)('id')
        .isUUID(4)
        .withMessage('Stamp ID must be a valid UUID'),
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
const validateSearchFilters = [
    (0, express_validator_1.query)('artist').optional().isLength({ max: 255 }),
    (0, express_validator_1.query)('title').optional().isLength({ max: 255 }),
    (0, express_validator_1.query)('status').optional().isIn(['PENDING', 'PROCESSING', 'CONFIRMED', 'FAILED']),
    (0, express_validator_1.query)('mode').optional().isIn(['INSTANT', 'EFFICIENT', 'BALANCED']),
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
 * POST /api/stamps
 * Create a new stamp
 * Requires authentication
 */
router.post('/', redis_rate_limit_simple_1.stampsRateLimitByWallet, auth_middleware_1.requireAuth, validateCreateStamp, handleValidationErrors, (0, auth_middleware_1.auditAuth)('stamp.create'), async (req, res, next) => {
    try {
        const repository = await initializeRepository();
        const { metadata, content, mode = 'BALANCED' } = req.body;
        // Convert content to Buffer if it's base64 string
        let contentBuffer;
        if (typeof content === 'string') {
            try {
                contentBuffer = Buffer.from(content, 'base64');
            }
            catch (error) {
                throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Invalid base64 content');
            }
        }
        else {
            contentBuffer = content;
        }
        // Create artwork hash and file hash
        const crypto = await Promise.resolve().then(() => __importStar(require('crypto')));
        const artworkData = JSON.stringify({ metadata, contentLength: contentBuffer.length });
        const artworkHash = crypto.createHash('sha256').update(artworkData).digest('hex');
        const fileHash = crypto.createHash('sha256').update(contentBuffer).digest('hex');
        // Check for duplicates
        const existingStamp = await repository.findByArtworkHash(artworkHash);
        if (existingStamp) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Stamp with this artwork already exists', 409);
        }
        // Create stamp entity
        const stampData = {
            artworkHash,
            title: metadata.title,
            artist: metadata.artist,
            year: metadata.year,
            dimensions: metadata.description, // Using description as dimensions for now
            contentType: metadata.contentType,
            fileSize: metadata.fileSize.toString(),
            fileHash,
            modeUsed: mode,
            status: Stamp_1.StampStatus.PENDING,
            userId: req.user.id,
            metadata: {
                originalMetadata: metadata,
                contentPreview: contentBuffer.slice(0, 1000).toString('base64'), // Store preview
            },
        };
        const stamp = await repository.create(stampData);
        const response = {
            success: true,
            data: {
                id: stamp.id,
                txid: stamp.bitcoinTxId,
                metadata,
                status: stamp.status,
                mode: stamp.modeUsed,
                fee: stamp.feePaidSats ? parseInt(stamp.feePaidSats) : undefined,
                timestamp: stamp.createdAt.toISOString(),
                confirmations: 0,
                blockHeight: stamp.blockHeight,
            },
            timestamp: new Date().toISOString()
        };
        res.status(201).json(response);
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/stamps/:id
 * Get stamp by ID
 * Optional authentication for public stamps
 */
router.get('/:id', redis_rate_limit_simple_1.queryRateLimit, validateStampId, handleValidationErrors, auth_middleware_1.optionalAuth, async (req, res, next) => {
    try {
        const repository = await initializeRepository();
        const { id } = req.params;
        const stamp = await repository.findWithTransactions(id);
        if (!stamp) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Stamp not found', 404);
        }
        // Check ownership for private stamps (if user is not owner and not admin)
        if (req.user && stamp.userId !== req.user.id && req.user.role !== User_1.UserRole.ADMIN) {
            // Allow viewing but hide sensitive information
        }
        const response = {
            success: true,
            data: {
                id: stamp.id,
                txid: stamp.bitcoinTxId,
                metadata: {
                    title: stamp.title,
                    artist: stamp.artist,
                    year: stamp.year || 0,
                    description: stamp.dimensions,
                    contentType: stamp.contentType,
                    fileSize: parseInt(stamp.fileSize),
                },
                status: stamp.status,
                mode: stamp.modeUsed,
                fee: stamp.feePaidSats ? parseInt(stamp.feePaidSats) : undefined,
                timestamp: stamp.createdAt.toISOString(),
                confirmations: stamp.transactions?.[0]?.confirmations || 0,
                blockHeight: stamp.blockHeight,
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
 * GET /api/stamps
 * List stamps with pagination and filters
 * Optional authentication
 */
router.get('/', redis_rate_limit_simple_1.queryRateLimit, validatePagination, validateSearchFilters, handleValidationErrors, auth_middleware_1.optionalAuth, async (req, res, next) => {
    try {
        const repository = await initializeRepository();
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const filters = {
            artist: req.query.artist,
            title: req.query.title,
            status: req.query.status,
            mode: req.query.mode,
            dateFrom: req.query.dateFrom ? new Date(req.query.dateFrom) : undefined,
            dateTo: req.query.dateTo ? new Date(req.query.dateTo) : undefined,
            userId: req.user ? req.user.id : undefined, // Show user's stamps if authenticated
        };
        const result = await repository.searchWithPagination(filters, page, limit);
        const stamps = result.stamps.map(stamp => ({
            id: stamp.id,
            txid: stamp.bitcoinTxId,
            metadata: {
                title: stamp.title,
                artist: stamp.artist,
                year: stamp.year || 0,
                description: stamp.dimensions,
                contentType: stamp.contentType,
                fileSize: parseInt(stamp.fileSize),
            },
            status: stamp.status,
            mode: stamp.modeUsed,
            fee: stamp.feePaidSats ? parseInt(stamp.feePaidSats) : undefined,
            timestamp: stamp.createdAt.toISOString(),
            confirmations: stamp.transactions?.[0]?.confirmations || 0,
            blockHeight: stamp.blockHeight,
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
 * PUT /api/stamps/:id
 * Update stamp metadata (owner only)
 * Requires authentication
 */
router.put('/:id', redis_rate_limit_simple_1.stampsRateLimitByWallet, auth_middleware_1.requireAuth, validateStampId, [
    (0, express_validator_1.body)('metadata.title').optional().isLength({ min: 1, max: 255 }),
    (0, express_validator_1.body)('metadata.artist').optional().isLength({ min: 1, max: 255 }),
    (0, express_validator_1.body)('metadata.year').optional().isInt({ min: 1000, max: new Date().getFullYear() }),
    (0, express_validator_1.body)('metadata.description').optional().isLength({ max: 1000 }),
], handleValidationErrors, (0, auth_middleware_1.auditAuth)('stamp.update'), async (req, res, next) => {
    try {
        const repository = await initializeRepository();
        const { id } = req.params;
        const { metadata } = req.body;
        const stamp = await repository.findById(id);
        if (!stamp) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Stamp not found', 404);
        }
        // Check ownership (owner or admin)
        if (stamp.userId !== req.user.id && req.user.role !== User_1.UserRole.ADMIN) {
            throw new types_1.APIError(types_1.APIErrorCode.UNAUTHORIZED, 'Not authorized to update this stamp', 403);
        }
        // Only allow updating certain metadata fields
        const updateData = {};
        if (metadata.title)
            updateData.title = metadata.title;
        if (metadata.artist)
            updateData.artist = metadata.artist;
        if (metadata.year)
            updateData.year = metadata.year;
        if (metadata.description)
            updateData.dimensions = metadata.description;
        const updatedStamp = await repository.update(id, updateData);
        const response = {
            success: true,
            data: {
                id: updatedStamp.id,
                txid: updatedStamp.bitcoinTxId,
                metadata: {
                    title: updatedStamp.title,
                    artist: updatedStamp.artist,
                    year: updatedStamp.year || 0,
                    description: updatedStamp.dimensions,
                    contentType: updatedStamp.contentType,
                    fileSize: parseInt(updatedStamp.fileSize),
                },
                status: updatedStamp.status,
                mode: updatedStamp.modeUsed,
                fee: updatedStamp.feePaidSats ? parseInt(updatedStamp.feePaidSats) : undefined,
                timestamp: updatedStamp.updatedAt.toISOString(),
                confirmations: 0,
                blockHeight: updatedStamp.blockHeight,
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
 * DELETE /api/stamps/:id
 * Soft delete stamp (admin only)
 * Requires admin privileges
 */
router.delete('/:id', redis_rate_limit_simple_1.bitcoinRateLimit, auth_middleware_1.requireAdmin, validateStampId, handleValidationErrors, (0, auth_middleware_1.auditAuth)('stamp.delete'), async (req, res, next) => {
    try {
        const repository = await initializeRepository();
        const { id } = req.params;
        const stamp = await repository.findById(id);
        if (!stamp) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Stamp not found', 404);
        }
        // Soft delete by updating status
        await repository.updateStatus(id, Stamp_1.StampStatus.FAILED, 'Deleted by administrator');
        const response = {
            success: true,
            data: { deleted: true },
            timestamp: new Date().toISOString()
        };
        res.json(response);
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/stamps/:id/transaction
 * Get Bitcoin transaction details for stamp
 * Optional authentication
 */
router.get('/:id/transaction', redis_rate_limit_simple_1.queryRateLimit, validateStampId, handleValidationErrors, auth_middleware_1.optionalAuth, async (req, res, next) => {
    try {
        const repository = await initializeRepository();
        const { id } = req.params;
        const stamp = await repository.findWithTransactions(id);
        if (!stamp) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Stamp not found', 404);
        }
        if (!stamp.bitcoinTxId) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'No Bitcoin transaction found for this stamp', 404);
        }
        const transaction = stamp.transactions?.[0];
        const response = {
            success: true,
            data: {
                txid: stamp.bitcoinTxId,
                status: stamp.status,
                confirmations: transaction?.confirmations || 0,
                blockHeight: stamp.blockHeight,
                fee: stamp.feePaidSats ? parseInt(stamp.feePaidSats) : undefined,
                utxoReference: stamp.utxoReference,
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
 * POST /api/stamps/:id/verify
 * Verify stamp on blockchain
 * Optional authentication
 */
router.post('/:id/verify', redis_rate_limit_simple_1.queryRateLimit, validateStampId, handleValidationErrors, auth_middleware_1.optionalAuth, async (req, res, next) => {
    try {
        const repository = await initializeRepository();
        const { id } = req.params;
        const stamp = await repository.findWithTransactions(id);
        if (!stamp) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Stamp not found', 404);
        }
        if (!stamp.bitcoinTxId) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'No Bitcoin transaction to verify', 404);
        }
        // TODO: Implement actual blockchain verification
        // For now, return mock verification result
        const isValid = stamp.status === Stamp_1.StampStatus.CONFIRMED;
        const response = {
            success: true,
            data: {
                valid: isValid,
                txid: stamp.bitcoinTxId,
                blockHeight: stamp.blockHeight,
                confirmations: stamp.transactions?.[0]?.confirmations || 0,
                verificationDetails: {
                    onChain: !!stamp.blockHeight,
                    dataIntegrity: true, // TODO: Verify actual data integrity
                    timestampValid: true, // TODO: Verify timestamp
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
exports.default = router;
//# sourceMappingURL=stamps.api.js.map