/**
 * Wallet Authentication Entity
 * Database entity for storing wallet authentication information
 */

import { 
  Entity, 
  PrimaryGeneratedColumn, 
  Column, 
  ManyToOne, 
  Index,
  CreateDateColumn,
  UpdateDateColumn 
} from 'typeorm';
import { User } from './User';

export type WalletProvider = 'xverse' | 'leather' | 'unisat';

@Entity('wallet_auth')
@Index(['user', 'address'], { unique: true })
@Index(['address'])
@Index(['walletProvider'])
@Index(['isActive'])
export class WalletAuth {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => User, user => user.walletAuths, { onDelete: 'CASCADE' })
  user!: User;

  @Column({ type: 'varchar', length: 256 })
  address!: string;

  @Column({ 
    type: 'enum',
    enum: ['xverse', 'leather', 'unisat'],
    default: 'xverse'
  })
  walletProvider!: WalletProvider;

  @Column({ type: 'varchar', length: 512, nullable: true })
  publicKey?: string;

  @Column({ type: 'text', nullable: true })
  lastSignature?: string;

  @Column({ type: 'varchar', length: 32, nullable: true })
  network?: string; // 'mainnet' | 'testnet'

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  lastUsed!: Date;

  @CreateDateColumn()
  linkedAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @Column({ type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ type: 'boolean', default: false })
  isPrimary!: boolean; // Primary wallet for the user

  @Column({ type: 'json', nullable: true })
  metadata?: {
    userAgent?: string;
    ipAddress?: string;
    sessionCount?: number;
    lastSessionId?: string;
    walletVersion?: string;
    capabilities?: string[];
  };

  @Column({ type: 'int', default: 0 })
  loginCount!: number;

  @Column({ type: 'timestamp', nullable: true })
  lastLoginAt?: Date;

  @Column({ type: 'varchar', length: 128, nullable: true })
  lastLoginIp?: string;

  @Column({ type: 'timestamp', nullable: true })
  verifiedAt?: Date;

  @Column({ type: 'boolean', default: false })
  isVerified!: boolean;

  // Methods

  /**
   * Update last used timestamp and login count
   */
  updateLastUsed(ipAddress?: string): void {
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
  markAsVerified(): void {
    this.isVerified = true;
    this.verifiedAt = new Date();
  }

  /**
   * Set as primary wallet
   */
  setAsPrimary(): void {
    this.isPrimary = true;
  }

  /**
   * Update metadata
   */
  updateMetadata(newMetadata: Partial<WalletAuth['metadata']>): void {
    this.metadata = {
      ...this.metadata,
      ...newMetadata
    };
  }

  /**
   * Deactivate wallet
   */
  deactivate(): void {
    this.isActive = false;
    this.updatedAt = new Date();
  }

  /**
   * Reactivate wallet
   */
  reactivate(): void {
    this.isActive = true;
    this.updatedAt = new Date();
  }

  /**
   * Check if wallet is stale (not used for a long time)
   */
  isStale(stalePeriodDays: number = 90): boolean {
    const stalePeriodMs = stalePeriodDays * 24 * 60 * 60 * 1000;
    const now = new Date().getTime();
    const lastUsedTime = this.lastUsed.getTime();
    return (now - lastUsedTime) > stalePeriodMs;
  }

  /**
   * Get wallet display name
   */
  getDisplayName(): string {
    const shortAddress = `${this.address.slice(0, 6)}...${this.address.slice(-4)}`;
    const providerName = this.walletProvider.charAt(0).toUpperCase() + this.walletProvider.slice(1);
    return `${providerName} (${shortAddress})`;
  }

  /**
   * Get wallet info for API responses
   */
  toJSON(): {
    id: string;
    address: string;
    walletProvider: string;
    network?: string;
    linkedAt: Date;
    lastUsed: Date;
    isActive: boolean;
    isPrimary: boolean;
    isVerified: boolean;
    loginCount: number;
    displayName: string;
  } {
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
}

/**
 * Wallet Authentication Session Entity
 * Tracks active wallet authentication sessions
 */
@Entity('wallet_auth_session')
@Index(['walletAuth'])
@Index(['sessionId'])
@Index(['isActive'])
@Index(['expiresAt'])
export class WalletAuthSession {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 128, unique: true })
  sessionId!: string;

  @ManyToOne(() => WalletAuth, { onDelete: 'CASCADE' })
  walletAuth!: WalletAuth;

  @Column({ type: 'text' })
  signature!: string;

  @Column({ type: 'varchar', length: 256, nullable: true })
  challenge?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @Column({ type: 'timestamp' })
  expiresAt!: Date;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  lastAccessedAt!: Date;

  @Column({ type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ type: 'json', nullable: true })
  metadata?: {
    userAgent?: string;
    ipAddress?: string;
    accessCount?: number;
    lastActivity?: string;
  };

  @Column({ type: 'int', default: 0 })
  accessCount!: number;

  @Column({ type: 'varchar', length: 128, nullable: true })
  lastAccessIp?: string;

  // Methods

  /**
   * Update last access information
   */
  updateLastAccess(ipAddress?: string): void {
    this.lastAccessedAt = new Date();
    this.accessCount += 1;
    if (ipAddress) {
      this.lastAccessIp = ipAddress;
    }
  }

  /**
   * Check if session is expired
   */
  isExpired(): boolean {
    return new Date() > this.expiresAt;
  }

  /**
   * Check if session is valid
   */
  isValid(): boolean {
    return this.isActive && !this.isExpired();
  }

  /**
   * Extend session expiry
   */
  extend(durationMs: number): void {
    this.expiresAt = new Date(Date.now() + durationMs);
  }

  /**
   * Revoke session
   */
  revoke(): void {
    this.isActive = false;
  }

  /**
   * Update metadata
   */
  updateMetadata(newMetadata: Partial<WalletAuthSession['metadata']>): void {
    this.metadata = {
      ...this.metadata,
      ...newMetadata
    };
  }

  /**
   * Get session info for API responses
   */
  toJSON(): {
    sessionId: string;
    createdAt: Date;
    expiresAt: Date;
    lastAccessedAt: Date;
    isActive: boolean;
    accessCount: number;
  } {
    return {
      sessionId: this.sessionId,
      createdAt: this.createdAt,
      expiresAt: this.expiresAt,
      lastAccessedAt: this.lastAccessedAt,
      isActive: this.isActive,
      accessCount: this.accessCount
    };
  }
}

/**
 * Wallet Authentication Audit Log Entity
 * Tracks wallet authentication events for security monitoring
 */
@Entity('wallet_auth_audit')
@Index(['walletAuth'])
@Index(['eventType'])
@Index(['createdAt'])
@Index(['ipAddress'])
export class WalletAuthAudit {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => WalletAuth, { onDelete: 'CASCADE', nullable: true })
  walletAuth?: WalletAuth;

  @Column({ type: 'varchar', length: 256 })
  walletAddress!: string;

  @Column({ 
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
  })
  eventType!: string;

  @Column({ type: 'text', nullable: true })
  details?: string;

  @Column({ type: 'varchar', length: 128, nullable: true })
  ipAddress?: string;

  @Column({ type: 'text', nullable: true })
  userAgent?: string;

  @Column({ type: 'varchar', length: 128, nullable: true })
  sessionId?: string;

  @Column({ type: 'boolean', default: false })
  isSuccessful!: boolean;

  @Column({ type: 'varchar', length: 256, nullable: true })
  errorMessage?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @Column({ type: 'json', nullable: true })
  metadata?: {
    challengeId?: string;
    signature?: string;
    network?: string;
    walletProvider?: string;
    publicKey?: string;
  };

  // Static methods for creating audit entries

  static createLoginSuccess(
    walletAuth: WalletAuth, 
    sessionId: string, 
    ipAddress?: string, 
    userAgent?: string
  ): WalletAuthAudit {
    const audit = new WalletAuthAudit();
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

  static createLoginFailed(
    walletAddress: string, 
    errorMessage: string, 
    ipAddress?: string, 
    userAgent?: string
  ): WalletAuthAudit {
    const audit = new WalletAuthAudit();
    audit.walletAddress = walletAddress;
    audit.eventType = 'LOGIN_FAILED';
    audit.errorMessage = errorMessage;
    audit.ipAddress = ipAddress;
    audit.userAgent = userAgent;
    audit.isSuccessful = false;
    audit.details = `Failed login attempt: ${errorMessage}`;
    return audit;
  }

  static createWalletLinked(
    walletAuth: WalletAuth, 
    ipAddress?: string, 
    userAgent?: string
  ): WalletAuthAudit {
    const audit = new WalletAuthAudit();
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
}