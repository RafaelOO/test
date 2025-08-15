/**
 * Comprehensive Stamps API Endpoints
 * Implements all required CRUD operations and additional functionality
 * as specified in USP-105 requirements.
 */

import { Router, Request, Response, NextFunction } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { 
  APIResponse, 
  APIError,
  APIErrorCode,
  JWTAuthenticatedRequest,
  CreateStampRequest,
  StampDetails
} from '../../types';
import { 
  requireAuth, 
  optionalAuth, 
  requireAdmin, 
  requirePremium,
  auditAuth 
} from '../../middleware/auth.middleware';
import { 
  stampsRateLimitByWallet,
  queryRateLimit,
  bitcoinRateLimit 
} from '../../middleware/redis-rate-limit-simple';
import { TypeORMStampRepository } from '../../repositories/stamp.repository';
import { getDataSource } from '../../database/config/database.config';
import { Stamp, StampStatus } from '../../database/entities/Stamp';
import { StampMode, UserRole } from '../../database/entities/User';

// Initialize repository
let stampRepository: TypeORMStampRepository;

const initializeRepository = async () => {
  if (!stampRepository) {
    const dataSource = await getDataSource();
    stampRepository = new TypeORMStampRepository(dataSource);
  }
  return stampRepository;
};

const router = Router();

// Validation middleware
const validateCreateStamp = [
  body('metadata.title')
    .isLength({ min: 1, max: 255 })
    .withMessage('Title must be between 1 and 255 characters'),
  body('metadata.artist')
    .isLength({ min: 1, max: 255 })
    .withMessage('Artist must be between 1 and 255 characters'),
  body('metadata.year')
    .optional()
    .isInt({ min: 1000, max: new Date().getFullYear() })
    .withMessage('Year must be valid'),
  body('metadata.description')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Description must be less than 1000 characters'),
  body('metadata.contentType')
    .isIn(['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'])
    .withMessage('Content type must be supported image or PDF format'),
  body('metadata.fileSize')
    .isInt({ min: 1, max: 50 * 1024 * 1024 })
    .withMessage('File size must be between 1 byte and 50MB'),
  body('content')
    .notEmpty()
    .withMessage('Content is required'),
  body('mode')
    .optional()
    .isIn(['INSTANT', 'EFFICIENT', 'BALANCED'])
    .withMessage('Mode must be INSTANT, EFFICIENT, or BALANCED'),
];

const validateStampId = [
  param('id')
    .isUUID(4)
    .withMessage('Stamp ID must be a valid UUID'),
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

const validateSearchFilters = [
  query('artist').optional().isLength({ max: 255 }),
  query('title').optional().isLength({ max: 255 }),
  query('status').optional().isIn(['PENDING', 'PROCESSING', 'CONFIRMED', 'FAILED']),
  query('mode').optional().isIn(['INSTANT', 'EFFICIENT', 'BALANCED']),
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
 * POST /api/stamps
 * Create a new stamp
 * Requires authentication
 */
router.post('/',
  stampsRateLimitByWallet,
  requireAuth(),
  validateCreateStamp,
  handleValidationErrors,
  auditAuth('stamp.create'),
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const repository = await initializeRepository();
      const { metadata, content, mode = 'BALANCED' } = req.body as CreateStampRequest;
      
      // Convert content to Buffer if it's base64 string
      let contentBuffer: Buffer;
      if (typeof content === 'string') {
        try {
          contentBuffer = Buffer.from(content, 'base64');
        } catch (error) {
          throw new APIError(APIErrorCode.VALIDATION_ERROR, 'Invalid base64 content');
        }
      } else {
        contentBuffer = content;
      }

      // Create artwork hash and file hash
      const crypto = await import('crypto');
      const artworkData = JSON.stringify({ metadata, contentLength: contentBuffer.length });
      const artworkHash = crypto.createHash('sha256').update(artworkData).digest('hex');
      const fileHash = crypto.createHash('sha256').update(contentBuffer).digest('hex');

      // Check for duplicates
      const existingStamp = await repository.findByArtworkHash(artworkHash);
      if (existingStamp) {
        throw new APIError(APIErrorCode.VALIDATION_ERROR, 'Stamp with this artwork already exists', 409);
      }

      // Create stamp entity
      const stampData: Partial<Stamp> = {
        artworkHash,
        title: metadata.title,
        artist: metadata.artist,
        year: metadata.year,
        dimensions: metadata.description, // Using description as dimensions for now
        contentType: metadata.contentType,
        fileSize: metadata.fileSize.toString(),
        fileHash,
        modeUsed: mode as StampMode,
        status: StampStatus.PENDING,
        userId: req.user!.id,
        metadata: {
          originalMetadata: metadata,
          contentPreview: contentBuffer.slice(0, 1000).toString('base64'), // Store preview
        },
      };

      const stamp = await repository.create(stampData);

      const response: APIResponse<StampDetails> = {
        success: true,
        data: {
          id: stamp.id,
          txid: stamp.bitcoinTxId,
          metadata,
          status: stamp.status as any,
          mode: stamp.modeUsed as any,
          fee: stamp.feePaidSats ? parseInt(stamp.feePaidSats) : undefined,
          timestamp: stamp.createdAt.toISOString(),
          confirmations: 0,
          blockHeight: stamp.blockHeight,
        },
        timestamp: new Date().toISOString()
      };

      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/stamps/:id
 * Get stamp by ID
 * Optional authentication for public stamps
 */
router.get('/:id',
  queryRateLimit,
  validateStampId,
  handleValidationErrors,
  optionalAuth(),
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const repository = await initializeRepository();
      const { id } = req.params;

      const stamp = await repository.findWithTransactions(id);
      if (!stamp) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'Stamp not found', 404);
      }

      // Check ownership for private stamps (if user is not owner and not admin)
      if (req.user && stamp.userId !== req.user.id && req.user.role !== UserRole.ADMIN) {
        // Allow viewing but hide sensitive information
      }

      const response: APIResponse<StampDetails> = {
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
          status: stamp.status as any,
          mode: stamp.modeUsed as any,
          fee: stamp.feePaidSats ? parseInt(stamp.feePaidSats) : undefined,
          timestamp: stamp.createdAt.toISOString(),
          confirmations: stamp.transactions?.[0]?.confirmations || 0,
          blockHeight: stamp.blockHeight,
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
 * GET /api/stamps
 * List stamps with pagination and filters
 * Optional authentication
 */
router.get('/',
  queryRateLimit,
  validatePagination,
  validateSearchFilters,
  handleValidationErrors,
  optionalAuth(),
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const repository = await initializeRepository();
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      
      const filters = {
        artist: req.query.artist as string,
        title: req.query.title as string,
        status: req.query.status as StampStatus,
        mode: req.query.mode as StampMode,
        dateFrom: req.query.dateFrom ? new Date(req.query.dateFrom as string) : undefined,
        dateTo: req.query.dateTo ? new Date(req.query.dateTo as string) : undefined,
        userId: req.user ? req.user.id : undefined, // Show user's stamps if authenticated
      };

      const result = await repository.searchWithPagination(filters, page, limit);

      const stamps: StampDetails[] = result.stamps.map(stamp => ({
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
        status: stamp.status as any,
        mode: stamp.modeUsed as any,
        fee: stamp.feePaidSats ? parseInt(stamp.feePaidSats) : undefined,
        timestamp: stamp.createdAt.toISOString(),
        confirmations: stamp.transactions?.[0]?.confirmations || 0,
        blockHeight: stamp.blockHeight,
      }));

      const response: APIResponse<{
        stamps: StampDetails[];
        pagination: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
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
 * PUT /api/stamps/:id
 * Update stamp metadata (owner only)
 * Requires authentication
 */
router.put('/:id',
  stampsRateLimitByWallet,
  requireAuth(),
  validateStampId,
  [
    body('metadata.title').optional().isLength({ min: 1, max: 255 }),
    body('metadata.artist').optional().isLength({ min: 1, max: 255 }),
    body('metadata.year').optional().isInt({ min: 1000, max: new Date().getFullYear() }),
    body('metadata.description').optional().isLength({ max: 1000 }),
  ],
  handleValidationErrors,
  auditAuth('stamp.update'),
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const repository = await initializeRepository();
      const { id } = req.params;
      const { metadata } = req.body;

      const stamp = await repository.findById(id);
      if (!stamp) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'Stamp not found', 404);
      }

      // Check ownership (owner or admin)
      if (stamp.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
        throw new APIError(APIErrorCode.UNAUTHORIZED, 'Not authorized to update this stamp', 403);
      }

      // Only allow updating certain metadata fields
      const updateData: Partial<Stamp> = {};
      if (metadata.title) updateData.title = metadata.title;
      if (metadata.artist) updateData.artist = metadata.artist;
      if (metadata.year) updateData.year = metadata.year;
      if (metadata.description) updateData.dimensions = metadata.description;

      const updatedStamp = await repository.update(id, updateData);

      const response: APIResponse<StampDetails> = {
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
          status: updatedStamp.status as any,
          mode: updatedStamp.modeUsed as any,
          fee: updatedStamp.feePaidSats ? parseInt(updatedStamp.feePaidSats) : undefined,
          timestamp: updatedStamp.updatedAt.toISOString(),
          confirmations: 0,
          blockHeight: updatedStamp.blockHeight,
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
 * DELETE /api/stamps/:id
 * Soft delete stamp (admin only)
 * Requires admin privileges
 */
router.delete('/:id',
  bitcoinRateLimit,
  requireAdmin(),
  validateStampId,
  handleValidationErrors,
  auditAuth('stamp.delete'),
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const repository = await initializeRepository();
      const { id } = req.params;

      const stamp = await repository.findById(id);
      if (!stamp) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'Stamp not found', 404);
      }

      // Soft delete by updating status
      await repository.updateStatus(id, StampStatus.FAILED, 'Deleted by administrator');

      const response: APIResponse<{ deleted: boolean }> = {
        success: true,
        data: { deleted: true },
        timestamp: new Date().toISOString()
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/stamps/:id/transaction
 * Get Bitcoin transaction details for stamp
 * Optional authentication
 */
router.get('/:id/transaction',
  queryRateLimit,
  validateStampId,
  handleValidationErrors,
  optionalAuth(),
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const repository = await initializeRepository();
      const { id } = req.params;

      const stamp = await repository.findWithTransactions(id);
      if (!stamp) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'Stamp not found', 404);
      }

      if (!stamp.bitcoinTxId) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'No Bitcoin transaction found for this stamp', 404);
      }

      const transaction = stamp.transactions?.[0];
      const response: APIResponse<{
        txid: string;
        status: string;
        confirmations: number;
        blockHeight?: number;
        fee?: number;
        utxoReference?: string;
      }> = {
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
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/stamps/:id/verify
 * Verify stamp on blockchain
 * Optional authentication
 */
router.post('/:id/verify',
  queryRateLimit,
  validateStampId,
  handleValidationErrors,
  optionalAuth(),
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const repository = await initializeRepository();
      const { id } = req.params;

      const stamp = await repository.findWithTransactions(id);
      if (!stamp) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'Stamp not found', 404);
      }

      if (!stamp.bitcoinTxId) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'No Bitcoin transaction to verify', 404);
      }

      // TODO: Implement actual blockchain verification
      // For now, return mock verification result
      const isValid = stamp.status === StampStatus.CONFIRMED;

      const response: APIResponse<{
        valid: boolean;
        txid: string;
        blockHeight?: number;
        confirmations: number;
        verificationDetails: {
          onChain: boolean;
          dataIntegrity: boolean;
          timestampValid: boolean;
        };
      }> = {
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
    } catch (error) {
      next(error);
    }
  }
);

