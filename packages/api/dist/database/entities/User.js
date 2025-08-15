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
exports.User = exports.UserPlan = exports.UserRole = exports.StampMode = void 0;
const typeorm_1 = require("typeorm");
const UserSession_1 = require("./UserSession");
const AuditLog_1 = require("./AuditLog");
const WalletAuth_1 = require("./WalletAuth");
var StampMode;
(function (StampMode) {
    StampMode["INSTANT"] = "INSTANT";
    StampMode["EFFICIENT"] = "EFFICIENT";
    StampMode["BALANCED"] = "BALANCED";
})(StampMode || (exports.StampMode = StampMode = {}));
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
     * Update user's stamp usage statistics
     */
    incrementStampCount() {
        this.totalStampsCreated += 1;
    }
    /**
     * Add to user's total fees paid
     */
    addFeesPaid(sats) {
        const currentTotal = parseInt(this.totalFeesPaidSats || '0');
        const additionalFees = parseInt(sats);
        this.totalFeesPaidSats = (currentTotal + additionalFees).toString();
    }
    /**
     * Update user's processing time preference
     */
    updateProcessingTimePreference(newTimeMs) {
        if (this.avgProcessingTimeMs) {
            // Weighted average: 80% old value, 20% new value
            this.avgProcessingTimeMs = Math.round(this.avgProcessingTimeMs * 0.8 + newTimeMs * 0.2);
        }
        else {
            this.avgProcessingTimeMs = newTimeMs;
        }
    }
    /**
     * Get user's monthly stamp usage for current month
     */
    async getMonthlyStampUsage() {
        // This would need to be implemented with a proper repository query
        // For now, return 0 as placeholder
        return 0;
    }
    /**
     * Check if user has reached their monthly stamp limit
     */
    async hasReachedMonthlyLimit() {
        const limit = this.getMonthlyStampLimit();
        if (limit === null)
            return false; // Unlimited
        const usage = await this.getMonthlyStampUsage();
        return usage >= limit;
    }
    /**
     * Get recommended mode based on user preferences and history
     */
    getRecommendedMode() {
        // If user has explicit preferences
        if (this.costSensitivityScore && parseFloat(this.costSensitivityScore) > 0.7) {
            return StampMode.EFFICIENT;
        }
        if (this.speedPreferenceScore && parseFloat(this.speedPreferenceScore) > 0.7) {
            return StampMode.INSTANT;
        }
        // Default to user's preferred mode or balanced
        return this.preferredMode || StampMode.BALANCED;
    }
    /**
     * Update user's mode preferences based on usage patterns
     */
    updateModePreferences(costSensitive, speedPreferred) {
        if (costSensitive) {
            const currentScore = parseFloat(this.costSensitivityScore || '0.5');
            this.costSensitivityScore = Math.min(1.0, currentScore + 0.1).toFixed(2);
        }
        if (speedPreferred) {
            const currentScore = parseFloat(this.speedPreferenceScore || '0.5');
            this.speedPreferenceScore = Math.min(1.0, currentScore + 0.1).toFixed(2);
        }
    }
    /**
     * Get user's efficiency metrics
     */
    getEfficiencyMetrics() {
        const avgFee = this.totalStampsCreated > 0
            ? parseInt(this.totalFeesPaidSats) / this.totalStampsCreated
            : 0;
        return {
            avgFeePerStamp: Math.round(avgFee),
            totalStamps: this.totalStampsCreated,
            totalFees: this.totalFeesPaidSats,
        };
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
            preferredMode: this.preferredMode,
            totalStampsCreated: this.totalStampsCreated,
            primaryWalletAddress: this.primaryWalletAddress,
        };
    }
    /**
     * Get detailed user stats for dashboard
     */
    toStatsJSON() {
        return {
            ...this.toPublicJSON(),
            totalFeesPaidSats: this.totalFeesPaidSats,
            avgProcessingTimeMs: this.avgProcessingTimeMs,
            costSensitivityScore: this.costSensitivityScore,
            speedPreferenceScore: this.speedPreferenceScore,
            efficiencyMetrics: this.getEfficiencyMetrics(),
            recommendedMode: this.getRecommendedMode(),
            monthlyStampLimit: this.getMonthlyStampLimit(),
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
    (0, typeorm_1.Column)({
        name: 'preferred_mode',
        type: 'enum',
        enum: StampMode,
        default: StampMode.BALANCED,
    }),
    __metadata("design:type", String)
], User.prototype, "preferredMode", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'total_stamps_created', type: 'integer', default: 0 }),
    __metadata("design:type", Number)
], User.prototype, "totalStampsCreated", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'total_fees_paid_sats', type: 'bigint', default: '0' }),
    __metadata("design:type", String)
], User.prototype, "totalFeesPaidSats", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'avg_processing_time_ms', type: 'integer', nullable: true }),
    __metadata("design:type", Number)
], User.prototype, "avgProcessingTimeMs", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'cost_sensitivity_score', type: 'decimal', precision: 3, scale: 2, nullable: true }),
    __metadata("design:type", String)
], User.prototype, "costSensitivityScore", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'speed_preference_score', type: 'decimal', precision: 3, scale: 2, nullable: true }),
    __metadata("design:type", String)
], User.prototype, "speedPreferenceScore", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'primary_wallet_address', type: 'varchar', length: 100, nullable: true }),
    (0, typeorm_1.Index)('idx_primary_wallet_address'),
    __metadata("design:type", String)
], User.prototype, "primaryWalletAddress", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'notification_preferences', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], User.prototype, "notificationPreferences", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'api_usage_stats', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], User.prototype, "apiUsageStats", void 0);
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
__decorate([
    (0, typeorm_1.OneToMany)('Stamp', 'user', {
        cascade: false, // Don't cascade delete stamps
    }),
    __metadata("design:type", Array)
], User.prototype, "stamps", void 0);
exports.User = User = __decorate([
    (0, typeorm_1.Entity)('users'),
    (0, typeorm_1.Index)('idx_cognito_sub', ['cognitoSub']),
    (0, typeorm_1.Index)('idx_email', ['email'])
], User);
//# sourceMappingURL=User.js.map