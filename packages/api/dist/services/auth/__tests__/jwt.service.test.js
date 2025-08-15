"use strict";
/**
 * JWT Service Tests
 * Tests for JWT token generation, validation, and management
 */
Object.defineProperty(exports, "__esModule", { value: true });
const jwt_service_1 = require("../jwt.service");
const User_1 = require("../../../database/entities/User");
const jwt_config_1 = require("../../../config/jwt.config");
describe('JWTService', () => {
    let jwtService;
    beforeEach(() => {
        jwtService = new jwt_service_1.JWTService();
    });
    afterEach(() => {
        jest.clearAllMocks();
    });
    describe('Token Generation', () => {
        const mockTokenPayload = {
            userId: 'user-123',
            email: 'test@example.com',
            role: User_1.UserRole.FREE_USER,
            sessionId: 'session-456',
            iat: Math.floor(Date.now() / 1000),
            exp: Math.floor(Date.now() / 1000) + 900, // 15 minutes
            jti: 'token-789',
        };
        it('should generate a valid access token', () => {
            const token = jwtService.generateAccessToken(mockTokenPayload);
            expect(token).toBeDefined();
            expect(typeof token).toBe('string');
            expect(token.split('.')).toHaveLength(3); // JWT format: header.payload.signature
        });
        it('should generate a valid refresh token', () => {
            const { exp, iat, ...refreshPayload } = mockTokenPayload;
            const token = jwtService.generateRefreshToken(refreshPayload);
            expect(token).toBeDefined();
            expect(typeof token).toBe('string');
            expect(token.split('.')).toHaveLength(3);
        });
        it('should generate email verification token', () => {
            const token = jwtService.generateEmailVerificationToken('test@example.com', 'user-123');
            expect(token).toBeDefined();
            expect(typeof token).toBe('string');
            expect(token.split('.')).toHaveLength(3);
        });
        it('should generate password reset token', () => {
            const token = jwtService.generatePasswordResetToken('test@example.com', 'user-123');
            expect(token).toBeDefined();
            expect(typeof token).toBe('string');
            expect(token.split('.')).toHaveLength(3);
        });
        it('should generate token pair', () => {
            const result = jwtService.generateTokenPair('user-123', 'test@example.com', 'free_user', 'session-456');
            expect(result).toBeDefined();
            expect(result.accessToken).toBeDefined();
            expect(result.refreshToken).toBeDefined();
            expect(result.expiresIn).toBe(15 * 60); // 15 minutes
            expect(typeof result.accessToken).toBe('string');
            expect(typeof result.refreshToken).toBe('string');
        });
    });
    describe('Token Verification', () => {
        let accessToken;
        let refreshToken;
        let emailToken;
        let resetToken;
        beforeEach(() => {
            const mockPayload = {
                userId: 'user-123',
                email: 'test@example.com',
                role: User_1.UserRole.FREE_USER,
                sessionId: 'session-456',
                iat: Math.floor(Date.now() / 1000),
                exp: Math.floor(Date.now() / 1000) + 900,
                jti: 'token-789',
            };
            accessToken = jwtService.generateAccessToken(mockPayload);
            refreshToken = jwtService.generateRefreshToken(mockPayload);
            emailToken = jwtService.generateEmailVerificationToken('test@example.com', 'user-123');
            resetToken = jwtService.generatePasswordResetToken('test@example.com', 'user-123');
        });
        it('should verify valid access token', () => {
            const payload = jwtService.verifyAccessToken(accessToken);
            expect(payload).toBeDefined();
            expect(payload.userId).toBe('user-123');
            expect(payload.email).toBe('test@example.com');
            expect(payload.role).toBe(User_1.UserRole.FREE_USER);
            expect(payload.sessionId).toBe('session-456');
        });
        it('should verify valid refresh token', () => {
            const payload = jwtService.verifyRefreshToken(refreshToken);
            expect(payload).toBeDefined();
            expect(payload.userId).toBe('user-123');
            expect(payload.email).toBe('test@example.com');
            expect(payload.sessionId).toBe('session-456');
        });
        it('should verify email verification token', () => {
            const payload = jwtService.verifyEmailVerificationToken(emailToken);
            expect(payload).toBeDefined();
            expect(payload.email).toBe('test@example.com');
            expect(payload.userId).toBe('user-123');
        });
        it('should verify password reset token', () => {
            const payload = jwtService.verifyPasswordResetToken(resetToken);
            expect(payload).toBeDefined();
            expect(payload.email).toBe('test@example.com');
            expect(payload.userId).toBe('user-123');
        });
        it('should throw error for invalid access token', () => {
            const invalidToken = 'invalid.token.here';
            expect(() => {
                jwtService.verifyAccessToken(invalidToken);
            }).toThrow('Invalid access token');
        });
        it('should throw error for malformed token', () => {
            const malformedToken = 'not-a-jwt-token';
            expect(() => {
                jwtService.verifyAccessToken(malformedToken);
            }).toThrow();
        });
        it('should throw error for token with wrong secret', () => {
            // Create token with wrong secret
            const jwt = require('jsonwebtoken');
            const wrongToken = jwt.sign({ userId: 'user-123' }, 'wrong-secret');
            expect(() => {
                jwtService.verifyAccessToken(wrongToken);
            }).toThrow();
        });
    });
    describe('Token Utilities', () => {
        let validToken;
        let expiredToken;
        beforeEach(() => {
            const jwt = require('jsonwebtoken');
            // Valid token
            validToken = jwtService.generateAccessToken({
                userId: 'user-123',
                email: 'test@example.com',
                role: User_1.UserRole.FREE_USER,
                sessionId: 'session-456',
                iat: Math.floor(Date.now() / 1000),
                exp: Math.floor(Date.now() / 1000) + 900,
                jti: 'token-789',
            });
            // Expired token
            expiredToken = jwt.sign({
                userId: 'user-123',
                exp: Math.floor(Date.now() / 1000) - 3600, // 1 hour ago
            }, jwt_config_1.jwtConfig.accessToken.secret);
        });
        it('should decode token without verification', () => {
            const decoded = jwtService.decodeToken(validToken);
            expect(decoded).toBeDefined();
            expect(decoded.userId).toBe('user-123');
            expect(decoded.email).toBe('test@example.com');
        });
        it('should return null for invalid token decode', () => {
            const decoded = jwtService.decodeToken('invalid-token');
            expect(decoded).toBeNull();
        });
        it('should check if token is expired', () => {
            const isValidExpired = jwtService.isTokenExpired(validToken);
            const isExpiredExpired = jwtService.isTokenExpired(expiredToken);
            expect(isValidExpired).toBe(false);
            expect(isExpiredExpired).toBe(true);
        });
        it('should get token expiry time', () => {
            const expiry = jwtService.getTokenExpiry(validToken);
            expect(expiry).toBeDefined();
            expect(typeof expiry).toBe('number');
            expect(expiry).toBeGreaterThan(Math.floor(Date.now() / 1000));
        });
        it('should return null for invalid token expiry', () => {
            const expiry = jwtService.getTokenExpiry('invalid-token');
            expect(expiry).toBeNull();
        });
    });
    describe('Token Revocation', () => {
        let validToken;
        beforeEach(() => {
            validToken = jwtService.generateAccessToken({
                userId: 'user-123',
                email: 'test@example.com',
                role: User_1.UserRole.FREE_USER,
                sessionId: 'session-456',
                iat: Math.floor(Date.now() / 1000),
                exp: Math.floor(Date.now() / 1000) + 900,
                jti: 'token-789',
            });
        });
        it('should revoke token', async () => {
            await expect(jwtService.revokeToken(validToken, 'user logout')).resolves.not.toThrow();
        });
        it('should handle token without JTI', async () => {
            const jwt = require('jsonwebtoken');
            const tokenWithoutJti = jwt.sign({ userId: 'user-123' }, jwt_config_1.jwtConfig.accessToken.secret);
            await expect(jwtService.revokeToken(tokenWithoutJti)).rejects.toThrow('Token does not have a JTI for revocation');
        });
        it('should check if token is blacklisted', async () => {
            const isBlacklisted = await jwtService.isTokenBlacklisted(validToken);
            // Should be false since we don't have blacklist implementation yet
            expect(isBlacklisted).toBe(false);
        });
    });
    describe('Error Handling', () => {
        it('should handle token generation errors gracefully', () => {
            // Mock jwt.sign to throw error
            const jwt = require('jsonwebtoken');
            const originalSign = jwt.sign;
            jwt.sign = jest.fn().mockImplementation(() => {
                throw new Error('Signing error');
            });
            expect(() => {
                jwtService.generateAccessToken({
                    userId: 'user-123',
                    email: 'test@example.com',
                    role: User_1.UserRole.FREE_USER,
                    sessionId: 'session-456',
                    iat: Math.floor(Date.now() / 1000),
                    exp: Math.floor(Date.now() / 1000) + 900,
                    jti: 'token-789',
                });
            }).toThrow('Failed to generate access token');
            // Restore original function
            jwt.sign = originalSign;
        });
        it('should handle verification errors with proper error messages', () => {
            const jwt = require('jsonwebtoken');
            // Test expired token error
            const expiredToken = jwt.sign({ userId: 'user-123', exp: Math.floor(Date.now() / 1000) - 3600 }, jwt_config_1.jwtConfig.accessToken.secret);
            expect(() => {
                jwtService.verifyAccessToken(expiredToken);
            }).toThrow('Access token has expired');
            // Test invalid token error
            expect(() => {
                jwtService.verifyAccessToken('invalid-token');
            }).toThrow('Invalid access token');
        });
    });
    describe('Configuration Validation', () => {
        it('should use configured secrets', () => {
            // This test ensures the service uses the configured JWT secrets
            expect(jwt_config_1.jwtConfig.accessToken.secret).toBeDefined();
            expect(jwt_config_1.jwtConfig.refreshToken.secret).toBeDefined();
            expect(jwt_config_1.jwtConfig.emailVerification.secret).toBeDefined();
            expect(jwt_config_1.jwtConfig.passwordReset.secret).toBeDefined();
        });
        it('should use configured expiration times', () => {
            expect(jwt_config_1.jwtConfig.accessToken.expiresIn).toBe('15m');
            expect(jwt_config_1.jwtConfig.refreshToken.expiresIn).toBe('7d');
            expect(jwt_config_1.jwtConfig.emailVerification.expiresIn).toBe('24h');
            expect(jwt_config_1.jwtConfig.passwordReset.expiresIn).toBe('1h');
        });
    });
});
//# sourceMappingURL=jwt.service.test.js.map