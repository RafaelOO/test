"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const supertest_1 = __importDefault(require("supertest"));
const index_1 = __importDefault(require("../index"));
describe('USP API Server', () => {
    describe('Health Check', () => {
        it('should return health status', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/health')
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                status: 'ok',
                uptime: expect.any(Number),
                services: {
                    bitcoin: expect.any(String),
                    websocket: expect.any(String)
                },
                version: expect.any(String)
            });
        });
    });
    describe('Fee Estimates', () => {
        it('should return current fee estimates', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/fees')
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    instant: expect.any(Number),
                    efficient: expect.any(Number),
                    balanced: expect.any(Number),
                    currentBlockHeight: expect.any(Number),
                    estimatedConfirmationTimes: {
                        instant: expect.any(String),
                        efficient: expect.any(String),
                        balanced: expect.any(String)
                    }
                },
                timestamp: expect.any(String)
            });
        });
    });
    describe('Stamp Creation', () => {
        const validStampRequest = {
            metadata: {
                title: 'Test Artwork',
                artist: 'Test Artist',
                year: 2024,
                description: 'A test artwork',
                contentType: 'image/png',
                fileSize: 1024
            },
            content: Buffer.from('test content').toString('base64'),
            mode: 'BALANCED',
            walletAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'
        };
        it('should create a stamp successfully', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/create')
                .send(validStampRequest)
                .expect('Content-Type', /json/)
                .expect(201);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    id: expect.any(String),
                    txid: expect.any(String),
                    metadata: validStampRequest.metadata,
                    status: 'PENDING',
                    mode: 'BALANCED',
                    fee: expect.any(Number),
                    timestamp: expect.any(String)
                },
                timestamp: expect.any(String)
            });
        });
        it('should reject invalid stamp request', async () => {
            const invalidRequest = {
                ...validStampRequest,
                metadata: {
                    ...validStampRequest.metadata,
                    title: '' // Invalid empty title
                }
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/create')
                .send(invalidRequest)
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: expect.any(String)
                }
            });
        });
        it('should reject invalid wallet address', async () => {
            const invalidRequest = {
                ...validStampRequest,
                walletAddress: 'invalid_address'
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/create')
                .send(invalidRequest)
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: expect.stringContaining('Valid Bitcoin wallet address')
                }
            });
        });
    });
    describe('Wallet Connection', () => {
        it('should connect wallet successfully', async () => {
            const connectRequest = {
                walletType: 'xverse',
                signature: 'mock_signature',
                message: 'mock_message'
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/wallet/connect')
                .send(connectRequest)
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    wallet: {
                        address: expect.any(String),
                        walletType: 'xverse',
                        publicKey: expect.any(String),
                        balance: expect.any(Number)
                    },
                    sessionToken: expect.any(String)
                },
                timestamp: expect.any(String)
            });
        });
        it('should reject invalid wallet type', async () => {
            const invalidRequest = {
                walletType: 'invalid_wallet'
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/wallet/connect')
                .send(invalidRequest)
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: expect.stringContaining('Valid walletType is required')
                }
            });
        });
    });
    describe('Mode Recommendation', () => {
        it('should provide mode recommendation', async () => {
            const recommendRequest = {
                contentSize: 1024,
                contentType: 'image/png',
                urgency: 'medium',
                budget: 'medium'
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/wallet/recommend')
                .send(recommendRequest)
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    recommended: expect.stringMatching(/^(INSTANT|EFFICIENT|BALANCED)$/),
                    confidence: expect.any(Number),
                    reasons: expect.any(Array),
                    alternatives: expect.any(Array)
                },
                timestamp: expect.any(String)
            });
            expect(response.body.data.confidence).toBeGreaterThanOrEqual(0);
            expect(response.body.data.confidence).toBeLessThanOrEqual(1);
        });
        it('should reject invalid urgency level', async () => {
            const invalidRequest = {
                contentSize: 1024,
                contentType: 'image/png',
                urgency: 'invalid',
                budget: 'medium'
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/wallet/recommend')
                .send(invalidRequest)
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: expect.stringContaining('Urgency')
                }
            });
        });
        it('should reject missing contentType', async () => {
            const invalidRequest = {
                contentSize: 1024,
                urgency: 'medium',
                budget: 'medium'
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/wallet/recommend')
                .send(invalidRequest)
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: expect.stringContaining('Content type is required')
                }
            });
        });
        it('should reject empty contentType', async () => {
            const invalidRequest = {
                contentSize: 1024,
                contentType: '',
                urgency: 'medium',
                budget: 'medium'
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/wallet/recommend')
                .send(invalidRequest)
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: expect.stringContaining('Content type is required')
                }
            });
        });
        it('should handle video content recommendations', async () => {
            const videoRequest = {
                contentSize: 5000000, // 5MB video
                contentType: 'video/mp4',
                urgency: 'low',
                budget: 'low'
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/wallet/recommend')
                .send(videoRequest)
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.reasons).toEqual(expect.arrayContaining([
                expect.stringContaining('Video content requires reliable transmission')
            ]));
        });
    });
    describe('Error Handling', () => {
        it('should return 404 for non-existent API endpoints', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/nonexistent')
                .expect('Content-Type', /json/)
                .expect(404);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'NOT_FOUND',
                    message: 'API endpoint not found'
                }
            });
        });
        it('should handle malformed JSON', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/create')
                .set('Content-Type', 'application/json')
                .send('{ invalid json }')
                .expect(400);
            // Express handles malformed JSON with its own error
            expect(response.body).toBeDefined();
        });
    });
    describe('Network Status', () => {
        it('should return network status', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/wallet/network/status')
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    congestion: expect.any(Number),
                    avgFee: expect.any(Number),
                    memPoolSize: expect.any(Number),
                    nextBlockEstimate: expect.any(Number),
                    blockHeight: expect.any(Number),
                    feeEstimates: {
                        instant: expect.any(Number),
                        efficient: expect.any(Number),
                        balanced: expect.any(Number)
                    }
                }
            });
        });
    });
});
//# sourceMappingURL=api.test.js.map