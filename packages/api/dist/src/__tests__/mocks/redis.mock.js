"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Cluster = exports.Redis = void 0;
// Redis mock for testing - prevents real Redis connections
class MockRedis {
    constructor() {
        this.connected = false;
        this.data = new Map();
        // Status check
        this.status = 'ready';
    }
    // Connection methods
    connect() {
        this.connected = true;
        return Promise.resolve();
    }
    disconnect() {
        this.connected = false;
        return Promise.resolve();
    }
    quit() {
        this.connected = false;
        return Promise.resolve();
    }
    // Basic Redis commands
    get(key) {
        return Promise.resolve(this.data.get(key) || null);
    }
    set(key, value, ...args) {
        this.data.set(key, value);
        return Promise.resolve('OK');
    }
    del(key) {
        const deleted = this.data.has(key) ? 1 : 0;
        this.data.delete(key);
        return Promise.resolve(deleted);
    }
    exists(key) {
        return Promise.resolve(this.data.has(key) ? 1 : 0);
    }
    expire(key, seconds) {
        // Simple mock - just return success
        return Promise.resolve(1);
    }
    incr(key) {
        const current = Number(this.data.get(key)) || 0;
        const newValue = current + 1;
        this.data.set(key, newValue);
        return Promise.resolve(newValue);
    }
    // Event emitter methods
    on(event, callback) {
        // Mock event listeners - don't actually emit errors
        return this;
    }
    off(event, callback) {
        return this;
    }
    emit(event, ...args) {
        return this;
    }
    // Mock cluster methods if needed
    nodes() {
        return [this];
    }
}
exports.Redis = MockRedis;
// Export as default (ioredis default export)
exports.default = MockRedis;
exports.Cluster = MockRedis;
//# sourceMappingURL=redis.mock.js.map