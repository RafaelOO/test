"use strict";
/**
 * JWT Service for Universal Stamps Protocol
 *
 * This module provides JWT token generation, validation, and management
 * with support for access tokens, refresh tokens, and specialized tokens.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.jwtService = exports.JWTService = void 0;
const jwt = __importStar(require("jsonwebtoken"));
const uuid_1 = require("uuid");
const jwt_config_1 = require("../../config/jwt.config");
/**
 * JWT token service implementation
 */
class JWTService {
    /**
     * Generate access token
     * @param payload Token payload
     * @returns Signed JWT access token
     */
    generateAccessToken(payload) {
        try {
            return jwt.sign({
                userId: payload.userId,
                email: payload.email,
                role: payload.role,
                sessionId: payload.sessionId,
                iat: payload.iat,
                exp: payload.exp,
                jti: payload.jti || (0, uuid_1.v4)(),
            }, jwt_config_1.jwtConfig.accessToken.secret, {
                algorithm: 'HS256',
                issuer: 'usp-api',
                audience: 'usp-client',
            });
        }
        catch (error) {
            console.error('Error generating access token:', error);
            throw new Error('Failed to generate access token');
        }
    }
    /**
     * Generate refresh token
     * @param payload Token payload without expiry
     * @returns Signed JWT refresh token
     */
    generateRefreshToken(payload) {
        try {
            const now = Math.floor(Date.now() / 1000);
            const refreshPayload = {
                ...payload,
                iat: now,
                exp: now + (7 * 24 * 60 * 60), // 7 days
                jti: payload.jti || (0, uuid_1.v4)(),
            };
            return jwt.sign(refreshPayload, jwt_config_1.jwtConfig.refreshToken.secret, {
                algorithm: 'HS256',
                issuer: 'usp-api',
                audience: 'usp-client',
            });
        }
        catch (error) {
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
    generateEmailVerificationToken(email, userId) {
        try {
            const now = Math.floor(Date.now() / 1000);
            const payload = {
                email,
                userId,
                iat: now,
                exp: now + (24 * 60 * 60), // 24 hours
            };
            return jwt.sign(payload, jwt_config_1.jwtConfig.emailVerification.secret, {
                algorithm: 'HS256',
                issuer: 'usp-api',
                audience: 'usp-client',
                jwtid: (0, uuid_1.v4)(),
            });
        }
        catch (error) {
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
    generatePasswordResetToken(email, userId) {
        try {
            const now = Math.floor(Date.now() / 1000);
            const payload = {
                email,
                userId,
                iat: now,
                exp: now + (60 * 60), // 1 hour
            };
            return jwt.sign(payload, jwt_config_1.jwtConfig.passwordReset.secret, {
                algorithm: 'HS256',
                issuer: 'usp-api',
                audience: 'usp-client',
                jwtid: (0, uuid_1.v4)(),
            });
        }
        catch (error) {
            console.error('Error generating password reset token:', error);
            throw new Error('Failed to generate password reset token');
        }
    }
    /**
     * Verify access token
     * @param token JWT access token
     * @returns Decoded token payload
     */
    verifyAccessToken(token) {
        try {
            const decoded = jwt.verify(token, jwt_config_1.jwtConfig.accessToken.secret, {
                algorithms: ['HS256'],
                issuer: 'usp-api',
                audience: 'usp-client',
            });
            // Additional validation
            if (!decoded.userId || !decoded.email || !decoded.sessionId) {
                throw new Error('Invalid token payload structure');
            }
            return decoded;
        }
        catch (error) {
            if (error instanceof jwt.TokenExpiredError) {
                throw new Error('Access token has expired');
            }
            else if (error instanceof jwt.JsonWebTokenError) {
                throw new Error('Invalid access token');
            }
            else if (error instanceof jwt.NotBeforeError) {
                throw new Error('Access token not active yet');
            }
            else {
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
    verifyRefreshToken(token) {
        try {
            const decoded = jwt.verify(token, jwt_config_1.jwtConfig.refreshToken.secret, {
                algorithms: ['HS256'],
                issuer: 'usp-api',
                audience: 'usp-client',
            });
            // Additional validation
            if (!decoded.userId || !decoded.email || !decoded.sessionId) {
                throw new Error('Invalid token payload structure');
            }
            return decoded;
        }
        catch (error) {
            if (error instanceof jwt.TokenExpiredError) {
                throw new Error('Refresh token has expired');
            }
            else if (error instanceof jwt.JsonWebTokenError) {
                throw new Error('Invalid refresh token');
            }
            else if (error instanceof jwt.NotBeforeError) {
                throw new Error('Refresh token not active yet');
            }
            else {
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
    verifyEmailVerificationToken(token) {
        try {
            const decoded = jwt.verify(token, jwt_config_1.jwtConfig.emailVerification.secret, {
                algorithms: ['HS256'],
                issuer: 'usp-api',
                audience: 'usp-client',
            });
            // Additional validation
            if (!decoded.email || !decoded.userId) {
                throw new Error('Invalid email verification token payload');
            }
            return decoded;
        }
        catch (error) {
            if (error instanceof jwt.TokenExpiredError) {
                throw new Error('Email verification token has expired');
            }
            else if (error instanceof jwt.JsonWebTokenError) {
                throw new Error('Invalid email verification token');
            }
            else if (error instanceof jwt.NotBeforeError) {
                throw new Error('Email verification token not active yet');
            }
            else {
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
    verifyPasswordResetToken(token) {
        try {
            const decoded = jwt.verify(token, jwt_config_1.jwtConfig.passwordReset.secret, {
                algorithms: ['HS256'],
                issuer: 'usp-api',
                audience: 'usp-client',
            });
            // Additional validation
            if (!decoded.email || !decoded.userId) {
                throw new Error('Invalid password reset token payload');
            }
            return decoded;
        }
        catch (error) {
            if (error instanceof jwt.TokenExpiredError) {
                throw new Error('Password reset token has expired');
            }
            else if (error instanceof jwt.JsonWebTokenError) {
                throw new Error('Invalid password reset token');
            }
            else if (error instanceof jwt.NotBeforeError) {
                throw new Error('Password reset token not active yet');
            }
            else {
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
    decodeToken(token) {
        try {
            return jwt.decode(token);
        }
        catch (error) {
            console.error('Error decoding token:', error);
            return null;
        }
    }
    /**
     * Check if token is expired without full verification
     * @param token JWT token
     * @returns True if token is expired
     */
    isTokenExpired(token) {
        try {
            const decoded = jwt.decode(token);
            if (!decoded || !decoded.exp) {
                return true;
            }
            const currentTime = Math.floor(Date.now() / 1000);
            return decoded.exp < currentTime;
        }
        catch (error) {
            return true;
        }
    }
    /**
     * Get token expiry time
     * @param token JWT token
     * @returns Expiry timestamp or null
     */
    getTokenExpiry(token) {
        try {
            const decoded = jwt.decode(token);
            return decoded?.exp || null;
        }
        catch (error) {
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
    generateTokenPair(userId, email, role, sessionId) {
        const jti = (0, uuid_1.v4)();
        const now = Math.floor(Date.now() / 1000);
        const accessTokenExpiresIn = 15 * 60; // 15 minutes
        const tokenPayload = {
            userId,
            email,
            role: role,
            sessionId,
            iat: now,
            exp: now + accessTokenExpiresIn,
            jti,
        };
        const accessToken = this.generateAccessToken(tokenPayload);
        const refreshToken = this.generateRefreshToken({
            userId,
            email,
            role: role,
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
    async revokeToken(token, reason) {
        try {
            const decoded = this.decodeToken(token);
            if (!decoded?.jti) {
                throw new Error('Token does not have a JTI for revocation');
            }
            // TODO: Implement token blacklist storage (Redis recommended)
            // await this.tokenBlacklist.add(decoded.jti, decoded.exp, reason);
            console.log(`Token revoked: ${decoded.jti}, reason: ${reason || 'not specified'}`);
        }
        catch (error) {
            console.error('Error revoking token:', error);
            throw error; // Re-throw the original error instead of wrapping it
        }
    }
    /**
     * Check if token is blacklisted
     * @param token JWT token to check
     * @returns True if token is blacklisted
     */
    async isTokenBlacklisted(token) {
        try {
            const decoded = this.decodeToken(token);
            if (!decoded?.jti) {
                return false;
            }
            // TODO: Implement token blacklist check (Redis recommended)
            // return await this.tokenBlacklist.has(decoded.jti);
            return false; // Temporary implementation
        }
        catch (error) {
            console.error('Error checking token blacklist:', error);
            return false;
        }
    }
}
exports.JWTService = JWTService;
/**
 * Default JWT service instance
 */
exports.jwtService = new JWTService();
//# sourceMappingURL=jwt.service.js.map