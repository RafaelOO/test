/**
 * Password Service for Universal Stamps Protocol
 *
 * This module handles password hashing, validation, and security operations
 * using bcrypt with 12 rounds for optimal security.
 */
import { PasswordRequirements, PasswordValidationResult } from './auth.types';
/**
 * Default password requirements following security best practices
 */
export declare const DEFAULT_PASSWORD_REQUIREMENTS: PasswordRequirements;
/**
 * Password service for handling authentication security
 */
export declare class PasswordService {
    private readonly saltRounds;
    private readonly requirements;
    constructor(requirements?: PasswordRequirements);
    /**
     * Hash a password using bcrypt with 12 rounds
     * @param password Plain text password to hash
     * @returns Hashed password string
     */
    hashPassword(password: string): Promise<string>;
    /**
     * Verify a password against its hash
     * @param password Plain text password to verify
     * @param hash Stored password hash
     * @returns True if password matches, false otherwise
     */
    verifyPassword(password: string, hash: string): Promise<boolean>;
    /**
     * Validate password against security requirements
     * @param password Password to validate
     * @returns Validation result with errors and strength score
     */
    validatePassword(password: string): PasswordValidationResult;
    /**
     * Generate a secure random password
     * @param length Password length (default: 16)
     * @returns Generated password string
     */
    generateSecurePassword(length?: number): string;
    /**
     * Check if password strength meets minimum requirements
     * @param password Password to check
     * @returns True if password is strong enough
     */
    isPasswordStrong(password: string): boolean;
    /**
     * Get password strength description
     * @param score Password strength score (0-4)
     * @returns Human-readable strength description
     */
    getPasswordStrengthDescription(score: number): string;
    /**
     * Check for repeating character sequences
     * @param password Password to check
     * @returns True if contains repeating sequences
     */
    private hasRepeatingCharacters;
    /**
     * Check for common password patterns
     * @param password Password to check
     * @returns True if contains common patterns
     */
    private hasCommonPatterns;
    /**
     * Check if password has all character types
     * @param password Password to check
     * @returns True if has uppercase, lowercase, numbers, and symbols
     */
    private hasUpperAndLowerAndNumbersAndSymbols;
    /**
     * Get random character from character set
     * @param charset Character set to pick from
     * @returns Random character
     */
    private getRandomChar;
    /**
     * Shuffle string characters randomly
     * @param str String to shuffle
     * @returns Shuffled string
     */
    private shuffleString;
    /**
     * Check if a password has been pwned (optional integration point)
     * This is a placeholder for future integration with HaveIBeenPwned API
     * @param password Password to check
     * @returns Promise<boolean> indicating if password was found in breach data
     */
    isPasswordPwned(password: string): Promise<boolean>;
    /**
     * Calculate time to crack password (estimation)
     * @param password Password to analyze
     * @returns Estimated time to crack in seconds
     */
    calculateTimeToCrack(password: string): number;
    /**
     * Get effective charset size for entropy calculation
     * @param password Password to analyze
     * @returns Charset size used in password
     */
    private getCharsetSize;
}
//# sourceMappingURL=password.service.d.ts.map