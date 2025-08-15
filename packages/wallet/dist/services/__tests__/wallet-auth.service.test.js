"use strict";
/**
 * Wallet Authentication Service Tests (Fixed)
 */
Object.defineProperty(exports, "__esModule", { value: true });
const wallet_auth_service_1 = require("../wallet-auth.service");
// Mock the auth providers
jest.mock('../../providers/xverse-auth');
jest.mock('../../providers/leather-auth');
jest.mock('../../providers/unisat-auth');
// Create simple test since the service uses complex mocking
describe('WalletAuthService', () => {
    let service;
    beforeEach(() => {
        service = new wallet_auth_service_1.WalletAuthService();
    });
    afterEach(() => {
        service.destroy();
    });
    describe('initialization', () => {
        it('should initialize with default config', () => {
            expect(service).toBeDefined();
        });
        it('should initialize with custom config', () => {
            const customConfig = {
                sessionDuration: 2 * 60 * 60 * 1000,
                challengeValidity: 10 * 60 * 1000,
                maxSessionsPerWallet: 3,
                enableMultiWallet: false
            };
            const customService = new wallet_auth_service_1.WalletAuthService(customConfig);
            expect(customService).toBeDefined();
            customService.destroy();
        });
    });
    describe('getAvailableProviders', () => {
        it('should return provider list', () => {
            const providers = service.getAvailableProviders();
            expect(providers).toHaveLength(3);
            expect(providers[0].name).toBe('xverse');
            expect(providers[1].name).toBe('leather');
            expect(providers[2].name).toBe('unisat');
        });
    });
    describe('getAuthStats', () => {
        it('should return authentication statistics', () => {
            const stats = service.getAuthStats();
            expect(stats).toHaveProperty('activeChallenges');
            expect(stats).toHaveProperty('activeSessions');
            expect(stats).toHaveProperty('availableProviders');
            expect(typeof stats.activeChallenges).toBe('number');
            expect(typeof stats.activeSessions).toBe('number');
            expect(typeof stats.availableProviders).toBe('number');
        });
    });
    describe('cleanup and lifecycle', () => {
        it('should destroy service and cleanup resources', () => {
            expect(() => service.destroy()).not.toThrow();
        });
    });
});
//# sourceMappingURL=wallet-auth.service.test.js.map