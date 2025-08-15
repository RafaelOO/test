"use strict";
/**
 * Universal Stamps Protocol v1.0
 * Core protocol implementation for UTXO-based permanent storage
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.StampsProtocol = exports.FeatureFlags = exports.OperatingMode = exports.VERSION = exports.USP_PREFIX = void 0;
exports.USP_PREFIX = Buffer.from('USP', 'utf8');
exports.VERSION = Buffer.from([0x01]);
var OperatingMode;
(function (OperatingMode) {
    OperatingMode[OperatingMode["SIMPLE"] = 1] = "SIMPLE";
    OperatingMode[OperatingMode["EFFICIENT"] = 2] = "EFFICIENT";
    OperatingMode[OperatingMode["ADVANCED"] = 3] = "ADVANCED";
})(OperatingMode || (exports.OperatingMode = OperatingMode = {}));
var FeatureFlags;
(function (FeatureFlags) {
    FeatureFlags[FeatureFlags["ENCRYPTION_ENABLED"] = 1] = "ENCRYPTION_ENABLED";
    FeatureFlags[FeatureFlags["TIME_LOCK_ACTIVE"] = 2] = "TIME_LOCK_ACTIVE";
    FeatureFlags[FeatureFlags["MULTISIG_REQUIRED"] = 4] = "MULTISIG_REQUIRED";
    FeatureFlags[FeatureFlags["BATCH_MODE"] = 8] = "BATCH_MODE";
    FeatureFlags[FeatureFlags["PRIVACY_MODE"] = 16] = "PRIVACY_MODE";
})(FeatureFlags || (exports.FeatureFlags = FeatureFlags = {}));
class StampsProtocol {
    /**
     * Comprehensive validation function that returns detailed validation results
     */
    static validateUSPData(data) {
        const errors = [];
        try {
            // Basic null/undefined checks
            if (!data) {
                errors.push('USP data is required');
                return { isValid: false, errors };
            }
            // Validate protocol version
            if (!data.protocol || data.protocol !== 'USP/1.0') {
                errors.push('Invalid or missing protocol version. Must be "USP/1.0"');
            }
            // Validate operating mode
            const validModes = ['SIMPLE', 'EFFICIENT', 'ADVANCED'];
            if (!data.mode || !validModes.includes(data.mode)) {
                errors.push(`Invalid mode. Must be one of: ${validModes.join(', ')}`);
            }
            // Validate timestamp (must be within last 24 hours)
            if (!data.timestamp || typeof data.timestamp !== 'number' || data.timestamp <= 0) {
                errors.push('Invalid timestamp. Must be a positive number');
            }
            else {
                const now = Date.now();
                const twentyFourHoursAgo = now - 86400000;
                if (data.timestamp > now) {
                    errors.push('Timestamp cannot be in the future');
                }
                if (data.timestamp < twentyFourHoursAgo) {
                    errors.push('Timestamp must be within the last 24 hours');
                }
            }
            // Validate artwork object
            if (!data.artwork) {
                errors.push('Artwork data is required');
                return { isValid: false, errors };
            }
            // Validate artwork title (1-100 characters as specified)
            if (!data.artwork.title || typeof data.artwork.title !== 'string') {
                errors.push('Artwork title is required and must be a string');
            }
            else {
                const sanitizedTitle = this.sanitizeString(data.artwork.title);
                if (sanitizedTitle.length < 1 || sanitizedTitle.length > 100) {
                    errors.push('Title must be 1-100 characters after sanitization');
                }
                if (this.containsSQLInjection(sanitizedTitle)) {
                    errors.push('Title contains potential SQL injection patterns');
                }
                if (this.containsXSS(sanitizedTitle)) {
                    errors.push('Title contains potential XSS patterns');
                }
            }
            // Validate artist name (1-100 characters as specified)
            if (!data.artwork.artist || typeof data.artwork.artist !== 'string') {
                errors.push('Artist name is required and must be a string');
            }
            else {
                const sanitizedArtist = this.sanitizeString(data.artwork.artist);
                if (sanitizedArtist.length < 1 || sanitizedArtist.length > 100) {
                    errors.push('Artist must be 1-100 characters after sanitization');
                }
                if (this.containsSQLInjection(sanitizedArtist)) {
                    errors.push('Artist name contains potential SQL injection patterns');
                }
                if (this.containsXSS(sanitizedArtist)) {
                    errors.push('Artist name contains potential XSS patterns');
                }
            }
            // Validate year
            if (!data.artwork.year || typeof data.artwork.year !== 'number') {
                errors.push('Artwork year is required and must be a number');
            }
            else {
                const currentYear = new Date().getFullYear();
                if (data.artwork.year < 1000 || data.artwork.year > currentYear + 1) {
                    errors.push(`Artwork year must be between 1000 and ${currentYear + 1}`);
                }
            }
            // Validate thumbnail (10KB limit as specified)
            if (!data.artwork.thumbnail) {
                errors.push('Artwork thumbnail is required');
            }
            else {
                let thumbnailBuffer;
                try {
                    if (typeof data.artwork.thumbnail === 'string') {
                        // Validate base64 format
                        if (!this.isValidBase64(data.artwork.thumbnail)) {
                            errors.push('Thumbnail must be valid base64 string');
                        }
                        else {
                            thumbnailBuffer = Buffer.from(data.artwork.thumbnail, 'base64');
                        }
                    }
                    else if (Buffer.isBuffer(data.artwork.thumbnail)) {
                        thumbnailBuffer = data.artwork.thumbnail;
                    }
                    else {
                        errors.push('Thumbnail must be a Buffer or base64 string');
                    }
                    if (thumbnailBuffer && thumbnailBuffer.length > 10240) { // 10KB limit as specified
                        errors.push('Thumbnail exceeds 10KB limit');
                    }
                    if (thumbnailBuffer && thumbnailBuffer.length === 0) {
                        errors.push('Thumbnail cannot be empty');
                    }
                }
                catch (error) {
                    errors.push('Invalid thumbnail data format');
                }
            }
            // Validate hash formats (data hash)
            if (!data.artwork.metadata?.hash_original) {
                errors.push('Original data hash is required');
            }
            else {
                if (!/^[a-f0-9]{64}$/i.test(data.artwork.metadata.hash_original)) {
                    errors.push('Invalid data hash format - must be 64 character hexadecimal');
                }
            }
            // Validate metadata
            if (data.artwork.metadata) {
                const metadataErrors = this.validateMetadataFields(data.artwork.metadata);
                errors.push(...metadataErrors);
            }
            // Validate privacy settings if present
            if (data.privacy) {
                const privacyErrors = this.validatePrivacyFields(data.privacy);
                errors.push(...privacyErrors);
            }
        }
        catch (error) {
            errors.push(`Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
        return { isValid: errors.length === 0, errors };
    }
    /**
     * Validate artwork data before processing (throws on error)
     */
    static validateArtworkData(data) {
        if (!data) {
            throw new Error('USP data is required');
        }
        // Validate protocol
        if (!data.protocol || data.protocol !== 'USP/1.0') {
            throw new Error('Invalid protocol version. Must be "USP/1.0"');
        }
        // Validate mode
        const validModes = ['SIMPLE', 'EFFICIENT', 'ADVANCED'];
        if (!data.mode || !validModes.includes(data.mode)) {
            throw new Error(`Invalid mode. Must be one of: ${validModes.join(', ')}`);
        }
        // Validate timestamp
        if (!data.timestamp || typeof data.timestamp !== 'number' || data.timestamp <= 0) {
            throw new Error('Invalid timestamp. Must be a positive number');
        }
        // Validate artwork data
        if (!data.artwork) {
            throw new Error('Artwork data is required');
        }
        // Validate title
        if (!data.artwork.title || typeof data.artwork.title !== 'string') {
            throw new Error('Artwork title is required and must be a string');
        }
        if (data.artwork.title.length > 200) {
            throw new Error('Artwork title must be 200 characters or less');
        }
        if (!/^[\w\s\-.,!?()'":]+$/u.test(data.artwork.title)) {
            throw new Error('Artwork title contains invalid characters');
        }
        // Validate artist
        if (!data.artwork.artist || typeof data.artwork.artist !== 'string') {
            throw new Error('Artist name is required and must be a string');
        }
        if (data.artwork.artist.length > 100) {
            throw new Error('Artist name must be 100 characters or less');
        }
        if (!/^[\w\s\-.,]+$/u.test(data.artwork.artist)) {
            throw new Error('Artist name contains invalid characters');
        }
        // Validate year
        if (!data.artwork.year || typeof data.artwork.year !== 'number') {
            throw new Error('Artwork year is required and must be a number');
        }
        const currentYear = new Date().getFullYear();
        if (data.artwork.year < 1000 || data.artwork.year > currentYear + 1) {
            throw new Error(`Artwork year must be between 1000 and ${currentYear + 1}`);
        }
        // Validate type if provided
        if (data.artwork.type) {
            const validTypes = ['painting', 'photo', 'digital', 'other'];
            if (!validTypes.includes(data.artwork.type)) {
                throw new Error(`Invalid artwork type. Must be one of: ${validTypes.join(', ')}`);
            }
        }
        // Validate thumbnail
        if (!data.artwork.thumbnail) {
            throw new Error('Artwork thumbnail is required');
        }
        let thumbnailBuffer;
        if (typeof data.artwork.thumbnail === 'string') {
            try {
                thumbnailBuffer = Buffer.from(data.artwork.thumbnail, 'base64');
            }
            catch (error) {
                throw new Error('Invalid thumbnail data: must be valid base64 string or Buffer');
            }
        }
        else if (Buffer.isBuffer(data.artwork.thumbnail)) {
            thumbnailBuffer = data.artwork.thumbnail;
        }
        else {
            throw new Error('Thumbnail must be a Buffer or base64 string');
        }
        if (thumbnailBuffer.length > 102400) { // 100KB limit
            throw new Error('Thumbnail size must be 100KB or less');
        }
        if (thumbnailBuffer.length === 0) {
            throw new Error('Thumbnail cannot be empty');
        }
        // Validate metadata
        if (!data.artwork.metadata) {
            throw new Error('Artwork metadata is required');
        }
        this.validateMetadata(data.artwork.metadata);
        // Validate privacy settings if provided
        if (data.privacy) {
            this.validatePrivacySettings(data.privacy);
        }
    }
    /**
     * Validate metadata object
     */
    static validateMetadata(metadata) {
        // Required fields already validated in main function
        // Validate hash_original
        if (!metadata.hash_original || typeof metadata.hash_original !== 'string') {
            throw new Error('Original hash is required and must be a string');
        }
        if (!/^[a-fA-F0-9]{64}$/.test(metadata.hash_original)) {
            throw new Error('Original hash must be a valid 64-character hexadecimal string');
        }
        // Validate optional fields
        if (metadata.description && metadata.description.length > 1000) {
            throw new Error('Description must be 1000 characters or less');
        }
        if (metadata.dimensions && !/^\d+x\d+$/i.test(metadata.dimensions)) {
            throw new Error('Dimensions must be in format "WIDTHxHEIGHT" (e.g., "1920x1080")');
        }
        if (metadata.medium && metadata.medium.length > 100) {
            throw new Error('Medium must be 100 characters or less');
        }
    }
    /**
     * Validate privacy settings
     */
    static validatePrivacySettings(privacy) {
        if (typeof privacy.encrypted !== 'boolean') {
            throw new Error('Privacy encrypted flag must be a boolean');
        }
        if (privacy.access_list) {
            if (!Array.isArray(privacy.access_list)) {
                throw new Error('Access list must be an array');
            }
            if (privacy.access_list.length > 100) {
                throw new Error('Access list cannot have more than 100 entries');
            }
            privacy.access_list.forEach((address, index) => {
                if (typeof address !== 'string' || address.length < 26 || address.length > 62) {
                    throw new Error(`Invalid address at index ${index} in access list`);
                }
            });
        }
        if (privacy.reveal_time !== undefined) {
            if (typeof privacy.reveal_time !== 'number' || privacy.reveal_time <= Date.now()) {
                throw new Error('Reveal time must be a future timestamp');
            }
        }
    }
    /**
     * Enhanced sanitization for string input to prevent injection attacks
     */
    static sanitizeString(input) {
        if (typeof input !== 'string') {
            throw new Error('Input must be a string');
        }
        // Remove null bytes, control characters, and potentially dangerous characters
        let sanitized = input
            .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '') // Control characters
            .replace(/[<>'"&]/g, '') // HTML/XML dangerous characters
            .replace(/[;$`|&]/g, '') // Shell injection characters  
            .replace(/\/\*.*?\*\//g, '') // SQL comments
            .replace(/--.*$/gm, '') // SQL line comments
            .trim();
        // Limit length to prevent buffer overflow attacks
        return sanitized.slice(0, 1000);
    }
    /**
     * Validate base64 string format
     */
    static isValidBase64(str) {
        if (!str || typeof str !== 'string') {
            return false;
        }
        // Check if string is valid base64
        const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/;
        if (!base64Regex.test(str)) {
            return false;
        }
        // Check if length is valid (must be multiple of 4)
        return str.length % 4 === 0;
    }
    /**
     * Check for potential SQL injection patterns
     */
    static containsSQLInjection(input) {
        const sqlPatterns = [
            /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE)\b)/i,
            /(\bUNION\b.*\bSELECT\b)/i,
            /(\b(OR|AND)\b.*['"].*['"])/i,
            /(['"];?.*(\bDROP\b|\bDELETE\b|\bUPDATE\b))/i,
            /(\/\*.*?\*\/)/,
            /(--|#|\/\*)/,
            /(\bxp_cmdshell\b)/i,
            /(\bsp_executesql\b)/i
        ];
        return sqlPatterns.some(pattern => pattern.test(input));
    }
    /**
     * Check for potential XSS patterns
     */
    static containsXSS(input) {
        const xssPatterns = [
            /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
            /<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi,
            /<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi,
            /<embed\b[^<]*>/gi,
            /<link\b[^<]*>/gi,
            /<meta\b[^<]*>/gi,
            /javascript:/gi,
            /vbscript:/gi,
            /data:text\/html/gi,
            /on\w+\s*=/gi, // Event handlers like onclick, onload, etc.
            /<[^>]*\s+on\w+\s*=/gi,
            /expression\s*\(/gi, // CSS expressions
            /url\s*\(\s*javascript:/gi
        ];
        return xssPatterns.some(pattern => pattern.test(input));
    }
    /**
     * Validate metadata fields with security checks
     */
    static validateMetadataFields(metadata) {
        const errors = [];
        // Validate description if provided
        if (metadata.description !== undefined) {
            if (typeof metadata.description !== 'string') {
                errors.push('Description must be a string');
            }
            else {
                const sanitizedDesc = this.sanitizeString(metadata.description);
                if (sanitizedDesc.length > 1000) {
                    errors.push('Description must be 1000 characters or less');
                }
                if (this.containsSQLInjection(sanitizedDesc)) {
                    errors.push('Description contains potential SQL injection patterns');
                }
                if (this.containsXSS(sanitizedDesc)) {
                    errors.push('Description contains potential XSS patterns');
                }
            }
        }
        // Validate dimensions format
        if (metadata.dimensions !== undefined) {
            if (typeof metadata.dimensions !== 'string') {
                errors.push('Dimensions must be a string');
            }
            else {
                const sanitizedDim = this.sanitizeString(metadata.dimensions);
                if (!/^\d+x\d+$/i.test(sanitizedDim)) {
                    errors.push('Dimensions must be in format "WIDTHxHEIGHT" (e.g., "1920x1080")');
                }
                if (sanitizedDim.length > 20) {
                    errors.push('Dimensions string too long');
                }
            }
        }
        // Validate medium if provided
        if (metadata.medium !== undefined) {
            if (typeof metadata.medium !== 'string') {
                errors.push('Medium must be a string');
            }
            else {
                const sanitizedMedium = this.sanitizeString(metadata.medium);
                if (sanitizedMedium.length > 100) {
                    errors.push('Medium must be 100 characters or less');
                }
                if (this.containsSQLInjection(sanitizedMedium)) {
                    errors.push('Medium contains potential SQL injection patterns');
                }
                if (this.containsXSS(sanitizedMedium)) {
                    errors.push('Medium contains potential XSS patterns');
                }
            }
        }
        return errors;
    }
    /**
     * Validate privacy settings fields with security checks
     */
    static validatePrivacyFields(privacy) {
        const errors = [];
        if (typeof privacy.encrypted !== 'boolean') {
            errors.push('Privacy encrypted flag must be a boolean');
        }
        if (privacy.access_list) {
            if (!Array.isArray(privacy.access_list)) {
                errors.push('Access list must be an array');
            }
            else {
                if (privacy.access_list.length > 100) {
                    errors.push('Access list cannot have more than 100 entries');
                }
                privacy.access_list.forEach((address, index) => {
                    if (typeof address !== 'string') {
                        errors.push(`Access list entry at index ${index} must be a string`);
                    }
                    else {
                        const sanitizedAddress = this.sanitizeString(address);
                        if (!this.validateBitcoinAddress(sanitizedAddress)) {
                            errors.push(`Invalid Bitcoin address at index ${index} in access list`);
                        }
                    }
                });
            }
        }
        if (privacy.reveal_time !== undefined) {
            if (typeof privacy.reveal_time !== 'number') {
                errors.push('Reveal time must be a number');
            }
            else {
                if (privacy.reveal_time <= Date.now()) {
                    errors.push('Reveal time must be a future timestamp');
                }
                // Prevent extremely far future dates (more than 10 years)
                const tenYearsFromNow = Date.now() + (10 * 365 * 24 * 60 * 60 * 1000);
                if (privacy.reveal_time > tenYearsFromNow) {
                    errors.push('Reveal time cannot be more than 10 years in the future');
                }
            }
        }
        return errors;
    }
    /**
     * Validate Bitcoin address format (basic validation)
     */
    static validateBitcoinAddress(address, network = 'testnet') {
        if (!address || typeof address !== 'string') {
            return false;
        }
        const mainnetPrefixes = ['1', '3', 'bc1'];
        const testnetPrefixes = ['m', 'n', '2', 'tb1'];
        const prefixes = network === 'mainnet' ? mainnetPrefixes : testnetPrefixes;
        return prefixes.some(prefix => address.startsWith(prefix)) &&
            address.length >= 26 &&
            address.length <= 62;
    }
    /**
     * Create USP header for transaction
     */
    static createHeader(mode, flags = 0) {
        return {
            prefix: exports.USP_PREFIX,
            version: exports.VERSION,
            mode,
            flags
        };
    }
    /**
     * Serialize USP header to bytes
     */
    static serializeHeader(header) {
        const flagsBuffer = Buffer.allocUnsafe(2);
        flagsBuffer.writeUInt16LE(header.flags, 0);
        return Buffer.concat([
            header.prefix,
            header.version,
            Buffer.from([header.mode]),
            flagsBuffer
        ]);
    }
    /**
     * Parse USP header from bytes
     */
    static parseHeader(data) {
        if (data.length < 7)
            return null;
        const prefix = data.slice(0, 3);
        if (!prefix.equals(exports.USP_PREFIX))
            return null;
        const version = data.slice(3, 4);
        const mode = data[4];
        const flags = data.readUInt16LE(5);
        return {
            prefix,
            version,
            mode,
            flags
        };
    }
    /**
     * Encode artwork data for UTXO storage
     */
    static encodeArtworkData(data) {
        // Validate data first
        this.validateArtworkData(data);
        // Sanitize string fields
        const sanitizedData = {
            protocol: data.protocol,
            mode: data.mode,
            timestamp: data.timestamp,
            artwork: {
                ...data.artwork,
                title: this.sanitizeString(data.artwork.title),
                artist: this.sanitizeString(data.artwork.artist),
                thumbnail: typeof data.artwork.thumbnail === 'string'
                    ? data.artwork.thumbnail
                    : data.artwork.thumbnail.toString('base64'),
                metadata: {
                    ...data.artwork.metadata,
                    title: this.sanitizeString(data.artwork.metadata.title),
                    artist: this.sanitizeString(data.artwork.metadata.artist),
                    description: data.artwork.metadata.description
                        ? this.sanitizeString(data.artwork.metadata.description)
                        : undefined,
                    medium: data.artwork.metadata.medium
                        ? this.sanitizeString(data.artwork.metadata.medium)
                        : undefined
                }
            },
            privacy: data.privacy
        };
        const json = JSON.stringify(sanitizedData);
        const dataBuffer = Buffer.from(json, 'utf8');
        // Split into chunks for UTXO outputs (max 520 bytes per output)
        const chunks = [];
        const chunkSize = 520;
        for (let i = 0; i < dataBuffer.length; i += chunkSize) {
            chunks.push(dataBuffer.slice(i, Math.min(i + chunkSize, dataBuffer.length)));
        }
        return chunks;
    }
    /**
     * Decode artwork data from UTXO chunks
     */
    static decodeArtworkData(chunks) {
        const combined = Buffer.concat(chunks);
        const json = combined.toString('utf8');
        const data = JSON.parse(json);
        // Convert thumbnail back to Buffer if needed
        if (data.artwork.thumbnail && typeof data.artwork.thumbnail === 'string') {
            data.artwork.thumbnail = Buffer.from(data.artwork.thumbnail, 'base64');
        }
        return data;
    }
    /**
     * Calculate checksum for data integrity
     */
    static calculateChecksum(data) {
        const crypto = require('crypto');
        return crypto.createHash('sha256').update(data).digest();
    }
    /**
     * Verify data integrity with checksum
     */
    static verifyChecksum(data, checksum) {
        const calculated = this.calculateChecksum(data);
        return calculated.equals(checksum);
    }
    /**
     * Compress thumbnail image
     */
    static async compressThumbnail(imageBuffer, maxSize = 10240) {
        // This is a placeholder - in production, use sharp or similar library
        // For now, just ensure it fits
        if (imageBuffer.length <= maxSize) {
            return imageBuffer;
        }
        // Simple truncation for demo - replace with proper image compression
        console.warn('Image too large, truncating (implement proper compression)');
        return imageBuffer.slice(0, maxSize);
    }
    /**
     * Generate eternal identifier from transaction ID
     */
    static generateEternalIdentifier(txid, blockHeight) {
        if (blockHeight !== undefined) {
            return `${blockHeight}:${txid}`;
        }
        return txid;
    }
    /**
     * Parse eternal identifier
     */
    static parseEternalIdentifier(identifier) {
        const parts = identifier.split(':');
        if (parts.length === 2) {
            return {
                blockHeight: parseInt(parts[0], 10),
                txid: parts[1]
            };
        }
        return { txid: identifier };
    }
}
exports.StampsProtocol = StampsProtocol;
//# sourceMappingURL=stamps.js.map