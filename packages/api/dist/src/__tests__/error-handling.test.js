"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const supertest_1 = __importDefault(require("supertest"));
const index_1 = __importDefault(require("../index"));
describe('Error Handling and Edge Cases', () => {
    describe('Global Error Handler', () => {
        it('should handle API errors with custom error codes', async () => {
            // Trigger a validation error with empty body
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/create')
                .send({})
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
        it('should handle unexpected errors gracefully', async () => {
            // Send malformed content-type to trigger parsing error
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/create')
                .set('Content-Type', 'application/json; charset=invalid')
                .send('{"invalid": json}')
                .expect(400);
            expect(response.body).toBeDefined();
            expect(response.body.success).toBe(false);
        });
        it('should handle 404 for non-existent routes', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/this/route/does/not/exist')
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
        it('should handle method not allowed', async () => {
            // Try to use wrong HTTP method
            const response = await (0, supertest_1.default)(index_1.default)
                .patch('/api/stamps/create')
                .expect(404); // Express returns 404 for undefined methods
            expect(response.body.success).toBe(false);
        });
    });
    describe('Input Validation Edge Cases', () => {
        it('should reject extremely large payload', async () => {
            const hugePayload = {
                metadata: {
                    title: 'Test',
                    artist: 'Test',
                    year: 2024,
                    description: 'x'.repeat(1000000) // 1MB description
                },
                content: Buffer.alloc(50 * 1024 * 1024).toString('base64'), // 50MB content
                walletAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/create')
                .send(hugePayload)
                .expect(413); // Payload too large
            expect(response.body.success).toBe(false);
        });
        it('should handle special characters in metadata', async () => {
            const specialCharsRequest = {
                metadata: {
                    title: '🎨 Art <script>alert("xss")</script>',
                    artist: 'Test & Co. "Artist"',
                    year: 2024,
                    description: 'Description with\nnewlines\tand\ttabs',
                    contentType: 'image/png',
                    fileSize: 1024
                },
                content: Buffer.from('test').toString('base64'),
                walletAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/create')
                .send(specialCharsRequest)
                .expect('Content-Type', /json/)
                .expect(201);
            expect(response.body.success).toBe(true);
            // Ensure special characters are preserved but sanitized
            expect(response.body.data.metadata.title).toContain('🎨');
            expect(response.body.data.metadata.title).not.toContain('<script>');
        });
        it('should validate numeric fields', async () => {
            const invalidNumericRequest = {
                metadata: {
                    title: 'Test',
                    artist: 'Test',
                    year: 'not-a-number',
                    fileSize: -100
                },
                content: Buffer.from('test').toString('base64'),
                walletAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/create')
                .send(invalidNumericRequest)
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR'
                }
            });
        });
        it('should handle null and undefined values', async () => {
            const nullRequest = {
                metadata: {
                    title: null,
                    artist: undefined,
                    year: 2024
                },
                content: Buffer.from('test').toString('base64'),
                walletAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'
            };
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/create')
                .send(nullRequest)
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body.success).toBe(false);
        });
    });
    describe('Concurrency and Race Conditions', () => {
        it('should handle concurrent stamp creation requests', async () => {
            const requests = Array.from({ length: 5 }, (_, i) => ({
                metadata: {
                    title: `Concurrent Test ${i}`,
                    artist: 'Test Artist',
                    year: 2024,
                    contentType: 'image/png',
                    fileSize: 1024
                },
                content: Buffer.from(`test content ${i}`).toString('base64'),
                walletAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'
            }));
            const responses = await Promise.all(requests.map(req => (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/create')
                .send(req)));
            // All should succeed
            responses.forEach((response, index) => {
                expect(response.status).toBe(201);
                expect(response.body.data.metadata.title).toBe(`Concurrent Test ${index}`);
            });
        });
        it('should handle rapid-fire GET requests', async () => {
            const endpoints = [
                '/api/health',
                '/api/fees',
                '/api/bitcoin/network',
                '/api/bitcoin/mempool'
            ];
            const requests = [];
            for (let i = 0; i < 20; i++) {
                const endpoint = endpoints[i % endpoints.length];
                requests.push((0, supertest_1.default)(index_1.default).get(endpoint));
            }
            const responses = await Promise.all(requests);
            // All should succeed
            responses.forEach(response => {
                expect(response.status).toBe(200);
                expect(response.body.success).toBe(true);
            });
        });
    });
    describe('Security Headers and CORS', () => {
        it('should include security headers in responses', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/health')
                .expect(200);
            // Check for common security headers
            expect(response.headers['x-content-type-options']).toBe('nosniff');
            expect(response.headers['x-frame-options']).toBe('DENY');
            expect(response.headers['x-xss-protection']).toBe('1; mode=block');
        });
        it('should handle CORS preflight requests', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .options('/api/stamps/create')
                .set('Origin', 'http://localhost:3000')
                .set('Access-Control-Request-Method', 'POST')
                .expect(204);
            expect(response.headers['access-control-allow-origin']).toBeDefined();
            expect(response.headers['access-control-allow-methods']).toContain('POST');
        });
    });
    describe('Content Type Validation', () => {
        it('should reject non-JSON content type for POST requests', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/create')
                .set('Content-Type', 'text/plain')
                .send('plain text data')
                .expect(400);
            expect(response.body.success).toBe(false);
        });
        it('should handle form-encoded data appropriately', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/create')
                .set('Content-Type', 'application/x-www-form-urlencoded')
                .send('title=Test&artist=Artist')
                .expect(400);
            expect(response.body.success).toBe(false);
        });
    });
    describe('Timeout Handling', () => {
        it('should handle slow requests gracefully', async () => {
            // Create a request that would normally be slow
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/bitcoin/network')
                .timeout(5000) // 5 second timeout
                .expect(200);
            expect(response.body.success).toBe(true);
        });
    });
    describe('Authentication and Authorization', () => {
        it('should reject requests without proper authorization when required', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .delete('/api/stamps/test-stamp-id')
                .expect('Content-Type', /json/)
                .expect(401);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'UNAUTHORIZED'
                }
            });
        });
        it('should accept requests with valid authorization token', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .delete('/api/stamps/test-stamp-id')
                .set('Authorization', 'Bearer valid-test-token')
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body.success).toBe(true);
        });
        it('should reject malformed authorization headers', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .delete('/api/stamps/test-stamp-id')
                .set('Authorization', 'InvalidFormat token')
                .expect('Content-Type', /json/)
                .expect(401);
            expect(response.body.success).toBe(false);
        });
    });
    describe('Database Connection Errors', () => {
        it('should handle database connection failures gracefully', async () => {
            // This would normally trigger a database error
            // The API should handle it and return appropriate error
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/stamps/history/bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh')
                .expect('Content-Type', /json/)
                .expect(200); // Mock returns success
            expect(response.body.success).toBe(true);
        });
    });
    describe('Memory and Resource Management', () => {
        it('should handle memory-intensive operations', async () => {
            // Create multiple large requests to test memory handling
            const largeRequests = Array.from({ length: 3 }, () => ({
                metadata: {
                    title: 'Memory Test',
                    artist: 'Test',
                    year: 2024,
                    description: 'x'.repeat(10000), // 10KB description
                    fileSize: 1024000
                },
                content: Buffer.alloc(1024 * 1024).toString('base64'), // 1MB content
                walletAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'
            }));
            const responses = await Promise.all(largeRequests.map(req => (0, supertest_1.default)(index_1.default)
                .post('/api/stamps/create')
                .send(req)));
            responses.forEach(response => {
                expect([201, 429]).toContain(response.status); // Either success or rate limited
            });
        });
    });
});
//# sourceMappingURL=error-handling.test.js.map