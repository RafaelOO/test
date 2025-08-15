"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.User = exports.UserPlan = exports.UserRole = void 0;
const typeorm_1 = require("typeorm");
const UserSession_1 = require("./UserSession");
const AuditLog_1 = require("./AuditLog");
const WalletAuth_1 = require("./WalletAuth");
var UserRole;
(function (UserRole) {
    UserRole["FREE_USER"] = "free_user";
    UserRole["PREMIUM_USER"] = "premium_user";
    UserRole["ENTERPRISE_USER"] = "enterprise_user";
    UserRole["ADMIN"] = "admin";
})(UserRole || (exports.UserRole = UserRole = {}));
var UserPlan;
(function (UserPlan) {
    UserPlan["FREE"] = "free";
    UserPlan["PREMIUM"] = "premium";
    UserPlan["ENTERPRISE"] = "enterprise";
})(UserPlan || (exports.UserPlan = UserPlan = {}));
/**
 * User entity for the Universal Stamps Protocol
 * Stores user profiles with AWS Cognito integration
 * Schema based on Requirements 4.2.3
 */
let User = class User {
    // Helper methods
    /**
     * Check if user has a specific role
     */
    hasRole(role) {
        return this.role === role;
    }
    /**
     * Check if user has admin privileges
     */
    isAdmin() {
        return this.role === UserRole.ADMIN;
    }
    /**
     * Check if user has premium features
     */
    hasPremiumFeatures() {
        return this.plan === UserPlan.PREMIUM || this.plan === UserPlan.ENTERPRISE;
    }
    /**
     * Get monthly stamp limit based on plan
     */
    getMonthlyStampLimit() {
        switch (this.plan) {
            case UserPlan.FREE:
                return 10;
            case UserPlan.PREMIUM:
            case UserPlan.ENTERPRISE:
                return null; // Unlimited
            default:
                return 10;
        }
    }
    /**
     * Update last login timestamp
     */
    updateLastLogin() {
        this.lastLogin = new Date();
    }
    /**
     * Get primary wallet for user
     */
    getPrimaryWallet() {
        return this.walletAuths?.find(wallet => wallet.isPrimary && wallet.isActive) || null;
    }
    /**
     * Get active wallets for user
     */
    getActiveWallets() {
        return this.walletAuths?.filter(wallet => wallet.isActive) || [];
    }
    /**
     * Check if user has linked wallets
     */
    hasLinkedWallets() {
        return this.walletAuths?.some(wallet => wallet.isActive) || false;
    }
    /**
     * Get wallet by address
     */
    getWalletByAddress(address) {
        return this.walletAuths?.find(wallet => wallet.address === address && wallet.isActive) || null;
    }
    /**
     * Sanitize user data for public API responses
     */
    toPublicJSON() {
        return {
            id: this.id,
            email: this.email,
            name: this.name,
            picture: this.picture,
            role: this.role,
            plan: this.plan,
            createdAt: this.createdAt,
            lastLogin: this.lastLogin,
        };
    }
};
exports.User = User;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], User.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'cognito_sub', type: 'varchar', length: 255, unique: true }),
    __metadata("design:type", String)
], User.prototype, "cognitoSub", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 255, unique: true }),
    __metadata("design:type", String)
], User.prototype, "email", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 255, nullable: true }),
    __metadata("design:type", String)
], User.prototype, "name", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', nullable: true }),
    __metadata("design:type", String)
], User.prototype, "picture", void 0);
__decorate([
    (0, typeorm_1.Column)({
        type: 'enum',
        enum: UserRole,
        default: UserRole.FREE_USER,
    }),
    __metadata("design:type", String)
], User.prototype, "role", void 0);
__decorate([
    (0, typeorm_1.Column)({
        type: 'enum',
        enum: UserPlan,
        default: UserPlan.FREE,
    }),
    __metadata("design:type", String)
], User.prototype, "plan", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'created_at' }),
    __metadata("design:type", Date)
], User.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)({ name: 'updated_at' }),
    __metadata("design:type", Date)
], User.prototype, "updatedAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'last_login', type: 'timestamp', nullable: true }),
    __metadata("design:type", Date)
], User.prototype, "lastLogin", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => UserSession_1.UserSession, (session) => session.user, {
        cascade: ['remove'],
    }),
    __metadata("design:type", Array)
], User.prototype, "sessions", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => AuditLog_1.AuditLog, (log) => log.user, {
        cascade: false, // Don't cascade delete audit logs
    }),
    __metadata("design:type", Array)
], User.prototype, "auditLogs", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => WalletAuth_1.WalletAuth, (walletAuth) => walletAuth.user, {
        cascade: ['remove'], // Remove wallet auth when user is deleted
    }),
    __metadata("design:type", Array)
], User.prototype, "walletAuths", void 0);
exports.User = User = __decorate([
    (0, typeorm_1.Entity)('users'),
    (0, typeorm_1.Index)('idx_cognito_sub', ['cognitoSub']),
    (0, typeorm_1.Index)('idx_email', ['email'])
], User);
//# sourceMappingURL=User.js.map