"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const ws_1 = __importDefault(require("ws"));
const transaction_updates_1 = require("../websocket/transaction-updates");
describe('WebSocket Functionality', () => {
    let ws;
    let service;
    const wsPort = 8081;
    const wsUrl = `ws://localhost:${wsPort}`;
    beforeAll(() => {
        // Initialize WebSocket service
        service = new transaction_updates_1.TransactionUpdateService(wsPort);
    });
    afterEach(() => {
        if (ws && ws.readyState === ws_1.default.OPEN) {
            ws.close();
        }
    });
    afterAll(() => {
        service.close();
    });
    describe('WebSocket Connection', () => {
        it('should establish WebSocket connection', (done) => {
            ws = new ws_1.default(wsUrl);
            ws.on('open', () => {
                expect(ws.readyState).toBe(ws_1.default.OPEN);
                done();
            });
            ws.on('error', (error) => {
                done(error);
            });
        });
        it('should receive welcome message on connection', (done) => {
            ws = new ws_1.default(wsUrl);
            ws.on('message', (data) => {
                const message = JSON.parse(data.toString());
                expect(message).toMatchObject({
                    type: 'connected',
                    message: expect.stringContaining('Connected')
                });
                done();
            });
        });
        it('should handle subscription to transaction updates', (done) => {
            ws = new ws_1.default(wsUrl);
            ws.on('open', () => {
                const subscribeMessage = {
                    type: 'subscribe',
                    txid: 'a'.repeat(64)
                };
                ws.send(JSON.stringify(subscribeMessage));
            });
            ws.on('message', (data) => {
                const message = JSON.parse(data.toString());
                if (message.type === 'subscribed') {
                    expect(message).toMatchObject({
                        type: 'subscribed',
                        txid: 'a'.repeat(64),
                        message: expect.stringContaining('Subscribed')
                    });
                    done();
                }
            });
        });
        it('should handle unsubscription from transaction', (done) => {
            ws = new ws_1.default(wsUrl);
            const txid = 'b'.repeat(64);
            ws.on('open', () => {
                // First subscribe
                ws.send(JSON.stringify({ type: 'subscribe', txid }));
            });
            ws.on('message', (data) => {
                const message = JSON.parse(data.toString());
                if (message.type === 'subscribed') {
                    // Then unsubscribe
                    ws.send(JSON.stringify({ type: 'unsubscribe', txid }));
                }
                else if (message.type === 'unsubscribed') {
                    expect(message).toMatchObject({
                        type: 'unsubscribed',
                        txid,
                        message: expect.stringContaining('Unsubscribed')
                    });
                    done();
                }
            });
        });
        it('should broadcast transaction updates to subscribers', (done) => {
            ws = new ws_1.default(wsUrl);
            const txid = 'c'.repeat(64);
            ws.on('open', () => {
                ws.send(JSON.stringify({ type: 'subscribe', txid }));
            });
            ws.on('message', (data) => {
                const message = JSON.parse(data.toString());
                if (message.type === 'subscribed') {
                    // Simulate transaction update
                    service.broadcastUpdate(txid, {
                        confirmations: 1,
                        status: 'CONFIRMED',
                        blockHeight: 850001
                    });
                }
                else if (message.type === 'transaction-update') {
                    expect(message).toMatchObject({
                        type: 'transaction-update',
                        txid,
                        data: {
                            confirmations: 1,
                            status: 'CONFIRMED',
                            blockHeight: 850001
                        }
                    });
                    done();
                }
            });
        });
        it('should handle invalid message format', (done) => {
            ws = new ws_1.default(wsUrl);
            ws.on('open', () => {
                ws.send('invalid json message');
            });
            ws.on('message', (data) => {
                const message = JSON.parse(data.toString());
                if (message.type === 'error') {
                    expect(message).toMatchObject({
                        type: 'error',
                        message: expect.stringContaining('Invalid message format')
                    });
                    done();
                }
            });
        });
        it('should handle unknown message type', (done) => {
            ws = new ws_1.default(wsUrl);
            ws.on('open', () => {
                ws.send(JSON.stringify({ type: 'unknown-type' }));
            });
            ws.on('message', (data) => {
                const message = JSON.parse(data.toString());
                if (message.type === 'error') {
                    expect(message).toMatchObject({
                        type: 'error',
                        message: expect.stringContaining('Unknown message type')
                    });
                    done();
                }
            });
        });
        it('should handle multiple simultaneous connections', async () => {
            const connections = await Promise.all(Array.from({ length: 5 }, () => {
                return new Promise((resolve, reject) => {
                    const client = new ws_1.default(wsUrl);
                    client.on('open', () => resolve(client));
                    client.on('error', reject);
                });
            }));
            expect(connections).toHaveLength(5);
            connections.forEach(client => {
                expect(client.readyState).toBe(ws_1.default.OPEN);
                client.close();
            });
        });
        it('should clean up subscriptions on disconnect', (done) => {
            const txid = 'd'.repeat(64);
            const client1 = new ws_1.default(wsUrl);
            const client2 = new ws_1.default(wsUrl);
            client1.on('open', () => {
                client1.send(JSON.stringify({ type: 'subscribe', txid }));
            });
            client1.on('message', (data) => {
                const message = JSON.parse(data.toString());
                if (message.type === 'subscribed') {
                    // Close first client
                    client1.close();
                    // Second client should be able to subscribe
                    client2.on('open', () => {
                        client2.send(JSON.stringify({ type: 'subscribe', txid }));
                    });
                    client2.on('message', (data) => {
                        const msg = JSON.parse(data.toString());
                        if (msg.type === 'subscribed') {
                            expect(msg.txid).toBe(txid);
                            client2.close();
                            done();
                        }
                    });
                }
            });
        });
    });
    describe('Transaction Status Updates', () => {
        it('should send periodic status updates for subscribed transactions', (done) => {
            ws = new ws_1.default(wsUrl);
            const txid = 'e'.repeat(64);
            const updates = [];
            ws.on('open', () => {
                ws.send(JSON.stringify({ type: 'subscribe', txid }));
            });
            ws.on('message', (data) => {
                const message = JSON.parse(data.toString());
                if (message.type === 'transaction-update') {
                    updates.push(message);
                    if (updates.length >= 2) {
                        // Should receive multiple updates
                        expect(updates.length).toBeGreaterThanOrEqual(2);
                        expect(updates[0].txid).toBe(txid);
                        done();
                    }
                }
            });
        }, 10000); // Extend timeout for periodic updates
        it('should handle batch subscription', (done) => {
            ws = new ws_1.default(wsUrl);
            const txids = ['f'.repeat(64), 'a'.repeat(64), 'b'.repeat(64)];
            let subscriptionCount = 0;
            ws.on('open', () => {
                ws.send(JSON.stringify({
                    type: 'batch-subscribe',
                    txids
                }));
            });
            ws.on('message', (data) => {
                const message = JSON.parse(data.toString());
                if (message.type === 'batch-subscribed') {
                    expect(message).toMatchObject({
                        type: 'batch-subscribed',
                        txids,
                        message: expect.stringContaining('Subscribed to')
                    });
                    done();
                }
            });
        });
    });
    describe('Error Scenarios', () => {
        it('should handle malformed subscription request', (done) => {
            ws = new ws_1.default(wsUrl);
            ws.on('open', () => {
                ws.send(JSON.stringify({
                    type: 'subscribe'
                    // Missing txid
                }));
            });
            ws.on('message', (data) => {
                const message = JSON.parse(data.toString());
                if (message.type === 'error') {
                    expect(message.message).toContain('Transaction ID required');
                    done();
                }
            });
        });
        it('should reject invalid transaction ID format', (done) => {
            ws = new ws_1.default(wsUrl);
            ws.on('open', () => {
                ws.send(JSON.stringify({
                    type: 'subscribe',
                    txid: 'invalid-txid'
                }));
            });
            ws.on('message', (data) => {
                const message = JSON.parse(data.toString());
                if (message.type === 'error') {
                    expect(message.message).toContain('Invalid transaction ID');
                    done();
                }
            });
        });
        it('should handle connection limits', async () => {
            const maxConnections = 100;
            const connections = [];
            try {
                for (let i = 0; i < maxConnections + 10; i++) {
                    const client = new ws_1.default(wsUrl);
                    await new Promise((resolve, reject) => {
                        client.on('open', () => {
                            connections.push(client);
                            resolve(client);
                        });
                        client.on('error', reject);
                        setTimeout(() => reject(new Error('Connection timeout')), 1000);
                    });
                }
            }
            catch (error) {
                // Should hit connection limit
                expect(connections.length).toBeLessThanOrEqual(maxConnections);
            }
            finally {
                connections.forEach(client => client.close());
            }
        });
    });
});
//# sourceMappingURL=websocket.test.js.map