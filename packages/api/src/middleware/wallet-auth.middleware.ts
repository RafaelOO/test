/**
 * Wallet Authentication Middleware
 * Middleware for validating wallet-based authentication
 */

import { Request, Response, NextFunction } from 'express';
import { getRepository } from 'typeorm';
import { WalletAuth, WalletAuthSession, User } from '../database/entities';
// TODO: Fix cross-package import
// import { WalletAuthService } from '../../../wallet/src/services/wallet-auth.service';

// Temporary stub
class WalletAuthService {
  async verifyWalletOwnership(provider: string, address: string, message: string, signature: string): Promise<boolean> {
    // Temporary implementation - replace with proper cross-package import
    return false;
  }
}

// Extend Express Request type to include wallet information
declare module 'express' {
  interface Request {
    walletAuth?: {
      session: WalletAuthSession;
      wallet: WalletAuth;
      user: User;
      address: string;
      provider: string;
    };
  }
}

export interface WalletAuthMiddlewareConfig {
  sessionHeaderName: string;
  signatureHeaderName: string;
  challengeHeaderName: string;
  requireWalletAuth: boolean;
  allowExpiredSessions: boolean;
}

const defaultConfig: WalletAuthMiddlewareConfig = {
  sessionHeaderName: 'X-Wallet-Session',
  signatureHeaderName: 'X-Wallet-Signature', 
  challengeHeaderName: 'X-Wallet-Challenge',
  requireWalletAuth: true,
  allowExpiredSessions: false
};

/**
 * Extract wallet signature from request headers
 */
export const extractWalletHeaders = (req: Request): {
  sessionId?: string;
  signature?: string;
  challenge?: string;
  address?: string;
  provider?: string;
} => {
  const headers = req.headers;
  
  return {
    sessionId: headers['x-wallet-session'] as string,
    signature: headers['x-wallet-signature'] as string,
    challenge: headers['x-wallet-challenge'] as string,
    address: headers['x-wallet-address'] as string,
    provider: headers['x-wallet-provider'] as string
  };
};

/**
 * Wallet authentication middleware
 * Validates wallet signatures and attaches wallet info to request
 */
export const walletAuthenticate = (config: Partial<WalletAuthMiddlewareConfig> = {}) => {
  const middlewareConfig = { ...defaultConfig, ...config };
  
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const walletHeaders = extractWalletHeaders(req);

      // Check for session-based authentication
      if (walletHeaders.sessionId) {
        const sessionResult = await validateWalletSession(
          walletHeaders.sessionId,
          middlewareConfig
        );
        
        if (sessionResult) {
          req.walletAuth = sessionResult;
          return next();
        }
      }

      // Check for signature-based authentication
      if (walletHeaders.signature && walletHeaders.address && walletHeaders.provider) {
        const signatureResult = await validateWalletSignature(
          walletHeaders.signature,
          walletHeaders.address,
          walletHeaders.provider,
          walletHeaders.challenge,
          req
        );
        
        if (signatureResult) {
          req.walletAuth = signatureResult;
          return next();
        }
      }

      // No valid wallet authentication found
      if (middlewareConfig.requireWalletAuth) {
        res.status(401).json({
          error: 'WALLET_AUTH_REQUIRED',
          message: 'Valid wallet authentication required',
          details: {
            supported_methods: ['session', 'signature'],
            required_headers: {
              session: ['X-Wallet-Session'],
              signature: ['X-Wallet-Signature', 'X-Wallet-Address', 'X-Wallet-Provider']
            }
          }
        });
        return;
      }

      // Wallet auth not required, continue without wallet info
      next();
    } catch (error) {
      console.error('Wallet authentication error:', error);
      res.status(500).json({
        error: 'WALLET_AUTH_ERROR',
        message: 'Internal wallet authentication error'
      });
    }
  };
};

/**
 * Validate wallet session
 */
async function validateWalletSession(
  sessionId: string,
  config: WalletAuthMiddlewareConfig
): Promise<{
  session: WalletAuthSession;
  wallet: WalletAuth;
  user: User;
  address: string;
  provider: string;
} | null> {
  try {
    const sessionRepo = getRepository(WalletAuthSession);
    
    const session = await sessionRepo.findOne({
      where: { sessionId, isActive: true },
      relations: ['walletAuth', 'walletAuth.user']
    });

    if (!session) {
      return null;
    }

    // Check if session is expired
    if (!config.allowExpiredSessions && session.isExpired()) {
      // Mark session as inactive
      session.isActive = false;
      await sessionRepo.save(session);
      return null;
    }

    // Update last access
    session.updateLastAccess();
    await sessionRepo.save(session);

    return {
      session,
      wallet: session.walletAuth,
      user: session.walletAuth.user,
      address: session.walletAuth.address,
      provider: session.walletAuth.walletProvider
    };
  } catch (error) {
    console.error('Session validation error:', error);
    return null;
  }
}

/**
 * Validate wallet signature
 */
async function validateWalletSignature(
  signature: string,
  address: string,
  provider: string,
  challenge?: string,
  req?: Request
): Promise<{
  session: WalletAuthSession;
  wallet: WalletAuth;
  user: User;
  address: string;
  provider: string;
} | null> {
  try {
    // Initialize wallet auth service
    const walletAuthService = new WalletAuthService();

    // Get message to verify (either from challenge or construct one)
    let message: string;
    if (challenge) {
      message = challenge;
    } else {
      // Construct a standard authentication message
      const timestamp = Date.now();
      const nonce = `temp_${timestamp}`;
      // Since we're using stub implementations, create a simple auth message
      message = `Sign this message to authenticate: ${nonce}`;
    }

    // Verify signature
    const isValid = await walletAuthService.verifyWalletOwnership(
      provider,
      address,
      message,
      signature
    );

    if (!isValid) {
      return null;
    }

    // Find or create user with this wallet
    const walletRepo = getRepository(WalletAuth);
    const wallet = await walletRepo.findOne({
      where: { address, walletProvider: provider as any, isActive: true },
      relations: ['user']
    });

    if (!wallet) {
      // Could create a new user here, but for middleware we'll just reject
      return null;
    }

    // Update wallet last used
    const ipAddress = getClientIpAddress(req);
    wallet.updateLastUsed(ipAddress);
    await walletRepo.save(wallet);

    // Create a temporary session for this signature-based auth
    const sessionRepo = getRepository(WalletAuthSession);
    const tempSession = new WalletAuthSession();
    tempSession.sessionId = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    tempSession.walletAuth = wallet;
    tempSession.signature = signature;
    tempSession.challenge = message;
    tempSession.expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    tempSession.lastAccessedAt = new Date();
    tempSession.isActive = true;
    tempSession.accessCount = 1;
    tempSession.lastAccessIp = ipAddress;

    await sessionRepo.save(tempSession);

    return {
      session: tempSession,
      wallet,
      user: wallet.user,
      address: wallet.address,
      provider: wallet.walletProvider
    };
  } catch (error) {
    console.error('Signature validation error:', error);
    return null;
  }
}

/**
 * Require wallet authentication middleware
 * Ensures that the request has valid wallet authentication
 */
export const requireWallet = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.walletAuth) {
    res.status(401).json({
      error: 'WALLET_REQUIRED',
      message: 'Wallet authentication is required for this operation'
    });
    return;
  }

  next();
};

/**
 * Require specific wallet provider
 */
export const requireWalletProvider = (providers: string | string[]) => {
  const allowedProviders = Array.isArray(providers) ? providers : [providers];
  
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.walletAuth) {
      res.status(401).json({
        error: 'WALLET_REQUIRED',
        message: 'Wallet authentication is required'
      });
      return;
    }

    if (!allowedProviders.includes(req.walletAuth.provider)) {
      res.status(403).json({
        error: 'WALLET_PROVIDER_NOT_ALLOWED',
        message: `Wallet provider '${req.walletAuth.provider}' is not allowed for this operation`,
        allowedProviders
      });
      return;
    }

    next();
  };
};

/**
 * Require verified wallet
 */
export const requireVerifiedWallet = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.walletAuth) {
    res.status(401).json({
      error: 'WALLET_REQUIRED',
      message: 'Wallet authentication is required'
    });
    return;
  }

  if (!req.walletAuth.wallet.isVerified) {
    res.status(403).json({
      error: 'WALLET_NOT_VERIFIED',
      message: 'Verified wallet is required for this operation'
    });
    return;
  }

  next();
};

/**
 * Optional wallet authentication middleware
 * Attempts to authenticate wallet but doesn't require it
 */
export const optionalWalletAuth = walletAuthenticate({ requireWalletAuth: false });

/**
 * Get client IP address from request
 */
function getClientIpAddress(req?: Request): string | undefined {
  if (!req) return undefined;
  
  return (
    req.headers['x-forwarded-for'] as string ||
    req.headers['x-real-ip'] as string ||
    req.connection?.remoteAddress ||
    req.socket?.remoteAddress ||
    undefined
  );
}

/**
 * Wallet rate limiting middleware
 */
export const walletRateLimit = (maxRequests: number, windowMs: number) => {
  const requestCounts = new Map<string, { count: number; resetTime: number }>();
  
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.walletAuth) {
      return next();
    }

    const walletKey = req.walletAuth.address;
    const now = Date.now();
    
    const record = requestCounts.get(walletKey);
    
    if (!record || now > record.resetTime) {
      // Reset or create new record
      requestCounts.set(walletKey, {
        count: 1,
        resetTime: now + windowMs
      });
      return next();
    }
    
    if (record.count >= maxRequests) {
      res.status(429).json({
        error: 'WALLET_RATE_LIMIT_EXCEEDED',
        message: 'Too many requests from this wallet',
        details: {
          maxRequests,
          windowMs,
          resetTime: record.resetTime
        }
      });
      return;
    }
    
    record.count++;
    next();
  };
};

/**
 * Audit wallet authentication events
 */
export const auditWalletAuth = (req: Request, res: Response, next: NextFunction): void => {
  if (req.walletAuth) {
    // Log successful wallet authentication
    // This could be expanded to create audit log entries
    console.log(`Wallet auth: ${req.walletAuth.provider} wallet ${req.walletAuth.address} accessed ${req.method} ${req.path}`);
  }
  
  next();
};