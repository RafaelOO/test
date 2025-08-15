/**
 * Wallet Session Management Service
 * Handles wallet authentication sessions and multi-wallet support
 */

import { randomBytes, createHash } from 'crypto';

export interface SessionData {
  sessionId: string;
  walletAddress: string;
  walletProvider: string;
  userId?: string;
  signature: string;
  issuedAt: number;
  expiresAt: number;
  lastAccessed: number;
  isActive: boolean;
  metadata?: {
    userAgent?: string;
    ipAddress?: string;
    network?: string;
    publicKey?: string;
  };
}

export interface MultiWalletSession {
  primarySessionId: string;
  walletSessions: Map<string, SessionData>;
  userId: string;
  createdAt: number;
  lastAccessed: number;
}

export interface SessionConfig {
  sessionDuration: number;
  inactivityTimeout: number;
  maxSessionsPerWallet: number;
  maxWalletsPerUser: number;
  enableSessionRotation: boolean;
  rotationInterval: number;
}

/**
 * Wallet Session Service
 * Manages authentication sessions for wallet-based login
 */
export class WalletSessionService {
  private sessions = new Map<string, SessionData>();
  private multiWalletSessions = new Map<string, MultiWalletSession>();
  private walletToSession = new Map<string, Set<string>>();
  private userToMultiWallet = new Map<string, string>();
  private config: SessionConfig;

  constructor(config?: Partial<SessionConfig>) {
    this.config = {
      sessionDuration: 24 * 60 * 60 * 1000, // 24 hours
      inactivityTimeout: 2 * 60 * 60 * 1000, // 2 hours
      maxSessionsPerWallet: 5,
      maxWalletsPerUser: 10,
      enableSessionRotation: true,
      rotationInterval: 6 * 60 * 60 * 1000, // 6 hours
      ...config
    };

    this.setupCleanupInterval();
  }

  /**
   * Create a new wallet session
   */
  async createSession(
    address: string,
    walletProvider: string,
    signature: string,
    metadata?: SessionData['metadata']
  ): Promise<SessionData> {
    const now = Date.now();
    const sessionId = this.generateSessionId();

    // Check session limits for this wallet
    await this.enforceSessionLimits(address);

    const sessionData: SessionData = {
      sessionId,
      walletAddress: address,
      walletProvider,
      signature,
      issuedAt: now,
      expiresAt: now + this.config.sessionDuration,
      lastAccessed: now,
      isActive: true,
      metadata
    };

    // Store session
    this.sessions.set(sessionId, sessionData);

    // Index by wallet address
    if (!this.walletToSession.has(address)) {
      this.walletToSession.set(address, new Set());
    }
    this.walletToSession.get(address)!.add(sessionId);

    return sessionData;
  }

  /**
   * Validate and refresh a wallet session
   */
  async validateSession(sessionId: string): Promise<SessionData | null> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return null;
    }

    const now = Date.now();

    // Check if session is expired
    if (now > session.expiresAt) {
      await this.revokeSession(sessionId);
      return null;
    }

    // Check if session is inactive for too long
    if (now > session.lastAccessed + this.config.inactivityTimeout) {
      await this.revokeSession(sessionId);
      return null;
    }

    // Check if session is still active
    if (!session.isActive) {
      return null;
    }

    // Update last accessed time
    session.lastAccessed = now;

    // Rotate session if needed
    if (this.config.enableSessionRotation &&
        now > session.issuedAt + this.config.rotationInterval) {
      return await this.rotateSession(sessionId);
    }

    return session;
  }

  /**
   * Refresh a session with new expiry
   */
  async refreshSession(sessionId: string): Promise<SessionData | null> {
    const session = this.sessions.get(sessionId);
    if (!session || !session.isActive) {
      return null;
    }

    const now = Date.now();
    session.expiresAt = now + this.config.sessionDuration;
    session.lastAccessed = now;

    return session;
  }

  /**
   * Rotate session ID for security
   */
  private async rotateSession(oldSessionId: string): Promise<SessionData> {
    const oldSession = this.sessions.get(oldSessionId);
    if (!oldSession) {
      throw new Error('Session not found for rotation');
    }

    const now = Date.now();
    const newSessionId = this.generateSessionId();

    // Create new session with rotated ID
    const newSession: SessionData = {
      ...oldSession,
      sessionId: newSessionId,
      issuedAt: now,
      expiresAt: now + this.config.sessionDuration,
      lastAccessed: now
    };

    // Store new session
    this.sessions.set(newSessionId, newSession);

    // Update wallet-to-session mapping
    const walletSessions = this.walletToSession.get(oldSession.walletAddress);
    if (walletSessions) {
      walletSessions.delete(oldSessionId);
      walletSessions.add(newSessionId);
    }

    // Update multi-wallet session if exists
    if (oldSession.userId) {
      const multiWalletSessionId = this.userToMultiWallet.get(oldSession.userId);
      if (multiWalletSessionId) {
        const multiWalletSession = this.multiWalletSessions.get(multiWalletSessionId);
        if (multiWalletSession && multiWalletSession.walletSessions.has(oldSession.walletAddress)) {
          multiWalletSession.walletSessions.set(oldSession.walletAddress, newSession);
        }
      }
    }

    // Remove old session
    this.sessions.delete(oldSessionId);

    return newSession;
  }

  /**
   * Revoke a wallet session
   */
  async revokeSession(sessionId: string): Promise<boolean> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return false;
    }

    // Mark as inactive
    session.isActive = false;

    // Remove from indexes
    const walletSessions = this.walletToSession.get(session.walletAddress);
    if (walletSessions) {
      walletSessions.delete(sessionId);
      if (walletSessions.size === 0) {
        this.walletToSession.delete(session.walletAddress);
      }
    }

    // Remove from multi-wallet session if exists
    if (session.userId) {
      const multiWalletSessionId = this.userToMultiWallet.get(session.userId);
      if (multiWalletSessionId) {
        const multiWalletSession = this.multiWalletSessions.get(multiWalletSessionId);
        if (multiWalletSession) {
          multiWalletSession.walletSessions.delete(session.walletAddress);
        }
      }
    }

    // Remove session
    this.sessions.delete(sessionId);

    return true;
  }

  /**
   * Handle multi-wallet sessions for a user
   */
  async handleMultiWallet(userId: string, addresses: string[]): Promise<MultiWalletSession> {
    // Check wallet limit
    if (addresses.length > this.config.maxWalletsPerUser) {
      throw new Error(`Maximum ${this.config.maxWalletsPerUser} wallets allowed per user`);
    }

    const now = Date.now();
    let multiWalletSessionId = this.userToMultiWallet.get(userId);
    let multiWalletSession: MultiWalletSession;

    if (multiWalletSessionId && this.multiWalletSessions.has(multiWalletSessionId)) {
      // Update existing multi-wallet session
      multiWalletSession = this.multiWalletSessions.get(multiWalletSessionId)!;
      multiWalletSession.lastAccessed = now;
    } else {
      // Create new multi-wallet session
      multiWalletSessionId = this.generateSessionId();
      multiWalletSession = {
        primarySessionId: multiWalletSessionId,
        walletSessions: new Map(),
        userId,
        createdAt: now,
        lastAccessed: now
      };

      this.multiWalletSessions.set(multiWalletSessionId, multiWalletSession);
      this.userToMultiWallet.set(userId, multiWalletSessionId);
    }

    // Add wallet sessions to multi-wallet session
    for (const address of addresses) {
      const walletSessions = this.walletToSession.get(address);
      if (walletSessions && walletSessions.size > 0) {
        // Get the most recent active session for this wallet
        const sessionId = Array.from(walletSessions)[walletSessions.size - 1];
        const session = this.sessions.get(sessionId);
        if (session && session.isActive) {
          session.userId = userId;
          multiWalletSession.walletSessions.set(address, session);
        }
      }
    }

    return multiWalletSession;
  }

  /**
   * Get all sessions for a wallet address
   */
  getWalletSessions(address: string): SessionData[] {
    const sessionIds = this.walletToSession.get(address);
    if (!sessionIds) {
      return [];
    }

    return Array.from(sessionIds)
      .map(id => this.sessions.get(id))
      .filter(session => session && session.isActive) as SessionData[];
  }

  /**
   * Get multi-wallet session for user
   */
  getMultiWalletSession(userId: string): MultiWalletSession | null {
    const sessionId = this.userToMultiWallet.get(userId);
    if (!sessionId) {
      return null;
    }

    return this.multiWalletSessions.get(sessionId) || null;
  }

  /**
   * Get session statistics
   */
  getSessionStats(): {
    totalSessions: number;
    activeSessions: number;
    multiWalletSessions: number;
    sessionsPerWallet: Map<string, number>;
  } {
    const activeSessions = Array.from(this.sessions.values()).filter(s => s.isActive).length;
    const sessionsPerWallet = new Map<string, number>();

    for (const [address, sessionIds] of this.walletToSession.entries()) {
      sessionsPerWallet.set(address, sessionIds.size);
    }

    return {
      totalSessions: this.sessions.size,
      activeSessions,
      multiWalletSessions: this.multiWalletSessions.size,
      sessionsPerWallet
    };
  }

  /**
   * Cleanup expired sessions
   */
  private async cleanupExpiredSessions(): Promise<number> {
    const now = Date.now();
    let cleaned = 0;

    // Clean up regular sessions
    for (const [sessionId, session] of this.sessions.entries()) {
      if (now > session.expiresAt || 
          now > session.lastAccessed + this.config.inactivityTimeout) {
        await this.revokeSession(sessionId);
        cleaned++;
      }
    }

    // Clean up empty multi-wallet sessions
    for (const [sessionId, multiWalletSession] of this.multiWalletSessions.entries()) {
      if (multiWalletSession.walletSessions.size === 0) {
        this.multiWalletSessions.delete(sessionId);
        this.userToMultiWallet.delete(multiWalletSession.userId);
        cleaned++;
      }
    }

    return cleaned;
  }

  /**
   * Enforce session limits per wallet
   */
  private async enforceSessionLimits(address: string): Promise<void> {
    const walletSessions = this.walletToSession.get(address);
    if (!walletSessions || walletSessions.size < this.config.maxSessionsPerWallet) {
      return;
    }

    // Remove oldest sessions
    const sessionIds = Array.from(walletSessions);
    const sessions = sessionIds
      .map(id => ({ id, session: this.sessions.get(id) }))
      .filter(item => item.session)
      .sort((a, b) => a.session!.issuedAt - b.session!.issuedAt);

    const toRevoke = sessions.length - this.config.maxSessionsPerWallet + 1;
    for (let i = 0; i < toRevoke; i++) {
      await this.revokeSession(sessions[i].id);
    }
  }

  /**
   * Generate unique session ID
   */
  private generateSessionId(): string {
    const timestamp = Date.now().toString(36);
    const random = randomBytes(16).toString('hex');
    return `sess_${timestamp}_${random}`;
  }

  /**
   * Setup cleanup interval
   */
  private setupCleanupInterval(): void {
    setInterval(async () => {
      try {
        await this.cleanupExpiredSessions();
      } catch (error) {
        console.error('Session cleanup failed:', error);
      }
    }, 5 * 60 * 1000); // Run every 5 minutes
  }

  /**
   * Revoke all sessions for a user
   */
  async revokeUserSessions(userId: string): Promise<number> {
    const multiWalletSessionId = this.userToMultiWallet.get(userId);
    if (!multiWalletSessionId) {
      return 0;
    }

    const multiWalletSession = this.multiWalletSessions.get(multiWalletSessionId);
    if (!multiWalletSession) {
      return 0;
    }

    let revoked = 0;
    for (const session of multiWalletSession.walletSessions.values()) {
      if (await this.revokeSession(session.sessionId)) {
        revoked++;
      }
    }

    // Clean up multi-wallet session
    this.multiWalletSessions.delete(multiWalletSessionId);
    this.userToMultiWallet.delete(userId);

    return revoked;
  }

  /**
   * Revoke all sessions for a wallet address
   */
  async revokeWalletSessions(address: string): Promise<number> {
    const sessionIds = this.walletToSession.get(address);
    if (!sessionIds) {
      return 0;
    }

    let revoked = 0;
    for (const sessionId of Array.from(sessionIds)) {
      if (await this.revokeSession(sessionId)) {
        revoked++;
      }
    }

    return revoked;
  }

  /**
   * Export session data (for debugging/monitoring)
   */
  exportSessionData(): {
    sessions: Array<Omit<SessionData, 'signature'>>;
    multiWalletSessions: Array<{
      primarySessionId: string;
      userId: string;
      walletCount: number;
      createdAt: number;
      lastAccessed: number;
    }>;
  } {
    const sessions = Array.from(this.sessions.values()).map(session => ({
      ...session,
      signature: '[REDACTED]' // Don't export signatures
    })) as Array<Omit<SessionData, 'signature'>>;

    const multiWalletSessions = Array.from(this.multiWalletSessions.values()).map(mws => ({
      primarySessionId: mws.primarySessionId,
      userId: mws.userId,
      walletCount: mws.walletSessions.size,
      createdAt: mws.createdAt,
      lastAccessed: mws.lastAccessed
    }));

    return {
      sessions,
      multiWalletSessions
    };
  }

  /**
   * Destroy service and cleanup resources
   */
  destroy(): void {
    this.sessions.clear();
    this.multiWalletSessions.clear();
    this.walletToSession.clear();
    this.userToMultiWallet.clear();
  }
}