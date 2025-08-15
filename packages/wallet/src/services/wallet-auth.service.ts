/**
 * Wallet Authentication Service
 * Handles wallet-based authentication flows for Universal Stamps Protocol
 */

import { 
  WalletAuthProvider, 
  AuthenticationChallenge, 
  AuthenticationResponse, 
  WalletAuthSession,
  WalletAuthManager 
} from '../providers/auth-extension';
import { XverseAuthProvider } from '../providers/xverse-auth';
import { LeatherAuthProvider } from '../providers/leather-auth';
import { UniSatAuthProvider } from '../providers/unisat-auth';

export interface User {
  id: string;
  email?: string;
  walletAddresses: string[];
  createdAt: Date;
  lastLoginAt: Date;
}

export interface WalletInfo {
  address: string;
  walletProvider: string;
  publicKey?: string;
  linkedAt: Date;
  lastUsed: Date;
  isActive: boolean;
}

export interface AuthResult {
  user: User;
  accessToken: string;
  refreshToken: string;
  session: WalletAuthSession;
}

export interface WalletAuthConfig {
  sessionDuration: number; // in milliseconds
  challengeValidity: number; // in milliseconds
  maxSessionsPerWallet: number;
  enableMultiWallet: boolean;
}

/**
 * Wallet Authentication Service
 * Main service for handling wallet-based authentication
 */
export class WalletAuthService {
  private authManager: WalletAuthManager;
  private config: WalletAuthConfig;
  private activeChallenges = new Map<string, AuthenticationChallenge>();

  constructor(config?: Partial<WalletAuthConfig>) {
    this.config = {
      sessionDuration: 24 * 60 * 60 * 1000, // 24 hours
      challengeValidity: 5 * 60 * 1000, // 5 minutes
      maxSessionsPerWallet: 5,
      enableMultiWallet: true,
      ...config
    };

    this.authManager = new WalletAuthManager();
    this.initializeProviders();
    this.setupCleanupInterval();
  }

  /**
   * Initialize wallet providers
   */
  private initializeProviders(): void {
    this.authManager.registerProvider('xverse', new XverseAuthProvider());
    this.authManager.registerProvider('leather', new LeatherAuthProvider());
    this.authManager.registerProvider('unisat', new UniSatAuthProvider());
  }

  /**
   * Setup cleanup interval for expired challenges and sessions
   */
  private setupCleanupInterval(): void {
    setInterval(() => {
      this.cleanupExpiredChallenges();
      this.authManager.cleanupExpiredSessions();
    }, 60 * 1000); // Run every minute
  }

  /**
   * Get available wallet providers
   */
  getAvailableProviders(): Array<{
    name: string;
    isAvailable: boolean;
    displayName: string;
  }> {
    const providers = [
      { name: 'xverse', displayName: 'Xverse' },
      { name: 'leather', displayName: 'Leather' },
      { name: 'unisat', displayName: 'UniSat' }
    ];

    return providers.map(provider => {
      const authProvider = this.authManager.getProvider(provider.name);
      let isAvailable = false;

      if (authProvider) {
        try {
          // Check if the provider is available
          if (authProvider instanceof XverseAuthProvider ||
              authProvider instanceof LeatherAuthProvider ||
              authProvider instanceof UniSatAuthProvider) {
            isAvailable = authProvider.isAvailable();
          }
        } catch {
          isAvailable = false;
        }
      }

      return {
        name: provider.name,
        displayName: provider.displayName,
        isAvailable
      };
    });
  }

  /**
   * Initiate wallet authentication
   */
  async initiateWalletAuth(walletProvider: string): Promise<{
    nonce: string;
    message: string;
    timestamp: number;
    challengeId: string;
    expiresAt: number;
  }> {
    const provider = this.authManager.getProvider(walletProvider);
    if (!provider) {
      throw new Error(`Wallet provider '${walletProvider}' not found`);
    }

    // Create authentication challenge
    const challenge = await this.authManager.createChallenge(walletProvider);
    
    // Generate unique challenge ID
    const challengeId = `challenge_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Store challenge for verification
    this.activeChallenges.set(challengeId, challenge);

    return {
      nonce: challenge.nonce,
      message: challenge.message,
      timestamp: challenge.timestamp,
      challengeId,
      expiresAt: challenge.expiresAt
    };
  }

  /**
   * Complete wallet authentication
   */
  async completeWalletAuth(
    walletProvider: string,
    address: string,
    signature: string,
    nonce: string,
    challengeId: string,
    message: string
  ): Promise<AuthResult> {
    // Validate challenge
    const challenge = this.activeChallenges.get(challengeId);
    if (!challenge) {
      throw new Error('Invalid or expired authentication challenge');
    }

    // Remove used challenge
    this.activeChallenges.delete(challengeId);

    // Verify challenge matches
    if (challenge.nonce !== nonce || challenge.message !== message) {
      throw new Error('Challenge verification failed');
    }

    // Check if challenge is expired
    if (Date.now() > challenge.expiresAt) {
      throw new Error('Authentication challenge has expired');
    }

    // Create authentication response
    const authResponse: AuthenticationResponse = {
      address,
      signature,
      message,
      nonce,
      timestamp: challenge.timestamp
    };

    // Authenticate with wallet manager
    const session = await this.authManager.authenticate(walletProvider, authResponse);

    // Find or create user
    const user = await this.findOrCreateUser(address, walletProvider);

    // Generate tokens
    const tokens = await this.generateTokens(user, session);

    // Update user last login
    user.lastLoginAt = new Date();

    return {
      user,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      session
    };
  }

  /**
   * Link wallet to existing account
   */
  async linkWallet(
    userId: string,
    walletProvider: string,
    address: string,
    signature: string,
    message: string,
    nonce: string
  ): Promise<void> {
    // Verify signature
    const provider = this.authManager.getProvider(walletProvider);
    if (!provider) {
      throw new Error(`Wallet provider '${walletProvider}' not found`);
    }

    const isValid = await provider.verifySignature(message, signature, address);
    if (!isValid) {
      throw new Error('Invalid wallet signature');
    }

    // Link wallet to user
    await this.linkWalletToUser(userId, walletProvider, address);
  }

  /**
   * Unlink wallet from account
   */
  async unlinkWallet(userId: string, address: string): Promise<void> {
    // Revoke all sessions for this wallet
    const sessions = this.authManager.getWalletSessions(address);
    for (const session of sessions) {
      this.authManager.revokeSession(session.sessionId);
    }

    // Remove wallet from user (this would be implemented in the database layer)
    await this.removeWalletFromUser(userId, address);
  }

  /**
   * Get linked wallets for user
   */
  async getLinkedWallets(userId: string): Promise<WalletInfo[]> {
    // This would typically query the database
    // For now, return a mock implementation
    return this.getUserWallets(userId);
  }

  /**
   * Validate existing session
   */
  validateSession(sessionId: string): WalletAuthSession | null {
    return this.authManager.validateSession(sessionId);
  }

  /**
   * Refresh authentication session
   */
  async refreshSession(sessionId: string): Promise<{
    accessToken: string;
    refreshToken: string;
    session: WalletAuthSession;
  }> {
    const session = this.authManager.validateSession(sessionId);
    if (!session) {
      throw new Error('Invalid or expired session');
    }

    // Find user by wallet address
    const user = await this.findUserByWalletAddress(session.walletAddress);
    if (!user) {
      throw new Error('User not found');
    }

    // Generate new tokens
    const tokens = await this.generateTokens(user, session);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      session
    };
  }

  /**
   * Revoke session
   */
  revokeSession(sessionId: string): boolean {
    return this.authManager.revokeSession(sessionId);
  }

  /**
   * Get active sessions for wallet
   */
  getWalletSessions(walletAddress: string): WalletAuthSession[] {
    return this.authManager.getWalletSessions(walletAddress);
  }

  /**
   * Verify wallet ownership
   */
  async verifyWalletOwnership(
    walletProvider: string,
    address: string,
    message: string,
    signature: string
  ): Promise<boolean> {
    const provider = this.authManager.getProvider(walletProvider);
    if (!provider) {
      return false;
    }

    return await provider.verifySignature(message, signature, address);
  }

  // Private helper methods

  private async findOrCreateUser(address: string, walletProvider: string): Promise<User> {
    // This would typically interact with a database
    // For now, return a mock user
    return {
      id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      walletAddresses: [address],
      createdAt: new Date(),
      lastLoginAt: new Date()
    };
  }

  private async findUserByWalletAddress(address: string): Promise<User | null> {
    // This would typically query the database
    // For now, return a mock user
    return {
      id: `user_${address}`,
      walletAddresses: [address],
      createdAt: new Date(),
      lastLoginAt: new Date()
    };
  }

  private async generateTokens(user: User, session: WalletAuthSession): Promise<{
    accessToken: string;
    refreshToken: string;
  }> {
    // This would typically use JWT or similar token generation
    // For now, return mock tokens
    return {
      accessToken: `access_${session.sessionId}_${Date.now()}`,
      refreshToken: `refresh_${session.sessionId}_${Date.now()}`
    };
  }

  private async linkWalletToUser(userId: string, walletProvider: string, address: string): Promise<void> {
    // This would typically save to database
    console.log(`Linking wallet ${address} (${walletProvider}) to user ${userId}`);
  }

  private async removeWalletFromUser(userId: string, address: string): Promise<void> {
    // This would typically remove from database
    console.log(`Removing wallet ${address} from user ${userId}`);
  }

  private async getUserWallets(userId: string): Promise<WalletInfo[]> {
    // This would typically query the database
    // For now, return mock data
    return [];
  }

  private cleanupExpiredChallenges(): void {
    const now = Date.now();
    for (const [challengeId, challenge] of this.activeChallenges.entries()) {
      if (now > challenge.expiresAt) {
        this.activeChallenges.delete(challengeId);
      }
    }
  }

  /**
   * Get authentication statistics
   */
  getAuthStats(): {
    activeChallenges: number;
    activeSessions: number;
    availableProviders: number;
  } {
    const availableProviders = this.getAvailableProviders().filter(p => p.isAvailable).length;
    
    return {
      activeChallenges: this.activeChallenges.size,
      activeSessions: this.authManager['activeSessions'].size,
      availableProviders
    };
  }

  /**
   * Cleanup and destroy service
   */
  destroy(): void {
    this.activeChallenges.clear();
    // The cleanup interval will be automatically cleared when the process exits
  }
}