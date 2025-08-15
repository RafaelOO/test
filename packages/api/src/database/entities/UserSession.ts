import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from './User';

/**
 * UserSession entity for the Universal Stamps Protocol
 * Stores user session data with JWT token tracking
 * Schema based on Requirements 4.2.3
 */
@Entity('user_sessions')
@Index('idx_user_id', ['userId'])
@Index('idx_expires_at', ['expiresAt'])
@Index('idx_access_token_jti', ['accessTokenJti'])
export class UserSession {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /**
   * Reference to the user who owns this session
   */
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  /**
   * JWT ID (jti) claim from the access token
   * Used to identify and revoke specific tokens
   */
  @Column({
    name: 'access_token_jti',
    type: 'varchar',
    length: 255,
    unique: true,
    nullable: true,
  })
  accessTokenJti?: string;

  /**
   * Hashed refresh token for security
   * Never store raw refresh tokens
   */
  @Column({
    name: 'refresh_token_hash',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  refreshTokenHash?: string;

  /**
   * When this session expires
   * Based on the JWT access token expiry
   */
  @Column({ name: 'expires_at', type: 'timestamp' })
  expiresAt!: Date;

  /**
   * IP address where the session was created
   * Used for security monitoring
   */
  @Column({ name: 'ip_address', type: 'inet', nullable: true })
  ipAddress?: string;

  /**
   * User agent string from the browser
   * Used for session identification and security
   */
  @Column({ name: 'user_agent', type: 'text', nullable: true })
  userAgent?: string;

  /**
   * When the session was created
   */
  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  /**
   * Additional metadata about the session
   * Can store device info, location, etc.
   */
  @Column({ type: 'jsonb', nullable: true })
  metadata?: Record<string, any>;

  // Relationships
  @ManyToOne(() => User, (user) => user.sessions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  // Helper methods

  /**
   * Check if session is expired
   */
  isExpired(): boolean {
    return new Date() > this.expiresAt;
  }

  /**
   * Check if session is valid (not expired)
   */
  isValid(): boolean {
    return !this.isExpired();
  }

  /**
   * Get browser name from user agent
   */
  getBrowserName(): string {
    if (!this.userAgent) return 'Unknown';
    
    const ua = this.userAgent.toLowerCase();
    if (ua.includes('chrome')) return 'Chrome';
    if (ua.includes('firefox')) return 'Firefox';
    if (ua.includes('safari')) return 'Safari';
    if (ua.includes('edge')) return 'Edge';
    if (ua.includes('opera')) return 'Opera';
    return 'Unknown';
  }

  /**
   * Get operating system from user agent
   */
  getOperatingSystem(): string {
    if (!this.userAgent) return 'Unknown';
    
    const ua = this.userAgent.toLowerCase();
    if (ua.includes('windows')) return 'Windows';
    if (ua.includes('mac')) return 'macOS';
    if (ua.includes('linux')) return 'Linux';
    if (ua.includes('android')) return 'Android';
    if (ua.includes('ios')) return 'iOS';
    return 'Unknown';
  }

  /**
   * Check if session is from mobile device
   */
  isMobile(): boolean {
    if (!this.userAgent) return false;
    
    const ua = this.userAgent.toLowerCase();
    return ua.includes('mobile') || ua.includes('android') || ua.includes('ios');
  }

  /**
   * Calculate session duration in minutes
   */
  getSessionDuration(): number {
    const now = new Date();
    const durationMs = now.getTime() - this.createdAt.getTime();
    return Math.floor(durationMs / (1000 * 60));
  }

  /**
   * Sanitize session data for API responses
   */
  toPublicJSON(): Partial<UserSession> {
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
  static createMetadata(req: any): Record<string, any> {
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
  validate(): void {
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
}