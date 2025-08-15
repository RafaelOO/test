"use strict";
/**
 * OAuth Provider Types and Interfaces
 * Universal Stamps Protocol - OAuth Configuration
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.OAuthErrorType = exports.OAuthProviderType = void 0;
/**
 * Supported OAuth Provider Types
 */
var OAuthProviderType;
(function (OAuthProviderType) {
    OAuthProviderType["GOOGLE"] = "google";
    OAuthProviderType["GITHUB"] = "github";
})(OAuthProviderType || (exports.OAuthProviderType = OAuthProviderType = {}));
/**
 * OAuth Error Types
 */
var OAuthErrorType;
(function (OAuthErrorType) {
    OAuthErrorType["INVALID_CLIENT"] = "invalid_client";
    OAuthErrorType["INVALID_GRANT"] = "invalid_grant";
    OAuthErrorType["INVALID_REQUEST"] = "invalid_request";
    OAuthErrorType["INVALID_SCOPE"] = "invalid_scope";
    OAuthErrorType["UNAUTHORIZED_CLIENT"] = "unauthorized_client";
    OAuthErrorType["UNSUPPORTED_GRANT_TYPE"] = "unsupported_grant_type";
    OAuthErrorType["ACCESS_DENIED"] = "access_denied";
    OAuthErrorType["SERVER_ERROR"] = "server_error";
    OAuthErrorType["TEMPORARILY_UNAVAILABLE"] = "temporarily_unavailable";
})(OAuthErrorType || (exports.OAuthErrorType = OAuthErrorType = {}));
//# sourceMappingURL=types.js.map