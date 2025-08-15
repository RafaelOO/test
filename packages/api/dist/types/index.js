"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.APIError = exports.APIErrorCode = exports.WalletProvider = void 0;
// Wallet Types
var WalletProvider;
(function (WalletProvider) {
    WalletProvider["XVERSE"] = "xverse";
    WalletProvider["LEATHER"] = "leather";
    WalletProvider["UNISAT"] = "unisat";
    WalletProvider["ORDINALS_WALLET"] = "ordinals-wallet";
})(WalletProvider || (exports.WalletProvider = WalletProvider = {}));
// Error Types
var APIErrorCode;
(function (APIErrorCode) {
    APIErrorCode["VALIDATION_ERROR"] = "VALIDATION_ERROR";
    APIErrorCode["WALLET_ERROR"] = "WALLET_ERROR";
    APIErrorCode["BITCOIN_ERROR"] = "BITCOIN_ERROR";
    APIErrorCode["INTERNAL_ERROR"] = "INTERNAL_ERROR";
    APIErrorCode["UNAUTHORIZED"] = "UNAUTHORIZED";
    APIErrorCode["NOT_FOUND"] = "NOT_FOUND";
    APIErrorCode["RATE_LIMIT"] = "RATE_LIMIT";
})(APIErrorCode || (exports.APIErrorCode = APIErrorCode = {}));
class APIError extends Error {
    constructor(code, message, statusCode = 400, details) {
        super(message);
        this.code = code;
        this.message = message;
        this.statusCode = statusCode;
        this.details = details;
        this.name = 'APIError';
    }
}
exports.APIError = APIError;
//# sourceMappingURL=index.js.map