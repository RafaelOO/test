"use strict";
/**
 * Authentication Types for Universal Stamps Protocol
 *
 * This module defines TypeScript interfaces and types for the authentication system.
 * Supports both Cognito and direct JWT authentication flows.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthAuditEvent = exports.AuthErrorCode = void 0;
/**
 * Standard authentication error codes
 */
var AuthErrorCode;
(function (AuthErrorCode) {
    AuthErrorCode["INVALID_CREDENTIALS"] = "INVALID_CREDENTIALS";
    AuthErrorCode["USER_NOT_FOUND"] = "USER_NOT_FOUND";
    AuthErrorCode["USER_ALREADY_EXISTS"] = "USER_ALREADY_EXISTS";
    AuthErrorCode["EMAIL_NOT_VERIFIED"] = "EMAIL_NOT_VERIFIED";
    AuthErrorCode["ACCOUNT_LOCKED"] = "ACCOUNT_LOCKED";
    AuthErrorCode["INVALID_TOKEN"] = "INVALID_TOKEN";
    AuthErrorCode["EXPIRED_TOKEN"] = "EXPIRED_TOKEN";
    AuthErrorCode["INVALID_PASSWORD_FORMAT"] = "INVALID_PASSWORD_FORMAT";
    AuthErrorCode["SESSION_EXPIRED"] = "SESSION_EXPIRED";
    AuthErrorCode["RATE_LIMIT_EXCEEDED"] = "RATE_LIMIT_EXCEEDED";
    AuthErrorCode["INTERNAL_ERROR"] = "INTERNAL_ERROR";
})(AuthErrorCode || (exports.AuthErrorCode = AuthErrorCode = {}));
/**
 * Audit log event types for authentication
 */
var AuthAuditEvent;
(function (AuthAuditEvent) {
    AuthAuditEvent["USER_REGISTERED"] = "USER_REGISTERED";
    AuthAuditEvent["USER_LOGIN_SUCCESS"] = "USER_LOGIN_SUCCESS";
    AuthAuditEvent["USER_LOGIN_FAILED"] = "USER_LOGIN_FAILED";
    AuthAuditEvent["USER_LOGOUT"] = "USER_LOGOUT";
    AuthAuditEvent["PASSWORD_CHANGED"] = "PASSWORD_CHANGED";
    AuthAuditEvent["PASSWORD_RESET_REQUESTED"] = "PASSWORD_RESET_REQUESTED";
    AuthAuditEvent["PASSWORD_RESET_COMPLETED"] = "PASSWORD_RESET_COMPLETED";
    AuthAuditEvent["EMAIL_VERIFICATION_SENT"] = "EMAIL_VERIFICATION_SENT";
    AuthAuditEvent["EMAIL_VERIFIED"] = "EMAIL_VERIFIED";
    AuthAuditEvent["TOKEN_REFRESHED"] = "TOKEN_REFRESHED";
    AuthAuditEvent["SESSION_CREATED"] = "SESSION_CREATED";
    AuthAuditEvent["SESSION_EXPIRED"] = "SESSION_EXPIRED";
    AuthAuditEvent["SESSION_REVOKED"] = "SESSION_REVOKED";
    AuthAuditEvent["ACCOUNT_LOCKED"] = "ACCOUNT_LOCKED";
    AuthAuditEvent["ACCOUNT_UNLOCKED"] = "ACCOUNT_UNLOCKED";
})(AuthAuditEvent || (exports.AuthAuditEvent = AuthAuditEvent = {}));
//# sourceMappingURL=auth.types.js.map