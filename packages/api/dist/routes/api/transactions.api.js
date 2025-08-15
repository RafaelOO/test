"use strict";
/**
 * Comprehensive Transactions API Endpoints
 * Handles Bitcoin transaction status, creation, retry, and fee estimation
 * as specified in USP-105 requirements.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_validator_1 = require("express-validator");
const types_1 = require("../../types");
const User_1 = require("../../database/entities/User");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const redis_rate_limit_simple_1 = require("../../middleware/redis-rate-limit-simple");
const transaction_repository_1 = require("../../repositories/transaction.repository");
const stamp_repository_1 = require("../../repositories/stamp.repository");
const database_config_1 = require("../../database/config/database.config");
const Transaction_1 = require("../../database/entities/Transaction");
const Stamp_1 = require("../../database/entities/Stamp");
const User_2 = require("../../database/entities/User");
// Initialize repositories
let transactionRepository;
let stampRepository;
const initializeRepositories = async () => {
    if (!transactionRepository || !stampRepository) {
        const dataSource = await (0, database_config_1.getDataSource)();
        transactionRepository = new transaction_repository_1.TypeORMTransactionRepository(dataSource);
        stampRepository = new stamp_repository_1.TypeORMStampRepository(dataSource);
    }
    return { transactionRepository, stampRepository };
};
const router = (0, express_1.Router)();
// Validation middleware
const validateTransactionId = [
    (0, express_validator_1.param)('id')
        .isUUID(4)
        .withMessage('Transaction ID must be a valid UUID'),
];
const validateBitcoinTxId = [
    (0, express_validator_1.param)('txid')
        .isLength({ min: 64, max: 64 })
        .isHexadecimal()
        .withMessage('Transaction ID must be a valid Bitcoin transaction hash'),
];
const validateCreateTransaction = [
    (0, express_validator_1.body)('stampId')
        .isUUID(4)
        .withMessage('Stamp ID must be a valid UUID'),
    (0, express_validator_1.body)('mode')
        .optional()
        .isIn(['INSTANT', 'EFFICIENT', 'BALANCED'])
        .withMessage('Mode must be INSTANT, EFFICIENT, or BALANCED'),
    (0, express_validator_1.body)('feeRate')
        .optional()
        .isInt({ min: 1, max: 1000 })
        .withMessage('Fee rate must be between 1 and 1000 sat/vB'),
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
const validateTransactionFilters = [
    (0, express_validator_1.query)('status').optional().isIn(['PENDING', 'BROADCAST', 'MEMPOOL', 'CONFIRMED', 'FAILED']),
    (0, express_validator_1.query)('type').optional().isIn(['STAMP_CREATION', 'BATCH_STAMP']),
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
 * POST /api/transactions
 * Create a new Bitcoin transaction for stamp creation
 * Requires authentication
 */
router.post('/', redis_rate_limit_simple_1.bitcoinRateLimit, auth_middleware_1.requireAuth, validateCreateTransaction, handleValidationErrors, (0, auth_middleware_1.auditAuth)('transaction.create'), async (req, res, next) => {
    try {
        const { transactionRepository, stampRepository } = await initializeRepositories();
        const { stampId, mode = 'BALANCED', feeRate } = req.body;
        // Verify stamp exists and belongs to user
        const stamp = await stampRepository.findById(stampId);
        if (!stamp) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Stamp not found', 404);
        }
        if (stamp.userId !== req.user.id && req.user.role !== User_1.UserRole.ADMIN) {
            throw new types_1.APIError(types_1.APIErrorCode.UNAUTHORIZED, 'Not authorized to create transaction for this stamp', 403);
        }
        // Check if transaction already exists for this stamp
        const existingTxs = await transactionRepository.findByStampId(stampId);
        const existingTx = existingTxs.find(tx => tx.status !== Transaction_1.TransactionStatus.FAILED);
        if (existingTx) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Transaction already exists for this stamp', 409);
        }
        // Create transaction entity
        const transactionData = {
            stampId: stampId,
            transactionType: Transaction_1.TransactionType.STAMP_CREATION,
            status: Transaction_1.TransactionStatus.PENDING,
            feePaidSats: '0',
            feeRateSatsPerVbyte: (feeRate || getDefaultFeeRate(mode)).toString(),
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
        await stampRepository.updateStatus(stampId, Stamp_1.StampStatus.PROCESSING);
        const response = {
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
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/transactions/:id
 * Get transaction status by transaction ID
 * Requires authentication
 */
router.get('/:id', redis_rate_limit_simple_1.queryRateLimit, auth_middleware_1.requireAuth, validateTransactionId, handleValidationErrors, async (req, res, next) => {
    try {
        const { transactionRepository } = await initializeRepositories();
        const { id } = req.params;
        const transaction = await transactionRepository.findById(id);
        if (!transaction) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Transaction not found', 404);
        }
        // Check ownership (owner or admin) - using stamp.userId since Transaction doesn't have userId
        const stamp = transaction.stamp;
        if (!stamp) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Associated stamp not found', 404);
        }
        if (stamp.userId !== req.user.id && req.user.role !== User_1.UserRole.ADMIN) {
            throw new types_1.APIError(types_1.APIErrorCode.UNAUTHORIZED, 'Not authorized to view this transaction', 403);
        }
        const response = {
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
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/transactions
 * List user transactions with pagination and filters
 * Requires authentication
 */
router.get('/', redis_rate_limit_simple_1.queryRateLimit, auth_middleware_1.requireAuth, validatePagination, validateTransactionFilters, handleValidationErrors, async (req, res, next) => {
    try {
        const { transactionRepository } = await initializeRepositories();
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const filters = {
            // Note: filtering by userId will be done in repository since Transaction doesn't have userId field
            status: req.query.status,
            type: req.query.type,
            dateFrom: req.query.dateFrom ? new Date(req.query.dateFrom) : undefined,
            dateTo: req.query.dateTo ? new Date(req.query.dateTo) : undefined,
        };
        // Get user's transactions - use findTransactionsForUser method
        const userTransactions = await transactionRepository.findTransactionsForUser(req.user.id);
        // Apply filters
        const filteredTransactions = userTransactions.filter(tx => {
            if (filters.status && tx.status !== filters.status)
                return false;
            if (filters.type && tx.transactionType !== filters.type)
                return false;
            if (filters.dateFrom && tx.createdAt < filters.dateFrom)
                return false;
            if (filters.dateTo && tx.createdAt > filters.dateTo)
                return false;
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
        const response = {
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
    }
    catch (error) {
        next(error);
    }
});
/**
 * POST /api/transactions/:id/retry
 * Retry a failed transaction
 * Requires authentication
 */
router.post('/:id/retry', redis_rate_limit_simple_1.bitcoinRateLimit, auth_middleware_1.requireAuth, validateTransactionId, handleValidationErrors, (0, auth_middleware_1.auditAuth)('transaction.retry'), async (req, res, next) => {
    try {
        const { transactionRepository, stampRepository } = await initializeRepositories();
        const { id } = req.params;
        const transaction = await transactionRepository.findById(id);
        if (!transaction) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Transaction not found', 404);
        }
        // Check ownership (owner or admin) - using stamp.userId since Transaction doesn't have userId
        const stamp = transaction.stamp;
        if (!stamp) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Associated stamp not found', 404);
        }
        if (stamp.userId !== req.user.id && req.user.role !== User_1.UserRole.ADMIN) {
            throw new types_1.APIError(types_1.APIErrorCode.UNAUTHORIZED, 'Not authorized to retry this transaction', 403);
        }
        // Only allow retrying failed transactions
        if (transaction.status !== Transaction_1.TransactionStatus.FAILED) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Only failed transactions can be retried', 400);
        }
        // Update transaction status and increment retry count
        const updatedTransaction = await transactionRepository.update(id, {
            status: Transaction_1.TransactionStatus.PENDING,
            retryCount: (transaction.retryCount || 0) + 1,
            errorMessage: undefined,
            updatedAt: new Date(),
        });
        // Update stamp status if exists
        if (transaction.stampId) {
            await stampRepository.updateStatus(transaction.stampId, Stamp_1.StampStatus.PROCESSING);
        }
        const response = {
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
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/transactions/:id/fee-estimate
 * Get fee estimate for transaction
 * Optional authentication
 */
router.get('/:id/fee-estimate', redis_rate_limit_simple_1.queryRateLimit, auth_middleware_1.optionalAuth, validateTransactionId, handleValidationErrors, async (req, res, next) => {
    try {
        const { transactionRepository } = await initializeRepositories();
        const { id } = req.params;
        const transaction = await transactionRepository.findById(id);
        if (!transaction) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Transaction not found', 404);
        }
        // Check ownership for private transactions - using stamp.userId since Transaction doesn't have userId
        if (req.user) {
            const stamp = transaction.stamp;
            if (!stamp) {
                throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Associated stamp not found', 404);
            }
            if (stamp.userId !== req.user.id && req.user.role !== User_1.UserRole.ADMIN) {
                throw new types_1.APIError(types_1.APIErrorCode.UNAUTHORIZED, 'Not authorized to view this transaction', 403);
            }
        }
        // Get current fee estimates
        const feeEstimates = await getCurrentFeeEstimates();
        const response = {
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
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/transactions/bitcoin/:txid
 * Get transaction status by Bitcoin transaction ID
 * Optional authentication
 */
router.get('/bitcoin/:txid', redis_rate_limit_simple_1.queryRateLimit, auth_middleware_1.optionalAuth, validateBitcoinTxId, handleValidationErrors, async (req, res, next) => {
    try {
        const { transactionRepository } = await initializeRepositories();
        const { txid } = req.params;
        const transaction = await transactionRepository.findByTxHash(txid);
        if (!transaction) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Transaction not found', 404);
        }
        // Check ownership for private transactions - using stamp.userId since Transaction doesn't have userId
        if (req.user) {
            const stamp = transaction.stamp;
            if (!stamp) {
                throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Associated stamp not found', 404);
            }
            if (stamp.userId !== req.user.id && req.user.role !== User_1.UserRole.ADMIN) {
                throw new types_1.APIError(types_1.APIErrorCode.UNAUTHORIZED, 'Not authorized to view this transaction', 403);
            }
        }
        const response = {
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
    }
    catch (error) {
        next(error);
    }
});
// Helper methods (would be moved to a service class in production)
function getDefaultFeeRate(mode) {
    switch (mode) {
        case User_2.StampMode.INSTANT:
            return 50; // High priority
        case User_2.StampMode.EFFICIENT:
            return 10; // Low priority
        case User_2.StampMode.BALANCED:
        default:
            return 25; // Medium priority
    }
}
function mapTransactionStatus(status) {
    switch (status) {
        case Transaction_1.TransactionStatus.CONFIRMED:
            return 'CONFIRMED';
        case Transaction_1.TransactionStatus.FAILED:
            return 'FAILED';
        default:
            return 'PENDING';
    }
}
async function getCurrentFeeEstimates() {
    // TODO: Implement actual fee estimation from Bitcoin network
    // For now, return mock values
    return {
        instant: 50,
        balanced: 25,
        efficient: 10,
    };
}
exports.default = router;
//# sourceMappingURL=transactions.api.js.map