/**
 * JWT Service for Universal Stamps Protocol
 * 
 * This module provides JWT token generation, validation, and management
 * with support for access tokens, refresh tokens, and specialized tokens.
 */

import * as jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { jwtConfig } from '../../config/jwt.config';
import {
  TokenPayload,
  EmailVerificationPayload,
  PasswordResetPayload,
  TokenService,
} from './auth.types';

/**
 * JWT token service implementation
 */
export class JWTService implements TokenService {
  /**
   * Generate access token
   * @param payload Token payload
   * @returns Signed JWT access token
   */
  generateAccessToken(payload: TokenPayload): string {
    try {
      return jwt.sign(
        {
          userId: payload.userId,
          email: payload.email,
          role: payload.role,
          sessionId: payload.sessionId,
          iat: payload.iat,
          exp: payload.exp,
          jti: payload.jti || uuidv4(),
        },
        jwtConfig.accessToken.secret,
        {
          algorithm: 'HS256',
          issuer: 'usp-api',
          audience: 'usp-client',
        }
      );
    } catch (error) {
      console.error('Error generating access token:', error);
      throw new Error('Failed to generate access token');
    }
  }

  /**
   * Generate refresh token
   * @param payload Token payload without expiry
   * @returns Signed JWT refresh token
   */
  generateRefreshToken(payload: Omit<TokenPayload, 'exp' | 'iat'>): string {
    try {
      const now = Math.floor(Date.now() / 1000);
      const refreshPayload = {
        ...payload,
        iat: now,
        exp: now + (7 * 24 * 60 * 60), // 7 days
        jti: payload.jti || uuidv4(),
      };

      return jwt.sign(
        refreshPayload,
        jwtConfig.refreshToken.secret,
        {
          algorithm: 'HS256',
          issuer: 'usp-api',
          audience: 'usp-client',
        }
      );
    } catch (error) {
      console.error('Error generating refresh token:', error);
      throw new Error('Failed to generate refresh token');
    }
  }

  /**
   * Generate email verification token
   * @param email User email
   * @param userId User ID
   * @returns Signed JWT email verification token
   */
  generateEmailVerificationToken(email: string, userId: string): string {
    try {
      const now = Math.floor(Date.now() / 1000);
      const payload: EmailVerificationPayload = {
        email,
        userId,
        iat: now,
        exp: now + (24 * 60 * 60), // 24 hours
      };

      return jwt.sign(
        payload,
        jwtConfig.emailVerification.secret,
        {
          algorithm: 'HS256',
          issuer: 'usp-api',
          audience: 'usp-client',
          jwtid: uuidv4(),
        }
      );
    } catch (error) {
      console.error('Error generating email verification token:', error);
      throw new Error('Failed to generate email verification token');
    }
  }

  /**
   * Generate password reset token
   * @param email User email
   * @param userId User ID
   * @returns Signed JWT password reset token
   */
  generatePasswordResetToken(email: string, userId: string): string {
    try {
      const now = Math.floor(Date.now() / 1000);
      const payload: PasswordResetPayload = {
        email,
        userId,
        iat: now,
        exp: now + (60 * 60), // 1 hour
      };

      return jwt.sign(
        payload,
        jwtConfig.passwordReset.secret,
        {
          algorithm: 'HS256',
          issuer: 'usp-api',
          audience: 'usp-client',
          jwtid: uuidv4(),
        }
      );
    } catch (error) {
      console.error('Error generating password reset token:', error);
      throw new Error('Failed to generate password reset token');
    }
  }

  /**
   * Verify access token
   * @param token JWT access token
   * @returns Decoded token payload
   */
  verifyAccessToken(token: string): TokenPayload {
    try {
      const decoded = jwt.verify(token, jwtConfig.accessToken.secret, {
        algorithms: ['HS256'],
        issuer: 'usp-api',
        audience: 'usp-client',
      }) as TokenPayload;

      // Additional validation
      if (!decoded.userId || !decoded.email || !decoded.sessionId) {
        throw new Error('Invalid token payload structure');
      }

      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('Access token has expired');
      } else if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('Invalid access token');
      } else if (error instanceof jwt.NotBeforeError) {
        throw new Error('Access token not active yet');
      } else {
        console.error('Error verifying access token:', error);
        throw new Error('Token verification failed');
      }
    }
  }

  /**
   * Verify refresh token
   * @param token JWT refresh token
   * @returns Decoded token payload
   */
  verifyRefreshToken(token: string): TokenPayload {
    try {
      const decoded = jwt.verify(token, jwtConfig.refreshToken.secret, {
        algorithms: ['HS256'],
        issuer: 'usp-api',
        audience: 'usp-client',
      }) as TokenPayload;

      // Additional validation
      if (!decoded.userId || !decoded.email || !decoded.sessionId) {
        throw new Error('Invalid token payload structure');
      }

      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('Refresh token has expired');
      } else if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('Invalid refresh token');
      } else if (error instanceof jwt.NotBeforeError) {
        throw new Error('Refresh token not active yet');
      } else {
        console.error('Error verifying refresh token:', error);
        throw new Error('Refresh token verification failed');
      }
    }
  }

  /**
   * Verify email verification token
   * @param token JWT email verification token
   * @returns Decoded email verification payload
   */
  verifyEmailVerificationToken(token: string): EmailVerificationPayload {
    try {
      const decoded = jwt.verify(token, jwtConfig.emailVerification.secret, {
        algorithms: ['HS256'],
        issuer: 'usp-api',
        audience: 'usp-client',
      }) as EmailVerificationPayload;

      // Additional validation
      if (!decoded.email || !decoded.userId) {
        throw new Error('Invalid email verification token payload');
      }

      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('Email verification token has expired');
      } else if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('Invalid email verification token');
      } else if (error instanceof jwt.NotBeforeError) {
        throw new Error('Email verification token not active yet');
      } else {
        console.error('Error verifying email verification token:', error);
        throw new Error('Email verification token verification failed');
      }
    }
  }

  /**
   * Verify password reset token
   * @param token JWT password reset token
   * @returns Decoded password reset payload
   */
  verifyPasswordResetToken(token: string): PasswordResetPayload {
    try {
      const decoded = jwt.verify(token, jwtConfig.passwordReset.secret, {
        algorithms: ['HS256'],
        issuer: 'usp-api',
        audience: 'usp-client',
      }) as PasswordResetPayload;

      // Additional validation
      if (!decoded.email || !decoded.userId) {
        throw new Error('Invalid password reset token payload');
      }

      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('Password reset token has expired');
      } else if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('Invalid password reset token');
      } else if (error instanceof jwt.NotBeforeError) {
        throw new Error('Password reset token not active yet');
      } else {
        console.error('Error verifying password reset token:', error);
        throw new Error('Password reset token verification failed');
      }
    }
  }

  /**
   * Decode token without verification (for debugging/inspection)
   * @param token JWT token
   * @returns Decoded payload or null
   */
  decodeToken(token: string): any {
    try {
      return jwt.decode(token);
    } catch (error) {
      console.error('Error decoding token:', error);
      return null;
    }
  }

  /**
   * Check if token is expired without full verification
   * @param token JWT token
   * @returns True if token is expired
   */
  isTokenExpired(token: string): boolean {
    try {
      const decoded = jwt.decode(token) as any;
      if (!decoded || !decoded.exp) {
        return true;
      }
      
      const currentTime = Math.floor(Date.now() / 1000);
      return decoded.exp < currentTime;
    } catch (error) {
      return true;
    }
  }

  /**
   * Get token expiry time
   * @param token JWT token
   * @returns Expiry timestamp or null
   */
  getTokenExpiry(token: string): number | null {
    try {
      const decoded = jwt.decode(token) as any;
      return decoded?.exp || null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Generate token pair (access + refresh)
   * @param userId User ID
   * @param email User email
   * @param role User role
   * @param sessionId Session ID
   * @returns Object with access and refresh tokens
   */
  generateTokenPair(
    userId: string,
    email: string,
    role: string,
    sessionId: string
  ): { accessToken: string; refreshToken: string; expiresIn: number } {
    const jti = uuidv4();
    const now = Math.floor(Date.now() / 1000);
    const accessTokenExpiresIn = 15 * 60; // 15 minutes

    const tokenPayload: TokenPayload = {
      userId,
      email,
      role: role as any,
      sessionId,
      iat: now,
      exp: now + accessTokenExpiresIn,
      jti,
    };

    const accessToken = this.generateAccessToken(tokenPayload);
    const refreshToken = this.generateRefreshToken({
      userId,
      email,
      role: role as any,
      sessionId,
      jti,
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: accessTokenExpiresIn,
    };
  }

  /**
   * Revoke token by storing in blacklist (if implemented)
   * @param token JWT token to revoke
   * @param reason Revocation reason
   */
  async revokeToken(token: string, reason?: string): Promise<void> {
    try {
      const decoded = this.decodeToken(token);
      if (!decoded?.jti) {
        throw new Error('Token does not have a JTI for revocation');
      }

      // TODO: Implement token blacklist storage (Redis recommended)
      // await this.tokenBlacklist.add(decoded.jti, decoded.exp, reason);
      
      console.log(`Token revoked: ${decoded.jti}, reason: ${reason || 'not specified'}`);
    } catch (error) {
      console.error('Error revoking token:', error);
      throw error; // Re-throw the original error instead of wrapping it
    }
  }

  /**
   * Check if token is blacklisted
   * @param token JWT token to check
   * @returns True if token is blacklisted
   */
  async isTokenBlacklisted(token: string): Promise<boolean> {
    try {
      const decoded = this.decodeToken(token);
      if (!decoded?.jti) {
        return false;
      }

      // TODO: Implement token blacklist check (Redis recommended)
      // return await this.tokenBlacklist.has(decoded.jti);
      
      return false; // Temporary implementation
    } catch (error) {
      console.error('Error checking token blacklist:', error);
      return false;
    }
  }
}

/**
 * Default JWT service instance
 */
export const jwtService = new JWTService();