"use strict";
/**
 * Master API Routes Index
 * Consolidates all API endpoints for the Universal Stamps Protocol
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const api_status_1 = __importDefault(require("./api-status"));
// Note: Full API implementation in progress - TypeScript compilation issues being resolved
// import stampsApiRouter from './stamps.api';
// import transactionsApiRouter from './transactions.api';
// import analyticsApiRouter from './analytics.api';
// import usersApiRouter from './users.api';
const router = (0, express_1.Router)();
// Mount API status and documentation
router.use('/status', api_status_1.default);
// Mount full API routes (temporarily disabled due to TypeScript compilation issues)
// These will be enabled once entity mappings and types are corrected
// router.use('/stamps', stampsApiRouter);
// router.use('/transactions', transactionsApiRouter);
// router.use('/analytics', analyticsApiRouter);
// router.use('/users', usersApiRouter);
// API info endpoint
router.get('/', (req, res) => {
    res.json({
        success: true,
        data: {
            name: 'Universal Stamps Protocol API',
            version: '1.0.0',
            description: 'Bitcoin-based permanent artwork storage system',
            endpoints: {
                stamps: {
                    description: 'Stamp creation and management',
                    routes: [
                        'POST /api/stamps - Create new stamp',
                        'GET /api/stamps/:id - Get stamp by ID',
                        'GET /api/stamps - List stamps with pagination',
                        'PUT /api/stamps/:id - Update stamp metadata',
                        'DELETE /api/stamps/:id - Delete stamp (admin only)',
                        'GET /api/stamps/:id/transaction - Get transaction details',
                        'POST /api/stamps/:id/verify - Verify stamp on blockchain',
                    ],
                },
                transactions: {
                    description: 'Bitcoin transaction management',
                    routes: [
                        'POST /api/transactions - Create new transaction',
                        'GET /api/transactions/:id - Get transaction status',
                        'GET /api/transactions - List user transactions',
                        'POST /api/transactions/:id/retry - Retry failed transaction',
                        'GET /api/transactions/:id/fee-estimate - Get fee estimate',
                        'GET /api/transactions/bitcoin/:txid - Get by Bitcoin txid',
                    ],
                },
                analytics: {
                    description: 'Mode analytics and recommendations',
                    routes: [
                        'GET /api/analytics/modes - Get mode performance stats',
                        'GET /api/analytics/recommendations - Get mode recommendations',
                        'POST /api/analytics/report - Submit performance report',
                        'GET /api/analytics/network - Get network analysis (premium)',
                        'GET /api/analytics/user-stats - Get user analytics',
                    ],
                },
                users: {
                    description: 'User management and profiles',
                    routes: [
                        'GET /api/users/profile - Get current user profile',
                        'PUT /api/users/profile - Update user profile',
                        'GET /api/users/:id/stamps - Get user stamps',
                        'PUT /api/users/preferences - Update preferences',
                        'DELETE /api/users/account - Delete account',
                        'GET /api/users/:id/public-profile - Get public profile',
                    ],
                },
            },
            authentication: {
                required: 'Most endpoints require JWT authentication',
                methods: ['Bearer token', 'Cookie'],
                roles: ['FREE_USER', 'PREMIUM_USER', 'ENTERPRISE_USER', 'ADMIN'],
            },
            rateLimit: {
                general: '100 requests per 15 minutes',
                stamps: '10 requests per 15 minutes',
                transactions: '5 requests per 15 minutes',
                analytics: '50 requests per 15 minutes',
                users: '20 requests per 15 minutes',
            },
        },
        timestamp: new Date().toISOString(),
    });
});
exports.default = router;
//# sourceMappingURL=index.js.map