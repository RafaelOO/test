/**
 * Wallet Authentication Extension
 * Provides wallet-based authentication functionality for Bitcoin wallets
 */

import * as bitcoin from 'bitcoinjs-lib';
import { createHash, randomBytes } from 'crypto';

export interface WalletAuthProvider {
  // Check if wallet provider is available
  isAvailable(): boolean;
  
  // Generate authentication message
  generateAuthMessage(nonce: string, timestamp: number): string;
  
  // Sign authentication message
  signAuthMessage(message: string): Promise<string>;
  
  // Verify signature
  verifySignature(message: string, signature: string, address: string): Promise<boolean>;
  
  // Get wallet public key
  getPublicKey(): Promise<string>;
  
  // Get wallet address
  getAddress(): Promise<string>;
}

export interface AuthenticationChallenge {
  nonce: string;
  message: string;
  timestamp: number;
  expiresAt: number;
}

export interface AuthenticationResponse {
  address: string;
  signature: string;
  message: string;
  nonce: string;
  timestamp: number;
  publicKey?: string;
}

export interface WalletAuthSession {
  sessionId: string;
  walletAddress: string;
  walletProvider: string;
  signature: string;
  issuedAt: number;
  expiresAt: number;
  isActive: boolean;
}

/**
 * Base Authentication Extension
 * Provides common authentication functionality for wallet providers
 */
export abstract class BaseAuthExtension implements WalletAuthProvider {
  protected readonly AUTH_MESSAGE_PREFIX = 'Universal Stamps Protocol Authentication:';
  protected readonly CHALLENGE_VALIDITY_MS = 5 * 60 * 1000; // 5 minutes

  /**
   * Check if wallet provider is available
   * Default implementation - should be overridden by concrete implementations
   */
  abstract isAvailable(): boolean;

  /**
   * Generate standardized authentication message
   */
  generateAuthMessage(nonce: string, timestamp: number): string {
    const domain = 'universalstamps.io';
    const statement = 'Sign this message to authenticate with Universal Stamps Protocol';
    const uri = `https://${domain}`;
    const version = '1';
    
    return `${domain} wants you to sign in with your Bitcoin wallet:

${this.getWalletIdentifier()}

${statement}

URI: ${uri}
Version: ${version}
Nonce: ${nonce}
Issued At: ${new Date(timestamp).toISOString()}`;
  }

  /**
   * Create authentication challenge
   */
  createAuthChallenge(): AuthenticationChallenge {
    const nonce = this.generateNonce();
    const timestamp = Date.now();
    const message = this.generateAuthMessage(nonce, timestamp);
    const expiresAt = timestamp + this.CHALLENGE_VALIDITY_MS;

    return {
      nonce,
      message,
      timestamp,
      expiresAt
    };
  }

  /**
   * Validate authentication response
   */
  async validateAuthResponse(response: AuthenticationResponse): Promise<boolean> {
    try {
      // Check if message is expired
      if (Date.now() > response.timestamp + this.CHALLENGE_VALIDITY_MS) {
        return false;
      }

      // Verify the message format
      const expectedMessage = this.generateAuthMessage(response.nonce, response.timestamp);
      if (response.message !== expectedMessage) {
        return false;
      }

      // Verify signature
      return await this.verifySignature(response.message, response.signature, response.address);
    } catch (error) {
      console.error('Auth response validation failed:', error);
      return false;
    }
  }

  /**
   * Generate secure nonce
   */
  protected generateNonce(): string {
    return randomBytes(32).toString('hex');
  }

  /**
   * Get wallet identifier (address or public key)
   */
  protected async getWalletIdentifier(): Promise<string> {
    try {
      return await this.getAddress();
    } catch {
      return 'Unknown Wallet';
    }
  }

  /**
   * Hash message for consistent signing
   */
  protected hashMessage(message: string): Buffer {
    return createHash('sha256').update(message).digest();
  }

  /**
   * Verify Bitcoin message signature
   */
  protected async verifyBitcoinSignature(
    message: string, 
    signature: string, 
    address: string
  ): Promise<boolean> {
    try {
      const bitcoinMessage = require('bitcoinjs-message');
      
      // Try different signature formats
      const formats = [
        signature,
        signature.startsWith('0x') ? signature.slice(2) : signature,
        Buffer.from(signature, 'hex').toString('base64'),
        Buffer.from(signature, 'base64').toString('hex')
      ];

      for (const format of formats) {
        try {
          if (bitcoinMessage.verify(message, address, format)) {
            return true;
          }
        } catch {
          continue;
        }
      }

      return false;
    } catch (error) {
      console.error('Bitcoin signature verification failed:', error);
      return false;
    }
  }

  /**
   * Create wallet session data
   */
  createWalletSession(
    walletAddress: string,
    walletProvider: string,
    signature: string,
    sessionDurationMs: number = 24 * 60 * 60 * 1000 // 24 hours
  ): WalletAuthSession {
    const now = Date.now();
    return {
      sessionId: this.generateSessionId(),
      walletAddress,
      walletProvider,
      signature,
      issuedAt: now,
      expiresAt: now + sessionDurationMs,
      isActive: true
    };
  }

  /**
   * Generate unique session ID
   */
  protected generateSessionId(): string {
    return `session_${Date.now()}_${randomBytes(16).toString('hex')}`;
  }

  /**
   * Validate session
   */
  validateSession(session: WalletAuthSession): boolean {
    return session.isActive && Date.now() < session.expiresAt;
  }

  // Abstract methods to be implemented by concrete wallet providers
  abstract signAuthMessage(message: string): Promise<string>;
  abstract verifySignature(message: string, signature: string, address: string): Promise<boolean>;
  abstract getPublicKey(): Promise<string>;
  abstract getAddress(): Promise<string>;
}

/**
 * Wallet Authentication Manager
 * Manages authentication across multiple wallet providers
 */
export class WalletAuthManager {
  private authProviders = new Map<string, WalletAuthProvider>();
  private activeSessions = new Map<string, WalletAuthSession>();

  /**
   * Register wallet auth provider
   */
  registerProvider(name: string, provider: WalletAuthProvider): void {
    this.authProviders.set(name, provider);
  }

  /**
   * Get registered provider
   */
  getProvider(name: string): WalletAuthProvider | undefined {
    return this.authProviders.get(name);
  }

  /**
   * List available providers
   */
  getAvailableProviders(): string[] {
    return Array.from(this.authProviders.keys());
  }

  /**
   * Create authentication challenge for provider
   */
  async createChallenge(providerName: string): Promise<AuthenticationChallenge> {
    const provider = this.getProvider(providerName);
    if (!provider) {
      throw new Error(`Provider ${providerName} not found`);
    }

    if (provider instanceof BaseAuthExtension) {
      return provider.createAuthChallenge();
    }

    // Fallback for non-BaseAuthExtension providers
    const nonce = randomBytes(32).toString('hex');
    const timestamp = Date.now();
    const message = provider.generateAuthMessage(nonce, timestamp);
    
    return {
      nonce,
      message,
      timestamp,
      expiresAt: timestamp + 5 * 60 * 1000 // 5 minutes
    };
  }

  /**
   * Authenticate with wallet
   */
  async authenticate(
    providerName: string,
    response: AuthenticationResponse
  ): Promise<WalletAuthSession> {
    const provider = this.getProvider(providerName);
    if (!provider) {
      throw new Error(`Provider ${providerName} not found`);
    }

    // Validate response
    let isValid = false;
    if (provider instanceof BaseAuthExtension) {
      isValid = await provider.validateAuthResponse(response);
    } else {
      isValid = await provider.verifySignature(
        response.message,
        response.signature,
        response.address
      );
    }

    if (!isValid) {
      throw new Error('Authentication failed: Invalid signature');
    }

    // Create session
    const session: WalletAuthSession = {
      sessionId: `session_${Date.now()}_${randomBytes(16).toString('hex')}`,
      walletAddress: response.address,
      walletProvider: providerName,
      signature: response.signature,
      issuedAt: Date.now(),
      expiresAt: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
      isActive: true
    };

    // Store session
    this.activeSessions.set(session.sessionId, session);

    return session;
  }

  /**
   * Validate existing session
   */
  validateSession(sessionId: string): WalletAuthSession | null {
    const session = this.activeSessions.get(sessionId);
    if (!session || !session.isActive || Date.now() > session.expiresAt) {
      return null;
    }
    return session;
  }

  /**
   * Revoke session
   */
  revokeSession(sessionId: string): boolean {
    const session = this.activeSessions.get(sessionId);
    if (session) {
      session.isActive = false;
      this.activeSessions.delete(sessionId);
      return true;
    }
    return false;
  }

  /**
   * Get active sessions for wallet
   */
  getWalletSessions(walletAddress: string): WalletAuthSession[] {
    return Array.from(this.activeSessions.values()).filter(
      session => session.walletAddress === walletAddress && session.isActive
    );
  }

  /**
   * Cleanup expired sessions
   */
  cleanupExpiredSessions(): number {
    const now = Date.now();
    let cleaned = 0;

    for (const [sessionId, session] of this.activeSessions.entries()) {
      if (now > session.expiresAt) {
        this.activeSessions.delete(sessionId);
        cleaned++;
      }
    }

    return cleaned;
  }
}