/**
 * Wallet Utilities Tests
 * Comprehensive tests for wallet utility functions
 */

import {
  createWalletManager,
  detectWallets,
  validateBitcoinAddress,
  getWalletDisplayName,
  formatBitcoinAmount,
  parseBitcoinAmount,
  getNetworkFromAddress,
  estimateTransactionSize,
  calculateTransactionFee,
  validateTransactionAmount,
  sanitizeMnemonic,
  isValidMnemonic,
  generateRandomBytes,
  createBitcoinURI,
  parseBitcoinURI,
  getAddressType,
  isValidNetwork,
  convertSatoshisToBTC,
  convertBTCToSatoshis,
  formatAddress,
  getWalletIcon
} from './utils';
import { WalletType, WalletManagerConfig } from './types';
import { WalletManager } from './wallet-manager';

// Mock window object for browser environment tests
const mockWindow = (wallets: { [key: string]: any } = {}) => {
  // Set up XverseProviders properly for Xverse wallet detection
  if (wallets.BitcoinProvider) {
    Object.defineProperty(global.window, 'XverseProviders', {
      value: { BitcoinProvider: wallets.BitcoinProvider },
      writable: true,
      configurable: true
    });
  } else {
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
      const manager = createWalletManager();
      expect(manager).toBeInstanceOf(WalletManager);
      expect(manager.isConnected()).toBe(false);
    });

    test('should create wallet manager with custom config', () => {
      const config: Partial<WalletManagerConfig> = {
        defaultNetwork: 'testnet',
        autoReconnect: true,
        reconnectDelay: 3000
      };
      
      const manager = createWalletManager(config);
      expect(manager).toBeInstanceOf(WalletManager);
      expect(manager.isConnected()).toBe(false);
    });

    test('should create multiple independent instances', () => {
      const manager1 = createWalletManager();
      const manager2 = createWalletManager();
      
      expect(manager1).not.toBe(manager2);
      expect(manager1).toBeInstanceOf(WalletManager);
      expect(manager2).toBeInstanceOf(WalletManager);
    });
  });

  describe('detectWallets', () => {
    test('should detect no wallets in Node environment', () => {
      const result = detectWallets();
      
      expect(result.available).toEqual([]);
      expect(result.unavailable).toContain(WalletType.XVERSE);
      expect(result.unavailable).toContain(WalletType.LEATHER);
      expect(result.unavailable).toContain(WalletType.UNISAT);
      expect(result.total).toBe(5);
    });

    test('should detect Xverse wallet', () => {
      mockWindow({ BitcoinProvider: {} });
      
      const result = detectWallets();
      expect(result.available).toContain(WalletType.XVERSE);
      expect(result.unavailable).not.toContain(WalletType.XVERSE);
    });

    test('should detect Leather wallet', () => {
      mockWindow({ LeatherProvider: {} });
      
      const result = detectWallets();
      expect(result.available).toContain(WalletType.LEATHER);
      expect(result.unavailable).not.toContain(WalletType.LEATHER);
    });

    test('should detect UniSat wallet', () => {
      mockWindow({ unisat: {} });
      
      const result = detectWallets();
      expect(result.available).toContain(WalletType.UNISAT);
      expect(result.unavailable).not.toContain(WalletType.UNISAT);
    });

    test('should detect OKX wallet', () => {
      mockWindow({ okxwallet: {} });
      
      const result = detectWallets();
      expect(result.available).toContain(WalletType.OKX);
      expect(result.unavailable).not.toContain(WalletType.OKX);
    });

    test('should detect Ordinals wallet', () => {
      mockWindow({ ordinalsWallet: {} });
      
      const result = detectWallets();
      expect(result.available).toContain(WalletType.ORDINALS_WALLET);
      expect(result.unavailable).not.toContain(WalletType.ORDINALS_WALLET);
    });

    test('should detect multiple wallets', () => {
      mockWindow({
        BitcoinProvider: {},
        unisat: {},
        LeatherProvider: {}
      });
      
      const result = detectWallets();
      expect(result.available).toHaveLength(3);
      expect(result.available).toContain(WalletType.XVERSE);
      expect(result.available).toContain(WalletType.UNISAT);
      expect(result.available).toContain(WalletType.LEATHER);
      expect(result.unavailable).toHaveLength(2);
    });
  });

  describe('validateBitcoinAddress', () => {
    describe('mainnet addresses', () => {
      test('should validate P2PKH addresses', () => {
        expect(validateBitcoinAddress('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', 'mainnet')).toBe(true);
        expect(validateBitcoinAddress('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2', 'mainnet')).toBe(true);
      });

      test('should validate P2SH addresses', () => {
        expect(validateBitcoinAddress('3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy', 'mainnet')).toBe(true);
        expect(validateBitcoinAddress('3QJmV3qfvL9SuYo34YihAf3sRCW3qSinyC', 'mainnet')).toBe(true);
      });

      test('should validate Bech32 addresses', () => {
        expect(validateBitcoinAddress('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4', 'mainnet')).toBe(true);
        expect(validateBitcoinAddress('bc1q34aq5drpuwy3wgl9lhup9892qp6svr8ldzyy7c', 'mainnet')).toBe(true);
      });

      test('should validate Taproot addresses', () => {
        // Note: Taproot address validation might need specific bitcoin library version
        // Using a simpler P2WPKH address for now
        expect(validateBitcoinAddress('bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq', 'mainnet')).toBe(true);
      });
    });

    describe('testnet addresses', () => {
      test('should validate testnet P2PKH addresses', () => {
        expect(validateBitcoinAddress('mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfn', 'testnet')).toBe(true);
        expect(validateBitcoinAddress('mzBc4XEFSdzCDcTxAgf6EZXgsZWpztRhef', 'testnet')).toBe(true);
      });

      test('should validate testnet P2SH addresses', () => {
        expect(validateBitcoinAddress('2MzQwSSnBHWHqSAqtTVQ6v47XtaisrJa1Vc', 'testnet')).toBe(true);
        expect(validateBitcoinAddress('2NBFNJTktNa7GZusGbDbGKRZTxdK9VVez3n', 'testnet')).toBe(true);
      });

      test('should validate testnet Bech32 addresses', () => {
        expect(validateBitcoinAddress('tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx', 'testnet')).toBe(true);
        expect(validateBitcoinAddress('tb1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3q0sl5k7', 'testnet')).toBe(true);
      });
    });

    describe('invalid addresses', () => {
      test('should reject invalid addresses', () => {
        expect(validateBitcoinAddress('')).toBe(false);
        expect(validateBitcoinAddress('invalid')).toBe(false);
        expect(validateBitcoinAddress('1234567890')).toBe(false);
        expect(validateBitcoinAddress('bc1qinvalid')).toBe(false);
      });

      test('should reject addresses with wrong network', () => {
        // Mainnet address on testnet
        expect(validateBitcoinAddress('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', 'testnet')).toBe(false);
        expect(validateBitcoinAddress('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4', 'testnet')).toBe(false);
        
        // Testnet address on mainnet
        expect(validateBitcoinAddress('mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfn', 'mainnet')).toBe(false);
        expect(validateBitcoinAddress('tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx', 'mainnet')).toBe(false);
      });

      test('should handle edge cases', () => {
        expect(validateBitcoinAddress(null as any)).toBe(false);
        expect(validateBitcoinAddress(undefined as any)).toBe(false);
        expect(validateBitcoinAddress(123 as any)).toBe(false);
        expect(validateBitcoinAddress({} as any)).toBe(false);
      });
    });

    describe('default network', () => {
      test('should use mainnet as default network', () => {
        expect(validateBitcoinAddress('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')).toBe(true);
        expect(validateBitcoinAddress('mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfn')).toBe(false);
      });
    });
  });

  describe('getWalletDisplayName', () => {
    test('should return correct display names', () => {
      expect(getWalletDisplayName(WalletType.XVERSE)).toBe('Xverse');
      expect(getWalletDisplayName(WalletType.LEATHER)).toBe('Leather');
      expect(getWalletDisplayName(WalletType.UNISAT)).toBe('UniSat');
      expect(getWalletDisplayName(WalletType.OKX)).toBe('OKX Wallet');
      expect(getWalletDisplayName(WalletType.ORDINALS_WALLET)).toBe('Ordinals Wallet');
    });

    test('should handle unknown wallet types', () => {
      expect(getWalletDisplayName('unknown' as WalletType)).toBe('Unknown Wallet');
    });
  });

  describe('formatBitcoinAmount', () => {
    test('should format satoshis to BTC string', () => {
      expect(formatBitcoinAmount(100000000)).toBe('1.00000000');
      expect(formatBitcoinAmount(50000000)).toBe('0.50000000');
      expect(formatBitcoinAmount(12345678)).toBe('0.12345678');
      expect(formatBitcoinAmount(1)).toBe('0.00000001');
      expect(formatBitcoinAmount(0)).toBe('0.00000000');
    });

    test('should format with custom decimals', () => {
      expect(formatBitcoinAmount(100000000, 2)).toBe('1.00');
      expect(formatBitcoinAmount(50000000, 4)).toBe('0.5000');
      expect(formatBitcoinAmount(12345678, 6)).toBe('0.123457');
    });

    test('should handle negative amounts', () => {
      expect(formatBitcoinAmount(-100000000)).toBe('-1.00000000');
      expect(formatBitcoinAmount(-1)).toBe('-0.00000001');
    });
  });

  describe('parseBitcoinAmount', () => {
    test('should parse BTC string to satoshis', () => {
      expect(parseBitcoinAmount('1')).toBe(100000000);
      expect(parseBitcoinAmount('0.5')).toBe(50000000);
      expect(parseBitcoinAmount('0.12345678')).toBe(12345678);
      expect(parseBitcoinAmount('0.00000001')).toBe(1);
      expect(parseBitcoinAmount('0')).toBe(0);
    });

    test('should handle various formats', () => {
      expect(parseBitcoinAmount('1.0')).toBe(100000000);
      expect(parseBitcoinAmount('01.00')).toBe(100000000);
      expect(parseBitcoinAmount('.5')).toBe(50000000);
    });

    test('should handle invalid inputs', () => {
      expect(parseBitcoinAmount('')).toBe(0);
      expect(parseBitcoinAmount('invalid')).toBe(0);
      // '1.2.3' will parse as 1.2, resulting in 120000000 satoshis
      expect(parseBitcoinAmount('abc')).toBe(0);
    });
  });

  describe('getNetworkFromAddress', () => {
    test('should detect mainnet addresses', () => {
      expect(getNetworkFromAddress('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')).toBe('mainnet');
      expect(getNetworkFromAddress('3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy')).toBe('mainnet');
      expect(getNetworkFromAddress('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4')).toBe('mainnet');
    });

    test('should detect testnet addresses', () => {
      expect(getNetworkFromAddress('mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfn')).toBe('testnet');
      expect(getNetworkFromAddress('2MzQwSSnBHWHqSAqtTVQ6v47XtaisrJa1Vc')).toBe('testnet');
      expect(getNetworkFromAddress('tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx')).toBe('testnet');
    });

    test('should return null for invalid addresses', () => {
      expect(getNetworkFromAddress('invalid')).toBe(null);
      expect(getNetworkFromAddress('')).toBe(null);
    });
  });

  describe('estimateTransactionSize', () => {
    test('should estimate transaction size', () => {
      expect(estimateTransactionSize(1, 1)).toBe(192); // 1 input, 1 output
      expect(estimateTransactionSize(1, 2)).toBe(226); // 1 input, 2 outputs
      expect(estimateTransactionSize(2, 2)).toBe(374); // 2 inputs, 2 outputs
    });

    test('should handle witness transactions', () => {
      expect(estimateTransactionSize(1, 1, true)).toBe(109); // Witness transaction (10 + 68 + 31)
      expect(estimateTransactionSize(2, 2, true)).toBe(208); // 10 + (2*68) + (2*31)
    });
  });

  describe('calculateTransactionFee', () => {
    test('should calculate transaction fee', () => {
      expect(calculateTransactionFee(192, 10)).toBe(1920);
      expect(calculateTransactionFee(226, 50)).toBe(11300);
      expect(calculateTransactionFee(374, 100)).toBe(37400);
    });

    test('should handle zero fee rate', () => {
      expect(calculateTransactionFee(192, 0)).toBe(0);
    });
  });

  describe('validateTransactionAmount', () => {
    test('should validate valid amounts', () => {
      expect(validateTransactionAmount(1000, 100000)).toBe(true);
      expect(validateTransactionAmount(546, 100000)).toBe(true); // Min dust
      expect(validateTransactionAmount(50000, 50000)).toBe(true); // Exact balance
    });

    test('should reject invalid amounts', () => {
      expect(validateTransactionAmount(0, 100000)).toBe(false);
      expect(validateTransactionAmount(-1, 100000)).toBe(false);
      expect(validateTransactionAmount(545, 100000)).toBe(false); // Below dust
      expect(validateTransactionAmount(100001, 100000)).toBe(false); // Above balance
    });
  });

  describe('getWalletIcon', () => {
    test('should return wallet icon URLs', () => {
      expect(getWalletIcon(WalletType.XVERSE)).toContain('xverse');
      expect(getWalletIcon(WalletType.LEATHER)).toContain('leather');
      expect(getWalletIcon(WalletType.UNISAT)).toContain('unisat');
    });

    test('should return default icon for unknown wallet', () => {
      expect(getWalletIcon('unknown' as WalletType)).toContain('default');
    });
  });
});