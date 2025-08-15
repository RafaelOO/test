"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const jest_setup_1 = require("./jest.setup");
// Test the business logic of UserSession entities without TypeORM decorators
describe('UserSession Entity Business Logic', () => {
    let userSession;
    beforeEach(() => {
        userSession = new jest_setup_1.MockUserSession();
    });
    describe('Session Validation', () => {
        it('should correctly identify expired sessions', () => {
            userSession.expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now
            expect(userSession.isExpired()).toBe(false);
            expect(userSession.isValid()).toBe(true);
            userSession.expiresAt = new Date(Date.now() - 60 * 60 * 1000); // 1 hour ago
            expect(userSession.isExpired()).toBe(true);
            expect(userSession.isValid()).toBe(false);
        });
        it('should validate required fields', () => {
            expect(() => userSession.validate()).not.toThrow();
            userSession.userId = undefined;
            expect(() => userSession.validate()).toThrow('User ID is required');
            userSession.userId = 'test-user-id';
            userSession.expiresAt = undefined;
            expect(() => userSession.validate()).toThrow('Expiry date is required');
            userSession.expiresAt = new Date(Date.now() - 60 * 1000); // 1 minute ago
            expect(() => userSession.validate()).toThrow('Expiry date must be in the future');
        });
    });
    describe('Browser Detection', () => {
        it('should detect Chrome browser', () => {
            userSession.userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36';
            expect(userSession.getBrowserName()).toBe('Chrome');
        });
        it('should detect Firefox browser', () => {
            userSession.userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:89.0) Gecko/20100101 Firefox/89.0';
            expect(userSession.getBrowserName()).toBe('Firefox');
        });
        it('should detect Safari browser', () => {
            userSession.userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.1 Safari/605.1.15';
            expect(userSession.getBrowserName()).toBe('Safari');
        });
        it('should return Unknown for unrecognized browsers', () => {
            userSession.userAgent = 'SomeCustomBrowser/1.0';
            expect(userSession.getBrowserName()).toBe('Unknown');
            userSession.userAgent = undefined;
            expect(userSession.getBrowserName()).toBe('Unknown');
        });
    });
    describe('Operating System Detection', () => {
        it('should detect Windows', () => {
            userSession.userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';
            expect(userSession.getOperatingSystem()).toBe('Windows');
        });
        it('should detect macOS', () => {
            userSession.userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36';
            expect(userSession.getOperatingSystem()).toBe('macOS');
        });
        it('should detect Linux', () => {
            userSession.userAgent = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36';
            expect(userSession.getOperatingSystem()).toBe('Linux');
        });
        it('should detect mobile platforms', () => {
            userSession.userAgent = 'Mozilla/5.0 (Linux; Android 10; SM-G975F) AppleWebKit/537.36';
            expect(userSession.getOperatingSystem()).toBe('Android');
            userSession.userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_6 like Mac OS X) AppleWebKit/605.1.15';
            expect(userSession.getOperatingSystem()).toBe('iOS');
        });
    });
    describe('Mobile Detection', () => {
        it('should detect mobile devices', () => {
            userSession.userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.0 Mobile/15E148 Safari/604.1';
            expect(userSession.isMobile()).toBe(true);
            userSession.userAgent = 'Mozilla/5.0 (Linux; Android 10; SM-G975F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.120 Mobile Safari/537.36';
            expect(userSession.isMobile()).toBe(true);
        });
        it('should detect desktop devices', () => {
            userSession.userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36';
            expect(userSession.isMobile()).toBe(false);
        });
    });
    describe('Session Duration', () => {
        it('should calculate session duration correctly', () => {
            const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
            userSession.createdAt = thirtyMinutesAgo;
            const duration = userSession.getSessionDuration();
            expect(duration).toBeGreaterThanOrEqual(29);
            expect(duration).toBeLessThanOrEqual(31);
        });
        it('should return 0 for very new sessions', () => {
            userSession.createdAt = new Date();
            const duration = userSession.getSessionDuration();
            expect(duration).toBe(0);
        });
    });
    describe('Metadata Creation', () => {
        it('should create metadata from request object', () => {
            const mockRequest = {
                headers: {
                    'accept-language': 'en-US,en;q=0.9',
                    'accept-encoding': 'gzip, deflate, br',
                    'connection': 'keep-alive',
                    'referer': 'https://example.com',
                    'origin': 'https://example.com',
                },
            };
            const metadata = jest_setup_1.MockUserSession.createMetadata(mockRequest);
            expect(metadata).toEqual({
                acceptLanguage: 'en-US,en;q=0.9',
                acceptEncoding: 'gzip, deflate, br',
                connection: 'keep-alive',
                referer: 'https://example.com',
                origin: 'https://example.com',
            });
        });
    });
    describe('Data Serialization', () => {
        it('should return sanitized public data', () => {
            const publicData = userSession.toPublicJSON();
            expect(publicData).toHaveProperty('id');
            expect(publicData).toHaveProperty('expiresAt');
            expect(publicData).toHaveProperty('ipAddress');
            expect(publicData).toHaveProperty('createdAt');
            expect(publicData).toHaveProperty('metadata');
            // Should not include sensitive data
            expect(publicData).not.toHaveProperty('userId');
            expect(publicData).not.toHaveProperty('accessTokenJti');
            expect(publicData).not.toHaveProperty('refreshTokenHash');
            expect(publicData).not.toHaveProperty('userAgent');
            // Should include computed metadata
            expect(publicData.metadata).toHaveProperty('browser');
            expect(publicData.metadata).toHaveProperty('os');
            expect(publicData.metadata).toHaveProperty('mobile');
            expect(publicData.metadata).toHaveProperty('duration');
        });
    });
});
//# sourceMappingURL=UserSession.simple.test.js.map