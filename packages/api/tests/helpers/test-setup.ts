import express from 'express';
import request from 'supertest';
import { Server } from 'http';
import { StampDataGenerator, ApiDataGenerator } from '@usp/test-utils';

// Mock database connection
const mockDb = {
  stamps: new Map(),
  users: new Map(),
  transactions: new Map(),
  sessions: new Map()
};

export async function createTestApp() {
  const app = express();
  
  // Middleware
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));
  
  // Mock authentication middleware
  app.use((req: any, res, next) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      
      // Mock JWT validation
      if (token === 'valid-jwt-token' || token.length > 10) {
        req.user = {
          id: 'test-user-id',
          email: 'test@example.com',
          role: 'user'
        };
      }
    }
    next();
  });
  
  // Auth routes
  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    
    if (email === 'test@example.com' && password === 'testpassword') {
      res.json({
        success: true,
        data: {
          token: 'valid-jwt-token',
          user: {
            id: 'test-user-id',
            email: 'test@example.com',
            role: 'user'
          }
        }
      });
    } else {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password'
        }
      });
    }
  });
  
  // Stamps routes
  app.post('/api/stamps', requireAuth, async (req: any, res) => {
    try {
      const { title, description, artistName, imageData, imageType, metadata } = req.body;
      
      // Validation
      if (!title) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Validation failed',
            details: {
              fields: ['title']
            }
          }
        });
      }
      
      if (!imageData) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Image data is required',
            details: {
              fields: ['imageData']
            }
          }
        });
      }
      
      // Validate base64 image data
      try {
        Buffer.from(imageData, 'base64');
      } catch (error) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_IMAGE_DATA',
            message: 'Invalid base64 image data'
          }
        });
      }
      
      // Rate limiting check (simplified)
      const userStamps = Array.from(mockDb.stamps.values()).filter(
        (s: any) => s.userId === req.user.id && 
        Date.now() - new Date(s.createdAt).getTime() < 60000 // 1 minute
      );
      
      if (userStamps.length >= 5) {
        return res.status(429).json({
          success: false,
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many stamps created recently'
          }
        });
      }
      
      // Create stamp
      const stamp = {
        id: `stamp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        title,
        description,
        artistName,
        imageData,
        imageType,
        metadata,
        userId: req.user.id,
        status: 'pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      mockDb.stamps.set(stamp.id, stamp);
      
      // Return stamp without sensitive data
      const responseStamp = { ...stamp };
      delete responseStamp.imageData;
      
      res.status(201).json({
        success: true,
        data: responseStamp
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Internal server error'
        }
      });
    }
  });
  
  app.get('/api/stamps', async (req, res) => {
    try {
      const { page = 1, limit = 20, search, artist, sort = 'createdAt', order = 'desc' } = req.query;
      
      let stamps = Array.from(mockDb.stamps.values());
      
      // Filter deleted stamps
      stamps = stamps.filter((s: any) => !s.deleted);
      
      // Search filter
      if (search) {
        const searchTerm = search.toString().toLowerCase();
        stamps = stamps.filter((s: any) => 
          s.title.toLowerCase().includes(searchTerm) ||
          s.description?.toLowerCase().includes(searchTerm)
        );
      }
      
      // Artist filter
      if (artist) {
        stamps = stamps.filter((s: any) => s.artistName === artist);
      }
      
      // Sort
      stamps.sort((a: any, b: any) => {
        const aVal = a[sort.toString()];
        const bVal = b[sort.toString()];
        
        if (order === 'desc') {
          return new Date(bVal).getTime() - new Date(aVal).getTime();
        } else {
          return new Date(aVal).getTime() - new Date(bVal).getTime();
        }
      });
      
      // Pagination
      const pageNum = parseInt(page.toString());
      const limitNum = parseInt(limit.toString());
      const startIndex = (pageNum - 1) * limitNum;
      const endIndex = startIndex + limitNum;
      
      const paginatedStamps = stamps.slice(startIndex, endIndex);
      
      // Remove sensitive data
      const responseStamps = paginatedStamps.map((s: any) => {
        const stamp = { ...s };
        delete stamp.imageData;
        return stamp;
      });
      
      res.json({
        success: true,
        data: responseStamps,
        metadata: {
          pagination: {
            currentPage: pageNum,
            totalPages: Math.ceil(stamps.length / limitNum),
            totalItems: stamps.length,
            itemsPerPage: limitNum,
            hasNext: endIndex < stamps.length,
            hasPrevious: pageNum > 1
          }
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Internal server error'
        }
      });
    }
  });
  
  app.get('/api/stamps/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const stamp = mockDb.stamps.get(id);
      
      if (!stamp || stamp.deleted) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'STAMP_NOT_FOUND',
            message: 'Stamp not found'
          }
        });
      }
      
      // Remove sensitive data
      const responseStamp = { ...stamp };
      delete responseStamp.imageData;
      
      res.json({
        success: true,
        data: responseStamp
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Internal server error'
        }
      });
    }
  });
  
  app.put('/api/stamps/:id', requireAuth, async (req: any, res) => {
    try {
      const { id } = req.params;
      const stamp = mockDb.stamps.get(id);
      
      if (!stamp) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'STAMP_NOT_FOUND',
            message: 'Stamp not found'
          }
        });
      }
      
      // Check if user owns the stamp
      if (stamp.userId !== req.user.id) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Not authorized to update this stamp'
          }
        });
      }
      
      // Check for immutable fields
      const immutableFields = ['id', 'txId', 'blockHeight', 'createdAt', 'userId'];
      const updateData = req.body;
      
      for (const field of immutableFields) {
        if (field in updateData) {
          return res.status(400).json({
            success: false,
            error: {
              code: 'IMMUTABLE_FIELD_UPDATE',
              message: `Field '${field}' cannot be updated`
            }
          });
        }
      }
      
      // Update stamp
      const updatedStamp = {
        ...stamp,
        ...updateData,
        updatedAt: new Date().toISOString()
      };
      
      mockDb.stamps.set(id, updatedStamp);
      
      // Remove sensitive data
      const responseStamp = { ...updatedStamp };
      delete responseStamp.imageData;
      
      res.json({
        success: true,
        data: responseStamp
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Internal server error'
        }
      });
    }
  });
  
  app.delete('/api/stamps/:id', requireAuth, async (req: any, res) => {
    try {
      const { id } = req.params;
      const stamp = mockDb.stamps.get(id);
      
      if (!stamp) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'STAMP_NOT_FOUND',
            message: 'Stamp not found'
          }
        });
      }
      
      // Check if user owns the stamp
      if (stamp.userId !== req.user.id) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Not authorized to delete this stamp'
          }
        });
      }
      
      // Soft delete
      stamp.deleted = true;
      stamp.deletedAt = new Date().toISOString();
      mockDb.stamps.set(id, stamp);
      
      res.json({
        success: true,
        data: {
          id,
          deleted: true
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Internal server error'
        }
      });
    }
  });
  
  // Webhook endpoints
  app.post('/api/webhooks/transaction-confirmed', async (req, res) => {
    try {
      const { txId, stampId, status, blockHeight, confirmations } = req.body;
      
      const stamp = mockDb.stamps.get(stampId);
      if (stamp) {
        stamp.status = status;
        stamp.txId = txId;
        stamp.blockHeight = blockHeight;
        stamp.confirmations = confirmations;
        stamp.updatedAt = new Date().toISOString();
        
        mockDb.stamps.set(stampId, stamp);
      }
      
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          code: 'WEBHOOK_ERROR',
          message: 'Failed to process webhook'
        }
      });
    }
  });
  
  // Fee estimation endpoint
  app.get('/api/fees/estimate', async (req, res) => {
    res.json({
      success: true,
      data: {
        instant: { satPerByte: 50, estimatedTime: '10 minutes', totalFee: 5000 },
        balanced: { satPerByte: 20, estimatedTime: '30 minutes', totalFee: 2000 },
        efficient: { satPerByte: 5, estimatedTime: '60 minutes', totalFee: 500 }
      }
    });
  });
  
  // Transaction broadcast endpoint
  app.post('/api/transactions/broadcast', requireAuth, async (req, res) => {
    const { psbt, mode = 'balanced' } = req.body;
    
    if (!psbt) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_PSBT',
          message: 'PSBT is required'
        }
      });
    }
    
    // Mock transaction broadcast
    const txId = 'f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16';
    
    res.json({
      success: true,
      data: {
        txId,
        status: 'broadcasted'
      }
    });
  });
  
  // Transaction status endpoint
  app.get('/api/transactions/:txId/status', async (req, res) => {
    const { txId } = req.params;
    
    res.json({
      success: true,
      data: {
        txId,
        status: 'confirmed',
        confirmations: 6,
        blockHeight: 830000
      }
    });
  });
  
  return app;
}

function requireAuth(req: any, res: any, next: any) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required'
      }
    });
  }
  next();
}

export async function cleanupTestData(type?: string) {
  if (type) {
    switch (type) {
      case 'stamps':
        mockDb.stamps.clear();
        break;
      case 'users':
        mockDb.users.clear();
        break;
      case 'transactions':
        mockDb.transactions.clear();
        break;
      case 'sessions':
        mockDb.sessions.clear();
        break;
    }
  } else {
    // Clear all data
    mockDb.stamps.clear();
    mockDb.users.clear();
    mockDb.transactions.clear();
    mockDb.sessions.clear();
  }
}

export function getMockDb() {
  return mockDb;
}

export async function seedTestData() {
  // Create test users
  const testUser = {
    id: 'test-user-id',
    email: 'test@example.com',
    username: 'testuser',
    walletAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
    role: 'user',
    createdAt: new Date().toISOString()
  };
  
  mockDb.users.set(testUser.id, testUser);
  
  // Create test stamps
  const testStamps = StampDataGenerator.generateMultipleStamps(10).map(stamp => ({
    ...stamp,
    userId: testUser.id,
    status: 'confirmed',
    txId: 'f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16',
    blockHeight: 830000
  }));
  
  testStamps.forEach(stamp => {
    mockDb.stamps.set(stamp.id, stamp);
  });
  
  return {
    user: testUser,
    stamps: testStamps
  };
}