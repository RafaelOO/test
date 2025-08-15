"use strict";
/**
 * Jest test setup file
 * Provides global test utilities and configurations
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.TEST_CONSTANTS = void 0;
/// <reference types="jest" />
// Increase test timeout for Bitcoin network operations
jest.setTimeout(30000);
// Mock console.warn for cleaner test output unless specifically testing warnings
const originalWarn = console.warn;
beforeEach(() => {
    console.warn = jest.fn();
});
afterEach(() => {
    console.warn = originalWarn;
});
// Global test constants
exports.TEST_CONSTANTS = {
    VALID_BITCOIN_ADDRESSES: {
        testnet: [
            'tb1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
            'mqHGhNWxGWQXVXGR4RyaTkEfTqnPXFCGgj'
        ],
        mainnet: [
            '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
            '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy'
        ]
    },
    TEST_PRIVATE_KEYS: {
        testnet: 'cVdzqPgB3dKVmrRKvE4oR7pTFETWsGPTbK8ZFD1oYMpUG8TdE2BT'
    },
    SAMPLE_ARTWORK_DATA: {
        title: 'Test Artwork',
        artist: 'Test Artist',
        year: 2024,
        type: 'digital',
        thumbnail: Buffer.from('test-thumbnail-data', 'utf8').toString('base64'),
        hash_original: 'a'.repeat(64)
    }
};
//# sourceMappingURL=test-setup.js.map