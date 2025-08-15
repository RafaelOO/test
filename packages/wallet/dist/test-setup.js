"use strict";
/**
 * Jest test setup for wallet integration tests
 */
/// <reference types="jest" />
// Mock browser environment - jsdom provides location, just ensure it exists
// location is already provided by jsdom
// Mock localStorage
const localStorageMock = {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', {
    value: localStorageMock,
});
// Mock wallet providers - these are global objects injected by browser extensions
// These need to be defined before any tests import the wallet providers
Object.defineProperty(global.window, 'BitcoinProvider', {
    value: undefined,
    writable: true,
    configurable: true
});
Object.defineProperty(global.window, 'XverseProviders', {
    value: undefined,
    writable: true,
    configurable: true
});
Object.defineProperty(global.window, 'LeatherProvider', {
    value: undefined,
    writable: true,
    configurable: true
});
Object.defineProperty(global.window, 'unisat', {
    value: undefined,
    writable: true,
    configurable: true
});
Object.defineProperty(global.window, 'okxwallet', {
    value: undefined,
    writable: true,
    configurable: true
});
Object.defineProperty(global.window, 'ordinalsWallet', {
    value: undefined,
    writable: true,
    configurable: true
});
// Mock console methods to reduce test noise
global.console = {
    ...console,
    // Uncomment to suppress specific console methods during tests
    // log: jest.fn(),
    // warn: jest.fn(),
    // error: jest.fn(),
};
// Global test timeout
jest.setTimeout(10000);
//# sourceMappingURL=test-setup.js.map