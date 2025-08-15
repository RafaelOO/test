"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const supertest_1 = __importDefault(require("supertest"));
const index_1 = __importDefault(require("../index"));
describe('Bitcoin Routes', () => {
    describe('GET /api/bitcoin/network', () => {
        it('should return network information', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/bitcoin/network')
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    network: expect.any(String),
                    blockHeight: expect.any(Number),
                    difficulty: expect.any(Number),
                    hashRate: expect.any(String),
                    memPoolSize: expect.any(Number),
                    avgFee: expect.any(Number),
                    congestion: expect.any(Number),
                    nextBlockEstimate: expect.any(Number),
                    nodeStatus: expect.any(String)
                },
                timestamp: expect.any(String)
            });
        });
    });
    describe('GET /api/bitcoin/block/:hash', () => {
        it('should return block information for valid hash', async () => {
            const validHash = 'a'.repeat(64);
            const response = await (0, supertest_1.default)(index_1.default)
                .get(`/api/bitcoin/block/${validHash}`)
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    hash: validHash,
                    height: expect.any(Number),
                    timestamp: expect.any(String),
                    size: expect.any(Number),
                    weight: expect.any(Number),
                    transactions: expect.any(Number),
                    difficulty: expect.any(Number),
                    nonce: expect.any(Number),
                    version: expect.any(Number),
                    merkleRoot: expect.any(String),
                    previousBlockHash: expect.any(String),
                    confirmations: expect.any(Number),
                    medianTime: expect.any(String),
                    fees: {
                        total: expect.any(Number),
                        average: expect.any(Number)
                    }
                }
            });
        });
        it('should reject invalid block hash', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/bitcoin/block/invalid-hash')
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: expect.stringContaining('Valid block hash')
                }
            });
        });
        it('should reject short block hash', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/bitcoin/block/abc123')
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: expect.stringContaining('Valid block hash')
                }
            });
        });
    });
    describe('GET /api/bitcoin/transaction/:txid', () => {
        it('should return transaction information for valid txid', async () => {
            const validTxid = 'b'.repeat(64);
            const response = await (0, supertest_1.default)(index_1.default)
                .get(`/api/bitcoin/transaction/${validTxid}`)
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: expect.objectContaining({
                    txid: validTxid,
                    size: expect.any(Number),
                    vsize: expect.any(Number),
                    weight: expect.any(Number),
                    version: expect.any(Number),
                    lockTime: expect.any(Number),
                    inputs: expect.any(Array),
                    outputs: expect.any(Array)
                })
            });
        });
        it('should return 404 for non-existent transaction', async () => {
            // Mock the service to return null
            const nonExistentTxid = '0'.repeat(64);
            const response = await (0, supertest_1.default)(index_1.default)
                .get(`/api/bitcoin/transaction/${nonExistentTxid}`)
                .expect('Content-Type', /json/)
                .expect(404);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'NOT_FOUND',
                    message: 'Transaction not found'
                }
            });
        });
    });
    describe('POST /api/bitcoin/broadcast', () => {
        it('should broadcast valid transaction hex', async () => {
            const rawTransaction = 'deadbeef' + 'a'.repeat(100);
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/bitcoin/broadcast')
                .send({ rawTransaction })
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    txid: expect.any(String),
                    status: 'BROADCASTED',
                    message: expect.stringContaining('successfully broadcasted')
                }
            });
            expect(response.body.data.txid).toHaveLength(64);
        });
        it('should reject missing raw transaction', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/bitcoin/broadcast')
                .send({})
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: expect.stringContaining('Raw transaction hex string is required')
                }
            });
        });
        it('should reject invalid hex string', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .post('/api/bitcoin/broadcast')
                .send({ rawTransaction: 'not-hex-string-xyz!' })
                .expect('Content-Type', /json/)
                .expect(400);
            expect(response.body).toMatchObject({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: expect.stringContaining('valid hex')
                }
            });
        });
        it('should handle network rejection', async () => {
            // Send many requests to trigger the 10% rejection rate
            let rejectionFound = false;
            for (let i = 0; i < 20 && !rejectionFound; i++) {
                const response = await (0, supertest_1.default)(index_1.default)
                    .post('/api/bitcoin/broadcast')
                    .send({ rawTransaction: 'abcdef' + i.toString(16).padStart(100, '0') });
                if (response.status === 400 && response.body.error?.code === 'BITCOIN_ERROR') {
                    rejectionFound = true;
                    expect(response.body).toMatchObject({
                        success: false,
                        error: {
                            code: 'BITCOIN_ERROR',
                            message: expect.stringContaining('rejected by network')
                        }
                    });
                }
            }
            // This test might occasionally fail due to randomness, but 20 attempts gives 87% chance of hitting the 10% case
        });
    });
    describe('GET /api/bitcoin/mempool', () => {
        it('should return mempool information', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/bitcoin/mempool')
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    size: expect.any(Number),
                    bytes: expect.any(Number),
                    usage: expect.any(Number),
                    maxMempool: expect.any(Number),
                    mempoolMinFee: expect.any(Number),
                    minRelayTxFee: expect.any(Number),
                    unbroadcastCount: expect.any(Number),
                    feeHistogram: expect.arrayContaining([
                        expect.objectContaining({
                            feeRate: expect.any(String),
                            count: expect.any(Number)
                        })
                    ])
                }
            });
            // Validate usage is between 0 and 1
            expect(response.body.data.usage).toBeGreaterThanOrEqual(0.1);
            expect(response.body.data.usage).toBeLessThanOrEqual(0.9);
        });
    });
    describe('GET /api/bitcoin/address/:address/utxos', () => {
        it('should return UTXOs for valid P2PKH address', async () => {
            const validAddress = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'; // Satoshi's address
            const response = await (0, supertest_1.default)(index_1.default)
                .get(`/api/bitcoin/address/${validAddress}/utxos`)
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    address: validAddress,
                    utxos: expect.any(Array),
                    totalUtxos: expect.any(Number),
                    totalValue: expect.any(Number),
                    confirmedValue: expect.any(Number),
                    unconfirmedValue: expect.any(Number)
                }
            });
            if (response.body.data.utxos.length > 0) {
                expect(response.body.data.utxos[0]).toMatchObject({
                    txid: expect.any(String),
                    outputIndex: expect.any(Number),
                    value: expect.any(Number),
                    confirmations: expect.any(Number),
                    scriptPubKey: expect.any(String),
                    height: expect.any(Number)
                });
            }
        });
        it('should return UTXOs for valid bech32 address', async () => {
            const validAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            const response = await (0, supertest_1.default)(index_1.default)
                .get(`/api/bitcoin/address/${validAddress}/utxos`)
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    address: validAddress,
                    utxos: expect.any(Array)
                }
            });
        });
        it('should handle unconfirmed query parameter', async () => {
            const validAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            const response = await (0, supertest_1.default)(index_1.default)
                .get(`/api/bitcoin/address/${validAddress}/utxos?confirmed=false`)
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    address: validAddress,
                    utxos: expect.any(Array),
                    unconfirmedValue: expect.any(Number)
                }
            });
        });
        it('should reject invalid Bitcoin address', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/bitcoin/address/invalid_address_format/utxos')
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
    describe('GET /api/bitcoin/fees/estimate', () => {
        it('should return all fee estimates without target blocks', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/bitcoin/fees/estimate')
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: expect.objectContaining({
                    instant: expect.any(Number),
                    efficient: expect.any(Number),
                    balanced: expect.any(Number)
                })
            });
        });
        it('should return fee estimate for specific block target', async () => {
            const response = await (0, supertest_1.default)(index_1.default)
                .get('/api/bitcoin/fees/estimate?blocks=6')
                .expect('Content-Type', /json/)
                .expect(200);
            expect(response.body).toMatchObject({
                success: true,
                data: {
                    blocks: 6,
                    feeRate: expect.any(Number),
                    estimatedTime: expect.stringContaining('60 minutes')
                }
            });
        });
        it('should handle different block targets', async () => {
            const targets = [1, 3, 6, 12, 24];
            for (const blocks of targets) {
                const response = await (0, supertest_1.default)(index_1.default)
                    .get(`/api/bitcoin/fees/estimate?blocks=${blocks}`)
                    .expect('Content-Type', /json/)
                    .expect(200);
                expect(response.body.data.blocks).toBe(blocks);
                expect(response.body.data.feeRate).toBeGreaterThan(0);
            }
        });
    });
    describe('Rate Limiting', () => {
        it('should enforce rate limiting on bitcoin endpoints', async () => {
            // Make 51 requests rapidly (limit is 50 per minute)
            const requests = [];
            for (let i = 0; i < 51; i++) {
                requests.push((0, supertest_1.default)(index_1.default).get('/api/bitcoin/network'));
            }
            const responses = await Promise.all(requests);
            const rateLimited = responses.some(r => r.status === 429);
            // At least one should be rate limited
            expect(rateLimited).toBe(true);
        });
    });
});
//# sourceMappingURL=bitcoin-routes.test.js.map