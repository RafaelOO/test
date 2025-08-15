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
exports.Transaction = exports.TransactionType = exports.TransactionStatus = void 0;
const typeorm_1 = require("typeorm");
const Stamp_1 = require("./Stamp");
var TransactionStatus;
(function (TransactionStatus) {
    TransactionStatus["PENDING"] = "PENDING";
    TransactionStatus["BROADCAST"] = "BROADCAST";
    TransactionStatus["MEMPOOL"] = "MEMPOOL";
    TransactionStatus["CONFIRMED"] = "CONFIRMED";
    TransactionStatus["FAILED"] = "FAILED";
})(TransactionStatus || (exports.TransactionStatus = TransactionStatus = {}));
var TransactionType;
(function (TransactionType) {
    TransactionType["STAMP_CREATION"] = "STAMP_CREATION";
    TransactionType["STAMP_TRANSFER"] = "STAMP_TRANSFER";
    TransactionType["BATCH_STAMP"] = "BATCH_STAMP";
})(TransactionType || (exports.TransactionType = TransactionType = {}));
let Transaction = class Transaction {
    // Validation methods
    validate() {
        if (!this.txHash || this.txHash.length !== 64) {
            throw new Error('Invalid transaction hash: must be 64-character hex string');
        }
        if (!this.stampId) {
            throw new Error('Stamp ID is required');
        }
        if (!this.feePaidSats || parseInt(this.feePaidSats) <= 0) {
            throw new Error('Fee paid must be positive');
        }
        if (!this.feeRateSatsPerVbyte || parseFloat(this.feeRateSatsPerVbyte) <= 0) {
            throw new Error('Fee rate must be positive');
        }
        if (this.virtualSize <= 0) {
            throw new Error('Virtual size must be positive');
        }
        if (this.rawSize <= 0) {
            throw new Error('Raw size must be positive');
        }
        if (this.inputCount <= 0) {
            throw new Error('Input count must be positive');
        }
        if (this.outputCount <= 0) {
            throw new Error('Output count must be positive');
        }
        if (!Array.isArray(this.inputs) || this.inputs.length !== this.inputCount) {
            throw new Error('Inputs array length must match input count');
        }
        if (!Array.isArray(this.outputs) || this.outputs.length !== this.outputCount) {
            throw new Error('Outputs array length must match output count');
        }
    }
    // Helper methods
    isConfirmed() {
        return this.status === TransactionStatus.CONFIRMED && this.confirmations > 0;
    }
    isPending() {
        return [TransactionStatus.PENDING, TransactionStatus.BROADCAST, TransactionStatus.MEMPOOL].includes(this.status);
    }
    hasFailed() {
        return this.status === TransactionStatus.FAILED;
    }
    getConfirmationTime() {
        if (!this.confirmedAt || !this.firstSeenAt) {
            return null;
        }
        return this.confirmedAt.getTime() - this.firstSeenAt.getTime();
    }
    getFeeEfficiency() {
        return parseInt(this.feePaidSats) / this.virtualSize;
    }
    toJSON() {
        return {
            id: this.id,
            stampId: this.stampId,
            txHash: this.txHash,
            blockHeight: this.blockHeight,
            blockHash: this.blockHash,
            transactionIndex: this.transactionIndex,
            transactionType: this.transactionType,
            status: this.status,
            feePaidSats: this.feePaidSats,
            feeRateSatsPerVbyte: this.feeRateSatsPerVbyte,
            virtualSize: this.virtualSize,
            rawSize: this.rawSize,
            confirmations: this.confirmations,
            confirmedAt: this.confirmedAt,
            firstSeenAt: this.firstSeenAt,
            inputCount: this.inputCount,
            outputCount: this.outputCount,
            inputs: this.inputs,
            outputs: this.outputs,
            stampOutputIndex: this.stampOutputIndex,
            stampDataSize: this.stampDataSize,
            errorMessage: this.errorMessage,
            retryCount: this.retryCount,
            broadcastAttempts: this.broadcastAttempts,
            lastBroadcastAt: this.lastBroadcastAt,
            network: this.network,
            metadata: this.metadata,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt,
        };
    }
};
exports.Transaction = Transaction;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], Transaction.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'stamp_id', type: 'uuid' }),
    __metadata("design:type", String)
], Transaction.prototype, "stampId", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => Stamp_1.Stamp, (stamp) => stamp.transactions, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'stamp_id' }),
    __metadata("design:type", Stamp_1.Stamp)
], Transaction.prototype, "stamp", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'tx_hash', type: 'varchar', length: 64, unique: true }),
    (0, typeorm_1.Index)('idx_unique_tx_hash'),
    __metadata("design:type", String)
], Transaction.prototype, "txHash", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'block_height', type: 'integer', nullable: true }),
    __metadata("design:type", Number)
], Transaction.prototype, "blockHeight", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'block_hash', type: 'varchar', length: 64, nullable: true }),
    __metadata("design:type", String)
], Transaction.prototype, "blockHash", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'transaction_index', type: 'integer', nullable: true }),
    __metadata("design:type", Number)
], Transaction.prototype, "transactionIndex", void 0);
__decorate([
    (0, typeorm_1.Column)({
        name: 'transaction_type',
        type: 'enum',
        enum: TransactionType,
        default: TransactionType.STAMP_CREATION,
    }),
    __metadata("design:type", String)
], Transaction.prototype, "transactionType", void 0);
__decorate([
    (0, typeorm_1.Column)({
        name: 'status',
        type: 'enum',
        enum: TransactionStatus,
        default: TransactionStatus.PENDING,
    }),
    __metadata("design:type", String)
], Transaction.prototype, "status", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'fee_paid_sats', type: 'bigint' }),
    __metadata("design:type", String)
], Transaction.prototype, "feePaidSats", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'fee_rate_sats_per_vbyte', type: 'decimal', precision: 10, scale: 2 }),
    __metadata("design:type", String)
], Transaction.prototype, "feeRateSatsPerVbyte", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'virtual_size', type: 'integer' }),
    __metadata("design:type", Number)
], Transaction.prototype, "virtualSize", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'raw_size', type: 'integer' }),
    __metadata("design:type", Number)
], Transaction.prototype, "rawSize", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'confirmations', type: 'integer', default: 0 }),
    __metadata("design:type", Number)
], Transaction.prototype, "confirmations", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'confirmed_at', type: 'timestamp', nullable: true }),
    __metadata("design:type", Date)
], Transaction.prototype, "confirmedAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'first_seen_at', type: 'timestamp', nullable: true }),
    __metadata("design:type", Date)
], Transaction.prototype, "firstSeenAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'input_count', type: 'integer' }),
    __metadata("design:type", Number)
], Transaction.prototype, "inputCount", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'output_count', type: 'integer' }),
    __metadata("design:type", Number)
], Transaction.prototype, "outputCount", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'inputs', type: 'jsonb' }),
    __metadata("design:type", Array)
], Transaction.prototype, "inputs", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'outputs', type: 'jsonb' }),
    __metadata("design:type", Array)
], Transaction.prototype, "outputs", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'stamp_output_index', type: 'integer' }),
    __metadata("design:type", Number)
], Transaction.prototype, "stampOutputIndex", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'stamp_data_size', type: 'integer' }),
    __metadata("design:type", Number)
], Transaction.prototype, "stampDataSize", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'error_message', type: 'text', nullable: true }),
    __metadata("design:type", String)
], Transaction.prototype, "errorMessage", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'retry_count', type: 'integer', default: 0 }),
    __metadata("design:type", Number)
], Transaction.prototype, "retryCount", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'broadcast_attempts', type: 'integer', default: 0 }),
    __metadata("design:type", Number)
], Transaction.prototype, "broadcastAttempts", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'last_broadcast_at', type: 'timestamp', nullable: true }),
    __metadata("design:type", Date)
], Transaction.prototype, "lastBroadcastAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'network', type: 'varchar', length: 10, default: 'bitcoin' }),
    __metadata("design:type", String)
], Transaction.prototype, "network", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'metadata', type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], Transaction.prototype, "metadata", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'created_at' }),
    __metadata("design:type", Date)
], Transaction.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)({ name: 'updated_at' }),
    __metadata("design:type", Date)
], Transaction.prototype, "updatedAt", void 0);
exports.Transaction = Transaction = __decorate([
    (0, typeorm_1.Entity)('transactions'),
    (0, typeorm_1.Index)('idx_transactions_tx_hash', ['txHash']),
    (0, typeorm_1.Index)('idx_transactions_stamp_id', ['stampId']),
    (0, typeorm_1.Index)('idx_transactions_status', ['status']),
    (0, typeorm_1.Index)('idx_transactions_block_height', ['blockHeight']),
    (0, typeorm_1.Index)('idx_transactions_created_at', ['createdAt'])
], Transaction);
//# sourceMappingURL=Transaction.js.map