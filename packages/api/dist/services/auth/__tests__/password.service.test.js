"use strict";
/**
 * Password Service Tests for Universal Stamps Protocol
 *
 * Comprehensive unit tests for the PasswordService class.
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
const password_service_1 = require("../password.service");
const bcrypt = __importStar(require("bcrypt"));
// Mock bcrypt
jest.mock('bcrypt');
const mockedBcrypt = bcrypt;
describe('PasswordService', () => {
    let passwordService;
    beforeEach(() => {
        passwordService = new password_service_1.PasswordService();
        jest.clearAllMocks();
    });
    describe('hashPassword', () => {
        it('should hash password using bcrypt with 12 rounds', async () => {
            // Arrange
            const password = 'TestPassword123!';
            const hashedPassword = 'hashed-password-result';
            mockedBcrypt.hash.mockResolvedValue(hashedPassword);
            // Act
            const result = await passwordService.hashPassword(password);
            // Assert
            expect(result).toBe(hashedPassword);
            expect(mockedBcrypt.hash).toHaveBeenCalledWith(password, 12);
        });
        it('should throw error if bcrypt fails', async () => {
            // Arrange
            const password = 'TestPassword123!';
            mockedBcrypt.hash.mockRejectedValue(new Error('Bcrypt error'));
            // Act & Assert
            await expect(passwordService.hashPassword(password))
                .rejects.toThrow('Failed to hash password: Bcrypt error');
        });
        it('should handle unknown errors gracefully', async () => {
            // Arrange
            const password = 'TestPassword123!';
            mockedBcrypt.hash.mockRejectedValue('unknown error');
            // Act & Assert
            await expect(passwordService.hashPassword(password))
                .rejects.toThrow('Failed to hash password: Unknown error');
        });
    });
    describe('verifyPassword', () => {
        it('should verify password against hash', async () => {
            // Arrange
            const password = 'TestPassword123!';
            const hash = 'hashed-password';
            mockedBcrypt.compare.mockResolvedValue(true);
            // Act
            const result = await passwordService.verifyPassword(password, hash);
            // Assert
            expect(result).toBe(true);
            expect(mockedBcrypt.compare).toHaveBeenCalledWith(password, hash);
        });
        it('should return false for incorrect password', async () => {
            // Arrange
            const password = 'WrongPassword';
            const hash = 'hashed-password';
            mockedBcrypt.compare.mockResolvedValue(false);
            // Act
            const result = await passwordService.verifyPassword(password, hash);
            // Assert
            expect(result).toBe(false);
            expect(mockedBcrypt.compare).toHaveBeenCalledWith(password, hash);
        });
        it('should throw error if bcrypt compare fails', async () => {
            // Arrange
            const password = 'TestPassword123!';
            const hash = 'hashed-password';
            mockedBcrypt.compare.mockRejectedValue(new Error('Compare error'));
            // Act & Assert
            await expect(passwordService.verifyPassword(password, hash))
                .rejects.toThrow('Failed to verify password: Compare error');
        });
    });
    describe('validatePassword', () => {
        it('should validate strong password', () => {
            // Arrange
            const strongPassword = 'StrongPassword123!@#';
            // Act
            const result = passwordService.validatePassword(strongPassword);
            // Assert
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
            expect(result.score).toBeGreaterThanOrEqual(3);
        });
        it('should reject password that is too short', () => {
            // Arrange
            const shortPassword = 'Short1!';
            // Act
            const result = passwordService.validatePassword(shortPassword);
            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Password must be at least 12 characters long');
        });
        it('should reject password without uppercase letter', () => {
            // Arrange
            const password = 'lowercase123!';
            // Act
            const result = passwordService.validatePassword(password);
            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Password must contain at least one uppercase letter');
        });
        it('should reject password without lowercase letter', () => {
            // Arrange
            const password = 'UPPERCASE123!';
            // Act
            const result = passwordService.validatePassword(password);
            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Password must contain at least one lowercase letter');
        });
        it('should reject password without numbers', () => {
            // Arrange
            const password = 'NoNumbersHere!';
            // Act
            const result = passwordService.validatePassword(password);
            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Password must contain at least one number');
        });
        it('should reject password without special characters', () => {
            // Arrange
            const password = 'NoSpecialChars123';
            // Act
            const result = passwordService.validatePassword(password);
            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Password must contain at least one special character (!@#$%^&*()_+-=[]{}|;:,.<>?)');
        });
        it('should reject password with repeating characters', () => {
            // Arrange
            const password = 'TestPassword111!';
            // Act
            const result = passwordService.validatePassword(password);
            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Password should not contain repeating character sequences');
        });
        it('should reject password with common patterns', () => {
            // Arrange
            const password = 'Password123!';
            // Act
            const result = passwordService.validatePassword(password);
            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Password should not contain common patterns like "123", "abc", or keyboard sequences');
        });
        it('should give bonus points for long passwords', () => {
            // Arrange
            const longPassword = 'ThisIsAVeryLongPasswordWithManyCharacters123!';
            // Act
            const result = passwordService.validatePassword(longPassword);
            // Assert
            expect(result.isValid).toBe(true);
            expect(result.score).toBeGreaterThanOrEqual(4);
        });
        it('should work with custom requirements', () => {
            // Arrange
            const customRequirements = {
                minLength: 8,
                maxLength: 20,
                requireUppercase: false,
                requireLowercase: true,
                requireNumbers: true,
                requireSpecialChars: false
            };
            const customPasswordService = new password_service_1.PasswordService(customRequirements);
            const password = 'simple123';
            // Act
            const result = customPasswordService.validatePassword(password);
            // Assert
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });
        it('should reject password exceeding max length', () => {
            // Arrange
            const customRequirements = {
                ...password_service_1.DEFAULT_PASSWORD_REQUIREMENTS,
                maxLength: 15
            };
            const customPasswordService = new password_service_1.PasswordService(customRequirements);
            const longPassword = 'ThisPasswordIsTooLong123!';
            // Act
            const result = customPasswordService.validatePassword(longPassword);
            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Password must be no more than 15 characters long');
        });
    });
    describe('generateSecurePassword', () => {
        it('should generate password with default length', () => {
            // Act
            const password = passwordService.generateSecurePassword();
            // Assert
            expect(password).toHaveLength(16);
            // Validate the generated password meets requirements
            const validation = passwordService.validatePassword(password);
            expect(validation.isValid).toBe(true);
        });
        it('should generate password with custom length', () => {
            // Act
            const password = passwordService.generateSecurePassword(20);
            // Assert
            expect(password).toHaveLength(20);
            // Validate the generated password meets requirements
            const validation = passwordService.validatePassword(password);
            expect(validation.isValid).toBe(true);
        });
        it('should generate passwords that meet all requirements', () => {
            // Act
            const password = passwordService.generateSecurePassword(12);
            // Assert
            expect(/[a-z]/.test(password)).toBe(true); // lowercase
            expect(/[A-Z]/.test(password)).toBe(true); // uppercase
            expect(/\d/.test(password)).toBe(true); // numbers
            expect(/[!@#$%^&*()_+\-=[\]{}|;:,.<>?]/.test(password)).toBe(true); // special chars
        });
    });
    describe('isPasswordStrong', () => {
        it('should return true for strong passwords', () => {
            // Arrange
            const strongPassword = 'VeryStrongPassword123!@#';
            // Act
            const result = passwordService.isPasswordStrong(strongPassword);
            // Assert
            expect(result).toBe(true);
        });
        it('should return false for weak passwords', () => {
            // Arrange
            const weakPassword = 'weak';
            // Act
            const result = passwordService.isPasswordStrong(weakPassword);
            // Assert
            expect(result).toBe(false);
        });
    });
    describe('getPasswordStrengthDescription', () => {
        it('should return correct descriptions for each score', () => {
            expect(passwordService.getPasswordStrengthDescription(0)).toBe('Very Weak');
            expect(passwordService.getPasswordStrengthDescription(1)).toBe('Very Weak');
            expect(passwordService.getPasswordStrengthDescription(2)).toBe('Weak');
            expect(passwordService.getPasswordStrengthDescription(3)).toBe('Medium');
            expect(passwordService.getPasswordStrengthDescription(4)).toBe('Strong');
            expect(passwordService.getPasswordStrengthDescription(99)).toBe('Unknown');
        });
    });
    describe('isPasswordPwned', () => {
        it('should return false (placeholder implementation)', async () => {
            // Act
            const result = await passwordService.isPasswordPwned('TestPassword123!');
            // Assert
            expect(result).toBe(false);
        });
    });
    describe('calculateTimeToCrack', () => {
        it('should calculate reasonable time for strong password', () => {
            // Arrange
            const strongPassword = 'VeryStrongPassword123!@#';
            // Act
            const timeToCrack = passwordService.calculateTimeToCrack(strongPassword);
            // Assert
            expect(timeToCrack).toBeGreaterThan(0);
            expect(typeof timeToCrack).toBe('number');
        });
        it('should calculate lower time for weak password', () => {
            // Arrange
            const weakPassword = 'password';
            const strongPassword = 'VeryStrongPassword123!@#';
            // Act
            const weakTime = passwordService.calculateTimeToCrack(weakPassword);
            const strongTime = passwordService.calculateTimeToCrack(strongPassword);
            // Assert
            expect(weakTime).toBeLessThan(strongTime);
        });
    });
});
//# sourceMappingURL=password.service.test.js.map