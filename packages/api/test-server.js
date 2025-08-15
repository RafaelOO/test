// Simple test server to verify API functionality
const express = require('express');
const cors = require('cors');
const { createServer } = require('http');

const app = express();
const server = createServer(app);
const port = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    services: {
      bitcoin: 'healthy',
      websocket: 'inactive'
    },
    version: '1.0.0'
  });
});

// Basic fee endpoint
app.get('/api/fees', (req, res) => {
  res.json({
    success: true,
    data: {
      instant: 15000,
      efficient: 8000,
      balanced: 12000,
      currentBlockHeight: 850000,
      estimatedConfirmationTimes: {
        instant: '~10 minutes',
        efficient: '~30 minutes',
        balanced: '~20 minutes'
      }
    },
    timestamp: new Date().toISOString()
  });
});

// Basic stamp creation endpoint
app.post('/api/stamps/create', (req, res) => {
  const { metadata, content, mode = 'BALANCED', walletAddress } = req.body;
  
  if (!metadata || !content || !walletAddress) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Missing required fields'
      },
      timestamp: new Date().toISOString()
    });
  }

  res.status(201).json({
    success: true,
    data: {
      id: `stamp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      txid: Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
      metadata,
      status: 'PENDING',
      mode,
      fee: 12000,
      timestamp: new Date().toISOString(),
      confirmations: 0
    },
    timestamp: new Date().toISOString()
  });
});

// Start server
server.listen(port, () => {
  console.log(`🚀 Test API server running on port ${port}`);
  console.log(`🏥 Health check: http://localhost:${port}/api/health`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down...');
  server.close(() => {
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down...');
  server.close(() => {
    process.exit(0);
  });
});