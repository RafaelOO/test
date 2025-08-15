import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  OneToMany,
} from 'typeorm';
import { UserSession } from './UserSession';
import { AuditLog } from './AuditLog';
import { WalletAuth } from './WalletAuth';

export enum StampMode {
  INSTANT = 'INSTANT',
  EFFICIENT = 'EFFICIENT',
  BALANCED = 'BALANCED',
}

export enum UserRole {
  FREE_USER = 'free_user',
  PREMIUM_USER = 'premium_user',
  ENTERPRISE_USER = 'enterprise_user',
  ADMIN = 'admin',
}

export enum UserPlan {
  FREE = 'free',
  PREMIUM = 'premium',
  ENTERPRISE = 'enterprise',
}

/**
 * User entity for the Universal Stamps Protocol
 * Stores user profiles with AWS Cognito integration
 * Schema based on Requirements 4.2.3
 */
@Entity('users')
@Index('idx_cognito_sub', ['cognitoSub'])
@Index('idx_email', ['email'])
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /**
   * AWS Cognito subject identifier
   * This is the primary identifier from Cognito and should be unique
   */
  @Column({ name: 'cognito_sub', type: 'varchar', length: 255, unique: true })
  cognitoSub!: string;

  /**
   * User's primary email address
   * Must be unique across the system
   */
  @Column({ type: 'varchar', length: 255, unique: true })
  email!: string;

  /**
   * User's display name
   * Can be updated by the user
   */
  @Column({ type: 'varchar', length: 255, nullable: true })
  name?: string;

  /**
   * URL to user's profile picture
   * Can be from OAuth provider or uploaded
   */
  @Column({ type: 'text', nullable: true })
  picture?: string;

  /**
   * User's role in the system
   * Determines permissions and access levels
   */
  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.FREE_USER,
  })
  role!: UserRole;

  /**
   * User's subscription plan
   * Determines feature access and limits
   */
  @Column({
    type: 'enum',
    enum: UserPlan,
    default: UserPlan.FREE,
  })
  plan!: UserPlan;

  /**
   * When the user was created
   */
  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  /**
   * When the user was last updated
   */
  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  /**
   * When the user last logged in
   * Updated on each successful authentication
   */
  @Column({ name: 'last_login', type: 'timestamp', nullable: true })
  lastLogin?: Date;

  // USP-specific fields
  /**
   * User's preferred stamp mode
   * Used for intelligent mode recommendations
   */
  @Column({
    name: 'preferred_mode',
    type: 'enum',
    enum: StampMode,
    default: StampMode.BALANCED,
  })
  preferredMode!: StampMode;

  /**
   * Total number of stamps created by this user
   */
  @Column({ name: 'total_stamps_created', type: 'integer', default: 0 })
  totalStampsCreated!: number;

  /**
   * Total Bitcoin fees paid by this user in satoshis
   */
  @Column({ name: 'total_fees_paid_sats', type: 'bigint', default: '0' })
  totalFeesPaidSats!: string;

  /**
   * User's average processing time preference (milliseconds)
   * Used by smart mode selection algorithm
   */
  @Column({ name: 'avg_processing_time_ms', type: 'integer', nullable: true })
  avgProcessingTimeMs?: number;

  /**
   * User's cost sensitivity score (0.0 to 1.0)
   * Higher values indicate more cost-sensitive users
   */
  @Column({ name: 'cost_sensitivity_score', type: 'decimal', precision: 3, scale: 2, nullable: true })
  costSensitivityScore?: string;

  /**
   * User's speed preference score (0.0 to 1.0)
   * Higher values indicate users who prefer faster processing
   */
  @Column({ name: 'speed_preference_score', type: 'decimal', precision: 3, scale: 2, nullable: true })
  speedPreferenceScore?: string;

  /**
   * User's primary Bitcoin wallet address
   */
  @Column({ name: 'primary_wallet_address', type: 'varchar', length: 100, nullable: true })
  @Index('idx_primary_wallet_address')
  primaryWalletAddress?: string;

  /**
   * User's notification preferences for stamp events
   */
  @Column({ name: 'notification_preferences', type: 'jsonb', nullable: true })
  notificationPreferences?: {
    emailOnConfirmation?: boolean;
    emailOnFailure?: boolean;
    webhookUrl?: string;
  };

  /**
   * User's API usage statistics
   */
  @Column({ name: 'api_usage_stats', type: 'jsonb', nullable: true })
  apiUsageStats?: {
    monthlyRequests?: number;
    lastRequestAt?: Date;
    rateLimitHits?: number;
  };

  // Relationships
  @OneToMany(() => UserSession, (session) => session.user, {
    cascade: ['remove'],
  })
  sessions!: UserSession[];

  @OneToMany(() => AuditLog, (log) => log.user, {
    cascade: false, // Don't cascade delete audit logs
  })
  auditLogs!: AuditLog[];

  @OneToMany(() => WalletAuth, (walletAuth) => walletAuth.user, {
    cascade: ['remove'], // Remove wallet auth when user is deleted
  })
  walletAuths!: WalletAuth[];

  // USP relationships
  @OneToMany('Stamp', 'user', {
    cascade: false, // Don't cascade delete stamps
  })
  stamps!: any[]; // Will be typed properly when Stamp entity is imported

  // Helper methods
  
  /**
   * Check if user has a specific role
   */
  hasRole(role: UserRole): boolean {
    return this.role === role;
  }

  /**
   * Check if user has admin privileges
   */
  isAdmin(): boolean {
    return this.role === UserRole.ADMIN;
  }

  /**
   * Check if user has premium features
   */
  hasPremiumFeatures(): boolean {
    return this.plan === UserPlan.PREMIUM || this.plan === UserPlan.ENTERPRISE;
  }

  /**
   * Get monthly stamp limit based on plan
   */
  getMonthlyStampLimit(): number | null {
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
  updateLastLogin(): void {
    this.lastLogin = new Date();
  }

  /**
   * Get primary wallet for user
   */
  getPrimaryWallet(): WalletAuth | null {
    return this.walletAuths?.find(wallet => wallet.isPrimary && wallet.isActive) || null;
  }

  /**
   * Get active wallets for user
   */
  getActiveWallets(): WalletAuth[] {
    return this.walletAuths?.filter(wallet => wallet.isActive) || [];
  }

  /**
   * Check if user has linked wallets
   */
  hasLinkedWallets(): boolean {
    return this.walletAuths?.some(wallet => wallet.isActive) || false;
  }

  /**
   * Get wallet by address
   */
  getWalletByAddress(address: string): WalletAuth | null {
    return this.walletAuths?.find(wallet => wallet.address === address && wallet.isActive) || null;
  }

  /**
   * Update user's stamp usage statistics
   */
  incrementStampCount(): void {
    this.totalStampsCreated += 1;
  }

  /**
   * Add to user's total fees paid
   */
  addFeesPaid(sats: string): void {
    const currentTotal = parseInt(this.totalFeesPaidSats || '0');
    const additionalFees = parseInt(sats);
    this.totalFeesPaidSats = (currentTotal + additionalFees).toString();
  }

  /**
   * Update user's processing time preference
   */
  updateProcessingTimePreference(newTimeMs: number): void {
    if (this.avgProcessingTimeMs) {
      // Weighted average: 80% old value, 20% new value
      this.avgProcessingTimeMs = Math.round(this.avgProcessingTimeMs * 0.8 + newTimeMs * 0.2);
    } else {
      this.avgProcessingTimeMs = newTimeMs;
    }
  }

  /**
   * Get user's monthly stamp usage for current month
   */
  async getMonthlyStampUsage(): Promise<number> {
    // This would need to be implemented with a proper repository query
    // For now, return 0 as placeholder
    return 0;
  }

  /**
   * Check if user has reached their monthly stamp limit
   */
  async hasReachedMonthlyLimit(): Promise<boolean> {
    const limit = this.getMonthlyStampLimit();
    if (limit === null) return false; // Unlimited

    const usage = await this.getMonthlyStampUsage();
    return usage >= limit;
  }

  /**
   * Get recommended mode based on user preferences and history
   */
  getRecommendedMode(): StampMode {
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
  updateModePreferences(costSensitive: boolean, speedPreferred: boolean): void {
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
  getEfficiencyMetrics(): {
    avgFeePerStamp: number;
    totalStamps: number;
    totalFees: string;
  } {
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
  toPublicJSON(): Partial<User> {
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
  toStatsJSON(): Record<string, any> {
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
}