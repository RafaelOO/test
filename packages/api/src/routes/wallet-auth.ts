/**
 * Wallet Authentication API Routes
 * Handles wallet-based authentication endpoints for Universal Stamps Protocol
 */

import { Router, Request, Response } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { getRepository } from 'typeorm';
import { WalletAuth, WalletAuthSession, WalletAuthAudit, User } from '../database/entities';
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
  
  async verifyWalletOwnership(provider: string, address: string, message: string, signature: string): Promise<boolean> {
    return false;
  }

  async initiateWalletAuth(walletProvider: string): Promise<{
    nonce: string;
    message: string;
    timestamp: number;
    challengeId: string;
    expiresAt: number;
  }> {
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

  async completeWalletAuth(
    walletProvider: string,
    address: string,
    signature: string,
    nonce: string,
    challengeId: string,
    message: string
  ): Promise<{
    user: any;
    accessToken: string;
    refreshToken: string;
    session: any;
  }> {
    return {
      user: { id: 'user123', address },
      accessToken: 'mock-access-token',
      refreshToken: 'mock-refresh-token',
      session: { sessionId: 'session123' }
    };
  }

  async linkWallet(
    userId: string,
    walletProvider: string,
    address: string,
    signature: string,
    message: string,
    nonce: string
  ): Promise<void> {
    // Mock implementation
  }

  async getLinkedWallets(userId: string): Promise<any[]> {
    return [];
  }

  async unlinkWallet(userId: string, address: string): Promise<void> {
    // Mock implementation
  }

  getWalletSessions(address: string): any[] {
    return [];
  }

  revokeSession(sessionId: string): boolean {
    return true;
  }

  async refreshSession(sessionId: string): Promise<{
    accessToken: string;
    refreshToken: string;
    session: any;
  }> {
    return {
      accessToken: 'new-access-token',
      refreshToken: 'new-refresh-token',
      session: { sessionId }
    };
  }

  getAuthStats(): {
    activeChallenges: number;
    activeSessions: number;
    availableProviders: number;
  } {
    return {
      activeChallenges: 0,
      activeSessions: 0,
      availableProviders: 3
    };
  }
}

class WalletSessionService {
  async createSession(walletAuth: any, options: any) {
    return null;
  }

  getSessionStats(): {
    totalSessions: number;
    activeSessions: number;
    expiredSessions: number;
  } {
    return {
      totalSessions: 0,
      activeSessions: 0,
      expiredSessions: 0
    };
  }
}
import { 
  walletAuthenticate, 
  requireWallet, 
  optionalWalletAuth,
  auditWalletAuth,
  walletRateLimit
} from '../middleware/wallet-auth.middleware';

const router = Router();

// Initialize services
const walletAuthService = new WalletAuthService();
const sessionService = new WalletSessionService();

// Rate limiting for wallet operations
const walletAuthRateLimit = walletRateLimit(10, 60 * 1000); // 10 requests per minute
const walletLinkRateLimit = walletRateLimit(3, 60 * 1000); // 3 requests per minute

/**
 * GET /auth/wallet/providers
 * Get available wallet providers
 */
router.get('/providers', (req: Request, res: Response) => {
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
  } catch (error) {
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
router.post('/initiate',
  walletAuthRateLimit,
  [
    body('walletProvider')
      .isIn(['xverse', 'leather', 'unisat'])
      .withMessage('Invalid wallet provider'),
    body('address')
      .optional()
      .isString()
      .isLength({ min: 26, max: 62 })
      .withMessage('Invalid wallet address')
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      // Validate request
      const errors = validationResult(req);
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
        const auditRepo = getRepository(WalletAuthAudit);
        const audit = new WalletAuthAudit();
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
    } catch (error) {
      console.error('Error initiating wallet auth:', error);
      res.status(500).json({
        success: false,
        error: 'INITIATE_ERROR',
        message: error instanceof Error ? error.message : 'Failed to initiate wallet authentication'
      });
    }
  }
);

/**
 * POST /auth/wallet/verify
 * Complete wallet authentication by verifying signature
 */
router.post('/verify',
  walletAuthRateLimit,
  [
    body('walletProvider')
      .isIn(['xverse', 'leather', 'unisat'])
      .withMessage('Invalid wallet provider'),
    body('address')
      .isString()
      .isLength({ min: 26, max: 62 })
      .withMessage('Invalid wallet address'),
    body('signature')
      .isString()
      .isLength({ min: 1 })
      .withMessage('Signature is required'),
    body('message')
      .isString()
      .isLength({ min: 1 })
      .withMessage('Message is required'),
    body('nonce')
      .isString()
      .isLength({ min: 1 })
      .withMessage('Nonce is required'),
    body('challengeId')
      .isString()
      .isLength({ min: 1 })
      .withMessage('Challenge ID is required')
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      // Validate request
      const errors = validationResult(req);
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
      const authResult = await walletAuthService.completeWalletAuth(
        walletProvider,
        address,
        signature,
        nonce,
        challengeId,
        message
      );

      // Create audit log
      const auditRepo = getRepository(WalletAuthAudit);
      const walletRepo = getRepository(WalletAuth);
      
      let walletAuth = await walletRepo.findOne({ 
        where: { address, walletProvider: walletProvider as any }
      });

      const audit = WalletAuthAudit.createLoginSuccess(
        walletAuth!,
        authResult.session.sessionId,
        ipAddress,
        userAgent
      );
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
    } catch (error) {
      console.error('Error verifying wallet auth:', error);
      
      const { address } = req.body;
      const ipAddress = getClientIpAddress(req);
      const userAgent = req.headers['user-agent'];

      // Create failed audit log
      if (address) {
        try {
          const auditRepo = getRepository(WalletAuthAudit);
          const errorMessage = error instanceof Error ? error.message : 'Verification failed';
          const audit = WalletAuthAudit.createLoginFailed(
            address,
            errorMessage,
            ipAddress,
            userAgent
          );
          await auditRepo.save(audit);
        } catch (auditError) {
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
  }
);

/**
 * POST /auth/wallet/link
 * Link wallet to existing authenticated account
 */
router.post('/link',
  walletAuthenticate(),
  walletLinkRateLimit,
  [
    body('walletProvider')
      .isIn(['xverse', 'leather', 'unisat'])
      .withMessage('Invalid wallet provider'),
    body('address')
      .isString()
      .isLength({ min: 26, max: 62 })
      .withMessage('Invalid wallet address'),
    body('signature')
      .isString()
      .isLength({ min: 1 })
      .withMessage('Signature is required'),
    body('message')
      .isString()
      .isLength({ min: 1 })
      .withMessage('Message is required'),
    body('nonce')
      .isString()
      .isLength({ min: 1 })
      .withMessage('Nonce is required')
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      // Validate request
      const errors = validationResult(req);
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
      const userId = req.walletAuth!.user.id;

      // Link wallet to user
      await walletAuthService.linkWallet(
        userId,
        walletProvider,
        address,
        signature,
        message,
        nonce
      );

      // Create audit log
      const auditRepo = getRepository(WalletAuthAudit);
      const walletRepo = getRepository(WalletAuth);
      
      const walletAuth = await walletRepo.findOne({ 
        where: { address, walletProvider: walletProvider as any }
      });

      if (walletAuth) {
        const audit = WalletAuthAudit.createWalletLinked(
          walletAuth,
          getClientIpAddress(req),
          req.headers['user-agent']
        );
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
    } catch (error) {
      console.error('Error linking wallet:', error);
      res.status(400).json({
        success: false,
        error: 'LINK_ERROR',
        message: error instanceof Error ? error.message : 'Failed to link wallet'
      });
    }
  }
);

/**
 * DELETE /auth/wallet/:address
 * Unlink wallet from account
 */
router.delete('/:address',
  requireWallet,
  [
    param('address')
      .isString()
      .isLength({ min: 26, max: 62 })
      .withMessage('Invalid wallet address')
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      // Validate request
      const errors = validationResult(req);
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
      const userId = req.walletAuth!.user.id;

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
    } catch (error) {
      console.error('Error unlinking wallet:', error);
      res.status(400).json({
        success: false,
        error: 'UNLINK_ERROR',
        message: error instanceof Error ? error.message : 'Failed to unlink wallet'
      });
    }
  }
);

/**
 * GET /auth/wallets
 * Get user's linked wallets
 */
router.get('/wallets',
  requireWallet,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.walletAuth!.user.id;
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
    } catch (error) {
      console.error('Error getting linked wallets:', error);
      res.status(500).json({
        success: false,
        error: 'GET_WALLETS_ERROR',
        message: 'Failed to get linked wallets'
      });
    }
  }
);

/**
 * GET /auth/wallet/sessions
 * Get active wallet sessions
 */
router.get('/sessions',
  requireWallet,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const address = req.walletAuth!.address;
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
    } catch (error) {
      console.error('Error getting wallet sessions:', error);
      res.status(500).json({
        success: false,
        error: 'GET_SESSIONS_ERROR',
        message: 'Failed to get wallet sessions'
      });
    }
  }
);

/**
 * DELETE /auth/wallet/sessions/:sessionId
 * Revoke specific wallet session
 */
router.delete('/sessions/:sessionId',
  requireWallet,
  [
    param('sessionId')
      .isString()
      .isLength({ min: 1 })
      .withMessage('Session ID is required')
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { sessionId } = req.params;
      const success = walletAuthService.revokeSession(sessionId);

      if (success) {
        res.json({
          success: true,
          message: 'Session revoked successfully'
        });
      } else {
        res.status(404).json({
          success: false,
          error: 'SESSION_NOT_FOUND',
          message: 'Session not found or already revoked'
        });
      }
    } catch (error) {
      console.error('Error revoking session:', error);
      res.status(500).json({
        success: false,
        error: 'REVOKE_SESSION_ERROR',
        message: 'Failed to revoke session'
      });
    }
  }
);

/**
 * POST /auth/wallet/sessions/refresh
 * Refresh wallet session
 */
router.post('/sessions/refresh',
  requireWallet,
  [
    body('sessionId')
      .isString()
      .isLength({ min: 1 })
      .withMessage('Session ID is required')
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { sessionId } = req.body;
      
      const refreshResult = await walletAuthService.refreshSession(sessionId);

      res.json({
        success: true,
        data: refreshResult
      });
    } catch (error) {
      console.error('Error refreshing session:', error);
      res.status(400).json({
        success: false,
        error: 'REFRESH_SESSION_ERROR',
        message: error instanceof Error ? error.message : 'Failed to refresh session'
      });
    }
  }
);

/**
 * GET /auth/wallet/stats
 * Get wallet authentication statistics (admin only)
 */
router.get('/stats',
  optionalWalletAuth,
  async (req: Request, res: Response): Promise<void> => {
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
    } catch (error) {
      console.error('Error getting wallet stats:', error);
      res.status(500).json({
        success: false,
        error: 'STATS_ERROR',
        message: 'Failed to get wallet statistics'
      });
    }
  }
);

/**
 * Helper function to get client IP address
 */
function getClientIpAddress(req: Request): string | undefined {
  return (
    req.headers['x-forwarded-for'] as string ||
    req.headers['x-real-ip'] as string ||
    req.connection?.remoteAddress ||
    req.socket?.remoteAddress ||
    undefined
  )?.split(',')[0]?.trim();
}

// Add audit middleware to all routes
router.use(auditWalletAuth);

export default router;