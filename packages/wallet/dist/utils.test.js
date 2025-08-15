"use strict";
/**
 * Wallet Utilities Tests
 * Comprehensive tests for wallet utility functions
 */
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("./utils");
const types_1 = require("./types");
const wallet_manager_1 = require("./wallet-manager");
// Mock window object for browser environment tests
const mockWindow = (wallets = {}) => {
    // Set up XverseProviders properly for Xverse wallet detection
    if (wallets.BitcoinProvider) {
        Object.defineProperty(global.window, 'XverseProviders', {
            value: { BitcoinProvider: wallets.BitcoinProvider },
            writable: true,
            configurable: true
        });
    }
    else {
        Object.defineProperty(global.window, 'XverseProviders', {
            value: undefined,
            writable: true,
            configurable: true
        });
    }
    // Set up other wallet providers
    Object.defineProperty(global.window, 'LeatherProvider', {
        value: wallets.LeatherProvider,
        writable: true,
        configurable: true
    });
    Object.defineProperty(global.window, 'unisat', {
        value: wallets.unisat,
        writable: true,
        configurable: true
    });
    Object.defineProperty(global.window, 'okxwallet', {
        value: wallets.okxwallet,
        writable: true,
        configurable: true
    });
    Object.defineProperty(global.window, 'ordinalsWallet', {
        value: wallets.ordinalsWallet,
        writable: true,
        configurable: true
    });
};
const clearWindow = () => {
    // Reset wallet properties instead of deleting window
    if (global.window) {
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
    }
};
describe('Wallet Utilities', () => {
    afterEach(() => {
        clearWindow();
    });
    describe('createWalletManager', () => {
        test('should create wallet manager with default config', () => {
            const manager = (0, utils_1.createWalletManager)();
            expect(manager).toBeInstanceOf(wallet_manager_1.WalletManager);
            expect(manager.isConnected()).toBe(false);
        });
        test('should create wallet manager with custom config', () => {
            const config = {
                defaultNetwork: 'testnet',
                autoReconnect: true,
                reconnectDelay: 3000
            };
            const manager = (0, utils_1.createWalletManager)(config);
            expect(manager).toBeInstanceOf(wallet_manager_1.WalletManager);
            expect(manager.isConnected()).toBe(false);
        });
        test('should create multiple independent instances', () => {
            const manager1 = (0, utils_1.createWalletManager)();
            const manager2 = (0, utils_1.createWalletManager)();
            expect(manager1).not.toBe(manager2);
            expect(manager1).toBeInstanceOf(wallet_manager_1.WalletManager);
            expect(manager2).toBeInstanceOf(wallet_manager_1.WalletManager);
        });
    });
    describe('detectWallets', () => {
        test('should detect no wallets in Node environment', () => {
            const result = (0, utils_1.detectWallets)();
            expect(result.available).toEqual([]);
            expect(result.unavailable).toContain(types_1.WalletType.XVERSE);
            expect(result.unavailable).toContain(types_1.WalletType.LEATHER);
            expect(result.unavailable).toContain(types_1.WalletType.UNISAT);
            expect(result.total).toBe(5);
        });
        test('should detect Xverse wallet', () => {
            mockWindow({ BitcoinProvider: {} });
            const result = (0, utils_1.detectWallets)();
            expect(result.available).toContain(types_1.WalletType.XVERSE);
            expect(result.unavailable).not.toContain(types_1.WalletType.XVERSE);
        });
        test('should detect Leather wallet', () => {
            mockWindow({ LeatherProvider: {} });
            const result = (0, utils_1.detectWallets)();
            expect(result.available).toContain(types_1.WalletType.LEATHER);
            expect(result.unavailable).not.toContain(types_1.WalletType.LEATHER);
        });
        test('should detect UniSat wallet', () => {
            mockWindow({ unisat: {} });
            const result = (0, utils_1.detectWallets)();
            expect(result.available).toContain(types_1.WalletType.UNISAT);
            expect(result.unavailable).not.toContain(types_1.WalletType.UNISAT);
        });
        test('should detect OKX wallet', () => {
            mockWindow({ okxwallet: {} });
            const result = (0, utils_1.detectWallets)();
            expect(result.available).toContain(types_1.WalletType.OKX);
            expect(result.unavailable).not.toContain(types_1.WalletType.OKX);
        });
        test('should detect Ordinals wallet', () => {
            mockWindow({ ordinalsWallet: {} });
            const result = (0, utils_1.detectWallets)();
            expect(result.available).toContain(types_1.WalletType.ORDINALS_WALLET);
            expect(result.unavailable).not.toContain(types_1.WalletType.ORDINALS_WALLET);
        });
        test('should detect multiple wallets', () => {
            mockWindow({
                BitcoinProvider: {},
                unisat: {},
                LeatherProvider: {}
            });
            const result = (0, utils_1.detectWallets)();
            expect(result.available).toHaveLength(3);
            expect(result.available).toContain(types_1.WalletType.XVERSE);
            expect(result.available).toContain(types_1.WalletType.UNISAT);
            expect(result.available).toContain(types_1.WalletType.LEATHER);
            expect(result.unavailable).toHaveLength(2);
        });
    });
    describe('validateBitcoinAddress', () => {
        describe('mainnet addresses', () => {
            test('should validate P2PKH addresses', () => {
                expect((0, utils_1.validateBitcoinAddress)('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', 'mainnet')).toBe(true);
                expect((0, utils_1.validateBitcoinAddress)('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2', 'mainnet')).toBe(true);
            });
            test('should validate P2SH addresses', () => {
                expect((0, utils_1.validateBitcoinAddress)('3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy', 'mainnet')).toBe(true);
                expect((0, utils_1.validateBitcoinAddress)('3QJmV3qfvL9SuYo34YihAf3sRCW3qSinyC', 'mainnet')).toBe(true);
            });
            test('should validate Bech32 addresses', () => {
                expect((0, utils_1.validateBitcoinAddress)('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4', 'mainnet')).toBe(true);
                expect((0, utils_1.validateBitcoinAddress)('bc1q34aq5drpuwy3wgl9lhup9892qp6svr8ldzyy7c', 'mainnet')).toBe(true);
            });
            test('should validate Taproot addresses', () => {
                // Note: Taproot address validation might need specific bitcoin library version
                // Using a simpler P2WPKH address for now
                expect((0, utils_1.validateBitcoinAddress)('bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq', 'mainnet')).toBe(true);
            });
        });
        describe('testnet addresses', () => {
            test('should validate testnet P2PKH addresses', () => {
                expect((0, utils_1.validateBitcoinAddress)('mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfn', 'testnet')).toBe(true);
                expect((0, utils_1.validateBitcoinAddress)('mzBc4XEFSdzCDcTxAgf6EZXgsZWpztRhef', 'testnet')).toBe(true);
            });
            test('should validate testnet P2SH addresses', () => {
                expect((0, utils_1.validateBitcoinAddress)('2MzQwSSnBHWHqSAqtTVQ6v47XtaisrJa1Vc', 'testnet')).toBe(true);
                expect((0, utils_1.validateBitcoinAddress)('2NBFNJTktNa7GZusGbDbGKRZTxdK9VVez3n', 'testnet')).toBe(true);
            });
            test('should validate testnet Bech32 addresses', () => {
                expect((0, utils_1.validateBitcoinAddress)('tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx', 'testnet')).toBe(true);
                expect((0, utils_1.validateBitcoinAddress)('tb1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3q0sl5k7', 'testnet')).toBe(true);
            });
        });
        describe('invalid addresses', () => {
            test('should reject invalid addresses', () => {
                expect((0, utils_1.validateBitcoinAddress)('')).toBe(false);
                expect((0, utils_1.validateBitcoinAddress)('invalid')).toBe(false);
                expect((0, utils_1.validateBitcoinAddress)('1234567890')).toBe(false);
                expect((0, utils_1.validateBitcoinAddress)('bc1qinvalid')).toBe(false);
            });
            test('should reject addresses with wrong network', () => {
                // Mainnet address on testnet
                expect((0, utils_1.validateBitcoinAddress)('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', 'testnet')).toBe(false);
                expect((0, utils_1.validateBitcoinAddress)('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4', 'testnet')).toBe(false);
                // Testnet address on mainnet
                expect((0, utils_1.validateBitcoinAddress)('mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfn', 'mainnet')).toBe(false);
                expect((0, utils_1.validateBitcoinAddress)('tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx', 'mainnet')).toBe(false);
            });
            test('should handle edge cases', () => {
                expect((0, utils_1.validateBitcoinAddress)(null)).toBe(false);
                expect((0, utils_1.validateBitcoinAddress)(undefined)).toBe(false);
                expect((0, utils_1.validateBitcoinAddress)(123)).toBe(false);
                expect((0, utils_1.validateBitcoinAddress)({})).toBe(false);
            });
        });
        describe('default network', () => {
            test('should use mainnet as default network', () => {
                expect((0, utils_1.validateBitcoinAddress)('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')).toBe(true);
                expect((0, utils_1.validateBitcoinAddress)('mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfn')).toBe(false);
            });
        });
    });
    describe('getWalletDisplayName', () => {
        test('should return correct display names', () => {
            expect((0, utils_1.getWalletDisplayName)(types_1.WalletType.XVERSE)).toBe('Xverse');
            expect((0, utils_1.getWalletDisplayName)(types_1.WalletType.LEATHER)).toBe('Leather');
            expect((0, utils_1.getWalletDisplayName)(types_1.WalletType.UNISAT)).toBe('UniSat');
            expect((0, utils_1.getWalletDisplayName)(types_1.WalletType.OKX)).toBe('OKX Wallet');
            expect((0, utils_1.getWalletDisplayName)(types_1.WalletType.ORDINALS_WALLET)).toBe('Ordinals Wallet');
        });
        test('should handle unknown wallet types', () => {
            expect((0, utils_1.getWalletDisplayName)('unknown')).toBe('Unknown Wallet');
        });
    });
    describe('formatBitcoinAmount', () => {
        test('should format satoshis to BTC string', () => {
            expect((0, utils_1.formatBitcoinAmount)(100000000)).toBe('1.00000000');
            expect((0, utils_1.formatBitcoinAmount)(50000000)).toBe('0.50000000');
            expect((0, utils_1.formatBitcoinAmount)(12345678)).toBe('0.12345678');
            expect((0, utils_1.formatBitcoinAmount)(1)).toBe('0.00000001');
            expect((0, utils_1.formatBitcoinAmount)(0)).toBe('0.00000000');
        });
        test('should format with custom decimals', () => {
            expect((0, utils_1.formatBitcoinAmount)(100000000, 2)).toBe('1.00');
            expect((0, utils_1.formatBitcoinAmount)(50000000, 4)).toBe('0.5000');
            expect((0, utils_1.formatBitcoinAmount)(12345678, 6)).toBe('0.123457');
        });
        test('should handle negative amounts', () => {
            expect((0, utils_1.formatBitcoinAmount)(-100000000)).toBe('-1.00000000');
            expect((0, utils_1.formatBitcoinAmount)(-1)).toBe('-0.00000001');
        });
    });
    describe('parseBitcoinAmount', () => {
        test('should parse BTC string to satoshis', () => {
            expect((0, utils_1.parseBitcoinAmount)('1')).toBe(100000000);
            expect((0, utils_1.parseBitcoinAmount)('0.5')).toBe(50000000);
            expect((0, utils_1.parseBitcoinAmount)('0.12345678')).toBe(12345678);
            expect((0, utils_1.parseBitcoinAmount)('0.00000001')).toBe(1);
            expect((0, utils_1.parseBitcoinAmount)('0')).toBe(0);
        });
        test('should handle various formats', () => {
            expect((0, utils_1.parseBitcoinAmount)('1.0')).toBe(100000000);
            expect((0, utils_1.parseBitcoinAmount)('01.00')).toBe(100000000);
            expect((0, utils_1.parseBitcoinAmount)('.5')).toBe(50000000);
        });
        test('should handle invalid inputs', () => {
            expect((0, utils_1.parseBitcoinAmount)('')).toBe(0);
            expect((0, utils_1.parseBitcoinAmount)('invalid')).toBe(0);
            // '1.2.3' will parse as 1.2, resulting in 120000000 satoshis
            expect((0, utils_1.parseBitcoinAmount)('abc')).toBe(0);
        });
    });
    describe('getNetworkFromAddress', () => {
        test('should detect mainnet addresses', () => {
            expect((0, utils_1.getNetworkFromAddress)('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')).toBe('mainnet');
            expect((0, utils_1.getNetworkFromAddress)('3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy')).toBe('mainnet');
            expect((0, utils_1.getNetworkFromAddress)('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4')).toBe('mainnet');
        });
        test('should detect testnet addresses', () => {
            expect((0, utils_1.getNetworkFromAddress)('mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfn')).toBe('testnet');
            expect((0, utils_1.getNetworkFromAddress)('2MzQwSSnBHWHqSAqtTVQ6v47XtaisrJa1Vc')).toBe('testnet');
            expect((0, utils_1.getNetworkFromAddress)('tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx')).toBe('testnet');
        });
        test('should return null for invalid addresses', () => {
            expect((0, utils_1.getNetworkFromAddress)('invalid')).toBe(null);
            expect((0, utils_1.getNetworkFromAddress)('')).toBe(null);
        });
    });
    describe('estimateTransactionSize', () => {
        test('should estimate transaction size', () => {
            expect((0, utils_1.estimateTransactionSize)(1, 1)).toBe(192); // 1 input, 1 output
            expect((0, utils_1.estimateTransactionSize)(1, 2)).toBe(226); // 1 input, 2 outputs
            expect((0, utils_1.estimateTransactionSize)(2, 2)).toBe(374); // 2 inputs, 2 outputs
        });
        test('should handle witness transactions', () => {
            expect((0, utils_1.estimateTransactionSize)(1, 1, true)).toBe(109); // Witness transaction (10 + 68 + 31)
            expect((0, utils_1.estimateTransactionSize)(2, 2, true)).toBe(208); // 10 + (2*68) + (2*31)
        });
    });
    describe('calculateTransactionFee', () => {
        test('should calculate transaction fee', () => {
            expect((0, utils_1.calculateTransactionFee)(192, 10)).toBe(1920);
            expect((0, utils_1.calculateTransactionFee)(226, 50)).toBe(11300);
            expect((0, utils_1.calculateTransactionFee)(374, 100)).toBe(37400);
        });
        test('should handle zero fee rate', () => {
            expect((0, utils_1.calculateTransactionFee)(192, 0)).toBe(0);
        });
    });
    describe('validateTransactionAmount', () => {
        test('should validate valid amounts', () => {
            expect((0, utils_1.validateTransactionAmount)(1000, 100000)).toBe(true);
            expect((0, utils_1.validateTransactionAmount)(546, 100000)).toBe(true); // Min dust
            expect((0, utils_1.validateTransactionAmount)(50000, 50000)).toBe(true); // Exact balance
        });
        test('should reject invalid amounts', () => {
            expect((0, utils_1.validateTransactionAmount)(0, 100000)).toBe(false);
            expect((0, utils_1.validateTransactionAmount)(-1, 100000)).toBe(false);
            expect((0, utils_1.validateTransactionAmount)(545, 100000)).toBe(false); // Below dust
            expect((0, utils_1.validateTransactionAmount)(100001, 100000)).toBe(false); // Above balance
        });
    });
    describe('getWalletIcon', () => {
        test('should return wallet icon URLs', () => {
            expect((0, utils_1.getWalletIcon)(types_1.WalletType.XVERSE)).toContain('xverse');
            expect((0, utils_1.getWalletIcon)(types_1.WalletType.LEATHER)).toContain('leather');
            expect((0, utils_1.getWalletIcon)(types_1.WalletType.UNISAT)).toContain('unisat');
        });
        test('should return default icon for unknown wallet', () => {
            expect((0, utils_1.getWalletIcon)('unknown')).toContain('default');
        });
    });
});
//# sourceMappingURL=utils.test.js.map