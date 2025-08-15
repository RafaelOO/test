import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import { User, StampMode } from './User';
import { Transaction } from './Transaction';

export enum StampStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  CONFIRMED = 'CONFIRMED',
  FAILED = 'FAILED',
}

@Entity('stamps')
@Index('idx_stamps_artwork_hash', ['artworkHash'])
@Index('idx_stamps_user_id', ['userId'])
@Index('idx_stamps_status', ['status'])
@Index('idx_stamps_created_at', ['createdAt'])
@Index('idx_stamps_bitcoin_tx_id', ['bitcoinTxId'])
export class Stamp {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  // Artwork identification and metadata
  @Column({ name: 'artwork_hash', type: 'varchar', length: 64, unique: true })
  @Index('idx_unique_artwork_hash')
  artworkHash!: string;

  @Column({ name: 'title', type: 'varchar', length: 255 })
  title!: string;

  @Column({ name: 'artist', type: 'varchar', length: 255 })
  artist!: string;

  @Column({ name: 'year', type: 'integer', nullable: true })
  year?: number;

  @Column({ name: 'dimensions', type: 'varchar', length: 100, nullable: true })
  dimensions?: string;

  // File information
  @Column({ name: 'content_type', type: 'varchar', length: 50 })
  contentType!: string;

  @Column({ name: 'file_size', type: 'bigint' })
  fileSize!: string; // Using string for bigint compatibility

  @Column({ name: 'file_hash', type: 'varchar', length: 64 })
  fileHash!: string; // SHA-256 hash of the original file

  // Bitcoin transaction details
  @Column({ name: 'bitcoin_tx_id', type: 'varchar', length: 64, nullable: true })
  @Index('idx_bitcoin_tx_id')
  bitcoinTxId?: string;

  @Column({ name: 'utxo_reference', type: 'varchar', length: 100, nullable: true })
  utxoReference?: string; // Format: txid:vout

  @Column({ name: 'block_height', type: 'integer', nullable: true })
  blockHeight?: number;

  // Processing information
  @Column({
    name: 'mode_used',
    type: 'enum',
    enum: StampMode,
    default: StampMode.BALANCED,
  })
  modeUsed!: StampMode;

  @Column({
    name: 'status',
    type: 'enum',
    enum: StampStatus,
    default: StampStatus.PENDING,
  })
  status!: StampStatus;

  @Column({ name: 'processing_time_ms', type: 'integer', nullable: true })
  processingTimeMs?: number;

  @Column({ name: 'fee_paid_sats', type: 'bigint', nullable: true })
  feePaidSats?: string; // Using string for bigint compatibility

  // User relationship
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  // Transactions relationship
  @OneToMany(() => Transaction, (transaction) => transaction.stamp)
  transactions!: Transaction[];

  // Metadata and error tracking
  @Column({ name: 'metadata', type: 'jsonb', nullable: true })
  metadata?: Record<string, any>;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage?: string;

  @Column({ name: 'retry_count', type: 'integer', default: 0 })
  retryCount!: number;

  // Timestamps
  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  // Validation methods
  validate(): void {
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
  isConfirmed(): boolean {
    return this.status === StampStatus.CONFIRMED;
  }

  isPending(): boolean {
    return this.status === StampStatus.PENDING || this.status === StampStatus.PROCESSING;
  }

  hasFailed(): boolean {
    return this.status === StampStatus.FAILED;
  }

  getEstimatedSize(): number {
    return parseInt(this.fileSize);
  }

  toJSON(): Record<string, any> {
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
}