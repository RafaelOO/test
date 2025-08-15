"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const supertest_1 = __importDefault(require("supertest"));
const index_1 = __importDefault(require("../index"));
describe('Rate Limiting', () => {
    const agent = supertest_1.default.agent(index_1.default);
    beforeAll(async () => {
        // Wait for server initialization
        await new Promise(resolve => setTimeout(resolve, 1000));
    });
    afterAll(async () => {
        // Clean up any background processes
        await new Promise(resolve => setTimeout(resolve, 100));
    });
    describe('General Rate Limiting', () => {
        it('should allow requests within limit', async () => {
            const response = await agent.get('/api/fees');
            expect(response.status).toBe(200);
            expect(response.headers['x-ratelimit-limit']).toBe('100');
            expect(response.headers['x-ratelimit-remaining']).toBeDefined();
        });
        it('should include rate limit headers', async () => {
            const response = await agent.get('/api/fees');
            expect(response.headers['x-ratelimit-limit']).toBeDefined();
            expect(response.headers['x-ratelimit-remaining']).toBeDefined();
            expect(response.headers['x-ratelimit-reset']).toBeDefined();
            expect(response.headers['x-ratelimit-policy']).toBeDefined();
        });
    });
    describe('Stamp Rate Limiting', () => {
        it('should apply stamps rate limit to stamp creation', async () => {
            const stampData = {
                metadata: {
                    title: 'Test Stamp',
                    artist: 'Test Artist',
                    year: 2024,
                    contentType: 'image/png',
                    fileSize: 1000
                },
                content: Buffer.from('test image data').toString('base64'),
                walletAddress: 'bc1qtest123456789'
            };
            const response = await agent
                .post('/api/stamps/create')
                .send(stampData);
            // Should either succeed or fail validation, but include rate limit headers
            expect(response.headers['x-ratelimit-limit']).toBe('10');
        });
    });
    describe('Query Rate Limiting', () => {
        it('should apply query rate limit to stamp queries', async () => {
            const response = await agent.get('/api/stamps/search');
            expect(response.headers['x-ratelimit-limit']).toBe('200');
            expect(response.headers['x-ratelimit-remaining']).toBeDefined();
        });
    });
    describe('Bitcoin Rate Limiting', () => {
        it('should apply bitcoin rate limit to broadcast', async () => {
            const response = await agent
                .post('/api/bitcoin/broadcast')
                .send({ rawTransaction: 'deadbeef' });
            expect(response.headers['x-ratelimit-limit']).toBe('5');
            expect(response.headers['x-ratelimit-remaining']).toBeDefined();
        });
    });
    describe('Wallet Rate Limiting', () => {
        it('should apply wallet rate limit to connection', async () => {
            const response = await agent
                .post('/api/wallet/connect')
                .send({ walletType: 'xverse' });
            expect(response.headers['x-ratelimit-limit']).toBe('20');
            expect(response.headers['x-ratelimit-remaining']).toBeDefined();
        });
    });
    describe('Health Check', () => {
        it('should report rate limiting health status', async () => {
            const response = await agent.get('/api/health');
            expect(response.status).toBe(200);
            expect(response.body.services.rateLimit).toBeDefined();
            expect(response.body.services.rateLimit.fallback).toBe('available');
            expect(response.body.rateLimits).toBeDefined();
            expect(response.body.rateLimits.general).toBe('100 requests per 15 minutes');
            expect(response.body.rateLimits.stamps).toBe('10 stamps per 15 minutes');
            expect(response.body.rateLimits.bitcoin).toBe('5 bitcoin operations per 15 minutes');
        });
    });
    describe('Rate Limit Enforcement', () => {
        it('should track requests per IP', async () => {
            // Make multiple requests from same IP
            const responses = await Promise.all([
                agent.get('/api/fees'),
                agent.get('/api/fees'),
                agent.get('/api/fees')
            ]);
            // All should succeed (we're well under limits)
            responses.forEach(response => {
                expect(response.status).toBe(200);
                const remaining = response.headers['x-ratelimit-remaining'];
                expect(remaining).toBeDefined();
                expect(parseInt(remaining)).toBeGreaterThanOrEqual(0);
            });
            // The remaining count should decrease
            const firstRemaining = parseInt(responses[0].headers['x-ratelimit-remaining']);
            const lastRemaining = parseInt(responses[2].headers['x-ratelimit-remaining']);
            expect(lastRemaining).toBeLessThan(firstRemaining);
        });
    });
    describe('Graceful Fallback', () => {
        it('should work without Redis (fallback mode)', async () => {
            // The test environment doesn't have Redis running
            // This test verifies that fallback mode is working
            const response = await agent.get('/api/health');
            expect(response.status).toBe(200);
            expect(response.body.services.rateLimit.mode).toBe('fallback');
            expect(response.body.services.rateLimit.fallback).toBe('available');
        });
    });
});
//# sourceMappingURL=rate-limiting.test.js.map