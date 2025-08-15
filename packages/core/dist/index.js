"use strict";
/**
 * Universal Stamps Protocol - Core Package
 * Main export file
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.USP_VERSION = exports.secureWipeBuffer = exports.secureWipeString = exports.KeySecurityValidator = exports.generateDeterministicKeyPair = exports.validateAddress = exports.validatePrivateKeyFormat = exports.generateMultipleTestAddresses = exports.generateTestingKeyPair = exports.BitcoinNetworkClient = exports.UTXOTransactionBuilder = exports.StampsProtocol = exports.FeatureFlags = exports.OperatingMode = exports.VERSION = exports.USP_PREFIX = void 0;
// Protocol exports
var stamps_1 = require("./protocol/stamps");
Object.defineProperty(exports, "USP_PREFIX", { enumerable: true, get: function () { return stamps_1.USP_PREFIX; } });
Object.defineProperty(exports, "VERSION", { enumerable: true, get: function () { return stamps_1.VERSION; } });
Object.defineProperty(exports, "OperatingMode", { enumerable: true, get: function () { return stamps_1.OperatingMode; } });
Object.defineProperty(exports, "FeatureFlags", { enumerable: true, get: function () { return stamps_1.FeatureFlags; } });
Object.defineProperty(exports, "StampsProtocol", { enumerable: true, get: function () { return stamps_1.StampsProtocol; } });
// Bitcoin exports
var transaction_builder_1 = require("./bitcoin/transaction-builder");
Object.defineProperty(exports, "UTXOTransactionBuilder", { enumerable: true, get: function () { return transaction_builder_1.UTXOTransactionBuilder; } });
var network_client_1 = require("./bitcoin/network-client");
Object.defineProperty(exports, "BitcoinNetworkClient", { enumerable: true, get: function () { return network_client_1.BitcoinNetworkClient; } });
// Security exports
var key_generation_1 = require("./bitcoin/key-generation");
Object.defineProperty(exports, "generateTestingKeyPair", { enumerable: true, get: function () { return key_generation_1.generateTestingKeyPair; } });
Object.defineProperty(exports, "generateMultipleTestAddresses", { enumerable: true, get: function () { return key_generation_1.generateMultipleTestAddresses; } });
Object.defineProperty(exports, "validatePrivateKeyFormat", { enumerable: true, get: function () { return key_generation_1.validatePrivateKeyFormat; } });
Object.defineProperty(exports, "validateAddress", { enumerable: true, get: function () { return key_generation_1.validateAddress; } });
Object.defineProperty(exports, "generateDeterministicKeyPair", { enumerable: true, get: function () { return key_generation_1.generateDeterministicKeyPair; } });
Object.defineProperty(exports, "KeySecurityValidator", { enumerable: true, get: function () { return key_generation_1.KeySecurityValidator; } });
Object.defineProperty(exports, "secureWipeString", { enumerable: true, get: function () { return key_generation_1.secureWipeString; } });
Object.defineProperty(exports, "secureWipeBuffer", { enumerable: true, get: function () { return key_generation_1.secureWipeBuffer; } });
// Version
exports.USP_VERSION = '1.0.0';
//# sourceMappingURL=index.js.map