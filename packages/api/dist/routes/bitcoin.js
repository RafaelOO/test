"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const types_1 = require("../types");
const validation_1 = require("../middleware/validation");
const bitcoin_1 = require("../services/bitcoin");
const redis_rate_limit_simple_1 = require("../middleware/redis-rate-limit-simple");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
// Use Redis-based rate limiting for Bitcoin operations
/**
 * GET /api/bitcoin/network
 * Get Bitcoin network information
 */
router.get('/network', redis_rate_limit_simple_1.queryRateLimit, auth_middleware_1.optionalAuth, // Public network info but benefits from auth context
async (req, res, next) => {
    try {
        const feeEstimates = await bitcoin_1.bitcoinService.getFeeEstimates();
        const networkConditions = bitcoin_1.bitcoinService.getNetworkConditions();
        const networkInfo = {
            network: process.env.BITCOIN_NETWORK || 'testnet',
            blockHeight: feeEstimates.currentBlockHeight,
            difficulty: 50000000000000, // Mock difficulty
            hashRate: '150 EH/s', // Mock hash rate
            memPoolSize: networkConditions.memPoolSize,
            avgFee: networkConditions.avgFee,
            congestion: networkConditions.congestion,
            nextBlockEstimate: networkConditions.nextBlockEstimate,
            nodeStatus: await bitcoin_1.bitcoinService.isHealthy() ? 'connected' : 'disconnected'
        };
        const response = {
            success: true,
            data: networkInfo,
            timestamp: new Date().toISOString()
        };
        res.json(response);
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/bitcoin/block/:hash
 * Get block information by hash
 */
router.get('/block/:hash', redis_rate_limit_simple_1.queryRateLimit, auth_middleware_1.optionalAuth, // Public block info but benefits from auth context
async (req, res, next) => {
    try {
        const { hash } = req.params;
        if (!hash || !/^[a-fA-F0-9]{64}$/.test(hash)) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Valid block hash is required');
        }
        // Mock block data - in production, query Bitcoin node
        const mockBlock = {
            hash,
            height: 850000 + Math.floor(Math.random() * 100),
            timestamp: new Date(Date.now() - Math.random() * 86400000).toISOString(),
            size: Math.floor(Math.random() * 1000000) + 500000, // 0.5-1.5MB
            weight: Math.floor(Math.random() * 4000000) + 2000000, // 2-4M weight units
            transactions: Math.floor(Math.random() * 3000) + 1000,
            difficulty: 50000000000000,
            nonce: Math.floor(Math.random() * 4294967295),
            version: 0x20000000,
            merkleRoot: Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
            previousBlockHash: Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
            confirmations: Math.floor(Math.random() * 100) + 1,
            medianTime: new Date(Date.now() - Math.random() * 86400000).toISOString(),
            fees: {
                total: Math.floor(Math.random() * 500000) + 100000, // 0.1-0.6 BTC in sats
                average: Math.floor(Math.random() * 20000) + 5000 // 5-25k sats avg
            }
        };
        const response = {
            success: true,
            data: mockBlock,
            timestamp: new Date().toISOString()
        };
        res.json(response);
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/bitcoin/transaction/:txid
 * Get transaction information by ID
 */
router.get('/transaction/:txid', redis_rate_limit_simple_1.queryRateLimit, auth_middleware_1.optionalAuth, // Public transaction info but benefits from auth context
validation_1.validateTransactionId, async (req, res, next) => {
    try {
        const { txid } = req.params;
        const transactionStatus = await bitcoin_1.bitcoinService.getTransactionStatus(txid);
        if (!transactionStatus) {
            throw new types_1.APIError(types_1.APIErrorCode.NOT_FOUND, 'Transaction not found', 404);
        }
        // Enhanced transaction data with Bitcoin-specific fields
        const enhancedTransaction = {
            ...transactionStatus,
            size: Math.floor(Math.random() * 500) + 250, // 250-750 bytes
            vsize: Math.floor(Math.random() * 400) + 200, // Virtual size
            weight: Math.floor(Math.random() * 1600) + 800,
            version: 2,
            lockTime: 0,
            inputs: [
                {
                    prevTxid: Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
                    outputIndex: 0,
                    scriptSig: 'mock_script_sig',
                    sequence: 4294967295
                }
            ],
            outputs: [
                {
                    value: Math.floor(Math.random() * 100000) + 50000,
                    scriptPubKey: 'mock_script_pubkey',
                    address: `bc1q${Math.random().toString(36).substr(2, 50)}`
                }
            ]
        };
        const response = {
            success: true,
            data: enhancedTransaction,
            timestamp: new Date().toISOString()
        };
        res.json(response);
    }
    catch (error) {
        next(error);
    }
});
/**
 * POST /api/bitcoin/broadcast
 * Broadcast a raw transaction to the network
 */
router.post('/broadcast', redis_rate_limit_simple_1.bitcoinRateLimit, // Broadcast is a critical Bitcoin operation
auth_middleware_1.requireAuth, // Broadcasting transactions requires authentication
(0, auth_middleware_1.auditAuth)('bitcoin.broadcast'), async (req, res, next) => {
    try {
        const { rawTransaction } = req.body;
        if (!rawTransaction || typeof rawTransaction !== 'string') {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Raw transaction hex string is required');
        }
        // Basic hex validation
        if (!/^[a-fA-F0-9]+$/.test(rawTransaction)) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Raw transaction must be valid hex');
        }
        // Mock transaction broadcasting - in production, broadcast to Bitcoin node
        const txid = Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
        // Simulate network acceptance
        const accepted = Math.random() > 0.1; // 90% success rate
        if (!accepted) {
            throw new types_1.APIError(types_1.APIErrorCode.BITCOIN_ERROR, 'Transaction rejected by network', 400, { reason: 'insufficient fee or invalid transaction' });
        }
        const response = {
            success: true,
            data: {
                txid,
                status: 'BROADCASTED',
                message: 'Transaction successfully broadcasted to Bitcoin network'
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
 * GET /api/bitcoin/mempool
 * Get mempool information
 */
router.get('/mempool', redis_rate_limit_simple_1.queryRateLimit, auth_middleware_1.optionalAuth, // Public mempool info but benefits from auth context
async (req, res, next) => {
    try {
        const networkConditions = bitcoin_1.bitcoinService.getNetworkConditions();
        const mempoolInfo = {
            size: networkConditions.memPoolSize,
            bytes: networkConditions.memPoolSize * 500, // Approximate
            usage: Math.random() * 0.8 + 0.1, // 10-90% usage
            maxMempool: 300000000, // 300MB max
            mempoolMinFee: 1000, // 1000 sats
            minRelayTxFee: 1000,
            unbroadcastCount: Math.floor(Math.random() * 100),
            feeHistogram: [
                { feeRate: '1-5', count: Math.floor(Math.random() * 1000) + 100 },
                { feeRate: '5-10', count: Math.floor(Math.random() * 800) + 200 },
                { feeRate: '10-20', count: Math.floor(Math.random() * 600) + 150 },
                { feeRate: '20-50', count: Math.floor(Math.random() * 400) + 100 },
                { feeRate: '50+', count: Math.floor(Math.random() * 200) + 50 }
            ]
        };
        const response = {
            success: true,
            data: mempoolInfo,
            timestamp: new Date().toISOString()
        };
        res.json(response);
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/bitcoin/address/:address/utxos
 * Get UTXOs for a Bitcoin address
 */
router.get('/address/:address/utxos', redis_rate_limit_simple_1.queryRateLimit, auth_middleware_1.requireAuth, // UTXO data is sensitive and requires authentication
(0, auth_middleware_1.auditAuth)('bitcoin.utxos.query'), async (req, res, next) => {
    try {
        const { address } = req.params;
        const { confirmed = 'true' } = req.query;
        // Basic Bitcoin address validation
        const isValidAddress = /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$|^bc1[a-z0-9]{39,59}$/.test(address);
        if (!isValidAddress) {
            throw new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Invalid Bitcoin address');
        }
        // Mock UTXO data
        const mockUtxos = Array.from({ length: Math.floor(Math.random() * 10) + 1 }, (_, i) => ({
            txid: Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
            outputIndex: i,
            value: Math.floor(Math.random() * 1000000) + 10000, // 10k-1M sats
            confirmations: confirmed === 'true' ? Math.floor(Math.random() * 100) + 6 : 0,
            scriptPubKey: `mock_script_${i}`,
            height: 850000 + Math.floor(Math.random() * 100)
        }));
        const totalValue = mockUtxos.reduce((sum, utxo) => sum + utxo.value, 0);
        const response = {
            success: true,
            data: {
                address,
                utxos: mockUtxos,
                totalUtxos: mockUtxos.length,
                totalValue,
                confirmedValue: confirmed === 'true' ? totalValue : totalValue * 0.8,
                unconfirmedValue: confirmed === 'true' ? 0 : totalValue * 0.2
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
 * GET /api/bitcoin/fees/estimate
 * Get fee estimates for different confirmation targets
 */
router.get('/fees/estimate', redis_rate_limit_simple_1.queryRateLimit, auth_middleware_1.optionalAuth, // Public fee estimates but benefits from auth context
async (req, res, next) => {
    try {
        const { blocks } = req.query;
        const targetBlocks = blocks ? parseInt(blocks) : null;
        const feeEstimates = await bitcoin_1.bitcoinService.getFeeEstimates();
        let estimateData;
        if (targetBlocks) {
            // Estimate for specific block count
            const baseFee = 10000; // 10k sats base
            const multiplier = Math.max(0.5, 3 - (targetBlocks / 10));
            const estimatedFee = Math.floor(baseFee * multiplier);
            estimateData = {
                blocks: targetBlocks,
                feeRate: estimatedFee,
                estimatedTime: `~${targetBlocks * 10} minutes`
            };
        }
        else {
            // Return all estimates
            estimateData = feeEstimates;
        }
        const response = {
            success: true,
            data: estimateData,
            timestamp: new Date().toISOString()
        };
        res.json(response);
    }
    catch (error) {
        next(error);
    }
});
exports.default = router;
//# sourceMappingURL=bitcoin.js.map