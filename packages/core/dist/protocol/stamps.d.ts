/**
 * Universal Stamps Protocol v1.0
 * Core protocol implementation for UTXO-based permanent storage
 */
export declare const USP_PREFIX: Buffer<ArrayBuffer>;
export declare const VERSION: Buffer<ArrayBuffer>;
export declare enum OperatingMode {
    SIMPLE = 1,
    EFFICIENT = 2,
    ADVANCED = 3
}
export declare enum FeatureFlags {
    ENCRYPTION_ENABLED = 1,
    TIME_LOCK_ACTIVE = 2,
    MULTISIG_REQUIRED = 4,
    BATCH_MODE = 8,
    PRIVACY_MODE = 16
}
export interface USPHeader {
    prefix: Buffer;
    version: Buffer;
    mode: OperatingMode;
    flags: number;
}
export interface ArtworkMetadata {
    title: string;
    artist: string;
    year: number;
    type?: 'painting' | 'photo' | 'digital' | 'other';
    description?: string;
    dimensions?: string;
    medium?: string;
    hash_original: string;
}
export interface USPData {
    protocol: string;
    mode: keyof typeof OperatingMode;
    timestamp: number;
    artwork: {
        title: string;
        artist: string;
        year: number;
        type?: string;
        thumbnail: Buffer | string;
        metadata: ArtworkMetadata;
    };
    privacy?: {
        encrypted: boolean;
        access_list?: string[];
        reveal_time?: number;
    };
}
export interface ValidationResult {
    isValid: boolean;
    errors: string[];
}
export declare class StampsProtocol {
    /**
     * Comprehensive validation function that returns detailed validation results
     */
    static validateUSPData(data: USPData): ValidationResult;
    /**
     * Validate artwork data before processing (throws on error)
     */
    static validateArtworkData(data: USPData): void;
    /**
     * Validate metadata object
     */
    private static validateMetadata;
    /**
     * Validate privacy settings
     */
    private static validatePrivacySettings;
    /**
     * Enhanced sanitization for string input to prevent injection attacks
     */
    static sanitizeString(input: string): string;
    /**
     * Validate base64 string format
     */
    private static isValidBase64;
    /**
     * Check for potential SQL injection patterns
     */
    private static containsSQLInjection;
    /**
     * Check for potential XSS patterns
     */
    private static containsXSS;
    /**
     * Validate metadata fields with security checks
     */
    private static validateMetadataFields;
    /**
     * Validate privacy settings fields with security checks
     */
    private static validatePrivacyFields;
    /**
     * Validate Bitcoin address format (basic validation)
     */
    static validateBitcoinAddress(address: string, network?: 'mainnet' | 'testnet'): boolean;
    /**
     * Create USP header for transaction
     */
    static createHeader(mode: OperatingMode, flags?: number): USPHeader;
    /**
     * Serialize USP header to bytes
     */
    static serializeHeader(header: USPHeader): Buffer;
    /**
     * Parse USP header from bytes
     */
    static parseHeader(data: Buffer): USPHeader | null;
    /**
     * Encode artwork data for UTXO storage
     */
    static encodeArtworkData(data: USPData): Buffer[];
    /**
     * Decode artwork data from UTXO chunks
     */
    static decodeArtworkData(chunks: Buffer[]): USPData;
    /**
     * Calculate checksum for data integrity
     */
    static calculateChecksum(data: Buffer): Buffer;
    /**
     * Verify data integrity with checksum
     */
    static verifyChecksum(data: Buffer, checksum: Buffer): boolean;
    /**
     * Compress thumbnail image
     */
    static compressThumbnail(imageBuffer: Buffer, maxSize?: number): Promise<Buffer>;
    /**
     * Generate eternal identifier from transaction ID
     */
    static generateEternalIdentifier(txid: string, blockHeight?: number): string;
    /**
     * Parse eternal identifier
     */
    static parseEternalIdentifier(identifier: string): {
        txid: string;
        blockHeight?: number;
    };
}
//# sourceMappingURL=stamps.d.ts.map