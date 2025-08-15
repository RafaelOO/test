"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const supertest_1 = __importDefault(require("supertest"));
const index_1 = __importDefault(require("../index"));
describe('Stamps Routes', () => {
    describe('POST /api/stamps/batch', () => {
        it('should create multiple stamps in batch', async () => {
            const batchRequest = {
                stamps: [
                    {
                        metadata: {
                            title: 'Batch Artwork 1',
                            artist: 'Test Artist',
                            year: 2024,
                            description: 'First batch artwork',
                            contentType: 'image/png',
                            fileSize: 1024
                        },
                        content: Buffer.from('test content 1').toString('base64'),
                        mode: 'EFFICIENT'
                    },
                    {
                        metadata: {
                            title: 'Batch Artwork 2',
                            artist: 'Test Artist',
                            year: 2024,
                            description: 'Second batch artwork',
                            contentType: 'image/jpeg',
                            fileSize: 2048
                        },
                        content: Buffer.from('test content 2').toString('base64'),
                        mode: 'INSTANT'
                    }
                ],
                walletAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/batch')
                .send(batchRequest)
                .expect('Content-Type', /json/)
                .expect(201);
            expect(response.body).toMatchObject({
                success: true,
                data: expect.arrayContaining([
                    expect.objectContaining({
                        id: expect.any(String),
                        txid: expect.any(String),
                        metadata: expect.objectContaining({
                            title: 'Batch Artwork 1'
                        }),
                        status: 'PENDING'
                    }),
                    expect.objectContaining({
                        id: expect.any(String),
                        txid: expect.any(String),
                        metadata: expect.objectContaining({
                            title: 'Batch Artwork 2'
                        }),
                        status: 'PENDING'
                    })
                ])
            });
            expect(response.body.data).toHaveLength(2);
        });
        it('should reject batch with invalid stamps', async () => {
            const invalidBatchRequest = {
                stamps: [
                    {
                        metadata: {
                            // Missing required title
                            artist: 'Test Artist'
                        },
                        content: Buffer.from('test').toString('base64')
                    }
                ],
                walletAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/batch')
                .send(invalidBatchRequest)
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
        it('should reject batch without wallet address', async () => {
            const batchRequest = {
                stamps: [
                    {
                        metadata: {
                            title: 'Test',
                            artist: 'Artist',
                            year: 2024
                        },
                        content: Buffer.from('test').toString('base64')
                    }
                ]
                // Missing walletAddress
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/batch')
                .send(batchRequest)
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body.success).toBe(false);
        });
        it('should reject empty batch', async () => {
            const emptyBatchRequest = {
                stamps: [],
                walletAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/batch')
                .send(emptyBatchRequest)
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR'
                }
            });
        });
    });
    describe('GET /api/stamps/:id', () => {
        it('should retrieve stamp by ID', async () => {
            const stampId = 'stamp_123456789';
            const response = await (0, supertest_1.default)(index_1.default)
                .get(`/api/stamps/${stampId}`)
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    id: stampId,
                    txid: expect.any(String),
                    metadata: expect.any(Object),
                    status: expect.any(String),
                    mode: expect.any(String),
                    fee: expect.any(Number),
                    timestamp: expect.any(String)
                }
            });
        });
        it('should return 404 for non-existent stamp', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/stamps/nonexistent_stamp_id')
                .expect('Content-Type', /json/)
                .expect(404);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'NOT_FOUND',
                    message: 'Stamp not found'
                }
            });
        });
        it('should handle empty stamp ID', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/stamps/')
                .expect(404); // This will hit the 404 handler for missing route
        });
    });
    describe('GET /api/stamps/transaction/:txid', () => {
        it('should retrieve stamp by transaction ID', async () => {
            const validTxid = 'c'.repeat(64);
            const response = await (0, supertest_1.default)(index_1.default)
                .get(`/api/stamps/transaction/${validTxid}`)
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    id: expect.any(String),
                    txid: validTxid,
                    metadata: expect.any(Object),
                    status: expect.any(String),
                    mode: expect.any(String),
                    fee: expect.any(Number),
                    timestamp: expect.any(String)
                }
            });
        });
        it('should return 404 for non-existent transaction', async () => {
            const nonExistentTxid = '0'.repeat(64);
            const response = await (0, supertest_1.default)(index_1.default)
                .get(`/api/stamps/transaction/${nonExistentTxid}`)
                .expect('Content-Type', /json/)
                .expect(404);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'NOT_FOUND',
                    message: expect.stringContaining('Stamp not found')
                }
            });
        });
        it('should reject invalid transaction ID format', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/stamps/transaction/invalid-txid')
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: expect.stringContaining('Valid transaction ID')
                }
            });
        });
    });
    describe('GET /api/stamps/history/:address', () => {
        it('should retrieve stamp history for address', async () => {
            const validAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            const response = await (0, supertest_1.default)(index_1.default)
                .get(`/api/stamps/history/${validAddress}`)
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    address: validAddress,
                    stamps: expect.any(Array),
                    totalStamps: expect.any(Number),
                    totalFees: expect.any(Number)
                }
            });
            if (response.body.data.stamps.length > 0) {
                expect(response.body.data.stamps[0]).toMatchObject({
                    id: expect.any(String),
                    txid: expect.any(String),
                    metadata: expect.any(Object),
                    status: expect.any(String),
                    timestamp: expect.any(String)
                });
            }
        });
        it('should support pagination parameters', async () => {
            const validAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            const response = await (0, supertest_1.default)(index_1.default)
                .get(`/api/stamps/history/${validAddress}?limit=5&offset=10`)
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    address: validAddress,
                    stamps: expect.any(Array),
                    pagination: {
                        limit: 5,
                        offset: 10,
                        total: expect.any(Number)
                    }
                }
            });
        });
        it('should reject invalid address format', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/stamps/history/invalid_address')
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: expect.stringContaining('Invalid Bitcoin address')
                }
            });
        });
    });
    describe('POST /api/stamps/verify', () => {
        it('should verify stamp authenticity', async () => {
            const verifyRequest = {
                stampId: 'stamp_123456789',
                signature: 'mock_signature_data',
                publicKey: 'mock_public_key'
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/verify')
                .send(verifyRequest)
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    valid: expect.any(Boolean),
                    stampId: verifyRequest.stampId,
                    verificationDetails: expect.any(Object)
                }
            });
        });
        it('should reject verification without required fields', async () => {
            const incompleteRequest = {
                stampId: 'stamp_123456789'
                // Missing signature and publicKey
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/verify')
                .send(incompleteRequest)
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR'
                }
            });
        });
    });
    describe('DELETE /api/stamps/:id', () => {
        it('should delete stamp with authorization', async () => {
            const stampId = 'stamp_to_delete';
            const response = await (0, supertest_1.default)(index_1.default)
                .delete(`/api/stamps/${stampId}`)
                .set('Authorization', 'Bearer mock_token')
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    message: expect.stringContaining('deleted'),
                    stampId
                }
            });
        });
        it('should reject deletion without authorization', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .delete('/api/stamps/stamp_123')
                .expect('Content-Type', /json/)
                .expect(401);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'UNAUTHORIZED'
                }
            });
        });
    });
    describe('Rate Limiting', () => {
        it('should enforce rate limiting on stamp creation', async () => {
            const validRequest = {
                metadata: {
                    title: 'Rate Test',
                    artist: 'Test',
                    year: 2024
                },
                content: Buffer.from('test').toString('base64'),
                walletAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'
            };
            // Make 11 requests rapidly (limit is 10 per minute)
            const requests = [];
            for (let i = 0; i < 11; i++) {
                requests.push((0, supertest_1.default)(index_1.default)
                    .post('/api/stamps/create')
                    .send(validRequest));
            }
            const responses = await Promise.all(requests);
            const rateLimited = responses.some(r => r.status === 429);
            // At least one should be rate limited
            expect(rateLimited).toBe(true);
        });
    });
    describe('Error Handling', () => {
        it('should handle invalid base64 content gracefully', async () => {
            const invalidRequest = {
                metadata: {
                    title: 'Test',
                    artist: 'Artist',
                    year: 2024
                },
                content: 'not-valid-base64!@#$%',
                walletAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'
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
                    message: expect.stringContaining('Invalid base64')
                }
            });
        });
        it('should validate content size limits', async () => {
            // Create content larger than 10MB limit
            const largeContent = Buffer.alloc(11 * 1024 * 1024).toString('base64');
            const oversizedRequest = {
                metadata: {
                    title: 'Large File',
                    artist: 'Test',
                    year: 2024,
                    fileSize: 11 * 1024 * 1024
                },
                content: largeContent,
                walletAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/create')
                .send(oversizedRequest)
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: expect.stringContaining('size')
                }
            });
        });
    });
});
//# sourceMappingURL=stamps-routes.test.js.map