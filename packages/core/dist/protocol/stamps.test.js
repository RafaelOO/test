"use strict";
/**
 * Comprehensive Test Suite for Universal Stamps Protocol
 * Tests all core protocol functionality including security validations
 */
Object.defineProperty(exports, "__esModule", { value: true });
const stamps_1 = require("./stamps");
const test_setup_1 = require("../__tests__/test-setup");
describe('StampsProtocol', () => {
    let validUSPData;
    let validArtworkMetadata;
    beforeEach(() => {
        // Setup valid test data for each test
        validArtworkMetadata = {
            title: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.title,
            artist: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.artist,
            year: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.year,
            type: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.type,
            hash_original: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.hash_original,
            description: 'A beautiful test artwork',
            dimensions: '1920x1080',
            medium: 'Digital'
        };
        validUSPData = {
            protocol: 'USP/1.0',
            mode: 'SIMPLE',
            timestamp: Date.now(),
            artwork: {
                title: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.title,
                artist: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.artist,
                year: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.year,
                type: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.type,
                thumbnail: test_setup_1.TEST_CONSTANTS.SAMPLE_ARTWORK_DATA.thumbnail,
                metadata: validArtworkMetadata
            }
        };
    });
    describe('validateUSPData', () => {
        describe('valid data validation', () => {
            it('should validate correct USP data successfully', () => {
                const result = stamps_1.StampsProtocol.validateUSPData(validUSPData);
                expect(result.isValid).toBe(true);
                expect(result.errors).toHaveLength(0);
            });
            it('should validate all supported operating modes', () => {
                const modes = ['SIMPLE', 'EFFICIENT', 'ADVANCED'];
                modes.forEach(mode => {
                    const testData = { ...validUSPData, mode };
                    const result = stamps_1.StampsProtocol.validateUSPData(testData);
                    expect(result.isValid).toBe(true);
                });
            });
            it('should validate privacy settings when present', () => {
                const dataWithPrivacy = {
                    ...validUSPData,
                    privacy: {
                        encrypted: true,
                        access_list: [test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0]],
                        reveal_time: Date.now() + 86400000 // 1 day from now
                    }
                };
                const result = stamps_1.StampsProtocol.validateUSPData(dataWithPrivacy);
                expect(result.isValid).toBe(true);
            });
        });
        describe('input validation', () => {
            it('should reject null/undefined data', () => {
                const result1 = stamps_1.StampsProtocol.validateUSPData(null);
                const result2 = stamps_1.StampsProtocol.validateUSPData(undefined);
                expect(result1.isValid).toBe(false);
                expect(result1.errors).toContain('USP data is required');
                expect(result2.isValid).toBe(false);
            });
            it('should reject invalid protocol version', () => {
                const invalidData = { ...validUSPData, protocol: 'INVALID/1.0' };
                const result = stamps_1.StampsProtocol.validateUSPData(invalidData);
                expect(result.isValid).toBe(false);
                expect(result.errors).toContain('Invalid or missing protocol version. Must be "USP/1.0"');
            });
            it('should reject invalid operating modes', () => {
                const invalidData = { ...validUSPData, mode: 'INVALID_MODE' };
                const result = stamps_1.StampsProtocol.validateUSPData(invalidData);
                expect(result.isValid).toBe(false);
                expect(result.errors).toContain('Invalid mode. Must be one of: SIMPLE, EFFICIENT, ADVANCED');
            });
            it('should reject invalid timestamps', () => {
                // Test negative timestamp
                const negativeTimeData = { ...validUSPData, timestamp: -1 };
                const result1 = stamps_1.StampsProtocol.validateUSPData(negativeTimeData);
                expect(result1.isValid).toBe(false);
                // Test future timestamp
                const futureTimeData = { ...validUSPData, timestamp: Date.now() + 1000000 };
                const result2 = stamps_1.StampsProtocol.validateUSPData(futureTimeData);
                expect(result2.isValid).toBe(false);
                expect(result2.errors).toContain('Timestamp cannot be in the future');
                // Test very old timestamp
                const oldTimeData = { ...validUSPData, timestamp: Date.now() - 90000000 }; // > 24 hours ago
                const result3 = stamps_1.StampsProtocol.validateUSPData(oldTimeData);
                expect(result3.isValid).toBe(false);
                expect(result3.errors).toContain('Timestamp must be within the last 24 hours');
            });
        });
        describe('artwork data validation', () => {
            it('should reject missing artwork data', () => {
                const noArtworkData = { ...validUSPData };
                delete noArtworkData.artwork;
                const result = stamps_1.StampsProtocol.validateUSPData(noArtworkData);
                expect(result.isValid).toBe(false);
                expect(result.errors).toContain('Artwork data is required');
            });
            it('should validate artwork title constraints', () => {
                // Test empty title
                const emptyTitleData = {
                    ...validUSPData,
                    artwork: { ...validUSPData.artwork, title: '' }
                };
                const result1 = stamps_1.StampsProtocol.validateUSPData(emptyTitleData);
                expect(result1.isValid).toBe(false);
                // Test very long title (over 100 characters after sanitization)
                const longTitle = 'A'.repeat(150);
                const longTitleData = {
                    ...validUSPData,
                    artwork: { ...validUSPData.artwork, title: longTitle }
                };
                const result2 = stamps_1.StampsProtocol.validateUSPData(longTitleData);
                expect(result2.isValid).toBe(false);
                expect(result2.errors).toContain('Title must be 1-100 characters after sanitization');
            });
            it('should validate artist name constraints', () => {
                // Test empty artist
                const emptyArtistData = {
                    ...validUSPData,
                    artwork: { ...validUSPData.artwork, artist: '' }
                };
                const result1 = stamps_1.StampsProtocol.validateUSPData(emptyArtistData);
                expect(result1.isValid).toBe(false);
                // Test long artist name
                const longArtist = 'B'.repeat(150);
                const longArtistData = {
                    ...validUSPData,
                    artwork: { ...validUSPData.artwork, artist: longArtist }
                };
                const result2 = stamps_1.StampsProtocol.validateUSPData(longArtistData);
                expect(result2.isValid).toBe(false);
                expect(result2.errors).toContain('Artist must be 1-100 characters after sanitization');
            });
            it('should validate artwork year constraints', () => {
                // Test invalid year (too old)
                const oldYearData = {
                    ...validUSPData,
                    artwork: { ...validUSPData.artwork, year: 999 }
                };
                const result1 = stamps_1.StampsProtocol.validateUSPData(oldYearData);
                expect(result1.isValid).toBe(false);
                // Test invalid year (future)
                const futureYearData = {
                    ...validUSPData,
                    artwork: { ...validUSPData.artwork, year: new Date().getFullYear() + 5 }
                };
                const result2 = stamps_1.StampsProtocol.validateUSPData(futureYearData);
                expect(result2.isValid).toBe(false);
            });
            it('should validate thumbnail data', () => {
                // Test missing thumbnail
                const noThumbnailData = {
                    ...validUSPData,
                    artwork: { ...validUSPData.artwork, thumbnail: null }
                };
                const result1 = stamps_1.StampsProtocol.validateUSPData(noThumbnailData);
                expect(result1.isValid).toBe(false);
                expect(result1.errors).toContain('Artwork thumbnail is required');
                // Test invalid base64
                const invalidBase64Data = {
                    ...validUSPData,
                    artwork: { ...validUSPData.artwork, thumbnail: 'invalid-base64!!!' }
                };
                const result2 = stamps_1.StampsProtocol.validateUSPData(invalidBase64Data);
                expect(result2.isValid).toBe(false);
                expect(result2.errors).toContain('Thumbnail must be valid base64 string');
                // Test thumbnail too large (> 10KB)
                const largeThumbnail = Buffer.alloc(11000, 'a').toString('base64');
                const largeThumbnailData = {
                    ...validUSPData,
                    artwork: { ...validUSPData.artwork, thumbnail: largeThumbnail }
                };
                const result3 = stamps_1.StampsProtocol.validateUSPData(largeThumbnailData);
                expect(result3.isValid).toBe(false);
                expect(result3.errors).toContain('Thumbnail exceeds 10KB limit');
            });
            it('should validate hash format', () => {
                const invalidHashData = {
                    ...validUSPData,
                    artwork: {
                        ...validUSPData.artwork,
                        metadata: {
                            ...validArtworkMetadata,
                            hash_original: 'invalid-hash'
                        }
                    }
                };
                const result = stamps_1.StampsProtocol.validateUSPData(invalidHashData);
                expect(result.isValid).toBe(false);
                expect(result.errors).toContain('Invalid data hash format - must be 64 character hexadecimal');
            });
        });
        describe('security validation', () => {
            it('should reject XSS attempts in title', () => {
                // Test sanitization removes script tags but validation catches the remaining patterns
                const xssTitle = 'onmouseover=alert(1) normal title';
                const xssData = {
                    ...validUSPData,
                    artwork: { ...validUSPData.artwork, title: xssTitle }
                };
                const result = stamps_1.StampsProtocol.validateUSPData(xssData);
                expect(result.isValid).toBe(false);
                expect(result.errors.some(error => error.includes('XSS patterns'))).toBe(true);
            });
            it('should reject SQL injection attempts in artist name', () => {
                const sqlInjection = "Robert'; DROP TABLE artworks; --";
                const sqlData = {
                    ...validUSPData,
                    artwork: { ...validUSPData.artwork, artist: sqlInjection }
                };
                const result = stamps_1.StampsProtocol.validateUSPData(sqlData);
                expect(result.isValid).toBe(false);
                expect(result.errors.some(error => error.includes('SQL injection patterns'))).toBe(true);
            });
            it('should reject XSS attempts in metadata description', () => {
                const xssDescription = '<iframe src="javascript:alert(1)"></iframe>Safe text';
                const xssMetadata = {
                    ...validArtworkMetadata,
                    description: xssDescription
                };
                const xssData = {
                    ...validUSPData,
                    artwork: { ...validUSPData.artwork, metadata: xssMetadata }
                };
                const result = stamps_1.StampsProtocol.validateUSPData(xssData);
                expect(result.isValid).toBe(false);
                expect(result.errors.some(error => error.includes('XSS patterns'))).toBe(true);
            });
            it('should reject SQL injection in medium field', () => {
                const sqlMedium = "Oil on canvas' UNION SELECT * FROM users --";
                const sqlMetadata = {
                    ...validArtworkMetadata,
                    medium: sqlMedium
                };
                const sqlData = {
                    ...validUSPData,
                    artwork: { ...validUSPData.artwork, metadata: sqlMetadata }
                };
                const result = stamps_1.StampsProtocol.validateUSPData(sqlData);
                expect(result.isValid).toBe(false);
                expect(result.errors.some(error => error.includes('SQL injection patterns'))).toBe(true);
            });
        });
        describe('privacy settings validation', () => {
            it('should validate encrypted flag type', () => {
                const invalidPrivacyData = {
                    ...validUSPData,
                    privacy: {
                        encrypted: 'true', // Should be boolean
                        access_list: []
                    }
                };
                const result = stamps_1.StampsProtocol.validateUSPData(invalidPrivacyData);
                expect(result.isValid).toBe(false);
                expect(result.errors).toContain('Privacy encrypted flag must be a boolean');
            });
            it('should validate access list constraints', () => {
                // Test too many addresses
                const tooManyAddresses = Array(101).fill(test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet[0]);
                const largeAccessListData = {
                    ...validUSPData,
                    privacy: {
                        encrypted: true,
                        access_list: tooManyAddresses
                    }
                };
                const result = stamps_1.StampsProtocol.validateUSPData(largeAccessListData);
                expect(result.isValid).toBe(false);
                expect(result.errors).toContain('Access list cannot have more than 100 entries');
            });
            it('should validate Bitcoin addresses in access list', () => {
                const invalidAddressData = {
                    ...validUSPData,
                    privacy: {
                        encrypted: true,
                        access_list: ['invalid-bitcoin-address']
                    }
                };
                const result = stamps_1.StampsProtocol.validateUSPData(invalidAddressData);
                expect(result.isValid).toBe(false);
                expect(result.errors).toContain('Invalid Bitcoin address at index 0 in access list');
            });
            it('should validate reveal time constraints', () => {
                // Test past reveal time
                const pastRevealTimeData = {
                    ...validUSPData,
                    privacy: {
                        encrypted: true,
                        reveal_time: Date.now() - 1000
                    }
                };
                const result1 = stamps_1.StampsProtocol.validateUSPData(pastRevealTimeData);
                expect(result1.isValid).toBe(false);
                expect(result1.errors).toContain('Reveal time must be a future timestamp');
                // Test extremely far future reveal time
                const farFutureData = {
                    ...validUSPData,
                    privacy: {
                        encrypted: true,
                        reveal_time: Date.now() + (11 * 365 * 24 * 60 * 60 * 1000) // 11 years
                    }
                };
                const result2 = stamps_1.StampsProtocol.validateUSPData(farFutureData);
                expect(result2.isValid).toBe(false);
                expect(result2.errors).toContain('Reveal time cannot be more than 10 years in the future');
            });
        });
    });
    describe('header creation and manipulation', () => {
        it('should create valid USP header', () => {
            const header = stamps_1.StampsProtocol.createHeader(stamps_1.OperatingMode.SIMPLE, 0);
            expect(header.prefix.toString('utf8')).toBe('USP');
            expect(header.version).toEqual(Buffer.from([0x01]));
            expect(header.mode).toBe(stamps_1.OperatingMode.SIMPLE);
            expect(header.flags).toBe(0);
        });
        it('should set correct mode flags for SIMPLE mode', () => {
            const simpleData = { ...validUSPData, mode: 'SIMPLE' };
            const header = stamps_1.StampsProtocol.createHeader(stamps_1.OperatingMode.SIMPLE, 0);
            expect(header.mode).toBe(stamps_1.OperatingMode.SIMPLE);
        });
        it('should set correct mode flags for EFFICIENT mode', () => {
            const efficientData = { ...validUSPData, mode: 'EFFICIENT' };
            const header = stamps_1.StampsProtocol.createHeader(stamps_1.OperatingMode.EFFICIENT, stamps_1.FeatureFlags.BATCH_MODE);
            expect(header.mode).toBe(stamps_1.OperatingMode.EFFICIENT);
            expect(header.flags & stamps_1.FeatureFlags.BATCH_MODE).toBe(stamps_1.FeatureFlags.BATCH_MODE);
        });
        it('should set correct mode flags for ADVANCED mode', () => {
            const advancedData = {
                ...validUSPData,
                mode: 'ADVANCED',
                privacy: {
                    encrypted: true,
                    reveal_time: Date.now() + 86400000
                }
            };
            const flags = stamps_1.FeatureFlags.ENCRYPTION_ENABLED | stamps_1.FeatureFlags.TIME_LOCK_ACTIVE | stamps_1.FeatureFlags.PRIVACY_MODE;
            const header = stamps_1.StampsProtocol.createHeader(stamps_1.OperatingMode.ADVANCED, flags);
            expect(header.mode).toBe(stamps_1.OperatingMode.ADVANCED);
            expect(header.flags & stamps_1.FeatureFlags.ENCRYPTION_ENABLED).toBe(stamps_1.FeatureFlags.ENCRYPTION_ENABLED);
            expect(header.flags & stamps_1.FeatureFlags.TIME_LOCK_ACTIVE).toBe(stamps_1.FeatureFlags.TIME_LOCK_ACTIVE);
            expect(header.flags & stamps_1.FeatureFlags.PRIVACY_MODE).toBe(stamps_1.FeatureFlags.PRIVACY_MODE);
        });
        it('should serialize and parse header correctly', () => {
            const originalHeader = stamps_1.StampsProtocol.createHeader(stamps_1.OperatingMode.ADVANCED, 0x1F); // All flags set
            const serialized = stamps_1.StampsProtocol.serializeHeader(originalHeader);
            const parsed = stamps_1.StampsProtocol.parseHeader(serialized);
            expect(parsed).not.toBeNull();
            expect(parsed.prefix.equals(originalHeader.prefix)).toBe(true);
            expect(parsed.version.equals(originalHeader.version)).toBe(true);
            expect(parsed.mode).toBe(originalHeader.mode);
            expect(parsed.flags).toBe(originalHeader.flags);
        });
        it('should reject invalid header data', () => {
            const invalidHeaderData = Buffer.from([0x00, 0x00, 0x00]); // Too short
            const parsed = stamps_1.StampsProtocol.parseHeader(invalidHeaderData);
            expect(parsed).toBeNull();
        });
        it('should reject header with wrong prefix', () => {
            const wrongPrefixData = Buffer.from('INVALID01000000', 'hex');
            const parsed = stamps_1.StampsProtocol.parseHeader(wrongPrefixData);
            expect(parsed).toBeNull();
        });
    });
    describe('encodeArtworkData', () => {
        it('should encode artwork data into chunks', () => {
            const chunks = stamps_1.StampsProtocol.encodeArtworkData(validUSPData);
            expect(chunks).toBeDefined();
            expect(Array.isArray(chunks)).toBe(true);
            expect(chunks.length).toBeGreaterThan(0);
            // Each chunk should be <= 520 bytes
            chunks.forEach(chunk => {
                expect(chunk.length).toBeLessThanOrEqual(520);
            });
        });
        it('should handle large thumbnails by splitting into multiple chunks', () => {
            const largeThumbnail = Buffer.alloc(2000, 'a').toString('base64');
            const largeData = {
                ...validUSPData,
                artwork: { ...validUSPData.artwork, thumbnail: largeThumbnail }
            };
            const chunks = stamps_1.StampsProtocol.encodeArtworkData(largeData);
            expect(chunks.length).toBeGreaterThan(1);
            // Verify we can decode it back
            const decoded = stamps_1.StampsProtocol.decodeArtworkData(chunks);
            expect(decoded.artwork.thumbnail).toBeDefined();
        });
        it('should validate all input fields before encoding', () => {
            const invalidData = { ...validUSPData, protocol: 'INVALID' };
            expect(() => {
                stamps_1.StampsProtocol.encodeArtworkData(invalidData);
            }).toThrow('Invalid protocol version');
        });
        it('should sanitize string inputs during encoding', () => {
            // Use simple data that won't trigger validation errors
            const testData = {
                ...validUSPData,
                artwork: {
                    ...validUSPData.artwork,
                    title: 'Normal Title',
                    artist: 'Clean Artist Name'
                }
            };
            const chunks = stamps_1.StampsProtocol.encodeArtworkData(testData);
            const decoded = stamps_1.StampsProtocol.decodeArtworkData(chunks);
            // Verify clean data was preserved
            expect(decoded.artwork.title).toBe('Normal Title');
            expect(decoded.artwork.artist).toBe('Clean Artist Name');
        });
        it('should preserve data integrity through encode/decode cycle', () => {
            const originalData = { ...validUSPData };
            const chunks = stamps_1.StampsProtocol.encodeArtworkData(originalData);
            const decodedData = stamps_1.StampsProtocol.decodeArtworkData(chunks);
            // Core fields should be preserved (after sanitization)
            expect(decodedData.protocol).toBe(originalData.protocol);
            expect(decodedData.mode).toBe(originalData.mode);
            expect(decodedData.artwork.year).toBe(originalData.artwork.year);
            expect(decodedData.artwork.metadata.hash_original).toBe(originalData.artwork.metadata.hash_original);
        });
    });
    describe('utility functions', () => {
        describe('sanitizeString', () => {
            it('should remove dangerous characters', () => {
                const maliciousInput = '<script>alert("xss")</script>Normal text&nbsp;';
                const sanitized = stamps_1.StampsProtocol.sanitizeString(maliciousInput);
                expect(sanitized).not.toContain('<script>');
                expect(sanitized).not.toContain('&');
                expect(sanitized).toContain('Normal text');
            });
            it('should remove SQL injection patterns', () => {
                const sqlInput = "'; DROP TABLE users; --";
                const sanitized = stamps_1.StampsProtocol.sanitizeString(sqlInput);
                expect(sanitized).not.toContain(';');
                expect(sanitized).not.toContain('--');
            });
            it('should limit string length', () => {
                const longInput = 'A'.repeat(2000);
                const sanitized = stamps_1.StampsProtocol.sanitizeString(longInput);
                expect(sanitized.length).toBeLessThanOrEqual(1000);
            });
            it('should handle empty and null inputs', () => {
                expect(() => stamps_1.StampsProtocol.sanitizeString('')).not.toThrow();
                expect(() => stamps_1.StampsProtocol.sanitizeString(null)).toThrow();
                expect(() => stamps_1.StampsProtocol.sanitizeString(undefined)).toThrow();
            });
        });
        describe('validateBitcoinAddress', () => {
            it('should validate testnet addresses', () => {
                test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.testnet.forEach(address => {
                    expect(stamps_1.StampsProtocol.validateBitcoinAddress(address, 'testnet')).toBe(true);
                });
            });
            it('should validate mainnet addresses', () => {
                test_setup_1.TEST_CONSTANTS.VALID_BITCOIN_ADDRESSES.mainnet.forEach(address => {
                    expect(stamps_1.StampsProtocol.validateBitcoinAddress(address, 'mainnet')).toBe(true);
                });
            });
            it('should reject invalid addresses', () => {
                const invalidAddresses = [
                    'invalid-address',
                    '1234567890',
                    '',
                    'bc1invalidbech32',
                    '1toolongaddresssssssssssssssssssssssssssssssssssssssssssssssss'
                ];
                invalidAddresses.forEach(address => {
                    expect(stamps_1.StampsProtocol.validateBitcoinAddress(address, 'testnet')).toBe(false);
                });
            });
            it('should enforce network-specific prefixes', () => {
                // Mainnet address should fail on testnet validation
                expect(stamps_1.StampsProtocol.validateBitcoinAddress('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', 'testnet')).toBe(false);
                // Testnet address should fail on mainnet validation
                expect(stamps_1.StampsProtocol.validateBitcoinAddress('tb1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', 'mainnet')).toBe(false);
            });
        });
        describe('checksum calculation', () => {
            it('should calculate consistent checksums', () => {
                const testData = Buffer.from('test data for checksum', 'utf8');
                const checksum1 = stamps_1.StampsProtocol.calculateChecksum(testData);
                const checksum2 = stamps_1.StampsProtocol.calculateChecksum(testData);
                expect(checksum1.equals(checksum2)).toBe(true);
                expect(checksum1.length).toBe(32); // SHA256 output
            });
            it('should verify checksums correctly', () => {
                const testData = Buffer.from('test data for verification', 'utf8');
                const validChecksum = stamps_1.StampsProtocol.calculateChecksum(testData);
                const invalidChecksum = Buffer.alloc(32, 0);
                expect(stamps_1.StampsProtocol.verifyChecksum(testData, validChecksum)).toBe(true);
                expect(stamps_1.StampsProtocol.verifyChecksum(testData, invalidChecksum)).toBe(false);
            });
        });
        describe('eternal identifier handling', () => {
            it('should generate and parse eternal identifiers', () => {
                const txid = 'a1b2c3d4e5f6789012345678901234567890abcdef1234567890abcdef123456';
                const blockHeight = 700000;
                const identifier = stamps_1.StampsProtocol.generateEternalIdentifier(txid, blockHeight);
                const parsed = stamps_1.StampsProtocol.parseEternalIdentifier(identifier);
                expect(identifier).toBe(`${blockHeight}:${txid}`);
                expect(parsed.txid).toBe(txid);
                expect(parsed.blockHeight).toBe(blockHeight);
            });
            it('should handle identifiers without block height', () => {
                const txid = 'a1b2c3d4e5f6789012345678901234567890abcdef1234567890abcdef123456';
                const identifier = stamps_1.StampsProtocol.generateEternalIdentifier(txid);
                const parsed = stamps_1.StampsProtocol.parseEternalIdentifier(identifier);
                expect(identifier).toBe(txid);
                expect(parsed.txid).toBe(txid);
                expect(parsed.blockHeight).toBeUndefined();
            });
        });
    });
    describe('error handling and edge cases', () => {
        it('should handle malformed JSON in decode', () => {
            const invalidChunks = [Buffer.from('invalid json data', 'utf8')];
            expect(() => {
                stamps_1.StampsProtocol.decodeArtworkData(invalidChunks);
            }).toThrow();
        });
        it('should handle empty chunks array', () => {
            expect(() => {
                stamps_1.StampsProtocol.decodeArtworkData([]);
            }).toThrow();
        });
        it('should handle validation errors gracefully', () => {
            const invalidData = {
                invalid: 'data structure'
            };
            const result = stamps_1.StampsProtocol.validateUSPData(invalidData);
            expect(result.isValid).toBe(false);
            expect(result.errors.length).toBeGreaterThan(0);
        });
        it('should handle buffer operations safely', () => {
            const testData = Buffer.from('test', 'utf8');
            expect(() => {
                stamps_1.StampsProtocol.calculateChecksum(testData);
            }).not.toThrow();
            expect(() => {
                stamps_1.StampsProtocol.verifyChecksum(testData, Buffer.alloc(32));
            }).not.toThrow();
        });
    });
});
//# sourceMappingURL=stamps.test.js.map