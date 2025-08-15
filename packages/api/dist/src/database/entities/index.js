"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.entities = exports.WalletAuthAudit = exports.WalletAuthSession = exports.WalletAuth = exports.AuditAction = exports.AuditLog = exports.UserSession = exports.UserPlan = exports.UserRole = exports.User = void 0;
// Export all database entities for the Universal Stamps Protocol
var User_1 = require("./User");
Object.defineProperty(exports, "User", { enumerable: true, get: function () { return User_1.User; } });
Object.defineProperty(exports, "UserRole", { enumerable: true, get: function () { return User_1.UserRole; } });
Object.defineProperty(exports, "UserPlan", { enumerable: true, get: function () { return User_1.UserPlan; } });
var UserSession_1 = require("./UserSession");
Object.defineProperty(exports, "UserSession", { enumerable: true, get: function () { return UserSession_1.UserSession; } });
var AuditLog_1 = require("./AuditLog");
Object.defineProperty(exports, "AuditLog", { enumerable: true, get: function () { return AuditLog_1.AuditLog; } });
Object.defineProperty(exports, "AuditAction", { enumerable: true, get: function () { return AuditLog_1.AuditAction; } });
var WalletAuth_1 = require("./WalletAuth");
Object.defineProperty(exports, "WalletAuth", { enumerable: true, get: function () { return WalletAuth_1.WalletAuth; } });
Object.defineProperty(exports, "WalletAuthSession", { enumerable: true, get: function () { return WalletAuth_1.WalletAuthSession; } });
Object.defineProperty(exports, "WalletAuthAudit", { enumerable: true, get: function () { return WalletAuth_1.WalletAuthAudit; } });
// Import entities for the array
const User_2 = require("./User");
const UserSession_2 = require("./UserSession");
const AuditLog_2 = require("./AuditLog");
const WalletAuth_2 = require("./WalletAuth");
// Entity array for TypeORM configuration
exports.entities = [
    User_2.User,
    UserSession_2.UserSession,
    AuditLog_2.AuditLog,
    WalletAuth_2.WalletAuth,
    WalletAuth_2.WalletAuthSession,
    WalletAuth_2.WalletAuthAudit,
];
//# sourceMappingURL=index.js.map