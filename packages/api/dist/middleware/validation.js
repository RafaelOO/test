"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sanitizeInput = exports.corsOptions = exports.rateLimit = exports.validateTransactionId = exports.validateModeRecommendation = exports.validateWalletConnection = exports.validateBatchStamps = exports.validateCreateStamp = void 0;
const types_1 = require("../types");
// Validation helper functions
function isValidBitcoinAddress(address) {
    // Bitcoin address validation for both mainnet and testnet
    // Mainnet: Legacy (1 or 3), Native SegWit (bc1)
    // Testnet: Legacy (m, n, or 2), Native SegWit (tb1)
    const mainnetRegex = /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$|^bc1[a-z0-9]{39,59}$/;
    const testnetRegex = /^[mn2][a-km-zA-HJ-NP-Z1-9]{25,34}$|^tb1[a-z0-9]{39,59}$/;
    return mainnetRegex.test(address) || testnetRegex.test(address);
}
function isValidMode(mode) {
    return ['INSTANT', 'EFFICIENT', 'BALANCED'].includes(mode);
}
function isValidWalletType(walletType) {
    return ['xverse', 'leather', 'unisat'].includes(walletType);
}
// Request validation middleware
const validateCreateStamp = (req, res, next) => {
    try {
        const { metadata, content, mode, walletAddress } = req.body;
        // Required fields
        if (!metadata) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Metadata is required');
        }
        if (!metadata.title || typeof metadata.title !== 'string') {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Metadata title is required and must be a string');
        }
        if (!metadata.artist || typeof metadata.artist !== 'string') {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Metadata artist is required and must be a string');
        }
        if (!metadata.year || typeof metadata.year !== 'number' || metadata.year < 1900 || metadata.year > new Date().getFullYear()) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Metadata year is required and must be a valid year');
        }
        if (!metadata.contentType || typeof metadata.contentType !== 'string') {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Metadata contentType is required');
        }
        if (!metadata.fileSize || typeof metadata.fileSize !== 'number' || metadata.fileSize <= 0) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Metadata fileSize is required and must be positive');
        }
        if (!content) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Content is required');
        }
        if (!walletAddress || !isValidBitcoinAddress(walletAddress)) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Valid Bitcoin wallet address is required');
        }
        // Optional fields validation
        if (mode && !isValidMode(mode)) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Invalid mode. Must be INSTANT, EFFICIENT, or BALANCED');
        }
        // Content size limits (adjust as needed)
        const MAX_CONTENT_SIZE = 1024 * 1024 * 10; // 10MB limit
        if (metadata.fileSize > MAX_CONTENT_SIZE) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, `Content size exceeds maximum limit of ${MAX_CONTENT_SIZE} bytes`);
        }
        next();
    }
    catch (error) {
        if (error instanceof types_1.APIError) {
            next(error);
        }
        else {
            next(new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Invalid request format', 400, error));
        }
    }
};
exports.validateCreateStamp = validateCreateStamp;
const validateBatchStamps = (req, res, next) => {
    try {
        const { stamps, walletAddress } = req.body;
        if (!Array.isArray(stamps) || stamps.length === 0) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Stamps array is required and must not be empty');
        }
        if (stamps.length > 100) { // Batch size limit
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Batch size exceeds maximum limit of 100 stamps');
        }
        if (!walletAddress || !isValidBitcoinAddress(walletAddress)) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Valid Bitcoin wallet address is required');
        }
        // Validate each stamp in the batch
        stamps.forEach((stamp, index) => {
            if (!stamp.metadata || !stamp.content) {
                throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, `Stamp at index ${index} is missing required fields`);
            }
        });
        next();
    }
    catch (error) {
        if (error instanceof types_1.APIError) {
            next(error);
        }
        else {
            next(new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Invalid batch request format', 400, error));
        }
    }
};
exports.validateBatchStamps = validateBatchStamps;
const validateWalletConnection = (req, res, next) => {
    try {
        const { walletType, signature, message } = req.body;
        if (!walletType || !isValidWalletType(walletType)) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Valid walletType is required (xverse, leather, or unisat)');
        }
        // For authentication, we need signature and message
        if (signature && !message) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Message is required when providing signature');
        }
        next();
    }
    catch (error) {
        if (error instanceof types_1.APIError) {
            next(error);
        }
        else {
            next(new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Invalid wallet connection request', 400, error));
        }
    }
};
exports.validateWalletConnection = validateWalletConnection;
const validateModeRecommendation = (req, res, next) => {
    try {
        const { contentSize, contentType, urgency, budget } = req.body;
        if (!contentSize || typeof contentSize !== 'number' || contentSize <= 0) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Content size is required and must be a positive number');
        }
        if (!contentType || typeof contentType !== 'string' || contentType.trim().length === 0) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Content type is required and must be a non-empty string');
        }
        if (!urgency || !['low', 'medium', 'high'].includes(urgency)) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Urgency is required and must be low, medium, or high');
        }
        if (!budget || !['low', 'medium', 'high'].includes(budget)) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Budget is required and must be low, medium, or high');
        }
        next();
    }
    catch (error) {
        if (error instanceof types_1.APIError) {
            next(error);
        }
        else {
            next(new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Invalid mode recommendation request', 400, error));
        }
    }
};
exports.validateModeRecommendation = validateModeRecommendation;
// Transaction ID validation
const validateTransactionId = (req, res, next) => {
    try {
        const { txid } = req.params;
        if (!txid || !/^[a-fA-F0-9]{64}$/.test(txid)) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Valid transaction ID is required', 400);
        }
        next();
    }
    catch (error) {
        if (error instanceof types_1.APIError) {
            next(error);
        }
        else {
            next(new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Invalid transaction ID format', 400, error));
        }
    }
};
exports.validateTransactionId = validateTransactionId;
// Rate limiting middleware (legacy implementation - now delegates to Redis)
const redis_rate_limit_simple_1 = require("./redis-rate-limit-simple");
// Legacy in-memory store for backward compatibility
const rateLimitStore = new Map();
// Legacy rate limit function - now creates Redis rate limiter with equivalent settings
const rateLimit = (maxRequests, windowMs) => {
    // If parameters match existing tiers, use Redis implementation
    const generalTier = redis_rate_limit_simple_1.RATE_LIMIT_TIERS.general;
    if (maxRequests === generalTier.maxRequests && windowMs === generalTier.windowMs) {
        return redis_rate_limit_simple_1.generalRateLimit;
    }
    // For custom parameters, create a custom Redis rate limiter
    return (0, redis_rate_limit_simple_1.createRateLimitMiddleware)('general', (req) => {
        return `custom:${maxRequests}:${windowMs}:${req.ip || 'unknown'}`;
    });
    // Fallback to in-memory implementation (kept for emergency fallback)
    // This code is maintained but not used unless Redis implementation fails
    /*
    return (req: Request, res: Response, next: NextFunction) => {
      const clientId = req.ip || 'unknown';
      const now = Date.now();
      
      const clientData = rateLimitStore.get(clientId);
      
      if (!clientData || now > clientData.resetTime) {
        // Reset or create new entry
        rateLimitStore.set(clientId, { count: 1, resetTime: now + windowMs });
        next();
        return;
      }
      
      if (clientData.count >= maxRequests) {
        throw new APIError(
          APIErrorCode.RATE_LIMIT,
          'Too many requests. Please try again later.',
          429,
          { resetTime: clientData.resetTime }
        );
      }
      
      clientData.count++;
      next();
    };
    */
};
exports.rateLimit = rateLimit;
// CORS configuration
exports.corsOptions = {
    origin: [
        process.env.FRONTEND_URL || 'http://localhost:3000',
        'http://localhost:3002',
        'http://localhost:3003'
    ],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Wallet-Address'],
    credentials: true
};
// Input sanitization
const sanitizeInput = (req, res, next) => {
    // Basic XSS prevention
    const sanitize = (obj) => {
        if (typeof obj === 'string') {
            return obj
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#x27;');
        }
        if (typeof obj === 'object' && obj !== null) {
            const sanitized = Array.isArray(obj) ? [] : {};
            for (const key in obj) {
                sanitized[key] = sanitize(obj[key]);
            }
            return sanitized;
        }
        return obj;
    };
    if (req.body) {
        req.body = sanitize(req.body);
    }
    next();
};
exports.sanitizeInput = sanitizeInput;
//# sourceMappingURL=validation.js.map