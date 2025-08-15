import { Router, Request, Response, NextFunction } from 'express';
import { 
  APIResponse, 
  WalletConnection, 
  ConnectWalletRequest,
  FeeEstimate,
  ModeRecommendation,
  ModeRecommendationRequest,
  APIError,
  APIErrorCode
} from '../types';
import { validateWalletConnection, validateModeRecommendation } from '../middleware/validation';
import { bitcoinService } from '../services/bitcoin';
import { 
  walletRateLimit,
  queryRateLimit,
  generalRateLimit 
} from '../middleware/redis-rate-limit-simple';

const router = Router();

// Mock wallet connections storage (in production, use Redis or database)
const walletConnections = new Map<string, WalletConnection>();

/**
 * POST /api/wallet/connect
 * Connect a wallet and establish session
 */
router.post('/connect',
  walletRateLimit,
  validateWalletConnection,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { walletType, signature, message } = req.body as ConnectWalletRequest;

      // Mock wallet connection - in production, verify signature
      const mockAddress = `bc1q${Math.random().toString(36).substr(2, 50)}`;
      const mockBalance = Math.floor(Math.random() * 1000000) + 50000; // 50k-1050k sats
      
      const walletConnection: WalletConnection = {
        address: mockAddress,
        walletType,
        publicKey: `0x${Math.random().toString(16).substr(2, 64)}`, // Mock public key
        balance: mockBalance
      };

      // Store connection (in production, create JWT token)
      walletConnections.set(mockAddress, walletConnection);

      const response: APIResponse<{
        wallet: WalletConnection;
        sessionToken: string;
      }> = {
        success: true,
        data: {
          wallet: walletConnection,
          sessionToken: `session_${Date.now()}_${Math.random().toString(36).substr(2, 16)}`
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
 * GET /api/wallet/:address/balance
 * Get wallet balance
 */
router.get('/:address/balance',
  queryRateLimit,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { address } = req.params;
      
      const connection = walletConnections.get(address);
      if (!connection) {
        throw new APIError(APIErrorCode.NOT_FOUND, 'Wallet not connected', 404);
      }

      // Mock balance check - in production, query Bitcoin node
      const currentBalance = Math.floor(Math.random() * 1000000) + 50000;

      const response: APIResponse<{
        address: string;
        balance: number;
        confirmedBalance: number;
        unconfirmedBalance: number;
      }> = {
        success: true,
        data: {
          address,
          balance: currentBalance,
          confirmedBalance: currentBalance - 1000,
          unconfirmedBalance: 1000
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
 * GET /api/wallet/:address/history
 * Get wallet transaction history
 */
router.get('/:address/history',
  queryRateLimit,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { address } = req.params;
      const { limit = '20', offset = '0' } = req.query;

      // Mock transaction history
      const mockHistory = Array.from({ length: 50 }, (_, i) => ({
        txid: Array.from({ length: 64 }, () => 
          Math.floor(Math.random() * 16).toString(16)
        ).join(''),
        type: Math.random() > 0.5 ? 'sent' : 'received',
        amount: Math.floor(Math.random() * 100000) + 1000,
        timestamp: new Date(Date.now() - i * 3600000).toISOString(),
        confirmations: Math.floor(Math.random() * 10) + 1,
        fee: Math.random() > 0.5 ? Math.floor(Math.random() * 5000) + 500 : 0
      }));

      const limitNum = parseInt(limit as string, 10);
      const offsetNum = parseInt(offset as string, 10);
      const paginatedHistory = mockHistory.slice(offsetNum, offsetNum + limitNum);

      const response: APIResponse = {
        success: true,
        data: {
          transactions: paginatedHistory,
          total: mockHistory.length,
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
 * POST /api/wallet/disconnect
 * Disconnect wallet session
 */
router.post('/disconnect',
  walletRateLimit,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { address } = req.body;

      if (!address) {
        throw new APIError(APIErrorCode.VALIDATION_ERROR, 'Wallet address is required');
      }

      const wasConnected = walletConnections.has(address);
      walletConnections.delete(address);

      const response: APIResponse<{ disconnected: boolean }> = {
        success: true,
        data: { disconnected: wasConnected },
        timestamp: new Date().toISOString()
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/fees
 * Get current fee estimates
 */
router.get('/fees',
  queryRateLimit,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const feeEstimates = await bitcoinService.getFeeEstimates();

      const response: APIResponse<FeeEstimate> = {
        success: true,
        data: feeEstimates,
        timestamp: new Date().toISOString()
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/mode/recommend
 * Get smart mode recommendation
 */
router.post('/recommend',
  generalRateLimit,
  validateModeRecommendation,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { contentSize, contentType, urgency, budget, networkConditions } = req.body as ModeRecommendationRequest;

      // Mock smart mode recommendation algorithm
      const networkData = networkConditions || bitcoinService.getNetworkConditions();
      
      let recommendedMode: 'INSTANT' | 'EFFICIENT' | 'BALANCED';
      let confidence: number;
      let reasons: string[] = [];

      // Simple recommendation logic (in production, would use ML model)
      const isLargeFile = contentSize > 1000000; // 1MB threshold
      const isImageContent = contentType.startsWith('image/');
      const isVideoContent = contentType.startsWith('video/');
      
      if (urgency === 'high' && budget !== 'low') {
        recommendedMode = 'INSTANT';
        confidence = 0.9;
        reasons = ['High urgency specified', 'Budget allows for premium fees'];
      } else if (budget === 'low' && urgency === 'low') {
        recommendedMode = 'EFFICIENT';
        confidence = 0.85;
        reasons = ['Low budget specified', 'Low urgency allows for slower confirmation'];
      } else {
        recommendedMode = 'BALANCED';
        confidence = 0.75;
        reasons = ['Moderate requirements', 'Best balance of cost and speed'];
      }

      // Adjust based on content characteristics
      if (isLargeFile) {
        reasons.push(`Large file size (${Math.round(contentSize / 1024 / 1024)}MB) detected`);
        if (recommendedMode === 'EFFICIENT' && budget !== 'low') {
          recommendedMode = 'BALANCED';
          confidence += 0.05;
          reasons.push('Upgraded to BALANCED for better large file handling');
        }
      }

      if (isVideoContent) {
        reasons.push('Video content requires reliable transmission');
        if (recommendedMode === 'EFFICIENT') {
          confidence -= 0.1;
        }
      }

      if (isImageContent && contentSize < 500000) { // Small images
        reasons.push('Small image content is suitable for any mode');
        if (recommendedMode === 'BALANCED') {
          confidence += 0.05;
        }
      }

      // Adjust based on network conditions
      if (networkData.congestion > 0.7) {
        reasons.push('High network congestion detected');
        if (recommendedMode === 'EFFICIENT') {
          confidence -= 0.1;
        }
      }

      // Generate alternatives
      const alternatives = [
        {
          mode: 'INSTANT' as const,
          score: urgency === 'high' ? 0.9 : 0.6,
          tradeoffs: ['Higher fees', 'Faster confirmation (~10 min)']
        },
        {
          mode: 'EFFICIENT' as const,
          score: budget === 'low' ? 0.9 : 0.7,
          tradeoffs: ['Lower fees', 'Slower confirmation (~30 min)']
        },
        {
          mode: 'BALANCED' as const,
          score: 0.8,
          tradeoffs: ['Medium fees', 'Medium confirmation time (~20 min)']
        }
      ].filter(alt => alt.mode !== recommendedMode);

      const recommendation: ModeRecommendation = {
        recommended: recommendedMode,
        confidence: Math.max(0.1, Math.min(1.0, confidence)),
        reasons,
        alternatives
      };

      const response: APIResponse<ModeRecommendation> = {
        success: true,
        data: recommendation,
        timestamp: new Date().toISOString()
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/network/status
 * Get Bitcoin network status and conditions
 */
router.get('/network/status',
  queryRateLimit,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const networkConditions = bitcoinService.getNetworkConditions();
      const feeEstimates = await bitcoinService.getFeeEstimates();

      const response: APIResponse = {
        success: true,
        data: {
          ...networkConditions,
          blockHeight: feeEstimates.currentBlockHeight,
          feeEstimates: {
            instant: feeEstimates.instant,
            efficient: feeEstimates.efficient,
            balanced: feeEstimates.balanced
          }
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