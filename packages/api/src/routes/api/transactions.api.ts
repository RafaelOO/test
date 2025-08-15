/**
 * Comprehensive Transactions API Endpoints
 * Handles Bitcoin transaction status, creation, retry, and fee estimation
 * as specified in USP-105 requirements.
 */

import { Router, Request, Response, NextFunction } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { 
  APIResponse, 
  APIError,
  APIErrorCode,
  JWTAuthenticatedRequest,
  TransactionStatus
} from '../../types';
import { UserRole } from '../../database/entities/User';
import { 
  requireAuth, 
  optionalAuth, 
  requireAdmin, 
  auditAuth 
} from '../../middleware/auth.middleware';
import { 
  queryRateLimit,
  bitcoinRateLimit 
} from '../../middleware/redis-rate-limit-simple';
import { TypeORMTransactionRepository } from '../../repositories/transaction.repository';
import { TypeORMStampRepository } from '../../repositories/stamp.repository';
import { getDataSource } from '../../database/config/database.config';
import { Transaction, TransactionStatus as TxStatus, TransactionType } from '../../database/entities/Transaction';
import { StampStatus } from '../../database/entities/Stamp';
import { StampMode } from '../../database/entities/User';

// Initialize repositories
let transactionRepository: TypeORMTransactionRepository;
let stampRepository: TypeORMStampRepository;

const initializeRepositories = async () => {
  if (!transactionRepository || !stampRepository) {
    const dataSource = await getDataSource();
    transactionRepository = new TypeORMTransactionRepository(dataSource);
    stampRepository = new TypeORMStampRepository(dataSource);
  }
  return { transactionRepository, stampRepository };
};

const router = Router();

// Validation middleware
const validateTransactionId = [
  param('id')
    .isUUID(4)
    .withMessage('Transaction ID must be a valid UUID'),
];

const validateBitcoinTxId = [
  param('txid')
    .isLength({ min: 64, max: 64 })
    .isHexadecimal()
    .withMessage('Transaction ID must be a valid Bitcoin transaction hash'),
];

const validateCreateTransaction = [
  body('stampId')
    .isUUID(4)
    .withMessage('Stamp ID must be a valid UUID'),
  body('mode')
    .optional()
    .isIn(['INSTANT', 'EFFICIENT', 'BALANCED'])
    .withMessage('Mode must be INSTANT, EFFICIENT, or BALANCED'),
  body('feeRate')
    .optional()
    .isInt({ min: 1, max: 1000 })
    .withMessage('Fee rate must be between 1 and 1000 sat/vB'),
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

const validateTransactionFilters = [
  query('status').optional().isIn(['PENDING', 'BROADCAST', 'MEMPOOL', 'CONFIRMED', 'FAILED']),
  query('type').optional().isIn(['STAMP_CREATION', 'BATCH_STAMP']),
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
 * POST /api/transactions
 * Create a new Bitcoin transaction for stamp creation
 * Requires authentication
 */
router.post('/',
  bitcoinRateLimit,
  requireAuth(),
  validateCreateTransaction,
  handleValidationErrors,
  auditAuth('transaction.create'),
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { transactionRepository, stampRepository } = await initializeRepositories();
      const { stampId, mode = 'BALANCED', feeRate } = req.body;

      // Verify stamp exists and belongs to user
      const stamp = await stampRepository.findById(stampId);
      if (!stamp) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'Stamp not found', 404);
      }

      if (stamp.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
        throw new APIError(APIErrorCode.UNAUTHORIZED, 'Not authorized to create transaction for this stamp', 403);
      }

      // Check if transaction already exists for this stamp
      const existingTxs = await transactionRepository.findByStampId(stampId);
      const existingTx = existingTxs.find(tx => tx.status !== TxStatus.FAILED);
      if (existingTx) {
        throw new APIError(APIErrorCode.VALIDATION_ERROR, 'Transaction already exists for this stamp', 409);
      }

      // Create transaction entity
      const transactionData: Partial<Transaction> = {
        stampId: stampId,
        transactionType: TransactionType.STAMP_CREATION,
        status: TxStatus.PENDING,
        feePaidSats: '0',
        feeRateSatsPerVbyte: (feeRate || getDefaultFeeRate(mode as StampMode)).toString(),
        virtualSize: 250, // Default estimate
        rawSize: 250, // Default estimate
        inputCount: 1,
        outputCount: 2,
        inputs: [],
        outputs: [],
        stampOutputIndex: 0,
        stampDataSize: 0,
        txHash: '', // Will be set when broadcast
        metadata: {
          createdVia: 'api',
          userAgent: req.headers['user-agent'],
          ipAddress: req.ip,
          mode: mode,
          requestedFeeRate: feeRate,
        },
      };

      const transaction = await transactionRepository.create(transactionData);

      // Update stamp status
      await stampRepository.updateStatus(stampId, StampStatus.PROCESSING);

      const response: APIResponse<{
        id: string;
        txid?: string;
        status: string;
        mode: string;
        feeRate: number;
        estimatedFee: number;
        createdAt: string;
      }> = {
        success: true,
        data: {
          id: transaction.id,
          txid: transaction.txHash,
          status: transaction.status,
          mode: transaction.metadata?.mode || mode,
          feeRate: parseFloat(transaction.feeRateSatsPerVbyte),
          estimatedFee: parseFloat(transaction.feePaidSats),
          createdAt: transaction.createdAt.toISOString(),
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
 * GET /api/transactions/:id
 * Get transaction status by transaction ID
 * Requires authentication
 */
router.get('/:id',
  queryRateLimit,
  requireAuth(),
  validateTransactionId,
  handleValidationErrors,
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { transactionRepository } = await initializeRepositories();
      const { id } = req.params;

      const transaction = await transactionRepository.findById(id);
      if (!transaction) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'Transaction not found', 404);
      }

      // Check ownership (owner or admin) - using stamp.userId since Transaction doesn't have userId
      const stamp = transaction.stamp;
      if (!stamp) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'Associated stamp not found', 404);
      }
      if (stamp.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
        throw new APIError(APIErrorCode.UNAUTHORIZED, 'Not authorized to view this transaction', 403);
      }

      const response: APIResponse<TransactionStatus> = {
        success: true,
        data: {
          txid: transaction.txHash || id,
          status: mapTransactionStatus(transaction.status),
          confirmations: transaction.confirmations || 0,
          fee: parseFloat(transaction.feePaidSats) || 0,
          timestamp: transaction.createdAt.toISOString(),
          blockHeight: transaction.blockHeight,
          rawTransaction: transaction.metadata?.rawTransaction,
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
 * GET /api/transactions
 * List user transactions with pagination and filters
 * Requires authentication
 */
router.get('/',
  queryRateLimit,
  requireAuth(),
  validatePagination,
  validateTransactionFilters,
  handleValidationErrors,
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { transactionRepository } = await initializeRepositories();
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      
      const filters = {
        // Note: filtering by userId will be done in repository since Transaction doesn't have userId field
        status: req.query.status as TxStatus,
        type: req.query.type as TransactionType,
        dateFrom: req.query.dateFrom ? new Date(req.query.dateFrom as string) : undefined,
        dateTo: req.query.dateTo ? new Date(req.query.dateTo as string) : undefined,
      };

      // Get user's transactions - use findTransactionsForUser method
      const userTransactions = await transactionRepository.findTransactionsForUser(req.user!.id);
      
      // Apply filters
      const filteredTransactions = userTransactions.filter(tx => {
        if (filters.status && tx.status !== filters.status) return false;
        if (filters.type && tx.transactionType !== filters.type) return false;
        if (filters.dateFrom && tx.createdAt < filters.dateFrom) return false;
        if (filters.dateTo && tx.createdAt > filters.dateTo) return false;
        return true;
      });
      
      // Apply pagination
      const total = filteredTransactions.length;
      const startIndex = (page - 1) * limit;
      const transactions = filteredTransactions.slice(startIndex, startIndex + limit);
      
      const result = { transactions, total, page, limit };

      const transactionsList = result.transactions.map(tx => ({
        id: tx.id,
        txid: tx.txHash,
        status: mapTransactionStatus(tx.status),
        type: tx.transactionType,
        mode: tx.metadata?.mode || 'BALANCED',
        confirmations: tx.confirmations || 0,
        fee: parseFloat(tx.feePaidSats) || 0,
        timestamp: tx.createdAt.toISOString(),
        blockHeight: tx.blockHeight,
      }));

      const response: APIResponse<{
        transactions: any[];
        pagination: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
      }> = {
        success: true,
        data: {
          transactions: transactionsList,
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
 * POST /api/transactions/:id/retry
 * Retry a failed transaction
 * Requires authentication
 */
router.post('/:id/retry',
  bitcoinRateLimit,
  requireAuth(),
  validateTransactionId,
  handleValidationErrors,
  auditAuth('transaction.retry'),
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { transactionRepository, stampRepository } = await initializeRepositories();
      const { id } = req.params;

      const transaction = await transactionRepository.findById(id);
      if (!transaction) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'Transaction not found', 404);
      }

      // Check ownership (owner or admin) - using stamp.userId since Transaction doesn't have userId
      const stamp = transaction.stamp;
      if (!stamp) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'Associated stamp not found', 404);
      }
      if (stamp.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
        throw new APIError(APIErrorCode.UNAUTHORIZED, 'Not authorized to retry this transaction', 403);
      }

      // Only allow retrying failed transactions
      if (transaction.status !== TxStatus.FAILED) {
        throw new APIError(APIErrorCode.VALIDATION_ERROR, 'Only failed transactions can be retried', 400);
      }

      // Update transaction status and increment retry count
      const updatedTransaction = await transactionRepository.update(id, {
        status: TxStatus.PENDING,
        retryCount: (transaction.retryCount || 0) + 1,
        errorMessage: undefined,
        updatedAt: new Date(),
      });

      // Update stamp status if exists
      if (transaction.stampId) {
        await stampRepository.updateStatus(transaction.stampId, StampStatus.PROCESSING);
      }

      const response: APIResponse<{
        id: string;
        status: string;
        retryCount: number;
        timestamp: string;
      }> = {
        success: true,
        data: {
          id: updatedTransaction.id,
          status: updatedTransaction.status,
          retryCount: updatedTransaction.retryCount || 0,
          timestamp: updatedTransaction.updatedAt.toISOString(),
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
 * GET /api/transactions/:id/fee-estimate
 * Get fee estimate for transaction
 * Optional authentication
 */
router.get('/:id/fee-estimate',
  queryRateLimit,
  optionalAuth(),
  validateTransactionId,
  handleValidationErrors,
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { transactionRepository } = await initializeRepositories();
      const { id } = req.params;

      const transaction = await transactionRepository.findById(id);
      if (!transaction) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'Transaction not found', 404);
      }

      // Check ownership for private transactions - using stamp.userId since Transaction doesn't have userId
      if (req.user) {
        const stamp = transaction.stamp;
        if (!stamp) {
          throw new APIError(APIErrorCode.NOT_FOUND, 'Associated stamp not found', 404);
        }
        if (stamp.userId !== req.user.id && req.user.role !== UserRole.ADMIN) {
          throw new APIError(APIErrorCode.UNAUTHORIZED, 'Not authorized to view this transaction', 403);
        }
      }

      // Get current fee estimates
      const feeEstimates = await getCurrentFeeEstimates();
      
      const response: APIResponse<{
        transactionId: string;
        currentMode: string;
        estimates: {
          instant: { feeRate: number; totalFee: number; confirmationTime: string };
          balanced: { feeRate: number; totalFee: number; confirmationTime: string };
          efficient: { feeRate: number; totalFee: number; confirmationTime: string };
        };
        recommendedFeeRate: number;
        estimatedSize: number;
      }> = {
        success: true,
        data: {
          transactionId: transaction.id,
          currentMode: transaction.metadata?.mode || 'BALANCED',
          estimates: {
            instant: {
              feeRate: feeEstimates.instant,
              totalFee: feeEstimates.instant * transaction.virtualSize,
              confirmationTime: '~10 minutes'
            },
            balanced: {
              feeRate: feeEstimates.balanced,
              totalFee: feeEstimates.balanced * transaction.virtualSize,
              confirmationTime: '~20 minutes'
            },
            efficient: {
              feeRate: feeEstimates.efficient,
              totalFee: feeEstimates.efficient * transaction.virtualSize,
              confirmationTime: '~30 minutes'
            },
          },
          recommendedFeeRate: feeEstimates.balanced,
          estimatedSize: transaction.virtualSize,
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
 * GET /api/transactions/bitcoin/:txid
 * Get transaction status by Bitcoin transaction ID
 * Optional authentication
 */
router.get('/bitcoin/:txid',
  queryRateLimit,
  optionalAuth(),
  validateBitcoinTxId,
  handleValidationErrors,
  async (req: JWTAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { transactionRepository } = await initializeRepositories();
      const { txid } = req.params;

      const transaction = await transactionRepository.findByTxHash(txid);
      if (!transaction) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'Transaction not found', 404);
      }

      // Check ownership for private transactions - using stamp.userId since Transaction doesn't have userId
      if (req.user) {
        const stamp = transaction.stamp;
        if (!stamp) {
          throw new APIError(APIErrorCode.NOT_FOUND, 'Associated stamp not found', 404);
        }
        if (stamp.userId !== req.user.id && req.user.role !== UserRole.ADMIN) {
          throw new APIError(APIErrorCode.UNAUTHORIZED, 'Not authorized to view this transaction', 403);
        }
      }

      const response: APIResponse<TransactionStatus> = {
        success: true,
        data: {
          txid: transaction.txHash || txid,
          status: mapTransactionStatus(transaction.status),
          confirmations: transaction.confirmations || 0,
          fee: parseFloat(transaction.feePaidSats) || 0,
          timestamp: transaction.createdAt.toISOString(),
          blockHeight: transaction.blockHeight,
          rawTransaction: transaction.metadata?.rawTransaction,
        },
        timestamp: new Date().toISOString()
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

// Helper methods (would be moved to a service class in production)
function getDefaultFeeRate(mode: StampMode): number {
  switch (mode) {
    case StampMode.INSTANT:
      return 50; // High priority
    case StampMode.EFFICIENT:
      return 10; // Low priority
    case StampMode.BALANCED:
    default:
      return 25; // Medium priority
  }
}

function mapTransactionStatus(status: TxStatus): 'PENDING' | 'CONFIRMED' | 'FAILED' {
  switch (status) {
    case TxStatus.CONFIRMED:
      return 'CONFIRMED';
    case TxStatus.FAILED:
      return 'FAILED';
    default:
      return 'PENDING';
  }
}

async function getCurrentFeeEstimates(): Promise<{
  instant: number;
  balanced: number;
  efficient: number;
}> {
  // TODO: Implement actual fee estimation from Bitcoin network
  // For now, return mock values
  return {
    instant: 50,
    balanced: 25,
    efficient: 10,
  };
}

