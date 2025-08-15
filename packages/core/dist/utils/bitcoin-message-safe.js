"use strict";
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
exports.signMessage = signMessage;
exports.verifyMessage = verifyMessage;
exports.magicHash = magicHash;
/**
 * Safe Bitcoin message signing without vulnerable elliptic library
 * Replaces bitcoinjs-message to fix SNYK-JS-ELLIPTIC-8187303
 */
const bitcoin = __importStar(require("bitcoinjs-lib"));
const ecc = __importStar(require("tiny-secp256k1"));
const ecpair_1 = require("ecpair");
// Initialize ECC library
bitcoin.initEccLib(ecc);
const ECPair = (0, ecpair_1.ECPairFactory)(ecc);
function signMessage(message, privateKey, compressed = true) {
    const keyPair = ECPair.fromPrivateKey(privateKey, { compressed });
    const messageHash = bitcoin.crypto.sha256(Buffer.from(message));
    return Buffer.from(keyPair.sign(messageHash));
}
function verifyMessage(message, signature, publicKey) {
    const messageHash = bitcoin.crypto.sha256(Buffer.from(message));
    const keyPair = ECPair.fromPublicKey(publicKey);
    return keyPair.verify(messageHash, signature);
}
function magicHash(message, prefix = '\x18Bitcoin Signed Message:\n') {
    const messageBuffer = Buffer.from(message);
    const prefixBuffer = Buffer.from(prefix + messageBuffer.length);
    return bitcoin.crypto.hash256(Buffer.concat([prefixBuffer, messageBuffer]));
}
//# sourceMappingURL=bitcoin-message-safe.js.map