"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// Load reflect-metadata for TypeORM decorators
require("reflect-metadata");
// Load environment variables first
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const body_parser_1 = __importDefault(require("body-parser"));
const helmet_1 = __importDefault(require("helmet"));
const http_1 = require("http");
const ws_1 = __importDefault(require("ws"));
const types_1 = require("./types");
const validation_1 = require("./middleware/validation");
const security_1 = require("./middleware/security");
const auth_middleware_1 = require("./middleware/auth.middleware");
const bitcoin_1 = require("./services/bitcoin");
const transaction_updates_1 = require("./websocket/transaction-updates");
const redis_rate_limit_simple_1 = require("./middleware/redis-rate-limit-simple");
const redis_1 = require("./config/redis");
// Import routes
const stamps_1 = __importDefault(require("./routes/stamps"));
const wallet_1 = __importDefault(require("./routes/wallet"));
const bitcoin_2 = __importDefault(require("./routes/bitcoin"));
const oauth_routes_1 = require("./routes/oauth.routes");
const api_1 = __importDefault(require("./routes/api"));
const app = (0, express_1.default)();
const server = (0, http_1.createServer)(app);
const port = process.env.PORT || 3001;
// WebSocket server
const wss = new ws_1.default.Server({ server });
// Security Headers Middleware (Helmet)
app.use((0, helmet_1.default)({
    // Content Security Policy
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "blob:"],
            connectSrc: ["'self'", "ws:", "wss:", "https://api.blockcypher.com", "https://blockstream.info"],
            fontSrc: ["'self'"],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'"],
            frameSrc: ["'none'"],
        }
    },
    // HTTP Strict Transport Security
    hsts: {
        maxAge: 31536000, // 1 year
        includeSubDomains: true,
        preload: true
    },
    // X-Frame-Options
    frameguard: {
        action: 'deny'
    },
    // X-Content-Type-Options
    noSniff: true,
    // X-XSS-Protection
    xssFilter: true,
    // Referrer Policy
    referrerPolicy: {
        policy: ['strict-origin-when-cross-origin']
    },
    // Don't expose powered by header
    hidePoweredBy: true,
    // X-DNS-Prefetch-Control
    dnsPrefetchControl: {
        allow: false
    }
}));
// HTTPS Enforcement Middleware (Production only)
app.use((req, res, next) => {
    // Skip HTTPS enforcement in development
    if (process.env.NODE_ENV !== 'production') {
        return next();
    }
    // Check if the request is secure
    const isSecure = req.secure ||
        req.get('X-Forwarded-Proto') === 'https' ||
        req.get('X-Forwarded-Ssl') === 'on';
    if (!isSecure) {
        // Redirect HTTP to HTTPS
        const httpsUrl = `https://${req.get('host')}${req.url}`;
        return res.redirect(301, httpsUrl);
    }
    next();
});
// Standard Middleware
app.use((0, cors_1.default)(validation_1.corsOptions));
app.use(body_parser_1.default.json({ limit: '50mb' })); // Large limit for stamp content
app.use(body_parser_1.default.urlencoded({ extended: true, limit: '50mb' }));
app.use(validation_1.sanitizeInput);
// Security Middleware
app.use(security_1.securityHeaders);
app.use(security_1.suspiciousActivityCheck);
app.use(security_1.securityRateLimit);
// Request logging middleware
app.use((req, res, next) => {
    const timestamp = new Date().toISOString();
    console.log(`${timestamp} - ${req.method} ${req.path} - IP: ${req.ip}`);
    next();
});
// Health check endpoint with enhanced security monitoring
app.get('/api/health', security_1.enhancedHealthCheck);
// Security dashboard endpoint
app.get('/api/security/dashboard', (0, security_1.auditLog)('security-dashboard'), security_1.getSecurityDashboard);
// Legacy health endpoint (for backward compatibility)
app.get('/api/health/legacy', async (req, res) => {
    try {
        const bitcoinHealthy = await bitcoin_1.bitcoinService.isHealthy();
        const rateLimitHealth = await (0, redis_rate_limit_simple_1.getRateLimitHealth)();
        // Check Redis/ElastiCache health directly
        const redisClient = (0, redis_1.getRedisClient)();
        const redisHealthInfo = redisClient ? await (0, redis_1.checkRedisHealth)(redisClient) : {
            healthy: false,
            security: { status: 'no_connection' },
            performance: { latency: -1 }
        };
        // Determine Redis mode
        let redisMode = 'none';
        let redisEndpoint = 'none';
        if (process.env.ELASTICACHE_ENDPOINT) {
            redisMode = 'elasticache-serverless';
            redisEndpoint = process.env.ELASTICACHE_ENDPOINT;
        }
        else if (process.env.ELASTICACHE_CLUSTER_ENDPOINTS) {
            redisMode = 'elasticache-cluster';
            redisEndpoint = process.env.ELASTICACHE_CLUSTER_ENDPOINTS;
        }
        else if (process.env.REDIS_HOST || process.env.REDIS_URL) {
            redisMode = 'redis-standard';
            redisEndpoint = process.env.REDIS_HOST || process.env.REDIS_URL || 'localhost:6379';
        }
        const health = {
            status: 'ok',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            services: {
                bitcoin: bitcoinHealthy ? 'healthy' : 'unhealthy',
                websocket: wss.clients.size > 0 ? 'active' : 'inactive',
                redis: {
                    status: redisHealthInfo.healthy ? 'healthy' : 'unavailable',
                    mode: redisMode,
                    endpoint: redisEndpoint,
                    fallbackAvailable: true,
                    latency: redisHealthInfo.performance.latency,
                    security: redisHealthInfo.security
                },
                rateLimit: {
                    redis: rateLimitHealth.redis ? 'healthy' : 'unavailable',
                    fallback: rateLimitHealth.fallback ? 'available' : 'unavailable',
                    mode: rateLimitHealth.redis ? 'redis' : 'fallback',
                    fallbackStore: {
                        entries: rateLimitHealth.fallbackStats.size,
                        maxEntries: rateLimitHealth.fallbackStats.maxSize,
                        oldestEntry: rateLimitHealth.fallbackStats.oldestAccess ?
                            new Date(rateLimitHealth.fallbackStats.oldestAccess).toISOString() :
                            'none'
                    }
                }
            },
            version: process.env.npm_package_version || '1.0.0',
            rateLimits: {
                general: '100 requests per 15 minutes',
                stamps: '10 stamps per 15 minutes',
                bitcoin: '5 bitcoin operations per 15 minutes',
                wallet: '20 wallet operations per 15 minutes',
                query: '200 queries per 15 minutes'
            }
        };
        const allHealthy = bitcoinHealthy && rateLimitHealth.fallback; // fallback always available
        res.status(allHealthy ? 200 : 503).json(health);
    }
    catch (error) {
        res.status(503).json({
            status: 'error',
            timestamp: new Date().toISOString(),
            error: 'Health check failed'
        });
    }
});
// API routes - New comprehensive API endpoints
app.use('/api', api_1.default);
// Legacy API routes (for backward compatibility)
app.use('/api/stamps', stamps_1.default);
app.use('/api/wallet', wallet_1.default);
app.use('/api/bitcoin', bitcoin_2.default);
app.use('/api', oauth_routes_1.oauthRoutes);
// Additional utility endpoints
app.get('/api/fees', redis_rate_limit_simple_1.generalRateLimit, auth_middleware_1.optionalAuth, async (req, res, next) => {
    try {
        const feeEstimates = await bitcoin_1.bitcoinService.getFeeEstimates();
        const response = {
            success: true,
            data: feeEstimates,
            timestamp: new Date().toISOString()
        };
        res.json(response);
    }
    catch (error) {
        next(error);
    }
});
app.post('/api/mode/recommend', async (req, res, next) => {
    // This is handled in wallet routes, but adding here for convenience
    res.redirect(307, '/api/wallet/recommend');
});
// 404 handler for API routes
app.use('/api/*', (req, res) => {
    const response = {
        success: false,
        error: {
            code: types_1.APIErrorCode.NOT_FOUND,
            message: 'API endpoint not found',
            details: `${req.method} ${req.path} is not a valid API endpoint`
        },
        timestamp: new Date().toISOString()
    };
    res.status(404).json(response);
});
// Global error handler
app.use((error, req, res, next) => {
    console.error('API Error:', error);
    let statusCode = 500;
    let apiError;
    if (error instanceof types_1.APIError) {
        apiError = error;
        statusCode = error.statusCode;
    }
    else {
        // Handle common error types
        if (error.name === 'ValidationError') {
            apiError = new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, error.message, 400);
        }
        else if (error.name === 'UnauthorizedError') {
            apiError = new types_1.APIError(types_1.APIErrorCode.UNAUTHORIZED, 'Unauthorized access', 401);
        }
        else if (error.type === 'entity.parse.failed' || (error.name === 'SyntaxError' && error.statusCode === 400)) {
            // Handle JSON parsing errors from body-parser
            apiError = new types_1.APIError(types_1.APIErrorCode.VALIDATION_ERROR, 'Invalid JSON format in request body', 400, process.env.NODE_ENV === 'development' ? error.message : undefined);
        }
        else {
            apiError = new types_1.APIError(types_1.APIErrorCode.INTERNAL_ERROR, process.env.NODE_ENV === 'development' ? error.message : 'Internal server error', 500, process.env.NODE_ENV === 'development' ? error.stack : undefined);
        }
        statusCode = apiError.statusCode;
    }
    const response = {
        success: false,
        error: {
            code: apiError.code,
            message: apiError.message,
            details: apiError.details
        },
        timestamp: new Date().toISOString()
    };
    res.status(statusCode).json(response);
});
// WebSocket connection handling
wss.on('connection', (ws, req) => {
    console.log(`WebSocket connected from ${req.socket.remoteAddress}`);
    // Send welcome message
    const welcomeMessage = {
        type: 'SUBSCRIPTION',
        data: { message: 'Connected to USP WebSocket API' },
        timestamp: new Date().toISOString()
    };
    ws.send(JSON.stringify(welcomeMessage));
    // Handle messages from client
    ws.on('message', (data) => {
        try {
            const message = JSON.parse(data.toString());
            handleWebSocketMessage(ws, message);
        }
        catch (error) {
            const errorMessage = {
                type: 'ERROR',
                data: { error: 'Invalid message format' },
                timestamp: new Date().toISOString()
            };
            ws.send(JSON.stringify(errorMessage));
        }
    });
    // Handle connection close
    ws.on('close', () => {
        console.log('WebSocket connection closed');
        transaction_updates_1.transactionUpdateService.unsubscribeAll(ws);
    });
    // Handle errors
    ws.on('error', (error) => {
        console.error('WebSocket error:', error);
    });
});
// WebSocket message handler
function handleWebSocketMessage(ws, message) {
    const { type, data } = message;
    switch (type) {
        case 'SUBSCRIBE_TRANSACTION':
            if (data?.txid) {
                // Subscribe to transaction updates using service
                transaction_updates_1.transactionUpdateService.subscribe(ws, data.txid);
            }
            else {
                const errorMessage = {
                    type: 'ERROR',
                    data: { error: 'Transaction ID is required for subscription' },
                    timestamp: new Date().toISOString()
                };
                ws.send(JSON.stringify(errorMessage));
            }
            break;
        case 'UNSUBSCRIBE_TRANSACTION':
            if (data?.txid) {
                // Unsubscribe from transaction updates using service
                transaction_updates_1.transactionUpdateService.unsubscribe(ws, data.txid);
            }
            else {
                const errorMessage = {
                    type: 'ERROR',
                    data: { error: 'Transaction ID is required for unsubscription' },
                    timestamp: new Date().toISOString()
                };
                ws.send(JSON.stringify(errorMessage));
            }
            break;
        case 'GET_STATUS':
            // Send current server status including WebSocket stats
            const wsStats = transaction_updates_1.transactionUpdateService.getStats();
            const statusMessage = {
                type: 'SUBSCRIPTION',
                data: {
                    clients: wss.clients.size,
                    uptime: process.uptime(),
                    subscriptions: wsStats,
                    timestamp: new Date().toISOString()
                },
                timestamp: new Date().toISOString()
            };
            ws.send(JSON.stringify(statusMessage));
            break;
        default:
            const errorMessage = {
                type: 'ERROR',
                data: { error: `Unknown message type: ${type}` },
                timestamp: new Date().toISOString()
            };
            ws.send(JSON.stringify(errorMessage));
    }
}
// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('SIGTERM received, shutting down gracefully...');
    transaction_updates_1.transactionUpdateService.destroy();
    await (0, redis_rate_limit_simple_1.closeRateLimiter)();
    (0, redis_1.closeRedisConnection)();
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});
process.on('SIGINT', async () => {
    console.log('SIGINT received, shutting down gracefully...');
    transaction_updates_1.transactionUpdateService.destroy();
    await (0, redis_rate_limit_simple_1.closeRateLimiter)();
    (0, redis_1.closeRedisConnection)();
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});
// Validate configuration on startup
function validateStartupConfiguration() {
    console.log('🔍 Validating configuration...');
    const redisValidation = (0, redis_1.validateRedisConfig)();
    // Log Redis configuration status
    console.log(`📊 Redis Configuration:`);
    console.log(`   Mode: ${redisValidation.mode}`);
    if (redisValidation.warnings.length > 0) {
        console.warn('⚠️  Configuration warnings:');
        redisValidation.warnings.forEach(warning => {
            console.warn(`   - ${warning}`);
        });
    }
    if (redisValidation.errors.length > 0) {
        console.error('❌ Configuration errors:');
        redisValidation.errors.forEach(error => {
            console.error(`   - ${error}`);
        });
        if (redisValidation.mode !== 'none') {
            console.error('💥 Critical Redis configuration errors detected!');
            console.error('   Server will continue with fallback rate limiting only.');
        }
    }
    else if (redisValidation.mode !== 'none') {
        console.log('✅ Redis configuration is valid');
    }
    // Log rate limiting configuration
    console.log('🛡️  Rate Limiting Configuration:');
    console.log('   - General: 100 req/15min');
    console.log('   - Stamps: 10 req/15min');
    console.log('   - Bitcoin: 5 req/15min');
    console.log('   - Wallet: 20 req/15min');
    console.log('   - Query: 200 req/15min');
    console.log('✅ Configuration validation complete');
}
// Start server (unless disabled for testing)
if (process.env.DISABLE_SERVER_START !== 'true') {
    server.listen(port, () => {
        console.log(`🚀 Universal Stamps Protocol API server running on port ${port}`);
        console.log(`📡 WebSocket server running on ws://localhost:${port}`);
        console.log(`🏥 Health check: http://localhost:${port}/api/health`);
        console.log(`📖 API docs: http://localhost:${port}/api/`);
        console.log(`🔧 Environment: ${process.env.NODE_ENV || 'development'}`);
        // Validate configuration after server starts
        validateStartupConfiguration();
    });
}
exports.default = app;
//# sourceMappingURL=index.js.map