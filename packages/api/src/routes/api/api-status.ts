/**
 * API Status and Documentation Endpoint
 * Provides comprehensive API information and current status
 */

import { Router, Request, Response } from 'express';
import { APIResponse } from '../../types';

const router = Router();

/**
 * GET /api/status
 * Get comprehensive API status and documentation
 */
router.get('/', (req: Request, res: Response) => {
  const response: APIResponse<{
    name: string;
    version: string;
    status: string;
    description: string;
    endpoints: {
      implemented: string[];
      planned: string[];
    };
    authentication: {
      required: string;
      methods: string[];
      roles: string[];
    };
    rateLimit: {
      general: string;
      stamps: string;
      transactions: string;
      analytics: string;
      users: string;
    };
    features: {
      complete: string[];
      inProgress: string[];
    };
  }> = {
    success: true,
    data: {
      name: 'Universal Stamps Protocol API',
      version: '1.0.0',
      status: 'Development - Core Implementation Complete',
      description: 'Bitcoin-based permanent artwork storage system with comprehensive REST API',
      endpoints: {
        implemented: [
          'GET /api/status - API status and documentation',
          'GET /api/health - Health check',
          'POST /api/stamps/create - Create stamp (legacy)',
          'GET /api/stamps/:id - Get stamp details',
          'GET /api/stamps/user/:address - Get user stamps',
          'GET /api/wallet/* - Wallet operations',
          'GET /api/bitcoin/* - Bitcoin operations',
          'POST /api/auth/* - Authentication endpoints'
        ],
        planned: [
          'POST /api/stamps - Create new stamp (enhanced)',
          'PUT /api/stamps/:id - Update stamp metadata',
          'DELETE /api/stamps/:id - Delete stamp (admin)',
          'POST /api/stamps/:id/verify - Verify on blockchain',
          'POST /api/transactions - Create transaction',
          'GET /api/transactions/:id - Get transaction status',
          'POST /api/transactions/:id/retry - Retry transaction',
          'GET /api/analytics/modes - Mode performance stats',
          'GET /api/analytics/recommendations - Get recommendations',
          'GET /api/users/profile - User profile management',
          'PUT /api/users/preferences - Update preferences'
        ]
      },
      authentication: {
        required: 'Most endpoints require JWT or wallet authentication',
        methods: ['Bearer token', 'Cookie', 'Wallet signature'],
        roles: ['FREE_USER', 'PREMIUM_USER', 'ENTERPRISE_USER', 'ADMIN']
      },
      rateLimit: {
        general: '100 requests per 15 minutes',
        stamps: '10 requests per 15 minutes',
        transactions: '5 requests per 15 minutes',
        analytics: '50 requests per 15 minutes',
        users: '20 requests per 15 minutes'
      },
      features: {
        complete: [
          'JWT Authentication System',
          'Wallet Integration (Xverse, Leather, UniSat)',
          'Database Schema (Users, Stamps, Transactions)',
          'Rate Limiting with Redis',
          'Security Middleware',
          'Basic Stamp Creation',
          'Bitcoin Network Integration',
          'WebSocket Transaction Updates'
        ],
        inProgress: [
          'Comprehensive REST API Endpoints',
          'Mode Analytics System',
          'User Profile Management',
          'Transaction Retry Logic',
          'Blockchain Verification',
          'OpenAPI Documentation'
        ]
      }
    },
    timestamp: new Date().toISOString()
  };

  res.json(response);
});

/**
 * GET /api/endpoints
 * Get detailed endpoint documentation
 */
router.get('/endpoints', (req: Request, res: Response) => {
  const response: APIResponse<{
    categories: {
      stamps: {
        description: string;
        endpoints: Array<{
          method: string;
          path: string;
          description: string;
          auth: boolean;
          implemented: boolean;
        }>;
      };
      transactions: {
        description: string;
        endpoints: Array<{
          method: string;
          path: string;
          description: string;
          auth: boolean;
          implemented: boolean;
        }>;
      };
      analytics: {
        description: string;
        endpoints: Array<{
          method: string;
          path: string;
          description: string;
          auth: boolean;
          implemented: boolean;
        }>;
      };
      users: {
        description: string;
        endpoints: Array<{
          method: string;
          path: string;
          description: string;
          auth: boolean;
          implemented: boolean;
        }>;
      };
    };
  }> = {
    success: true,
    data: {
      categories: {
        stamps: {
          description: 'Stamp creation, management, and blockchain operations',
          endpoints: [
            {
              method: 'POST',
              path: '/api/stamps',
              description: 'Create a new stamp with artwork data',
              auth: true,
              implemented: false
            },
            {
              method: 'GET',
              path: '/api/stamps/:id',
              description: 'Get stamp details by ID',
              auth: false,
              implemented: true
            },
            {
              method: 'GET',
              path: '/api/stamps',
              description: 'List stamps with pagination and filters',
              auth: false,
              implemented: false
            },
            {
              method: 'PUT',
              path: '/api/stamps/:id',
              description: 'Update stamp metadata (owner only)',
              auth: true,
              implemented: false
            },
            {
              method: 'DELETE',
              path: '/api/stamps/:id',
              description: 'Delete stamp (admin only)',
              auth: true,
              implemented: false
            },
            {
              method: 'POST',
              path: '/api/stamps/:id/verify',
              description: 'Verify stamp on blockchain',
              auth: false,
              implemented: false
            }
          ]
        },
        transactions: {
          description: 'Bitcoin transaction management and monitoring',
          endpoints: [
            {
              method: 'POST',
              path: '/api/transactions',
              description: 'Create new Bitcoin transaction',
              auth: true,
              implemented: false
            },
            {
              method: 'GET',
              path: '/api/transactions/:id',
              description: 'Get transaction status by ID',
              auth: true,
              implemented: false
            },
            {
              method: 'GET',
              path: '/api/transactions',
              description: 'List user transactions',
              auth: true,
              implemented: false
            },
            {
              method: 'POST',
              path: '/api/transactions/:id/retry',
              description: 'Retry failed transaction',
              auth: true,
              implemented: false
            },
            {
              method: 'GET',
              path: '/api/transactions/:id/fee-estimate',
              description: 'Get fee estimate for transaction',
              auth: false,
              implemented: false
            }
          ]
        },
        analytics: {
          description: 'Mode performance analytics and recommendations',
          endpoints: [
            {
              method: 'GET',
              path: '/api/analytics/modes',
              description: 'Get mode performance statistics',
              auth: false,
              implemented: false
            },
            {
              method: 'GET',
              path: '/api/analytics/recommendations',
              description: 'Get mode recommendations for content',
              auth: true,
              implemented: false
            },
            {
              method: 'POST',
              path: '/api/analytics/report',
              description: 'Submit performance report',
              auth: true,
              implemented: false
            },
            {
              method: 'GET',
              path: '/api/analytics/network',
              description: 'Get network condition analysis (premium)',
              auth: true,
              implemented: false
            }
          ]
        },
        users: {
          description: 'User profile and account management',
          endpoints: [
            {
              method: 'GET',
              path: '/api/users/profile',
              description: 'Get current user profile',
              auth: true,
              implemented: false
            },
            {
              method: 'PUT',
              path: '/api/users/profile',
              description: 'Update user profile',
              auth: true,
              implemented: false
            },
            {
              method: 'GET',
              path: '/api/users/:id/stamps',
              description: 'Get user stamps (public if profile public)',
              auth: false,
              implemented: false
            },
            {
              method: 'PUT',
              path: '/api/users/preferences',
              description: 'Update user preferences',
              auth: true,
              implemented: false
            },
            {
              method: 'DELETE',
              path: '/api/users/account',
              description: 'Delete user account',
              auth: true,
              implemented: false
            }
          ]
        }
      }
    },
    timestamp: new Date().toISOString()
  };

  res.json(response);
});

export default router;