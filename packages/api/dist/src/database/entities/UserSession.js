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
exports.UserSession = void 0;
const typeorm_1 = require("typeorm");
const User_1 = require("./User");
/**
 * UserSession entity for the Universal Stamps Protocol
 * Stores user session data with JWT token tracking
 * Schema based on Requirements 4.2.3
 */
let UserSession = class UserSession {
    // Helper methods
    /**
     * Check if session is expired
     */
    isExpired() {
        return new Date() > this.expiresAt;
    }
    /**
     * Check if session is valid (not expired)
     */
    isValid() {
        return !this.isExpired();
    }
    /**
     * Get browser name from user agent
     */
    getBrowserName() {
        if (!this.userAgent)
            return 'Unknown';
        const ua = this.userAgent.toLowerCase();
        if (ua.includes('chrome'))
            return 'Chrome';
        if (ua.includes('firefox'))
            return 'Firefox';
        if (ua.includes('safari'))
            return 'Safari';
        if (ua.includes('edge'))
            return 'Edge';
        if (ua.includes('opera'))
            return 'Opera';
        return 'Unknown';
    }
    /**
     * Get operating system from user agent
     */
    getOperatingSystem() {
        if (!this.userAgent)
            return 'Unknown';
        const ua = this.userAgent.toLowerCase();
        if (ua.includes('windows'))
            return 'Windows';
        if (ua.includes('mac'))
            return 'macOS';
        if (ua.includes('linux'))
            return 'Linux';
        if (ua.includes('android'))
            return 'Android';
        if (ua.includes('ios'))
            return 'iOS';
        return 'Unknown';
    }
    /**
     * Check if session is from mobile device
     */
    isMobile() {
        if (!this.userAgent)
            return false;
        const ua = this.userAgent.toLowerCase();
        return ua.includes('mobile') || ua.includes('android') || ua.includes('ios');
    }
    /**
     * Calculate session duration in minutes
     */
    getSessionDuration() {
        const now = new Date();
        const durationMs = now.getTime() - this.createdAt.getTime();
        return Math.floor(durationMs / (1000 * 60));
    }
    /**
     * Sanitize session data for API responses
     */
    toPublicJSON() {
        return {
            id: this.id,
            expiresAt: this.expiresAt,
            ipAddress: this.ipAddress,
            createdAt: this.createdAt,
            metadata: {
                browser: this.getBrowserName(),
                os: this.getOperatingSystem(),
                mobile: this.isMobile(),
                duration: this.getSessionDuration(),
            },
        };
    }
    /**
     * Create session metadata from request
     */
    static createMetadata(req) {
        return {
            acceptLanguage: req.headers['accept-language'],
            acceptEncoding: req.headers['accept-encoding'],
            connection: req.headers.connection,
            referer: req.headers.referer,
            origin: req.headers.origin,
        };
    }
    /**
     * Validate session data before saving
     */
    validate() {
        if (!this.userId) {
            throw new Error('User ID is required');
        }
        if (!this.expiresAt) {
            throw new Error('Expiry date is required');
        }
        if (this.expiresAt <= new Date()) {
            throw new Error('Expiry date must be in the future');
        }
    }
};
exports.UserSession = UserSession;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], UserSession.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'user_id', type: 'uuid' }),
    __metadata("design:type", String)
], UserSession.prototype, "userId", void 0);
__decorate([
    (0, typeorm_1.Column)({
        name: 'access_token_jti',
        type: 'varchar',
        length: 255,
        unique: true,
        nullable: true,
    }),
    __metadata("design:type", String)
], UserSession.prototype, "accessTokenJti", void 0);
__decorate([
    (0, typeorm_1.Column)({
        name: 'refresh_token_hash',
        type: 'varchar',
        length: 255,
        nullable: true,
    }),
    __metadata("design:type", String)
], UserSession.prototype, "refreshTokenHash", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'expires_at', type: 'timestamp' }),
    __metadata("design:type", Date)
], UserSession.prototype, "expiresAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'ip_address', type: 'inet', nullable: true }),
    __metadata("design:type", String)
], UserSession.prototype, "ipAddress", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'user_agent', type: 'text', nullable: true }),
    __metadata("design:type", String)
], UserSession.prototype, "userAgent", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'created_at' }),
    __metadata("design:type", Date)
], UserSession.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], UserSession.prototype, "metadata", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => User_1.User, (user) => user.sessions, {
        onDelete: 'CASCADE',
    }),
    (0, typeorm_1.JoinColumn)({ name: 'user_id' }),
    __metadata("design:type", User_1.User)
], UserSession.prototype, "user", void 0);
exports.UserSession = UserSession = __decorate([
    (0, typeorm_1.Entity)('user_sessions'),
    (0, typeorm_1.Index)('idx_user_id', ['userId']),
    (0, typeorm_1.Index)('idx_expires_at', ['expiresAt']),
    (0, typeorm_1.Index)('idx_access_token_jti', ['accessTokenJti'])
], UserSession);
//# sourceMappingURL=UserSession.js.map