"use strict";
/**
 * Wallet Authentication API Routes
 * Handles wallet-based authentication endpoints for Universal Stamps Protocol
 */
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_validator_1 = require("express-validator");
const typeorm_1 = require("typeorm");
const entities_1 = require("../database/entities");
// TODO: Fix cross-package imports
// import { WalletAuthService } from '../../../wallet/src/services/wallet-auth.service';
// import { WalletSessionService } from '../../../wallet/src/services/wallet-session.service';
// Temporary stubs
class WalletAuthService {
    getAvailableProviders() {
        return [
            { name: 'xverse', isAvailable: true, displayName: 'Xverse' },
            { name: 'leather', isAvailable: true, displayName: 'Leather' },
            { name: 'unisat', isAvailable: true, displayName: 'UniSat' }
        ];
    }
    async verifyWalletOwnership(provider, address, message, signature) {
        return false;
    }
    async initiateWalletAuth(walletProvider) {
        const nonce = Math.random().toString(36).substring(7);
        const timestamp = Date.now();
        const challengeId = `challenge_${timestamp}_${nonce}`;
        return {
            nonce,
            message: `Sign this message to authenticate: ${nonce}`,
            timestamp,
            challengeId,
            expiresAt: timestamp + 300000 // 5 minutes
        };
    }
    async completeWalletAuth(walletProvider, address, signature, nonce, challengeId, message) {
        return {
            user: { id: 'user123', address },
            accessToken: 'mock-access-token',
            refreshToken: 'mock-refresh-token',
            session: { sessionId: 'session123' }
        };
    }
    async linkWallet(userId, walletProvider, address, signature, message, nonce) {
        // Mock implementation
    }
    async getLinkedWallets(userId) {
        return [];
    }
    async unlinkWallet(userId, address) {
        // Mock implementation
    }
    getWalletSessions(address) {
        return [];
    }
    revokeSession(sessionId) {
        return true;
    }
    async refreshSession(sessionId) {
        return {
            accessToken: 'new-access-token',
            refreshToken: 'new-refresh-token',
            session: { sessionId }
        };
    }
    getAuthStats() {
        return {
            activeChallenges: 0,
            activeSessions: 0,
            availableProviders: 3
        };
    }
}
class WalletSessionService {
    async createSession(walletAuth, options) {
        return null;
    }
    getSessionStats() {
        return {
            totalSessions: 0,
            activeSessions: 0,
            expiredSessions: 0
        };
    }
}
const wallet_auth_middleware_1 = require("../middleware/wallet-auth.middleware");
const router = (0, express_1.Router)();
// Initialize services
const walletAuthService = new WalletAuthService();
const sessionService = new WalletSessionService();
// Rate limiting for wallet operations
const walletAuthRateLimit = (0, wallet_auth_middleware_1.walletRateLimit)(10, 60 * 1000); // 10 requests per minute
const walletLinkRateLimit = (0, wallet_auth_middleware_1.walletRateLimit)(3, 60 * 1000); // 3 requests per minute
/**
 * GET /auth/wallet/providers
 * Get available wallet providers
 */
router.get('/providers', (req, res) => {
    try {
        const providers = walletAuthService.getAvailableProviders();
        res.json({
            success: true,
            data: {
                providers,
                total: providers.length,
                available: providers.filter(p => p.isAvailable).length
            }
        });
    }
    catch (error) {
        console.error('Error getting wallet providers:', error);
        res.status(500).json({
            success: false,
            error: 'PROVIDERS_ERROR',
            message: 'Failed to get wallet providers'
        });
    }
});
/**
 * POST /auth/wallet/initiate
 * Initiate wallet authentication by creating a challenge
 */
router.post('/initiate', walletAuthRateLimit, [
    (0, express_validator_1.body)('walletProvider')
        .isIn(['xverse', 'leather', 'unisat'])
        .withMessage('Invalid wallet provider'),
    (0, express_validator_1.body)('address')
        .optional()
        .isString()
        .isLength({ min: 26, max: 62 })
        .withMessage('Invalid wallet address')
], async (req, res) => {
    try {
        // Validate request
        const errors = (0, express_validator_1.validationResult)(req);
        if (!errors.isEmpty()) {
            res.status(400).json({
                success: false,
                error: 'VALIDATION_ERROR',
                message: 'Invalid request data',
                details: errors.array()
            });
            return;
        }
        const { walletProvider, address } = req.body;
        // Create authentication challenge
        const challenge = await walletAuthService.initiateWalletAuth(walletProvider);
        // Log challenge creation
        if (address) {
            const auditRepo = (0, typeorm_1.getRepository)(entities_1.WalletAuthAudit);
            const audit = new entities_1.WalletAuthAudit();
            audit.walletAddress = address;
            audit.eventType = 'CHALLENGE_CREATED';
            audit.isSuccessful = true;
            audit.ipAddress = getClientIpAddress(req);
            audit.userAgent = req.headers['user-agent'];
            audit.metadata = {
                challengeId: challenge.challengeId,
                walletProvider
            };
            await auditRepo.save(audit);
        }
        res.json({
            success: true,
            data: challenge
        });
    }
    catch (error) {
        console.error('Error initiating wallet auth:', error);
        res.status(500).json({
            success: false,
            error: 'INITIATE_ERROR',
            message: error instanceof Error ? error.message : 'Failed to initiate wallet authentication'
        });
    }
});
/**
 * POST /auth/wallet/verify
 * Complete wallet authentication by verifying signature
 */
router.post('/verify', walletAuthRateLimit, [
    (0, express_validator_1.body)('walletProvider')
        .isIn(['xverse', 'leather', 'unisat'])
        .withMessage('Invalid wallet provider'),
    (0, express_validator_1.body)('address')
        .isString()
        .isLength({ min: 26, max: 62 })
        .withMessage('Invalid wallet address'),
    (0, express_validator_1.body)('signature')
        .isString()
        .isLength({ min: 1 })
        .withMessage('Signature is required'),
    (0, express_validator_1.body)('message')
        .isString()
        .isLength({ min: 1 })
        .withMessage('Message is required'),
    (0, express_validator_1.body)('nonce')
        .isString()
        .isLength({ min: 1 })
        .withMessage('Nonce is required'),
    (0, express_validator_1.body)('challengeId')
        .isString()
        .isLength({ min: 1 })
        .withMessage('Challenge ID is required')
], async (req, res) => {
    try {
        // Validate request
        const errors = (0, express_validator_1.validationResult)(req);
        if (!errors.isEmpty()) {
            res.status(400).json({
                success: false,
                error: 'VALIDATION_ERROR',
                message: 'Invalid request data',
                details: errors.array()
            });
            return;
        }
        const { walletProvider, address, signature, message, nonce, challengeId } = req.body;
        const ipAddress = getClientIpAddress(req);
        const userAgent = req.headers['user-agent'];
        // Complete wallet authentication
        const authResult = await walletAuthService.completeWalletAuth(walletProvider, address, signature, nonce, challengeId, message);
        // Create audit log
        const auditRepo = (0, typeorm_1.getRepository)(entities_1.WalletAuthAudit);
        const walletRepo = (0, typeorm_1.getRepository)(entities_1.WalletAuth);
        let walletAuth = await walletRepo.findOne({
            where: { address, walletProvider: walletProvider }
        });
        const audit = entities_1.WalletAuthAudit.createLoginSuccess(walletAuth, authResult.session.sessionId, ipAddress, userAgent);
        await auditRepo.save(audit);
        res.json({
            success: true,
            data: {
                user: authResult.user,
                tokens: {
                    accessToken: authResult.accessToken,
                    refreshToken: authResult.refreshToken
                },
                session: {
                    sessionId: authResult.session.sessionId,
                    expiresAt: authResult.session.expiresAt
                },
                wallet: {
                    address: authResult.session.walletAddress,
                    provider: authResult.session.walletProvider
                }
            }
        });
    }
    catch (error) {
        console.error('Error verifying wallet auth:', error);
        const { address } = req.body;
        const ipAddress = getClientIpAddress(req);
        const userAgent = req.headers['user-agent'];
        // Create failed audit log
        if (address) {
            try {
                const auditRepo = (0, typeorm_1.getRepository)(entities_1.WalletAuthAudit);
                const errorMessage = error instanceof Error ? error.message : 'Verification failed';
                const audit = entities_1.WalletAuthAudit.createLoginFailed(address, errorMessage, ipAddress, userAgent);
                await auditRepo.save(audit);
            }
            catch (auditError) {
                console.error('Error creating audit log:', auditError);
            }
        }
        const errorMessage = error instanceof Error ? error.message : 'Failed to verify wallet authentication';
        res.status(401).json({
            success: false,
            error: 'VERIFICATION_ERROR',
            message: errorMessage
        });
    }
});
/**
 * POST /auth/wallet/link
 * Link wallet to existing authenticated account
 */
router.post('/link', (0, wallet_auth_middleware_1.walletAuthenticate)(), walletLinkRateLimit, [
    (0, express_validator_1.body)('walletProvider')
        .isIn(['xverse', 'leather', 'unisat'])
        .withMessage('Invalid wallet provider'),
    (0, express_validator_1.body)('address')
        .isString()
        .isLength({ min: 26, max: 62 })
        .withMessage('Invalid wallet address'),
    (0, express_validator_1.body)('signature')
        .isString()
        .isLength({ min: 1 })
        .withMessage('Signature is required'),
    (0, express_validator_1.body)('message')
        .isString()
        .isLength({ min: 1 })
        .withMessage('Message is required'),
    (0, express_validator_1.body)('nonce')
        .isString()
        .isLength({ min: 1 })
        .withMessage('Nonce is required')
], async (req, res) => {
    try {
        // Validate request
        const errors = (0, express_validator_1.validationResult)(req);
        if (!errors.isEmpty()) {
            res.status(400).json({
                success: false,
                error: 'VALIDATION_ERROR',
                message: 'Invalid request data',
                details: errors.array()
            });
            return;
        }
        const { walletProvider, address, signature, message, nonce } = req.body;
        const userId = req.walletAuth.user.id;
        // Link wallet to user
        await walletAuthService.linkWallet(userId, walletProvider, address, signature, message, nonce);
        // Create audit log
        const auditRepo = (0, typeorm_1.getRepository)(entities_1.WalletAuthAudit);
        const walletRepo = (0, typeorm_1.getRepository)(entities_1.WalletAuth);
        const walletAuth = await walletRepo.findOne({
            where: { address, walletProvider: walletProvider }
        });
        if (walletAuth) {
            const audit = entities_1.WalletAuthAudit.createWalletLinked(walletAuth, getClientIpAddress(req), req.headers['user-agent']);
            await auditRepo.save(audit);
        }
        res.json({
            success: true,
            message: 'Wallet linked successfully',
            data: {
                address,
                walletProvider
            }
        });
    }
    catch (error) {
        console.error('Error linking wallet:', error);
        res.status(400).json({
            success: false,
            error: 'LINK_ERROR',
            message: error instanceof Error ? error.message : 'Failed to link wallet'
        });
    }
});
/**
 * DELETE /auth/wallet/:address
 * Unlink wallet from account
 */
router.delete('/:address', wallet_auth_middleware_1.requireWallet, [
    (0, express_validator_1.param)('address')
        .isString()
        .isLength({ min: 26, max: 62 })
        .withMessage('Invalid wallet address')
], async (req, res) => {
    try {
        // Validate request
        const errors = (0, express_validator_1.validationResult)(req);
        if (!errors.isEmpty()) {
            res.status(400).json({
                success: false,
                error: 'VALIDATION_ERROR',
                message: 'Invalid request data',
                details: errors.array()
            });
            return;
        }
        const { address } = req.params;
        const userId = req.walletAuth.user.id;
        // Ensure user can't unlink their current wallet if it's their only one
        const userWallets = await walletAuthService.getLinkedWallets(userId);
        if (userWallets.length <= 1 && userWallets[0]?.address === address) {
            res.status(400).json({
                success: false,
                error: 'CANNOT_UNLINK_ONLY_WALLET',
                message: 'Cannot unlink the only wallet on this account'
            });
            return;
        }
        // Unlink wallet
        await walletAuthService.unlinkWallet(userId, address);
        res.json({
            success: true,
            message: 'Wallet unlinked successfully',
            data: {
                address
            }
        });
    }
    catch (error) {
        console.error('Error unlinking wallet:', error);
        res.status(400).json({
            success: false,
            error: 'UNLINK_ERROR',
            message: error instanceof Error ? error.message : 'Failed to unlink wallet'
        });
    }
});
/**
 * GET /auth/wallets
 * Get user's linked wallets
 */
router.get('/wallets', wallet_auth_middleware_1.requireWallet, async (req, res) => {
    try {
        const userId = req.walletAuth.user.id;
        const wallets = await walletAuthService.getLinkedWallets(userId);
        res.json({
            success: true,
            data: {
                wallets: wallets.map(wallet => ({
                    address: wallet.address,
                    walletProvider: wallet.walletProvider,
                    linkedAt: wallet.linkedAt,
                    lastUsed: wallet.lastUsed,
                    isActive: wallet.isActive
                })),
                total: wallets.length
            }
        });
    }
    catch (error) {
        console.error('Error getting linked wallets:', error);
        res.status(500).json({
            success: false,
            error: 'GET_WALLETS_ERROR',
            message: 'Failed to get linked wallets'
        });
    }
});
/**
 * GET /auth/wallet/sessions
 * Get active wallet sessions
 */
router.get('/sessions', wallet_auth_middleware_1.requireWallet, async (req, res) => {
    try {
        const address = req.walletAuth.address;
        const sessions = walletAuthService.getWalletSessions(address);
        res.json({
            success: true,
            data: {
                sessions: sessions.map(session => ({
                    sessionId: session.sessionId,
                    createdAt: session.createdAt,
                    expiresAt: session.expiresAt,
                    lastAccessedAt: session.lastAccessedAt,
                    isActive: session.isActive
                })),
                total: sessions.length
            }
        });
    }
    catch (error) {
        console.error('Error getting wallet sessions:', error);
        res.status(500).json({
            success: false,
            error: 'GET_SESSIONS_ERROR',
            message: 'Failed to get wallet sessions'
        });
    }
});
/**
 * DELETE /auth/wallet/sessions/:sessionId
 * Revoke specific wallet session
 */
router.delete('/sessions/:sessionId', wallet_auth_middleware_1.requireWallet, [
    (0, express_validator_1.param)('sessionId')
        .isString()
        .isLength({ min: 1 })
        .withMessage('Session ID is required')
], async (req, res) => {
    try {
        const { sessionId } = req.params;
        const success = walletAuthService.revokeSession(sessionId);
        if (success) {
            res.json({
                success: true,
                message: 'Session revoked successfully'
            });
        }
        else {
            res.status(404).json({
                success: false,
                error: 'SESSION_NOT_FOUND',
                message: 'Session not found or already revoked'
            });
        }
    }
    catch (error) {
        console.error('Error revoking session:', error);
        res.status(500).json({
            success: false,
            error: 'REVOKE_SESSION_ERROR',
            message: 'Failed to revoke session'
        });
    }
});
/**
 * POST /auth/wallet/sessions/refresh
 * Refresh wallet session
 */
router.post('/sessions/refresh', wallet_auth_middleware_1.requireWallet, [
    (0, express_validator_1.body)('sessionId')
        .isString()
        .isLength({ min: 1 })
        .withMessage('Session ID is required')
], async (req, res) => {
    try {
        const { sessionId } = req.body;
        const refreshResult = await walletAuthService.refreshSession(sessionId);
        res.json({
            success: true,
            data: refreshResult
        });
    }
    catch (error) {
        console.error('Error refreshing session:', error);
        res.status(400).json({
            success: false,
            error: 'REFRESH_SESSION_ERROR',
            message: error instanceof Error ? error.message : 'Failed to refresh session'
        });
    }
});
/**
 * GET /auth/wallet/stats
 * Get wallet authentication statistics (admin only)
 */
router.get('/stats', wallet_auth_middleware_1.optionalWalletAuth, async (req, res) => {
    try {
        // This would typically check for admin role
        const stats = walletAuthService.getAuthStats();
        const sessionStats = sessionService.getSessionStats();
        res.json({
            success: true,
            data: {
                authentication: stats,
                sessions: sessionStats
            }
        });
    }
    catch (error) {
        console.error('Error getting wallet stats:', error);
        res.status(500).json({
            success: false,
            error: 'STATS_ERROR',
            message: 'Failed to get wallet statistics'
        });
    }
});
/**
 * Helper function to get client IP address
 */
function getClientIpAddress(req) {
    return (req.headers['x-forwarded-for'] ||
        req.headers['x-real-ip'] ||
        req.connection?.remoteAddress ||
        req.socket?.remoteAddress ||
        undefined)?.split(',')[0]?.trim();
}
// Add audit middleware to all routes
router.use(wallet_auth_middleware_1.auditWalletAuth);
exports.default = router;
//# sourceMappingURL=wallet-auth.js.map