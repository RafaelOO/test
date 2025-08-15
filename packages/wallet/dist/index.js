"use strict";
/**
 * Universal Stamps Protocol - Wallet Integration
 * Main entry point for Bitcoin wallet integration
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
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.validatePSBT = exports.retry = exports.sleep = exports.createTestUTXO = exports.generateTestTxId = exports.formatBTCToSatoshis = exports.formatSatoshisToBTC = exports.isWalletInstalled = exports.isBrowser = exports.getWalletStatus = exports.getWalletIcon = exports.formatAddress = exports.convertBTCToSatoshis = exports.convertSatoshisToBTC = exports.isValidNetwork = exports.getAddressType = exports.parseBitcoinURI = exports.createBitcoinURI = exports.generateRandomBytes = exports.isValidMnemonic = exports.sanitizeMnemonic = exports.validateTransactionAmount = exports.calculateTransactionFee = exports.estimateTransactionSize = exports.getNetworkFromAddress = exports.parseBitcoinAmount = exports.formatBitcoinAmount = exports.getWalletDownloadUrl = exports.getWalletDisplayName = exports.createWalletLogger = exports.validateBitcoinAddress = exports.detectWallets = exports.createWalletManager = exports.WalletSessionService = exports.WalletAuthService = exports.UniSatAuthProvider = exports.LeatherAuthProvider = exports.XverseAuthProvider = exports.WalletAuthManager = exports.BaseAuthExtension = exports.UnisatProvider = exports.LeatherProvider = exports.XverseProvider = exports.BaseWalletProvider = exports.WalletManager = void 0;
// Export types
__exportStar(require("./types"), exports);
// Export wallet manager
var wallet_manager_1 = require("./wallet-manager");
Object.defineProperty(exports, "WalletManager", { enumerable: true, get: function () { return wallet_manager_1.WalletManager; } });
// Export base provider for extending
var base_provider_1 = require("./providers/base-provider");
Object.defineProperty(exports, "BaseWalletProvider", { enumerable: true, get: function () { return base_provider_1.BaseWalletProvider; } });
// Export specific providers
var xverse_provider_1 = require("./providers/xverse-provider");
Object.defineProperty(exports, "XverseProvider", { enumerable: true, get: function () { return xverse_provider_1.XverseProvider; } });
var leather_provider_1 = require("./providers/leather-provider");
Object.defineProperty(exports, "LeatherProvider", { enumerable: true, get: function () { return leather_provider_1.LeatherProvider; } });
var unisat_provider_1 = require("./providers/unisat-provider");
Object.defineProperty(exports, "UnisatProvider", { enumerable: true, get: function () { return unisat_provider_1.UnisatProvider; } });
// Export authentication providers
var auth_extension_1 = require("./providers/auth-extension");
Object.defineProperty(exports, "BaseAuthExtension", { enumerable: true, get: function () { return auth_extension_1.BaseAuthExtension; } });
Object.defineProperty(exports, "WalletAuthManager", { enumerable: true, get: function () { return auth_extension_1.WalletAuthManager; } });
var xverse_auth_1 = require("./providers/xverse-auth");
Object.defineProperty(exports, "XverseAuthProvider", { enumerable: true, get: function () { return xverse_auth_1.XverseAuthProvider; } });
var leather_auth_1 = require("./providers/leather-auth");
Object.defineProperty(exports, "LeatherAuthProvider", { enumerable: true, get: function () { return leather_auth_1.LeatherAuthProvider; } });
var unisat_auth_1 = require("./providers/unisat-auth");
Object.defineProperty(exports, "UniSatAuthProvider", { enumerable: true, get: function () { return unisat_auth_1.UniSatAuthProvider; } });
// Export authentication services
var wallet_auth_service_1 = require("./services/wallet-auth.service");
Object.defineProperty(exports, "WalletAuthService", { enumerable: true, get: function () { return wallet_auth_service_1.WalletAuthService; } });
var wallet_session_service_1 = require("./services/wallet-session.service");
Object.defineProperty(exports, "WalletSessionService", { enumerable: true, get: function () { return wallet_session_service_1.WalletSessionService; } });
// Export utility functions
var utils_1 = require("./utils");
Object.defineProperty(exports, "createWalletManager", { enumerable: true, get: function () { return utils_1.createWalletManager; } });
Object.defineProperty(exports, "detectWallets", { enumerable: true, get: function () { return utils_1.detectWallets; } });
Object.defineProperty(exports, "validateBitcoinAddress", { enumerable: true, get: function () { return utils_1.validateBitcoinAddress; } });
Object.defineProperty(exports, "createWalletLogger", { enumerable: true, get: function () { return utils_1.createWalletLogger; } });
Object.defineProperty(exports, "getWalletDisplayName", { enumerable: true, get: function () { return utils_1.getWalletDisplayName; } });
Object.defineProperty(exports, "getWalletDownloadUrl", { enumerable: true, get: function () { return utils_1.getWalletDownloadUrl; } });
Object.defineProperty(exports, "formatBitcoinAmount", { enumerable: true, get: function () { return utils_1.formatBitcoinAmount; } });
Object.defineProperty(exports, "parseBitcoinAmount", { enumerable: true, get: function () { return utils_1.parseBitcoinAmount; } });
Object.defineProperty(exports, "getNetworkFromAddress", { enumerable: true, get: function () { return utils_1.getNetworkFromAddress; } });
Object.defineProperty(exports, "estimateTransactionSize", { enumerable: true, get: function () { return utils_1.estimateTransactionSize; } });
Object.defineProperty(exports, "calculateTransactionFee", { enumerable: true, get: function () { return utils_1.calculateTransactionFee; } });
Object.defineProperty(exports, "validateTransactionAmount", { enumerable: true, get: function () { return utils_1.validateTransactionAmount; } });
Object.defineProperty(exports, "sanitizeMnemonic", { enumerable: true, get: function () { return utils_1.sanitizeMnemonic; } });
Object.defineProperty(exports, "isValidMnemonic", { enumerable: true, get: function () { return utils_1.isValidMnemonic; } });
Object.defineProperty(exports, "generateRandomBytes", { enumerable: true, get: function () { return utils_1.generateRandomBytes; } });
Object.defineProperty(exports, "createBitcoinURI", { enumerable: true, get: function () { return utils_1.createBitcoinURI; } });
Object.defineProperty(exports, "parseBitcoinURI", { enumerable: true, get: function () { return utils_1.parseBitcoinURI; } });
Object.defineProperty(exports, "getAddressType", { enumerable: true, get: function () { return utils_1.getAddressType; } });
Object.defineProperty(exports, "isValidNetwork", { enumerable: true, get: function () { return utils_1.isValidNetwork; } });
Object.defineProperty(exports, "convertSatoshisToBTC", { enumerable: true, get: function () { return utils_1.convertSatoshisToBTC; } });
Object.defineProperty(exports, "convertBTCToSatoshis", { enumerable: true, get: function () { return utils_1.convertBTCToSatoshis; } });
Object.defineProperty(exports, "formatAddress", { enumerable: true, get: function () { return utils_1.formatAddress; } });
Object.defineProperty(exports, "getWalletIcon", { enumerable: true, get: function () { return utils_1.getWalletIcon; } });
Object.defineProperty(exports, "getWalletStatus", { enumerable: true, get: function () { return utils_1.getWalletStatus; } });
Object.defineProperty(exports, "isBrowser", { enumerable: true, get: function () { return utils_1.isBrowser; } });
Object.defineProperty(exports, "isWalletInstalled", { enumerable: true, get: function () { return utils_1.isWalletInstalled; } });
Object.defineProperty(exports, "formatSatoshisToBTC", { enumerable: true, get: function () { return utils_1.formatSatoshisToBTC; } });
Object.defineProperty(exports, "formatBTCToSatoshis", { enumerable: true, get: function () { return utils_1.formatBTCToSatoshis; } });
Object.defineProperty(exports, "generateTestTxId", { enumerable: true, get: function () { return utils_1.generateTestTxId; } });
Object.defineProperty(exports, "createTestUTXO", { enumerable: true, get: function () { return utils_1.createTestUTXO; } });
Object.defineProperty(exports, "sleep", { enumerable: true, get: function () { return utils_1.sleep; } });
Object.defineProperty(exports, "retry", { enumerable: true, get: function () { return utils_1.retry; } });
Object.defineProperty(exports, "validatePSBT", { enumerable: true, get: function () { return utils_1.validatePSBT; } });
//# sourceMappingURL=index.js.map