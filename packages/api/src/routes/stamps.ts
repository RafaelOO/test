import { Router, Request, Response, NextFunction } from 'express';
import { 
  APIResponse, 
  CreateStampRequest, 
  BatchStampRequest,
  StampDetails,
  APIError,
  APIErrorCode,
  AuthenticatedRequest
} from '../types';
import { 
  validateCreateStamp, 
  validateBatchStamps, 
  validateTransactionId
} from '../middleware/validation';
import { 
  stampsRateLimitByWallet,
  queryRateLimit,
  bitcoinRateLimit 
} from '../middleware/redis-rate-limit-simple';
import { 
  requireAuth, 
  optionalAuth, 
  auditAuth 
} from '../middleware/auth.middleware';
import { bitcoinService } from '../services/bitcoin';

const router = Router();

// Use Redis-based rate limiting with wallet-specific limits

/**
 * POST /api/stamps/create
 * Create a single stamp
 */
router.post('/create', 
  stampsRateLimitByWallet,
  requireAuth,
  validateCreateStamp,
  auditAuth('stamp.create'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { metadata, content, mode = 'BALANCED', walletAddress } = req.body as CreateStampRequest;
      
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

      const stampDetails = await bitcoinService.createStamp(
        metadata,
        contentBuffer,
        mode,
        walletAddress
      );

      const response: APIResponse<StampDetails> = {
        success: true,
        data: stampDetails,
        timestamp: new Date().toISOString()
      };

      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/stamps/batch
 * Create multiple stamps in a batch
 */
router.post('/batch',
  bitcoinRateLimit, // Bitcoin operations are more restrictive
  requireAuth,
  validateBatchStamps,
  auditAuth('stamp.batch'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { stamps, walletAddress } = req.body as BatchStampRequest;

      const stampResults = await bitcoinService.createBatchStamps(
        stamps,
        walletAddress
      );

      const response: APIResponse<StampDetails[]> = {
        success: true,
        data: stampResults,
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
 * Get stamp details by stamp ID
 */
router.get('/:id',
  queryRateLimit, // Query operations are less restrictive
  optionalAuth, // Public endpoint but benefits from auth context
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      
      if (!id) {
        throw new APIError(APIErrorCode.VALIDATION_ERROR, 'Stamp ID is required');
      }

      const stampDetails = await bitcoinService.getStampDetails(id);
      
      if (!stampDetails) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'Stamp not found', 404);
      }

      const response: APIResponse<StampDetails> = {
        success: true,
        data: stampDetails,
        timestamp: new Date().toISOString()
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/stamps/transaction/:txid
 * Get stamp details by transaction ID
 */
router.get('/transaction/:txid',
  queryRateLimit,
  optionalAuth, // Public endpoint but benefits from auth context
  validateTransactionId,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { txid } = req.params;

      const stampDetails = await bitcoinService.getStampByTxid(txid);
      
      if (!stampDetails) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'Stamp not found for transaction', 404);
      }

      const response: APIResponse<StampDetails> = {
        success: true,
        data: stampDetails,
        timestamp: new Date().toISOString()
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/stamps/user/:address
 * Get all stamps for a user's wallet address
 */
router.get('/user/:address',
  queryRateLimit,
  requireAuth, // User data requires authentication
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { address } = req.params;
      const { limit = '50', offset = '0' } = req.query;
      
      if (!address) {
        throw new APIError(APIErrorCode.VALIDATION_ERROR, 'Wallet address is required');
      }

      const stamps = await bitcoinService.getUserStamps(address);
      
      // Basic pagination
      const limitNum = parseInt(limit as string, 10);
      const offsetNum = parseInt(offset as string, 10);
      const paginatedStamps = stamps.slice(offsetNum, offsetNum + limitNum);

      const response: APIResponse<{
        stamps: StampDetails[];
        total: number;
        limit: number;
        offset: number;
      }> = {
        success: true,
        data: {
          stamps: paginatedStamps,
          total: stamps.length,
          limit: limitNum,
          offset: offsetNum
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
 * GET /api/stamps/status/:txid
 * Get transaction status
 */
router.get('/status/:txid',
  queryRateLimit,
  optionalAuth, // Public endpoint but benefits from auth context
  validateTransactionId,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { txid } = req.params;

      const transactionStatus = await bitcoinService.getTransactionStatus(txid);
      
      if (!transactionStatus) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'Transaction not found', 404);
      }

      const response: APIResponse = {
        success: true,
        data: transactionStatus,
        timestamp: new Date().toISOString()
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/stamps/search
 * Search stamps by various criteria
 */
router.get('/search',
  queryRateLimit,
  optionalAuth, // Public endpoint but benefits from auth context
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { 
        artist, 
        title, 
        year, 
        status, 
        mode,
        limit = '20',
        offset = '0'
      } = req.query;

      // Mock search implementation
      // In production, this would query a database with proper indexing
      const allStamps = Array.from(bitcoinService['pendingTransactions'].values());
      
      let filteredStamps = allStamps.filter(stamp => {
        if (artist && !stamp.metadata.artist.toLowerCase().includes((artist as string).toLowerCase())) {
          return false;
        }
        if (title && !stamp.metadata.title.toLowerCase().includes((title as string).toLowerCase())) {
          return false;
        }
        if (year && stamp.metadata.year !== parseInt(year as string)) {
          return false;
        }
        if (status && stamp.status !== status) {
          return false;
        }
        if (mode && stamp.mode !== mode) {
          return false;
        }
        return true;
      });

      // Pagination
      const limitNum = parseInt(limit as string, 10);
      const offsetNum = parseInt(offset as string, 10);
      const paginatedResults = filteredStamps.slice(offsetNum, offsetNum + limitNum);

      const response: APIResponse = {
        success: true,
        data: {
          stamps: paginatedResults,
          total: filteredStamps.length,
          limit: limitNum,
          offset: offsetNum,
          filters: { artist, title, year, status, mode }
        },
        timestamp: new Date().toISOString()
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

export default router;