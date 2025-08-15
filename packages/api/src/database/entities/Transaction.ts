import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Stamp } from './Stamp';

export enum TransactionStatus {
  PENDING = 'PENDING',
  BROADCAST = 'BROADCAST',
  MEMPOOL = 'MEMPOOL',
  CONFIRMED = 'CONFIRMED',
  FAILED = 'FAILED',
}

export enum TransactionType {
  STAMP_CREATION = 'STAMP_CREATION',
  STAMP_TRANSFER = 'STAMP_TRANSFER',
  BATCH_STAMP = 'BATCH_STAMP',
}

@Entity('transactions')
@Index('idx_transactions_tx_hash', ['txHash'])
@Index('idx_transactions_stamp_id', ['stampId'])
@Index('idx_transactions_status', ['status'])
@Index('idx_transactions_block_height', ['blockHeight'])
@Index('idx_transactions_created_at', ['createdAt'])
export class Transaction {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  // Stamp relationship
  @Column({ name: 'stamp_id', type: 'uuid' })
  stampId!: string;

  @ManyToOne(() => Stamp, (stamp) => stamp.transactions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'stamp_id' })
  stamp!: Stamp;

  // Bitcoin transaction details
  @Column({ name: 'tx_hash', type: 'varchar', length: 64, unique: true })
  @Index('idx_unique_tx_hash')
  txHash!: string;

  @Column({ name: 'block_height', type: 'integer', nullable: true })
  blockHeight?: number;

  @Column({ name: 'block_hash', type: 'varchar', length: 64, nullable: true })
  blockHash?: string;

  @Column({ name: 'transaction_index', type: 'integer', nullable: true })
  transactionIndex?: number;

  // Transaction type and status
  @Column({
    name: 'transaction_type',
    type: 'enum',
    enum: TransactionType,
    default: TransactionType.STAMP_CREATION,
  })
  transactionType!: TransactionType;

  @Column({
    name: 'status',
    type: 'enum',
    enum: TransactionStatus,
    default: TransactionStatus.PENDING,
  })
  status!: TransactionStatus;

  // Fee and size information
  @Column({ name: 'fee_paid_sats', type: 'bigint' })
  feePaidSats!: string; // Using string for bigint compatibility

  @Column({ name: 'fee_rate_sats_per_vbyte', type: 'decimal', precision: 10, scale: 2 })
  feeRateSatsPerVbyte!: string;

  @Column({ name: 'virtual_size', type: 'integer' })
  virtualSize!: number;

  @Column({ name: 'raw_size', type: 'integer' })
  rawSize!: number;

  // Confirmation tracking
  @Column({ name: 'confirmations', type: 'integer', default: 0 })
  confirmations!: number;

  @Column({ name: 'confirmed_at', type: 'timestamp', nullable: true })
  confirmedAt?: Date;

  @Column({ name: 'first_seen_at', type: 'timestamp', nullable: true })
  firstSeenAt?: Date;

  // Input/Output information
  @Column({ name: 'input_count', type: 'integer' })
  inputCount!: number;

  @Column({ name: 'output_count', type: 'integer' })
  outputCount!: number;

  @Column({ name: 'inputs', type: 'jsonb' })
  inputs!: Record<string, any>[];

  @Column({ name: 'outputs', type: 'jsonb' })
  outputs!: Record<string, any>[];

  // Stamp data location in transaction
  @Column({ name: 'stamp_output_index', type: 'integer' })
  stampOutputIndex!: number;

  @Column({ name: 'stamp_data_size', type: 'integer' })
  stampDataSize!: number;

  // Error tracking
  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage?: string;

  @Column({ name: 'retry_count', type: 'integer', default: 0 })
  retryCount!: number;

  // Broadcast tracking
  @Column({ name: 'broadcast_attempts', type: 'integer', default: 0 })
  broadcastAttempts!: number;

  @Column({ name: 'last_broadcast_at', type: 'timestamp', nullable: true })
  lastBroadcastAt?: Date;

  // Network information
  @Column({ name: 'network', type: 'varchar', length: 10, default: 'bitcoin' })
  network!: string; // 'bitcoin', 'testnet', 'regtest'

  // Metadata
  @Column({ name: 'metadata', type: 'jsonb', nullable: true })
  metadata?: Record<string, any>;

  // Timestamps
  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  // Validation methods
  validate(): void {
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
  isConfirmed(): boolean {
    return this.status === TransactionStatus.CONFIRMED && this.confirmations > 0;
  }

  isPending(): boolean {
    return [TransactionStatus.PENDING, TransactionStatus.BROADCAST, TransactionStatus.MEMPOOL].includes(this.status);
  }

  hasFailed(): boolean {
    return this.status === TransactionStatus.FAILED;
  }

  getConfirmationTime(): number | null {
    if (!this.confirmedAt || !this.firstSeenAt) {
      return null;
    }
    return this.confirmedAt.getTime() - this.firstSeenAt.getTime();
  }

  getFeeEfficiency(): number {
    return parseInt(this.feePaidSats) / this.virtualSize;
  }

  toJSON(): Record<string, any> {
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
}