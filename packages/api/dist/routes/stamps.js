"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const types_1 = require("../types");
const validation_1 = require("../middleware/validation");
const redis_rate_limit_simple_1 = require("../middleware/redis-rate-limit-simple");
const auth_middleware_1 = require("../middleware/auth.middleware");
const bitcoin_1 = require("../services/bitcoin");
const router = (0, express_1.Router)();
// Use Redis-based rate limiting with wallet-specific limits
/**
 * POST /api/stamps/create
 * Create a single stamp
 */
router.post('/create', redis_rate_limit_simple_1.stampsRateLimitByWallet, auth_middleware_1.requireAuth, validation_1.validateCreateStamp, (0, auth_middleware_1.auditAuth)('stamp.create'), async (req, res, next) => {
    try {
        const { metadata, content, mode = 'BALANCED', walletAddress } = req.body;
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
        const stampDetails = await bitcoin_1.bitcoinService.createStamp(metadata, contentBuffer, mode, walletAddress);
        const response = {
            success: true,
            data: stampDetails,
            timestamp: new Date().toISOString()
        };
        res.status(201).json(response);
    }
    catch (error) {
        next(error);
    }
});
/**
 * POST /api/stamps/batch
 * Create multiple stamps in a batch
 */
router.post('/batch', redis_rate_limit_simple_1.bitcoinRateLimit, // Bitcoin operations are more restrictive
auth_middleware_1.requireAuth, validation_1.validateBatchStamps, (0, auth_middleware_1.auditAuth)('stamp.batch'), async (req, res, next) => {
    try {
        const { stamps, walletAddress } = req.body;
        const stampResults = await bitcoin_1.bitcoinService.createBatchStamps(stamps, walletAddress);
        const response = {
            success: true,
            data: stampResults,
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
 * Get stamp details by stamp ID
 */
router.get('/:id', redis_rate_limit_simple_1.queryRateLimit, // Query operations are less restrictive
auth_middleware_1.optionalAuth, // Public endpoint but benefits from auth context
async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!id) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Stamp ID is required');
        }
        const stampDetails = await bitcoin_1.bitcoinService.getStampDetails(id);
        if (!stampDetails) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Stamp not found', 404);
        }
        const response = {
            success: true,
            data: stampDetails,
            timestamp: new Date().toISOString()
        };
        res.json(response);
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/stamps/transaction/:txid
 * Get stamp details by transaction ID
 */
router.get('/transaction/:txid', redis_rate_limit_simple_1.queryRateLimit, auth_middleware_1.optionalAuth, // Public endpoint but benefits from auth context
validation_1.validateTransactionId, async (req, res, next) => {
    try {
        const { txid } = req.params;
        const stampDetails = await bitcoin_1.bitcoinService.getStampByTxid(txid);
        if (!stampDetails) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Stamp not found for transaction', 404);
        }
        const response = {
            success: true,
            data: stampDetails,
            timestamp: new Date().toISOString()
        };
        res.json(response);
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/stamps/user/:address
 * Get all stamps for a user's wallet address
 */
router.get('/user/:address', redis_rate_limit_simple_1.queryRateLimit, auth_middleware_1.requireAuth, // User data requires authentication
async (req, res, next) => {
    try {
        const { address } = req.params;
        const { limit = '50', offset = '0' } = req.query;
        if (!address) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Wallet address is required');
        }
        const stamps = await bitcoin_1.bitcoinService.getUserStamps(address);
        // Basic pagination
        const limitNum = parseInt(limit, 10);
        const offsetNum = parseInt(offset, 10);
        const paginatedStamps = stamps.slice(offsetNum, offsetNum + limitNum);
        const response = {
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
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/stamps/status/:txid
 * Get transaction status
 */
router.get('/status/:txid', redis_rate_limit_simple_1.queryRateLimit, auth_middleware_1.optionalAuth, // Public endpoint but benefits from auth context
validation_1.validateTransactionId, async (req, res, next) => {
    try {
        const { txid } = req.params;
        const transactionStatus = await bitcoin_1.bitcoinService.getTransactionStatus(txid);
        if (!transactionStatus) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Transaction not found', 404);
        }
        const response = {
            success: true,
            data: transactionStatus,
            timestamp: new Date().toISOString()
        };
        res.json(response);
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/stamps/search
 * Search stamps by various criteria
 */
router.get('/search', redis_rate_limit_simple_1.queryRateLimit, auth_middleware_1.optionalAuth, // Public endpoint but benefits from auth context
async (req, res, next) => {
    try {
        const { artist, title, year, status, mode, limit = '20', offset = '0' } = req.query;
        // Mock search implementation
        // In production, this would query a database with proper indexing
        const allStamps = Array.from(bitcoin_1.bitcoinService['pendingTransactions'].values());
        let filteredStamps = allStamps.filter(stamp => {
            if (artist && !stamp.metadata.artist.toLowerCase().includes(artist.toLowerCase())) {
                return false;
            }
            if (title && !stamp.metadata.title.toLowerCase().includes(title.toLowerCase())) {
                return false;
            }
            if (year && stamp.metadata.year !== parseInt(year)) {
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
        const limitNum = parseInt(limit, 10);
        const offsetNum = parseInt(offset, 10);
        const paginatedResults = filteredStamps.slice(offsetNum, offsetNum + limitNum);
        const response = {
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
    }
    catch (error) {
        next(error);
    }
});
exports.default = router;
//# sourceMappingURL=stamps.js.map