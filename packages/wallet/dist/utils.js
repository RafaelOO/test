"use strict";
/**
 * Universal Stamps Protocol - Wallet Utilities
 * Helper functions for wallet integration
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.createWalletManager = createWalletManager;
exports.detectWallets = detectWallets;
exports.validateBitcoinAddress = validateBitcoinAddress;
exports.getWalletDisplayName = getWalletDisplayName;
exports.getWalletDownloadUrl = getWalletDownloadUrl;
exports.isBrowser = isBrowser;
exports.isWalletInstalled = isWalletInstalled;
exports.formatSatoshisToBTC = formatSatoshisToBTC;
exports.formatBTCToSatoshis = formatBTCToSatoshis;
exports.generateTestTxId = generateTestTxId;
exports.createTestUTXO = createTestUTXO;
exports.sleep = sleep;
exports.retry = retry;
exports.validatePSBT = validatePSBT;
exports.getNetworkFromAddress = getNetworkFromAddress;
exports.createWalletLogger = createWalletLogger;
exports.getWalletStatus = getWalletStatus;
exports.formatBitcoinAmount = formatBitcoinAmount;
exports.parseBitcoinAmount = parseBitcoinAmount;
exports.estimateTransactionSize = estimateTransactionSize;
exports.calculateTransactionFee = calculateTransactionFee;
exports.validateTransactionAmount = validateTransactionAmount;
exports.sanitizeMnemonic = sanitizeMnemonic;
exports.isValidMnemonic = isValidMnemonic;
exports.generateRandomBytes = generateRandomBytes;
exports.createBitcoinURI = createBitcoinURI;
exports.parseBitcoinURI = parseBitcoinURI;
exports.getAddressType = getAddressType;
exports.isValidNetwork = isValidNetwork;
exports.convertSatoshisToBTC = convertSatoshisToBTC;
exports.convertBTCToSatoshis = convertBTCToSatoshis;
exports.formatAddress = formatAddress;
exports.getWalletIcon = getWalletIcon;
const bitcoin = __importStar(require("bitcoinjs-lib"));
const wallet_manager_1 = require("./wallet-manager");
const types_1 = require("./types");
/**
 * Create a pre-configured wallet manager instance
 */
function createWalletManager(config) {
    return new wallet_manager_1.WalletManager(config);
}
/**
 * Detect all available wallets in the current environment
 */
function detectWallets() {
    const allWallets = Object.values(types_1.WalletType);
    const available = [];
    const unavailable = [];
    // Check each wallet type
    allWallets.forEach(walletType => {
        let isAvailable = false;
        switch (walletType) {
            case types_1.WalletType.XVERSE:
                isAvailable = typeof window !== 'undefined' &&
                    typeof window.XverseProviders?.BitcoinProvider !== 'undefined';
                break;
            case types_1.WalletType.LEATHER:
                isAvailable = typeof window !== 'undefined' &&
                    typeof window.LeatherProvider !== 'undefined';
                break;
            case types_1.WalletType.UNISAT:
                isAvailable = typeof window !== 'undefined' &&
                    typeof window.unisat !== 'undefined';
                break;
            case types_1.WalletType.OKX:
                isAvailable = typeof window !== 'undefined' &&
                    typeof window.okxwallet !== 'undefined';
                break;
            case types_1.WalletType.ORDINALS_WALLET:
                // Generic check for ordinals wallet providers
                isAvailable = typeof window !== 'undefined' &&
                    typeof window.ordinalsWallet !== 'undefined';
                break;
        }
        if (isAvailable) {
            available.push(walletType);
        }
        else {
            unavailable.push(walletType);
        }
    });
    return {
        available,
        unavailable,
        total: allWallets.length
    };
}
/**
 * Validate Bitcoin address format
 */
function validateBitcoinAddress(address, network = 'mainnet') {
    try {
        const bitcoinNetwork = network === 'mainnet'
            ? bitcoin.networks.bitcoin
            : bitcoin.networks.testnet;
        bitcoin.address.toOutputScript(address, bitcoinNetwork);
        return true;
    }
    catch {
        return false;
    }
}
/**
 * Get wallet display name
 */
function getWalletDisplayName(walletType) {
    const names = {
        [types_1.WalletType.XVERSE]: 'Xverse',
        [types_1.WalletType.LEATHER]: 'Leather',
        [types_1.WalletType.UNISAT]: 'UniSat',
        [types_1.WalletType.OKX]: 'OKX Wallet',
        [types_1.WalletType.ORDINALS_WALLET]: 'Ordinals Wallet'
    };
    return names[walletType] || 'Unknown Wallet';
}
/**
 * Get wallet download URL
 */
function getWalletDownloadUrl(walletType) {
    const urls = {
        [types_1.WalletType.XVERSE]: 'https://www.xverse.app/',
        [types_1.WalletType.LEATHER]: 'https://leather.io/',
        [types_1.WalletType.UNISAT]: 'https://unisat.io/',
        [types_1.WalletType.OKX]: 'https://www.okx.com/web3',
        [types_1.WalletType.ORDINALS_WALLET]: 'https://ordinals.com/'
    };
    return urls[walletType] || '#';
}
/**
 * Check if running in browser environment
 */
function isBrowser() {
    return typeof window !== 'undefined' && typeof document !== 'undefined';
}
/**
 * Check if wallet extension is installed
 */
function isWalletInstalled(walletType) {
    if (!isBrowser())
        return false;
    const { available } = detectWallets();
    return available.includes(walletType);
}
/**
 * Format satoshis to BTC string
 */
function formatSatoshisToBTC(satoshis, decimals = 8) {
    const btc = satoshis / 100000000;
    return btc.toFixed(decimals);
}
/**
 * Format BTC to satoshis
 */
function formatBTCToSatoshis(btc) {
    return Math.round(btc * 100000000);
}
/**
 * Generate a random transaction ID for testing
 */
function generateTestTxId() {
    const chars = '0123456789abcdef';
    let result = '';
    for (let i = 0; i < 64; i++) {
        result += chars[Math.floor(Math.random() * chars.length)];
    }
    return result;
}
/**
 * Create a test UTXO for development
 */
function createTestUTXO(value = 100000) {
    return {
        txid: generateTestTxId(),
        vout: Math.floor(Math.random() * 10),
        value,
        scriptPubKey: '76a914' + '0'.repeat(40) + '88ac' // P2PKH template
    };
}
/**
 * Sleep utility for async operations
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
/**
 * Retry an async operation with exponential backoff
 */
async function retry(operation, maxAttempts = 3, baseDelay = 1000) {
    let lastError = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            return await operation();
        }
        catch (error) {
            lastError = error;
            if (attempt === maxAttempts) {
                break;
            }
            const delay = baseDelay * Math.pow(2, attempt - 1);
            await sleep(delay);
        }
    }
    throw lastError || new Error('Retry operation failed');
}
/**
 * Validate PSBT structure
 */
function validatePSBT(psbtHex) {
    try {
        bitcoin.Psbt.fromHex(psbtHex);
        return true;
    }
    catch {
        return false;
    }
}
/**
 * Get network from address
 */
function getNetworkFromAddress(address) {
    try {
        // Try mainnet first
        bitcoin.address.toOutputScript(address, bitcoin.networks.bitcoin);
        return 'mainnet';
    }
    catch {
        try {
            // Try testnet
            bitcoin.address.toOutputScript(address, bitcoin.networks.testnet);
            return 'testnet';
        }
        catch {
            return null;
        }
    }
}
/**
 * Create wallet connection event logger (for debugging)
 */
function createWalletLogger(manager) {
    if (process.env.NODE_ENV === 'development') {
        manager.on('wallet-connected', (connection) => {
            console.log('✅ Wallet connected:', {
                wallet: connection.walletName,
                address: connection.address,
                network: connection.network
            });
        });
        manager.on('wallet-disconnected', () => {
            console.log('❌ Wallet disconnected');
        });
        manager.on('account-changed', (address) => {
            console.log('🔄 Account changed:', address);
        });
        manager.on('network-changed', (network) => {
            console.log('🌐 Network changed:', network);
        });
        manager.on('error', (error) => {
            console.error('🚨 Wallet error:', error);
        });
    }
}
/**
 * Create a simple wallet status object
 */
function getWalletStatus(manager) {
    const connection = manager.getCurrentConnection();
    const capabilities = manager.getCapabilities();
    return {
        connected: manager.isConnected(),
        walletType: manager.getCurrentWalletType(),
        address: connection?.address || null,
        network: connection?.network || null,
        capabilities: capabilities ? Object.entries(capabilities)
            .filter(([_, value]) => value)
            .map(([key]) => key) : []
    };
}
/**
 * Format Bitcoin amount from satoshis to BTC string
 */
function formatBitcoinAmount(satoshis, decimals = 8) {
    const btc = satoshis / 100000000;
    return btc.toFixed(decimals);
}
/**
 * Parse Bitcoin amount from BTC string to satoshis
 */
function parseBitcoinAmount(btcString) {
    try {
        const btc = parseFloat(btcString);
        if (isNaN(btc))
            return 0;
        return Math.round(btc * 100000000);
    }
    catch {
        return 0;
    }
}
/**
 * Estimate transaction size in bytes
 */
function estimateTransactionSize(numInputs, numOutputs, isWitness = false) {
    // Base transaction size: version (4) + locktime (4) + input/output counts (2)
    let size = 10;
    if (isWitness) {
        // Witness transaction (P2WPKH)
        size += numInputs * 68; // Each witness input ~68 bytes
        size += numOutputs * 31; // Each output ~31 bytes
    }
    else {
        // Legacy transaction (P2PKH)
        size += numInputs * 148; // Each legacy input ~148 bytes
        size += numOutputs * 34; // Each output ~34 bytes
    }
    return size;
}
/**
 * Calculate transaction fee
 */
function calculateTransactionFee(size, feeRate // satoshis per byte
) {
    return size * feeRate;
}
/**
 * Validate transaction amount
 */
function validateTransactionAmount(amount, balance, minDust = 546) {
    if (amount <= 0)
        return false;
    if (amount < minDust)
        return false; // Below dust limit
    if (amount > balance)
        return false; // Insufficient balance
    return true;
}
/**
 * Sanitize mnemonic phrase
 */
function sanitizeMnemonic(mnemonic) {
    return mnemonic.trim().toLowerCase().replace(/\s+/g, ' ');
}
/**
 * Check if mnemonic is valid (basic check)
 */
function isValidMnemonic(mnemonic) {
    const words = mnemonic.trim().split(' ');
    return words.length === 12 || words.length === 24;
}
/**
 * Generate random bytes for testing
 */
function generateRandomBytes(length) {
    const chars = '0123456789abcdef';
    let result = '';
    for (let i = 0; i < length * 2; i++) {
        result += chars[Math.floor(Math.random() * chars.length)];
    }
    return result;
}
/**
 * Create Bitcoin URI
 */
function createBitcoinURI(address, amount, label, message) {
    let uri = `bitcoin:${address}`;
    const params = [];
    if (amount !== undefined) {
        params.push(`amount=${formatBitcoinAmount(amount)}`);
    }
    if (label) {
        params.push(`label=${encodeURIComponent(label)}`);
    }
    if (message) {
        params.push(`message=${encodeURIComponent(message)}`);
    }
    if (params.length > 0) {
        uri += '?' + params.join('&');
    }
    return uri;
}
/**
 * Parse Bitcoin URI
 */
function parseBitcoinURI(uri) {
    try {
        if (!uri.startsWith('bitcoin:'))
            return null;
        const parts = uri.slice(8).split('?');
        const address = parts[0];
        const result = { address };
        if (parts[1]) {
            const params = new URLSearchParams(parts[1]);
            if (params.has('amount')) {
                result.amount = parseBitcoinAmount(params.get('amount'));
            }
            if (params.has('label')) {
                result.label = params.get('label');
            }
            if (params.has('message')) {
                result.message = params.get('message');
            }
        }
        return result;
    }
    catch {
        return null;
    }
}
/**
 * Get address type
 */
function getAddressType(address) {
    if (address.startsWith('1'))
        return 'P2PKH';
    if (address.startsWith('3'))
        return 'P2SH';
    if (address.startsWith('bc1q'))
        return 'P2WPKH';
    if (address.startsWith('bc1p'))
        return 'P2TR';
    if (address.startsWith('m') || address.startsWith('n'))
        return 'Testnet P2PKH';
    if (address.startsWith('2'))
        return 'Testnet P2SH';
    if (address.startsWith('tb1q'))
        return 'Testnet P2WPKH';
    if (address.startsWith('tb1p'))
        return 'Testnet P2TR';
    return 'Unknown';
}
/**
 * Check if network is valid
 */
function isValidNetwork(network) {
    return ['mainnet', 'testnet', 'regtest'].includes(network);
}
/**
 * Convert satoshis to BTC
 */
function convertSatoshisToBTC(satoshis) {
    return satoshis / 100000000;
}
/**
 * Convert BTC to satoshis
 */
function convertBTCToSatoshis(btc) {
    return Math.round(btc * 100000000);
}
/**
 * Format address for display (truncate middle)
 */
function formatAddress(address, chars = 6) {
    if (address.length <= chars * 2)
        return address;
    return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}
/**
 * Get wallet icon URL
 */
function getWalletIcon(walletType) {
    const icons = {
        [types_1.WalletType.XVERSE]: '/icons/xverse.svg',
        [types_1.WalletType.LEATHER]: '/icons/leather.svg',
        [types_1.WalletType.UNISAT]: '/icons/unisat.svg',
        [types_1.WalletType.OKX]: '/icons/okx.svg',
        [types_1.WalletType.ORDINALS_WALLET]: '/icons/ordinals.svg'
    };
    return icons[walletType] || '/icons/default-wallet.svg';
}
//# sourceMappingURL=utils.js.map