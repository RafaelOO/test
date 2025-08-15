"use strict";
/**
 * OAuth Configuration Module - Main Exports
 * Universal Stamps Protocol - OAuth Configuration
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
exports.oauthConfig = void 0;
// Types and interfaces
__exportStar(require("./types"), exports);
// Base provider and factory
__exportStar(require("./base-provider"), exports);
// Provider implementations
__exportStar(require("./google-provider"), exports);
__exportStar(require("./github-provider"), exports);
// Secrets management
__exportStar(require("./secrets-service"), exports);
// Configuration manager
__exportStar(require("./config"), exports);
// Re-export singleton for convenience
var config_1 = require("./config");
Object.defineProperty(exports, "oauthConfig", { enumerable: true, get: function () { return config_1.oauthConfig; } });
//# sourceMappingURL=index.js.map