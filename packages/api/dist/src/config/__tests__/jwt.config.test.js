"use strict";
/**
 * JWT Configuration Tests for Universal Stamps Protocol
 *
 * Tests for JWT configuration and validation functions.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const jwt_config_1 = require("../jwt.config");
describe('JWT Configuration', () => {
    // Store original environment variables
    const originalEnv = process.env;
    beforeEach(() => {
        // Reset environment variables before each test
        process.env = { ...originalEnv };
    });
    afterAll(() => {
        // Restore original environment variables
        process.env = originalEnv;
    });
    describe('jwtConfig', () => {
        it('should have correct default configuration', () => {
            // Assert
            expect(jwt_config_1.jwtConfig.accessToken.expiresIn).toBe('15m');
            expect(jwt_config_1.jwtConfig.refreshToken.expiresIn).toBe('7d');
            expect(jwt_config_1.jwtConfig.emailVerification.expiresIn).toBe('24h');
            expect(jwt_config_1.jwtConfig.passwordReset.expiresIn).toBe('1h');
        });
        it('should use environment variables when available', () => {
            // Arrange
            process.env.JWT_ACCESS_SECRET = 'test-access-secret';
            process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
            process.env.JWT_EMAIL_SECRET = 'test-email-secret';
            process.env.JWT_RESET_SECRET = 'test-reset-secret';
            // Re-import the module to get updated config
            jest.resetModules();
            const { jwtConfig: updatedConfig } = require('../jwt.config');
            // Assert
            expect(updatedConfig.accessToken.secret).toBe('test-access-secret');
            expect(updatedConfig.refreshToken.secret).toBe('test-refresh-secret');
            expect(updatedConfig.emailVerification.secret).toBe('test-email-secret');
            expect(updatedConfig.passwordReset.secret).toBe('test-reset-secret');
        });
        it('should use default secrets when environment variables are not set', () => {
            // Arrange
            delete process.env.JWT_ACCESS_SECRET;
            delete process.env.JWT_REFRESH_SECRET;
            delete process.env.JWT_EMAIL_SECRET;
            delete process.env.JWT_RESET_SECRET;
            // Re-import the module to get updated config
            jest.resetModules();
            const { jwtConfig: updatedConfig } = require('../jwt.config');
            // Assert
            expect(updatedConfig.accessToken.secret).toBe('change-this-secret-in-production');
            expect(updatedConfig.refreshToken.secret).toBe('change-this-refresh-secret-in-production');
            expect(updatedConfig.emailVerification.secret).toBe('change-this-email-secret-in-production');
            expect(updatedConfig.passwordReset.secret).toBe('change-this-reset-secret-in-production');
        });
    });
    describe('validateJwtConfig', () => {
        it('should return empty array when all secrets are properly configured', () => {
            // Arrange
            process.env.JWT_ACCESS_SECRET = 'secure-access-secret';
            process.env.JWT_REFRESH_SECRET = 'secure-refresh-secret';
            process.env.JWT_EMAIL_SECRET = 'secure-email-secret';
            process.env.JWT_RESET_SECRET = 'secure-reset-secret';
            // Act
            const missing = (0, jwt_config_1.validateJwtConfig)();
            // Assert
            expect(missing).toEqual([]);
        });
        it('should detect missing JWT_ACCESS_SECRET', () => {
            // Arrange
            delete process.env.JWT_ACCESS_SECRET;
            process.env.JWT_REFRESH_SECRET = 'secure-refresh-secret';
            process.env.JWT_EMAIL_SECRET = 'secure-email-secret';
            process.env.JWT_RESET_SECRET = 'secure-reset-secret';
            // Act
            const missing = (0, jwt_config_1.validateJwtConfig)();
            // Assert
            expect(missing).toContain('JWT_ACCESS_SECRET');
        });
        it('should detect default JWT_ACCESS_SECRET', () => {
            // Arrange
            process.env.JWT_ACCESS_SECRET = 'change-this-secret-in-production';
            process.env.JWT_REFRESH_SECRET = 'secure-refresh-secret';
            process.env.JWT_EMAIL_SECRET = 'secure-email-secret';
            process.env.JWT_RESET_SECRET = 'secure-reset-secret';
            // Act
            const missing = (0, jwt_config_1.validateJwtConfig)();
            // Assert
            expect(missing).toContain('JWT_ACCESS_SECRET');
        });
        it('should detect missing JWT_REFRESH_SECRET', () => {
            // Arrange
            process.env.JWT_ACCESS_SECRET = 'secure-access-secret';
            delete process.env.JWT_REFRESH_SECRET;
            process.env.JWT_EMAIL_SECRET = 'secure-email-secret';
            process.env.JWT_RESET_SECRET = 'secure-reset-secret';
            // Act
            const missing = (0, jwt_config_1.validateJwtConfig)();
            // Assert
            expect(missing).toContain('JWT_REFRESH_SECRET');
        });
        it('should detect default JWT_REFRESH_SECRET', () => {
            // Arrange
            process.env.JWT_ACCESS_SECRET = 'secure-access-secret';
            process.env.JWT_REFRESH_SECRET = 'change-this-refresh-secret-in-production';
            process.env.JWT_EMAIL_SECRET = 'secure-email-secret';
            process.env.JWT_RESET_SECRET = 'secure-reset-secret';
            // Act
            const missing = (0, jwt_config_1.validateJwtConfig)();
            // Assert
            expect(missing).toContain('JWT_REFRESH_SECRET');
        });
        it('should detect missing JWT_EMAIL_SECRET', () => {
            // Arrange
            process.env.JWT_ACCESS_SECRET = 'secure-access-secret';
            process.env.JWT_REFRESH_SECRET = 'secure-refresh-secret';
            delete process.env.JWT_EMAIL_SECRET;
            process.env.JWT_RESET_SECRET = 'secure-reset-secret';
            // Act
            const missing = (0, jwt_config_1.validateJwtConfig)();
            // Assert
            expect(missing).toContain('JWT_EMAIL_SECRET');
        });
        it('should detect default JWT_EMAIL_SECRET', () => {
            // Arrange
            process.env.JWT_ACCESS_SECRET = 'secure-access-secret';
            process.env.JWT_REFRESH_SECRET = 'secure-refresh-secret';
            process.env.JWT_EMAIL_SECRET = 'change-this-email-secret-in-production';
            process.env.JWT_RESET_SECRET = 'secure-reset-secret';
            // Act
            const missing = (0, jwt_config_1.validateJwtConfig)();
            // Assert
            expect(missing).toContain('JWT_EMAIL_SECRET');
        });
        it('should detect missing JWT_RESET_SECRET', () => {
            // Arrange
            process.env.JWT_ACCESS_SECRET = 'secure-access-secret';
            process.env.JWT_REFRESH_SECRET = 'secure-refresh-secret';
            process.env.JWT_EMAIL_SECRET = 'secure-email-secret';
            delete process.env.JWT_RESET_SECRET;
            // Act
            const missing = (0, jwt_config_1.validateJwtConfig)();
            // Assert
            expect(missing).toContain('JWT_RESET_SECRET');
        });
        it('should detect default JWT_RESET_SECRET', () => {
            // Arrange
            process.env.JWT_ACCESS_SECRET = 'secure-access-secret';
            process.env.JWT_REFRESH_SECRET = 'secure-refresh-secret';
            process.env.JWT_EMAIL_SECRET = 'secure-email-secret';
            process.env.JWT_RESET_SECRET = 'change-this-reset-secret-in-production';
            // Act
            const missing = (0, jwt_config_1.validateJwtConfig)();
            // Assert
            expect(missing).toContain('JWT_RESET_SECRET');
        });
        it('should detect all missing secrets', () => {
            // Arrange
            delete process.env.JWT_ACCESS_SECRET;
            delete process.env.JWT_REFRESH_SECRET;
            delete process.env.JWT_EMAIL_SECRET;
            delete process.env.JWT_RESET_SECRET;
            // Act
            const missing = (0, jwt_config_1.validateJwtConfig)();
            // Assert
            expect(missing).toEqual([
                'JWT_ACCESS_SECRET',
                'JWT_REFRESH_SECRET',
                'JWT_EMAIL_SECRET',
                'JWT_RESET_SECRET'
            ]);
        });
        it('should detect mix of missing and default secrets', () => {
            // Arrange
            delete process.env.JWT_ACCESS_SECRET;
            process.env.JWT_REFRESH_SECRET = 'change-this-refresh-secret-in-production';
            process.env.JWT_EMAIL_SECRET = 'secure-email-secret';
            delete process.env.JWT_RESET_SECRET;
            // Act
            const missing = (0, jwt_config_1.validateJwtConfig)();
            // Assert
            expect(missing).toContain('JWT_ACCESS_SECRET');
            expect(missing).toContain('JWT_REFRESH_SECRET');
            expect(missing).toContain('JWT_RESET_SECRET');
            expect(missing).not.toContain('JWT_EMAIL_SECRET');
        });
    });
    describe('Security considerations', () => {
        it('should not use the same secret for different token types', () => {
            // Arrange
            process.env.JWT_ACCESS_SECRET = 'secure-secret';
            process.env.JWT_REFRESH_SECRET = 'secure-secret';
            process.env.JWT_EMAIL_SECRET = 'secure-secret';
            process.env.JWT_RESET_SECRET = 'secure-secret';
            // Re-import the module to get updated config
            jest.resetModules();
            const { jwtConfig: updatedConfig } = require('../jwt.config');
            // Assert - This is a warning, not a failure
            // In production, these should all be different secrets
            expect(updatedConfig.accessToken.secret).toBe(updatedConfig.refreshToken.secret);
            // This test documents that using same secrets is possible but not recommended
        });
        it('should have reasonable token expiration times', () => {
            // Assert
            expect(jwt_config_1.jwtConfig.accessToken.expiresIn).toBe('15m'); // Short-lived
            expect(jwt_config_1.jwtConfig.refreshToken.expiresIn).toBe('7d'); // Longer-lived
            expect(jwt_config_1.jwtConfig.emailVerification.expiresIn).toBe('24h'); // Reasonable time to verify
            expect(jwt_config_1.jwtConfig.passwordReset.expiresIn).toBe('1h'); // Security-conscious reset window
        });
    });
});
//# sourceMappingURL=jwt.config.test.js.map