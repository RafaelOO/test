"use strict";
/**
 * Wallet Authentication Entity
 * Database entity for storing wallet authentication information
 */
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var WalletAuthAudit_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletAuthAudit = exports.WalletAuthSession = exports.WalletAuth = void 0;
const typeorm_1 = require("typeorm");
const User_1 = require("./User");
let WalletAuth = class WalletAuth {
    // Methods
    /**
     * Update last used timestamp and login count
     */
    updateLastUsed(ipAddress) {
        this.lastUsed = new Date();
        this.lastLoginAt = new Date();
        this.loginCount += 1;
        if (ipAddress) {
            this.lastLoginIp = ipAddress;
        }
    }
    /**
     * Mark wallet as verified
     */
    markAsVerified() {
        this.isVerified = true;
        this.verifiedAt = new Date();
    }
    /**
     * Set as primary wallet
     */
    setAsPrimary() {
        this.isPrimary = true;
    }
    /**
     * Update metadata
     */
    updateMetadata(newMetadata) {
        this.metadata = {
            ...this.metadata,
            ...newMetadata
        };
    }
    /**
     * Deactivate wallet
     */
    deactivate() {
        this.isActive = false;
        this.updatedAt = new Date();
    }
    /**
     * Reactivate wallet
     */
    reactivate() {
        this.isActive = true;
        this.updatedAt = new Date();
    }
    /**
     * Check if wallet is stale (not used for a long time)
     */
    isStale(stalePeriodDays = 90) {
        const stalePeriodMs = stalePeriodDays * 24 * 60 * 60 * 1000;
        const now = new Date().getTime();
        const lastUsedTime = this.lastUsed.getTime();
        return (now - lastUsedTime) > stalePeriodMs;
    }
    /**
     * Get wallet display name
     */
    getDisplayName() {
        const shortAddress = `${this.address.slice(0, 6)}...${this.address.slice(-4)}`;
        const providerName = this.walletProvider.charAt(0).toUpperCase() + this.walletProvider.slice(1);
        return `${providerName} (${shortAddress})`;
    }
    /**
     * Get wallet info for API responses
     */
    toJSON() {
        return {
            id: this.id,
            address: this.address,
            walletProvider: this.walletProvider,
            network: this.network,
            linkedAt: this.linkedAt,
            lastUsed: this.lastUsed,
            isActive: this.isActive,
            isPrimary: this.isPrimary,
            isVerified: this.isVerified,
            loginCount: this.loginCount,
            displayName: this.getDisplayName()
        };
    }
};
exports.WalletAuth = WalletAuth;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], WalletAuth.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => User_1.User, user => user.walletAuths, { onDelete: 'CASCADE' }),
    __metadata("design:type", User_1.User)
], WalletAuth.prototype, "user", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 256 }),
    __metadata("design:type", String)
], WalletAuth.prototype, "address", void 0);
__decorate([
    (0, typeorm_1.Column)({
        type: 'enum',
        enum: ['xverse', 'leather', 'unisat'],
        default: 'xverse'
    }),
    __metadata("design:type", String)
], WalletAuth.prototype, "walletProvider", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 512, nullable: true }),
    __metadata("design:type", String)
], WalletAuth.prototype, "publicKey", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', nullable: true }),
    __metadata("design:type", String)
], WalletAuth.prototype, "lastSignature", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 32, nullable: true }),
    __metadata("design:type", String)
], WalletAuth.prototype, "network", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' }),
    __metadata("design:type", Date)
], WalletAuth.prototype, "lastUsed", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)(),
    __metadata("design:type", Date)
], WalletAuth.prototype, "linkedAt", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)(),
    __metadata("design:type", Date)
], WalletAuth.prototype, "updatedAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], WalletAuth.prototype, "isActive", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], WalletAuth.prototype, "isPrimary", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'json', nullable: true }),
    __metadata("design:type", Object)
], WalletAuth.prototype, "metadata", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'int', default: 0 }),
    __metadata("design:type", Number)
], WalletAuth.prototype, "loginCount", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamp', nullable: true }),
    __metadata("design:type", Date)
], WalletAuth.prototype, "lastLoginAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 128, nullable: true }),
    __metadata("design:type", String)
], WalletAuth.prototype, "lastLoginIp", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamp', nullable: true }),
    __metadata("design:type", Date)
], WalletAuth.prototype, "verifiedAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], WalletAuth.prototype, "isVerified", void 0);
exports.WalletAuth = WalletAuth = __decorate([
    (0, typeorm_1.Entity)('wallet_auth'),
    (0, typeorm_1.Index)(['user', 'address'], { unique: true }),
    (0, typeorm_1.Index)(['address']),
    (0, typeorm_1.Index)(['walletProvider']),
    (0, typeorm_1.Index)(['isActive'])
], WalletAuth);
/**
 * Wallet Authentication Session Entity
 * Tracks active wallet authentication sessions
 */
let WalletAuthSession = class WalletAuthSession {
    // Methods
    /**
     * Update last access information
     */
    updateLastAccess(ipAddress) {
        this.lastAccessedAt = new Date();
        this.accessCount += 1;
        if (ipAddress) {
            this.lastAccessIp = ipAddress;
        }
    }
    /**
     * Check if session is expired
     */
    isExpired() {
        return new Date() > this.expiresAt;
    }
    /**
     * Check if session is valid
     */
    isValid() {
        return this.isActive && !this.isExpired();
    }
    /**
     * Extend session expiry
     */
    extend(durationMs) {
        this.expiresAt = new Date(Date.now() + durationMs);
    }
    /**
     * Revoke session
     */
    revoke() {
        this.isActive = false;
    }
    /**
     * Update metadata
     */
    updateMetadata(newMetadata) {
        this.metadata = {
            ...this.metadata,
            ...newMetadata
        };
    }
    /**
     * Get session info for API responses
     */
    toJSON() {
        return {
            sessionId: this.sessionId,
            createdAt: this.createdAt,
            expiresAt: this.expiresAt,
            lastAccessedAt: this.lastAccessedAt,
            isActive: this.isActive,
            accessCount: this.accessCount
        };
    }
};
exports.WalletAuthSession = WalletAuthSession;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], WalletAuthSession.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 128, unique: true }),
    __metadata("design:type", String)
], WalletAuthSession.prototype, "sessionId", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => WalletAuth, { onDelete: 'CASCADE' }),
    __metadata("design:type", WalletAuth)
], WalletAuthSession.prototype, "walletAuth", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text' }),
    __metadata("design:type", String)
], WalletAuthSession.prototype, "signature", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 256, nullable: true }),
    __metadata("design:type", String)
], WalletAuthSession.prototype, "challenge", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)(),
    __metadata("design:type", Date)
], WalletAuthSession.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamp' }),
    __metadata("design:type", Date)
], WalletAuthSession.prototype, "expiresAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' }),
    __metadata("design:type", Date)
], WalletAuthSession.prototype, "lastAccessedAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], WalletAuthSession.prototype, "isActive", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'json', nullable: true }),
    __metadata("design:type", Object)
], WalletAuthSession.prototype, "metadata", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'int', default: 0 }),
    __metadata("design:type", Number)
], WalletAuthSession.prototype, "accessCount", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 128, nullable: true }),
    __metadata("design:type", String)
], WalletAuthSession.prototype, "lastAccessIp", void 0);
exports.WalletAuthSession = WalletAuthSession = __decorate([
    (0, typeorm_1.Entity)('wallet_auth_session'),
    (0, typeorm_1.Index)(['walletAuth']),
    (0, typeorm_1.Index)(['sessionId']),
    (0, typeorm_1.Index)(['isActive']),
    (0, typeorm_1.Index)(['expiresAt'])
], WalletAuthSession);
/**
 * Wallet Authentication Audit Log Entity
 * Tracks wallet authentication events for security monitoring
 */
let WalletAuthAudit = WalletAuthAudit_1 = class WalletAuthAudit {
    // Static methods for creating audit entries
    static createLoginSuccess(walletAuth, sessionId, ipAddress, userAgent) {
        const audit = new WalletAuthAudit_1();
        audit.walletAuth = walletAuth;
        audit.walletAddress = walletAuth.address;
        audit.eventType = 'LOGIN_SUCCESS';
        audit.sessionId = sessionId;
        audit.ipAddress = ipAddress;
        audit.userAgent = userAgent;
        audit.isSuccessful = true;
        audit.details = `Successful login with ${walletAuth.walletProvider} wallet`;
        return audit;
    }
    static createLoginFailed(walletAddress, errorMessage, ipAddress, userAgent) {
        const audit = new WalletAuthAudit_1();
        audit.walletAddress = walletAddress;
        audit.eventType = 'LOGIN_FAILED';
        audit.errorMessage = errorMessage;
        audit.ipAddress = ipAddress;
        audit.userAgent = userAgent;
        audit.isSuccessful = false;
        audit.details = `Failed login attempt: ${errorMessage}`;
        return audit;
    }
    static createWalletLinked(walletAuth, ipAddress, userAgent) {
        const audit = new WalletAuthAudit_1();
        audit.walletAuth = walletAuth;
        audit.walletAddress = walletAuth.address;
        audit.eventType = 'WALLET_LINKED';
        audit.ipAddress = ipAddress;
        audit.userAgent = userAgent;
        audit.isSuccessful = true;
        audit.details = `Wallet linked to user account`;
        audit.metadata = {
            walletProvider: walletAuth.walletProvider,
            network: walletAuth.network,
            publicKey: walletAuth.publicKey
        };
        return audit;
    }
};
exports.WalletAuthAudit = WalletAuthAudit;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], WalletAuthAudit.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => WalletAuth, { onDelete: 'CASCADE', nullable: true }),
    __metadata("design:type", WalletAuth)
], WalletAuthAudit.prototype, "walletAuth", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 256 }),
    __metadata("design:type", String)
], WalletAuthAudit.prototype, "walletAddress", void 0);
__decorate([
    (0, typeorm_1.Column)({
        type: 'enum',
        enum: [
            'WALLET_LINKED',
            'WALLET_UNLINKED',
            'LOGIN_SUCCESS',
            'LOGIN_FAILED',
            'SESSION_CREATED',
            'SESSION_EXPIRED',
            'SESSION_REVOKED',
            'SIGNATURE_VERIFIED',
            'SIGNATURE_FAILED',
            'CHALLENGE_CREATED',
            'CHALLENGE_EXPIRED'
        ]
    }),
    __metadata("design:type", String)
], WalletAuthAudit.prototype, "eventType", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', nullable: true }),
    __metadata("design:type", String)
], WalletAuthAudit.prototype, "details", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 128, nullable: true }),
    __metadata("design:type", String)
], WalletAuthAudit.prototype, "ipAddress", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', nullable: true }),
    __metadata("design:type", String)
], WalletAuthAudit.prototype, "userAgent", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 128, nullable: true }),
    __metadata("design:type", String)
], WalletAuthAudit.prototype, "sessionId", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], WalletAuthAudit.prototype, "isSuccessful", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 256, nullable: true }),
    __metadata("design:type", String)
], WalletAuthAudit.prototype, "errorMessage", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)(),
    __metadata("design:type", Date)
], WalletAuthAudit.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'json', nullable: true }),
    __metadata("design:type", Object)
], WalletAuthAudit.prototype, "metadata", void 0);
exports.WalletAuthAudit = WalletAuthAudit = WalletAuthAudit_1 = __decorate([
    (0, typeorm_1.Entity)('wallet_auth_audit'),
    (0, typeorm_1.Index)(['walletAuth']),
    (0, typeorm_1.Index)(['eventType']),
    (0, typeorm_1.Index)(['createdAt']),
    (0, typeorm_1.Index)(['ipAddress'])
], WalletAuthAudit);
//# sourceMappingURL=WalletAuth.js.map