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
exports.Stamp = exports.StampStatus = void 0;
const typeorm_1 = require("typeorm");
const User_1 = require("./User");
const Transaction_1 = require("./Transaction");
var StampStatus;
(function (StampStatus) {
    StampStatus["PENDING"] = "PENDING";
    StampStatus["PROCESSING"] = "PROCESSING";
    StampStatus["CONFIRMED"] = "CONFIRMED";
    StampStatus["FAILED"] = "FAILED";
})(StampStatus || (exports.StampStatus = StampStatus = {}));
let Stamp = class Stamp {
    // Validation methods
    validate() {
        if (!this.artworkHash || this.artworkHash.length !== 64) {
            throw new Error('Invalid artwork hash: must be 64-character hex string');
        }
        if (!this.title || this.title.trim().length === 0) {
            throw new Error('Title is required');
        }
        if (!this.artist || this.artist.trim().length === 0) {
            throw new Error('Artist is required');
        }
        if (!this.contentType) {
            throw new Error('Content type is required');
        }
        if (!this.fileSize || parseInt(this.fileSize) <= 0) {
            throw new Error('File size must be positive');
        }
        if (!this.fileHash || this.fileHash.length !== 64) {
            throw new Error('Invalid file hash: must be 64-character hex string');
        }
        if (this.year && (this.year < 1000 || this.year > new Date().getFullYear())) {
            throw new Error('Year must be between 1000 and current year');
        }
    }
    // Helper methods
    isConfirmed() {
        return this.status === StampStatus.CONFIRMED;
    }
    isPending() {
        return this.status === StampStatus.PENDING || this.status === StampStatus.PROCESSING;
    }
    hasFailed() {
        return this.status === StampStatus.FAILED;
    }
    getEstimatedSize() {
        return parseInt(this.fileSize);
    }
    toJSON() {
        return {
            id: this.id,
            artworkHash: this.artworkHash,
            title: this.title,
            artist: this.artist,
            year: this.year,
            dimensions: this.dimensions,
            contentType: this.contentType,
            fileSize: this.fileSize,
            fileHash: this.fileHash,
            bitcoinTxId: this.bitcoinTxId,
            utxoReference: this.utxoReference,
            blockHeight: this.blockHeight,
            modeUsed: this.modeUsed,
            status: this.status,
            processingTimeMs: this.processingTimeMs,
            feePaidSats: this.feePaidSats,
            userId: this.userId,
            metadata: this.metadata,
            errorMessage: this.errorMessage,
            retryCount: this.retryCount,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt,
        };
    }
};
exports.Stamp = Stamp;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], Stamp.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'artwork_hash', type: 'varchar', length: 64, unique: true }),
    (0, typeorm_1.Index)('idx_unique_artwork_hash'),
    __metadata("design:type", String)
], Stamp.prototype, "artworkHash", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'title', type: 'varchar', length: 255 }),
    __metadata("design:type", String)
], Stamp.prototype, "title", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'artist', type: 'varchar', length: 255 }),
    __metadata("design:type", String)
], Stamp.prototype, "artist", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'year', type: 'integer', nullable: true }),
    __metadata("design:type", Number)
], Stamp.prototype, "year", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'dimensions', type: 'varchar', length: 100, nullable: true }),
    __metadata("design:type", String)
], Stamp.prototype, "dimensions", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'content_type', type: 'varchar', length: 50 }),
    __metadata("design:type", String)
], Stamp.prototype, "contentType", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'file_size', type: 'bigint' }),
    __metadata("design:type", String)
], Stamp.prototype, "fileSize", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'file_hash', type: 'varchar', length: 64 }),
    __metadata("design:type", String)
], Stamp.prototype, "fileHash", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'bitcoin_tx_id', type: 'varchar', length: 64, nullable: true }),
    (0, typeorm_1.Index)('idx_bitcoin_tx_id'),
    __metadata("design:type", String)
], Stamp.prototype, "bitcoinTxId", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'utxo_reference', type: 'varchar', length: 100, nullable: true }),
    __metadata("design:type", String)
], Stamp.prototype, "utxoReference", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'block_height', type: 'integer', nullable: true }),
    __metadata("design:type", Number)
], Stamp.prototype, "blockHeight", void 0);
__decorate([
    (0, typeorm_1.Column)({
        name: 'mode_used',
        type: 'enum',
        enum: User_1.StampMode,
        default: User_1.StampMode.BALANCED,
    }),
    __metadata("design:type", String)
], Stamp.prototype, "modeUsed", void 0);
__decorate([
    (0, typeorm_1.Column)({
        name: 'status',
        type: 'enum',
        enum: StampStatus,
        default: StampStatus.PENDING,
    }),
    __metadata("design:type", String)
], Stamp.prototype, "status", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'processing_time_ms', type: 'integer', nullable: true }),
    __metadata("design:type", Number)
], Stamp.prototype, "processingTimeMs", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'fee_paid_sats', type: 'bigint', nullable: true }),
    __metadata("design:type", String)
], Stamp.prototype, "feePaidSats", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'user_id', type: 'uuid' }),
    __metadata("design:type", String)
], Stamp.prototype, "userId", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => User_1.User, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'user_id' }),
    __metadata("design:type", User_1.User)
], Stamp.prototype, "user", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => Transaction_1.Transaction, (transaction) => transaction.stamp),
    __metadata("design:type", Array)
], Stamp.prototype, "transactions", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'metadata', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], Stamp.prototype, "metadata", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'error_message', type: 'text', nullable: true }),
    __metadata("design:type", String)
], Stamp.prototype, "errorMessage", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'retry_count', type: 'integer', default: 0 }),
    __metadata("design:type", Number)
], Stamp.prototype, "retryCount", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'created_at' }),
    __metadata("design:type", Date)
], Stamp.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)({ name: 'updated_at' }),
    __metadata("design:type", Date)
], Stamp.prototype, "updatedAt", void 0);
exports.Stamp = Stamp = __decorate([
    (0, typeorm_1.Entity)('stamps'),
    (0, typeorm_1.Index)('idx_stamps_artwork_hash', ['artworkHash']),
    (0, typeorm_1.Index)('idx_stamps_user_id', ['userId']),
    (0, typeorm_1.Index)('idx_stamps_status', ['status']),
    (0, typeorm_1.Index)('idx_stamps_created_at', ['createdAt']),
    (0, typeorm_1.Index)('idx_stamps_bitcoin_tx_id', ['bitcoinTxId'])
], Stamp);
//# sourceMappingURL=Stamp.js.map