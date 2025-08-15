"use strict";
/**
 * Universal Stamps Protocol - Wallet Integration Types
 * Types and interfaces for Bitcoin wallet integration
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConnectionState = exports.WalletType = void 0;
var WalletType;
(function (WalletType) {
    WalletType["XVERSE"] = "xverse";
    WalletType["LEATHER"] = "leather";
    WalletType["UNISAT"] = "unisat";
    WalletType["ORDINALS_WALLET"] = "ordinals";
    WalletType["OKX"] = "okx";
})(WalletType || (exports.WalletType = WalletType = {}));
var ConnectionState;
(function (ConnectionState) {
    ConnectionState["DISCONNECTED"] = "disconnected";
    ConnectionState["CONNECTING"] = "connecting";
    ConnectionState["CONNECTED"] = "connected";
    ConnectionState["ERROR"] = "error";
})(ConnectionState || (exports.ConnectionState = ConnectionState = {}));
//# sourceMappingURL=types.js.map