// Import reflect-metadata for TypeORM decorators
import 'reflect-metadata';

// Mock TypeORM decorators to prevent initialization issues in tests
jest.mock('typeorm', () => ({
  Entity: () => () => {},
  Column: () => () => {},
  PrimaryGeneratedColumn: () => () => {},
  CreateDateColumn: () => () => {},
  UpdateDateColumn: () => () => {},
  Index: () => () => {},
  OneToMany: () => () => {},
  ManyToOne: () => () => {},
  JoinColumn: () => () => {},
  DataSource: jest.fn(),
  Table: jest.fn(),
  Index: jest.fn(),
  ForeignKey: jest.fn(),
}));

// Export mock classes for use in tests
export class MockUser {
  id = 'test-user-id';
  cognitoSub = 'cognito-sub-123';
  email = 'test@example.com';
  name = 'Test User';
  picture = 'https://example.com/avatar.jpg';
  role = 'free_user';
  plan = 'free';
  createdAt = new Date('2023-01-01');
  updatedAt = new Date('2023-01-01');
  lastLogin = new Date('2023-01-02');
  sessions = [];
  auditLogs = [];

  hasRole(role: string) { return this.role === role; }
  isAdmin() { return this.role === 'admin'; }
  hasPremiumFeatures() { return this.plan === 'premium' || this.plan === 'enterprise'; }
  getMonthlyStampLimit() { return this.plan === 'free' ? 10 : null; }
  updateLastLogin() { this.lastLogin = new Date(); }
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
    };
  }
}

export class MockUserSession {
  id = 'test-session-id';
  userId = 'test-user-id';
  accessTokenJti = 'test-jti-123';
  refreshTokenHash = 'hashed-refresh-token';
  expiresAt = new Date(Date.now() + 60 * 60 * 1000);
  ipAddress = '192.168.1.100';
  userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36';
  createdAt = new Date();
  metadata = { device: 'desktop', location: 'US' };
  user = new MockUser();

  isExpired() { return new Date() > this.expiresAt; }
  isValid() { return !this.isExpired(); }
  getBrowserName() {
    if (!this.userAgent) return 'Unknown';
    const ua = this.userAgent.toLowerCase();
    if (ua.includes('chrome')) return 'Chrome';
    if (ua.includes('firefox')) return 'Firefox';
    if (ua.includes('safari')) return 'Safari';
    if (ua.includes('edge')) return 'Edge';
    if (ua.includes('opera')) return 'Opera';
    return 'Unknown';
  }
  getOperatingSystem() {
    if (!this.userAgent) return 'Unknown';
    const ua = this.userAgent.toLowerCase();
    if (ua.includes('android')) return 'Android';
    if (ua.includes('iphone') || ua.includes('ios')) return 'iOS';
    if (ua.includes('windows')) return 'Windows';
    if (ua.includes('mac')) return 'macOS';
    if (ua.includes('linux')) return 'Linux';
    return 'Unknown';
  }
  isMobile() {
    if (!this.userAgent) return false;
    const ua = this.userAgent.toLowerCase();
    return ua.includes('mobile') || ua.includes('android') || ua.includes('ios');
  }
  getSessionDuration() {
    const now = new Date();
    const durationMs = now.getTime() - this.createdAt.getTime();
    return Math.floor(durationMs / (1000 * 60));
  }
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
  static createMetadata(req: any) {
    return {
      acceptLanguage: req.headers['accept-language'],
      acceptEncoding: req.headers['accept-encoding'],
      connection: req.headers.connection,
      referer: req.headers.referer,
      origin: req.headers.origin,
    };
  }
  validate() {
    if (!this.userId) throw new Error('User ID is required');
    if (!this.expiresAt) throw new Error('Expiry date is required');
    if (this.expiresAt <= new Date()) throw new Error('Expiry date must be in the future');
  }
}

export class MockAuditLog {
  id = 'test-audit-id';
  userId = 'test-user-id';
  action = 'login';
  resource = 'user';
  resourceId = 'test-user-id';
  details = { loginMethod: 'google', success: true };
  ipAddress = '192.168.1.100';
  userAgent = 'Mozilla/5.0 (Test Browser)';
  createdAt = new Date();
  metadata = { environment: 'test' };
  user = new MockUser();

  isSecurityEvent() {
    const securityActions = ['failed_login', 'suspicious_activity', 'rate_limit_exceeded', 'security_alert', 'token_revoke'];
    return securityActions.includes(this.action);
  }
  isAuthEvent() {
    const authActions = ['login', 'logout', 'token_refresh', 'token_revoke', 'failed_login'];
    return authActions.includes(this.action);
  }
  getDescription() {
    const descriptions: Record<string, string> = {
      'login': 'User logged in',
      'logout': 'User logged out',
      'user_created': 'User account created',
      'stamp_created': 'Stamp created',
      'security_alert': 'Security alert triggered',
      'system_error': 'System error occurred',
    };
    return descriptions[this.action] || 'Unknown action';
  }
  static createFromRequest(action: string, req: any, userId?: string, resource?: string, resourceId?: string, details?: any) {
    return {
      action,
      userId,
      resource,
      resourceId,
      details,
      ipAddress: req.ip || req.connection?.remoteAddress,
      userAgent: req.headers['user-agent'],
      metadata: {
        method: req.method,
        url: req.url,
        headers: {
          origin: req.headers.origin,
          referer: req.headers.referer,
          acceptLanguage: req.headers['accept-language'],
        },
        timestamp: new Date().toISOString(),
      },
    };
  }
  static createSecurityAlert(userId: string | undefined, alertType: string, details: any, ipAddress?: string, userAgent?: string) {
    return {
      action: 'security_alert',
      userId,
      resource: 'security',
      details: {
        alertType,
        ...details,
        severity: details.severity || 'medium',
        timestamp: new Date().toISOString(),
      },
      ipAddress,
      userAgent,
    };
  }
  static createSystemError(error: Error, context: any = {}, userId?: string) {
    return {
      action: 'system_error',
      userId,
      resource: 'system',
      details: {
        error: {
          name: error.name,
          message: error.message,
          stack: error.stack,
        },
        context,
        timestamp: new Date().toISOString(),
      },
    };
  }
  validate() {
    if (!this.action) throw new Error('Action is required');
    if (this.resource && this.resource.length > 255) throw new Error('Resource name too long');
    if (this.resourceId && this.resourceId.length > 255) throw new Error('Resource ID too long');
  }
}