"use strict";
/**
 * Password Service for Universal Stamps Protocol
 *
 * This module handles password hashing, validation, and security operations
 * using bcrypt with 12 rounds for optimal security.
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
exports.PasswordService = exports.DEFAULT_PASSWORD_REQUIREMENTS = void 0;
const bcrypt = __importStar(require("bcrypt"));
/**
 * Default password requirements following security best practices
 */
exports.DEFAULT_PASSWORD_REQUIREMENTS = {
    minLength: 12,
    maxLength: 128,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSpecialChars: true,
};
/**
 * Special characters allowed in passwords
 */
const SPECIAL_CHARS = '!@#$%^&*()_+-=[]{}|;:,.<>?';
/**
 * Password service for handling authentication security
 */
class PasswordService {
    constructor(requirements = exports.DEFAULT_PASSWORD_REQUIREMENTS) {
        this.saltRounds = 12;
        this.requirements = requirements;
    }
    /**
     * Hash a password using bcrypt with 12 rounds
     * @param password Plain text password to hash
     * @returns Hashed password string
     */
    async hashPassword(password) {
        try {
            return await bcrypt.hash(password, this.saltRounds);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            throw new Error(`Failed to hash password: ${errorMessage}`);
        }
    }
    /**
     * Verify a password against its hash
     * @param password Plain text password to verify
     * @param hash Stored password hash
     * @returns True if password matches, false otherwise
     */
    async verifyPassword(password, hash) {
        try {
            return await bcrypt.compare(password, hash);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            throw new Error(`Failed to verify password: ${errorMessage}`);
        }
    }
    /**
     * Validate password against security requirements
     * @param password Password to validate
     * @returns Validation result with errors and strength score
     */
    validatePassword(password) {
        const errors = [];
        let score = 0;
        // Length validation
        if (password.length < this.requirements.minLength) {
            errors.push(`Password must be at least ${this.requirements.minLength} characters long`);
        }
        else {
            score += 1;
        }
        if (this.requirements.maxLength && password.length > this.requirements.maxLength) {
            errors.push(`Password must be no more than ${this.requirements.maxLength} characters long`);
        }
        // Character type validations
        if (this.requirements.requireUppercase && !/[A-Z]/.test(password)) {
            errors.push('Password must contain at least one uppercase letter');
        }
        else if (this.requirements.requireUppercase) {
            score += 1;
        }
        if (this.requirements.requireLowercase && !/[a-z]/.test(password)) {
            errors.push('Password must contain at least one lowercase letter');
        }
        else if (this.requirements.requireLowercase) {
            score += 1;
        }
        if (this.requirements.requireNumbers && !/\d/.test(password)) {
            errors.push('Password must contain at least one number');
        }
        else if (this.requirements.requireNumbers) {
            score += 1;
        }
        if (this.requirements.requireSpecialChars) {
            const specialCharRegex = new RegExp(`[${SPECIAL_CHARS.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}]`);
            if (!specialCharRegex.test(password)) {
                errors.push('Password must contain at least one special character (!@#$%^&*()_+-=[]{}|;:,.<>?)');
            }
            else {
                score += 1;
            }
        }
        // Additional security checks
        if (this.hasRepeatingCharacters(password)) {
            errors.push('Password should not contain repeating character sequences');
            score = Math.max(0, score - 1);
        }
        if (this.hasCommonPatterns(password)) {
            errors.push('Password should not contain common patterns like "123", "abc", or keyboard sequences');
            score = Math.max(0, score - 1);
        }
        // Bonus points for additional complexity
        if (password.length >= 16) {
            score += 1;
        }
        if (this.hasUpperAndLowerAndNumbersAndSymbols(password)) {
            score += 1;
        }
        return {
            isValid: errors.length === 0,
            errors,
            score: Math.min(score, 4), // Cap at 4 for scoring consistency
        };
    }
    /**
     * Generate a secure random password
     * @param length Password length (default: 16)
     * @returns Generated password string
     */
    generateSecurePassword(length = 16) {
        const lowercase = 'abcdefghijklmnopqrstuvwxyz';
        const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const numbers = '0123456789';
        const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';
        let charset = '';
        let password = '';
        // Ensure at least one character from each required category
        if (this.requirements.requireLowercase) {
            charset += lowercase;
            password += this.getRandomChar(lowercase);
        }
        if (this.requirements.requireUppercase) {
            charset += uppercase;
            password += this.getRandomChar(uppercase);
        }
        if (this.requirements.requireNumbers) {
            charset += numbers;
            password += this.getRandomChar(numbers);
        }
        if (this.requirements.requireSpecialChars) {
            charset += symbols;
            password += this.getRandomChar(symbols);
        }
        // Fill remaining length with random characters
        for (let i = password.length; i < length; i++) {
            password += this.getRandomChar(charset);
        }
        // Shuffle the password to avoid predictable patterns
        return this.shuffleString(password);
    }
    /**
     * Check if password strength meets minimum requirements
     * @param password Password to check
     * @returns True if password is strong enough
     */
    isPasswordStrong(password) {
        const validation = this.validatePassword(password);
        return validation.isValid && validation.score >= 3;
    }
    /**
     * Get password strength description
     * @param score Password strength score (0-4)
     * @returns Human-readable strength description
     */
    getPasswordStrengthDescription(score) {
        switch (score) {
            case 0:
            case 1:
                return 'Very Weak';
            case 2:
                return 'Weak';
            case 3:
                return 'Medium';
            case 4:
                return 'Strong';
            default:
                return 'Unknown';
        }
    }
    /**
     * Check for repeating character sequences
     * @param password Password to check
     * @returns True if contains repeating sequences
     */
    hasRepeatingCharacters(password) {
        // Check for 3+ consecutive identical characters
        return /(.)\1{2,}/.test(password);
    }
    /**
     * Check for common password patterns
     * @param password Password to check
     * @returns True if contains common patterns
     */
    hasCommonPatterns(password) {
        const commonPatterns = [
            /123/,
            /abc/i,
            /qwerty/i,
            /password/i,
            /admin/i,
            /user/i,
            /login/i,
            /asdf/i,
            /zxcv/i,
            /qaz/i,
            /wsx/i,
            /edc/i,
        ];
        return commonPatterns.some(pattern => pattern.test(password));
    }
    /**
     * Check if password has all character types
     * @param password Password to check
     * @returns True if has uppercase, lowercase, numbers, and symbols
     */
    hasUpperAndLowerAndNumbersAndSymbols(password) {
        return /[A-Z]/.test(password) &&
            /[a-z]/.test(password) &&
            /\d/.test(password) &&
            new RegExp(`[${SPECIAL_CHARS.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}]`).test(password);
    }
    /**
     * Get random character from character set
     * @param charset Character set to pick from
     * @returns Random character
     */
    getRandomChar(charset) {
        return charset.charAt(Math.floor(Math.random() * charset.length));
    }
    /**
     * Shuffle string characters randomly
     * @param str String to shuffle
     * @returns Shuffled string
     */
    shuffleString(str) {
        const arr = str.split('');
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr.join('');
    }
    /**
     * Check if a password has been pwned (optional integration point)
     * This is a placeholder for future integration with HaveIBeenPwned API
     * @param password Password to check
     * @returns Promise<boolean> indicating if password was found in breach data
     */
    async isPasswordPwned(password) {
        // TODO: Implement HaveIBeenPwned API integration
        // For now, return false to not block authentication
        return false;
    }
    /**
     * Calculate time to crack password (estimation)
     * @param password Password to analyze
     * @returns Estimated time to crack in seconds
     */
    calculateTimeToCrack(password) {
        const charset = this.getCharsetSize(password);
        const entropy = Math.log2(Math.pow(charset, password.length));
        const guessesPerSecond = 1000000000; // 1 billion guesses per second
        // Time to crack 50% of possible combinations
        return Math.pow(2, entropy - 1) / guessesPerSecond;
    }
    /**
     * Get effective charset size for entropy calculation
     * @param password Password to analyze
     * @returns Charset size used in password
     */
    getCharsetSize(password) {
        let size = 0;
        if (/[a-z]/.test(password))
            size += 26;
        if (/[A-Z]/.test(password))
            size += 26;
        if (/\d/.test(password))
            size += 10;
        if (new RegExp(`[${SPECIAL_CHARS.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}]`).test(password))
            size += SPECIAL_CHARS.length;
        return size;
    }
}
exports.PasswordService = PasswordService;
//# sourceMappingURL=password.service.js.map