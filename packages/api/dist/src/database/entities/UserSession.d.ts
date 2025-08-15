import { User } from './User';
/**
 * UserSession entity for the Universal Stamps Protocol
 * Stores user session data with JWT token tracking
 * Schema based on Requirements 4.2.3
 */
export declare class UserSession {
    id: string;
    /**
     * Reference to the user who owns this session
     */
    userId: string;
    /**
     * JWT ID (jti) claim from the access token
     * Used to identify and revoke specific tokens
     */
    accessTokenJti?: string;
    /**
     * Hashed refresh token for security
     * Never store raw refresh tokens
     */
    refreshTokenHash?: string;
    /**
     * When this session expires
     * Based on the JWT access token expiry
     */
    expiresAt: Date;
    /**
     * IP address where the session was created
     * Used for security monitoring
     */
    ipAddress?: string;
    /**
     * User agent string from the browser
     * Used for session identification and security
     */
    userAgent?: string;
    /**
     * When the session was created
     */
    createdAt: Date;
    /**
     * Additional metadata about the session
     * Can store device info, location, etc.
     */
    metadata?: Record<string, any>;
    user: User;
    /**
     * Check if session is expired
     */
    isExpired(): boolean;
    /**
     * Check if session is valid (not expired)
     */
    isValid(): boolean;
    /**
     * Get browser name from user agent
     */
    getBrowserName(): string;
    /**
     * Get operating system from user agent
     */
    getOperatingSystem(): string;
    /**
     * Check if session is from mobile device
     */
    isMobile(): boolean;
    /**
     * Calculate session duration in minutes
     */
    getSessionDuration(): number;
    /**
     * Sanitize session data for API responses
     */
    toPublicJSON(): Partial<UserSession>;
    /**
     * Create session metadata from request
     */
    static createMetadata(req: any): Record<string, any>;
    /**
     * Validate session data before saving
     */
    validate(): void;
}
//# sourceMappingURL=UserSession.d.ts.map