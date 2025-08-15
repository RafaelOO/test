"use strict";
/**
 * Authentication Service Tests for Universal Stamps Protocol
 *
 * Comprehensive unit tests for the AuthService class with mocked dependencies.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const auth_service_1 = require("../auth.service");
const password_service_1 = require("../password.service");
const session_service_1 = require("../session.service");
const auth_database_service_1 = require("../auth.database.service");
const auth_types_1 = require("../auth.types");
// Mock dependencies
jest.mock('../password.service');
jest.mock('../session.service');
jest.mock('../auth.database.service');
const MockedPasswordService = password_service_1.PasswordService;
const MockedSessionService = session_service_1.SessionService;
const MockedAuthDatabaseService = auth_database_service_1.AuthDatabaseService;
describe('AuthService', () => {
    let authService;
    let passwordService;
    let sessionService;
    let databaseService;
    const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        cognitoSub: 'cognito-123',
        role: auth_types_1.UserRole.FREE_USER,
        plan: 'free',
        createdAt: new Date(),
        updatedAt: new Date(),
        lastLogin: null,
        picture: null,
        sessions: [],
        auditLogs: [],
        hasRole: jest.fn(),
        isAdmin: jest.fn(),
        hasPremiumFeatures: jest.fn(),
        getMonthlyStampLimit: jest.fn(),
        updateLastLogin: jest.fn(),
        toPublicJSON: jest.fn()
    };
    const mockAuthContext = {
        ipAddress: '127.0.0.1',
        userAgent: 'Test User Agent',
        origin: 'http://localhost:3000',
        referer: 'http://localhost:3000/',
        acceptLanguage: 'en-US'
    };
    beforeEach(() => {
        // Reset all mocks
        jest.clearAllMocks();
        // Create mocked instances
        passwordService = new MockedPasswordService();
        sessionService = new MockedSessionService();
        databaseService = new MockedAuthDatabaseService();
        // Create auth service with mocked dependencies
        authService = new auth_service_1.AuthService(passwordService, sessionService, databaseService);
    });
    describe('register', () => {
        const registerRequest = {
            email: 'newuser@example.com',
            password: 'SecurePassword123!',
            name: 'New User'
        };
        it('should successfully register a new user', async () => {
            // Arrange
            passwordService.validatePassword.mockReturnValue({
                isValid: true,
                errors: [],
                score: 4
            });
            databaseService.getUserByEmail.mockResolvedValue(null);
            passwordService.hashPassword.mockResolvedValue('hashed-password');
            databaseService.createUser.mockResolvedValue(mockUser);
            databaseService.logAuditEvent.mockResolvedValue();
            // Mock createAuthResponse by mocking sessionService
            sessionService.createSession.mockResolvedValue('session-123');
            // Act
            const result = await authService.register(registerRequest, mockAuthContext);
            // Assert
            expect(result.success).toBe(true);
            expect(result.user).toEqual(mockUser);
            expect(result.accessToken).toBeDefined();
            expect(result.refreshToken).toBeDefined();
            expect(passwordService.validatePassword).toHaveBeenCalledWith(registerRequest.password);
            expect(databaseService.getUserByEmail).toHaveBeenCalledWith(registerRequest.email);
            expect(passwordService.hashPassword).toHaveBeenCalledWith(registerRequest.password);
            expect(databaseService.createUser).toHaveBeenCalledWith({
                email: registerRequest.email,
                name: registerRequest.name,
                password: 'hashed-password'
            });
            expect(databaseService.logAuditEvent).toHaveBeenCalledWith(mockUser.id, auth_types_1.AuthAuditEvent.USER_REGISTERED, 'User registered successfully', mockAuthContext);
        });
        it('should fail registration with weak password', async () => {
            // Arrange
            passwordService.validatePassword.mockReturnValue({
                isValid: false,
                errors: ['Password is too weak'],
                score: 1
            });
            // Act
            const result = await authService.register(registerRequest, mockAuthContext);
            // Assert
            expect(result.success).toBe(false);
            expect(result.error).toBe('Password is too weak');
            expect(result.errorCode).toBe(auth_types_1.AuthErrorCode.INVALID_PASSWORD_FORMAT);
            expect(databaseService.getUserByEmail).not.toHaveBeenCalled();
        });
        it('should fail registration if user already exists', async () => {
            // Arrange
            passwordService.validatePassword.mockReturnValue({
                isValid: true,
                errors: [],
                score: 4
            });
            databaseService.getUserByEmail.mockResolvedValue(mockUser);
            // Act
            const result = await authService.register(registerRequest, mockAuthContext);
            // Assert
            expect(result.success).toBe(false);
            expect(result.error).toBe('User already exists with this email');
            expect(result.errorCode).toBe(auth_types_1.AuthErrorCode.USER_ALREADY_EXISTS);
            expect(passwordService.hashPassword).not.toHaveBeenCalled();
        });
        it('should handle registration errors gracefully', async () => {
            // Arrange
            passwordService.validatePassword.mockReturnValue({
                isValid: true,
                errors: [],
                score: 4
            });
            databaseService.getUserByEmail.mockRejectedValue(new Error('Database error'));
            // Act
            const result = await authService.register(registerRequest, mockAuthContext);
            // Assert
            expect(result.success).toBe(false);
            expect(result.error).toBe('Internal server error during registration');
            expect(result.errorCode).toBe(auth_types_1.AuthErrorCode.INTERNAL_ERROR);
        });
    });
    describe('login', () => {
        const loginRequest = {
            email: 'test@example.com',
            password: 'password123'
        };
        const userWithPassword = {
            ...mockUser,
            password: 'hashed-password',
            emailVerified: true
        };
        it('should successfully log in a user', async () => {
            // Arrange
            databaseService.getUserByEmail.mockResolvedValue(userWithPassword);
            databaseService.isAccountLocked.mockResolvedValue(false);
            passwordService.verifyPassword.mockResolvedValue(true);
            databaseService.resetLoginAttempts.mockResolvedValue();
            databaseService.updateLastLogin.mockResolvedValue();
            sessionService.createSession.mockResolvedValue('session-123');
            databaseService.logAuditEvent.mockResolvedValue();
            // Act
            const result = await authService.login(loginRequest, mockAuthContext);
            // Assert
            expect(result.success).toBe(true);
            expect(result.user).toEqual(mockUser);
            expect(result.accessToken).toBeDefined();
            expect(result.refreshToken).toBeDefined();
            expect(passwordService.verifyPassword).toHaveBeenCalledWith(loginRequest.password, userWithPassword.password);
            expect(databaseService.resetLoginAttempts).toHaveBeenCalledWith(mockUser.id);
            expect(databaseService.updateLastLogin).toHaveBeenCalledWith(mockUser.id);
        });
        it('should fail login with invalid email', async () => {
            // Arrange
            databaseService.getUserByEmail.mockResolvedValue(null);
            databaseService.logAuditEvent.mockResolvedValue();
            // Act
            const result = await authService.login(loginRequest, mockAuthContext);
            // Assert
            expect(result.success).toBe(false);
            expect(result.error).toBe('Invalid email or password');
            expect(result.errorCode).toBe(auth_types_1.AuthErrorCode.INVALID_CREDENTIALS);
            expect(databaseService.logAuditEvent).toHaveBeenCalledWith(null, auth_types_1.AuthAuditEvent.USER_LOGIN_FAILED, `Login failed: user not found for email ${loginRequest.email}`, mockAuthContext);
        });
        it('should fail login if account is locked', async () => {
            // Arrange
            databaseService.getUserByEmail.mockResolvedValue(userWithPassword);
            databaseService.isAccountLocked.mockResolvedValue(true);
            databaseService.logAuditEvent.mockResolvedValue();
            // Act
            const result = await authService.login(loginRequest, mockAuthContext);
            // Assert
            expect(result.success).toBe(false);
            expect(result.error).toBe('Account is locked due to too many failed attempts');
            expect(result.errorCode).toBe(auth_types_1.AuthErrorCode.ACCOUNT_LOCKED);
            expect(databaseService.logAuditEvent).toHaveBeenCalledWith(mockUser.id, auth_types_1.AuthAuditEvent.USER_LOGIN_FAILED, 'Login failed: account is locked', mockAuthContext);
        });
        it('should fail login with invalid password', async () => {
            // Arrange
            databaseService.getUserByEmail.mockResolvedValue(userWithPassword);
            databaseService.isAccountLocked.mockResolvedValue(false);
            passwordService.verifyPassword.mockResolvedValue(false);
            databaseService.incrementLoginAttempts.mockResolvedValue();
            databaseService.logAuditEvent.mockResolvedValue();
            // Act
            const result = await authService.login(loginRequest, mockAuthContext);
            // Assert
            expect(result.success).toBe(false);
            expect(result.error).toBe('Invalid email or password');
            expect(result.errorCode).toBe(auth_types_1.AuthErrorCode.INVALID_CREDENTIALS);
            expect(databaseService.incrementLoginAttempts).toHaveBeenCalledWith(mockUser.id);
        });
        it('should fail login if email is not verified', async () => {
            // Arrange
            const unverifiedUser = { ...userWithPassword, emailVerified: false };
            databaseService.getUserByEmail.mockResolvedValue(unverifiedUser);
            databaseService.isAccountLocked.mockResolvedValue(false);
            passwordService.verifyPassword.mockResolvedValue(true);
            // Act
            const result = await authService.login(loginRequest, mockAuthContext);
            // Assert
            expect(result.success).toBe(false);
            expect(result.error).toBe('Please verify your email address before logging in');
            expect(result.errorCode).toBe(auth_types_1.AuthErrorCode.EMAIL_NOT_VERIFIED);
        });
    });
    describe('refreshToken', () => {
        const refreshToken = 'valid-refresh-token';
        it('should successfully refresh a token', async () => {
            // Arrange
            const tokenPayload = {
                userId: mockUser.id,
                email: mockUser.email,
                role: mockUser.role,
                sessionId: 'session-123',
                iat: Math.floor(Date.now() / 1000),
                exp: Math.floor(Date.now() / 1000) + 3600
            };
            // Mock JWT verification (we'd need to mock jwt module)
            jest.spyOn(authService, 'verifyRefreshToken').mockReturnValue(tokenPayload);
            sessionService.validateSession.mockResolvedValue(true);
            databaseService.getUserById.mockResolvedValue(mockUser);
            sessionService.refreshSession.mockResolvedValue();
            databaseService.logAuditEvent.mockResolvedValue();
            // Act
            const result = await authService.refreshToken(refreshToken, mockAuthContext);
            // Assert
            expect(result.user).toEqual(mockUser);
            expect(result.accessToken).toBeDefined();
            expect(result.refreshToken).toBeDefined();
            expect(result.expiresIn).toBe(15 * 60); // 15 minutes
            expect(sessionService.validateSession).toHaveBeenCalledWith('session-123', refreshToken);
            expect(sessionService.refreshSession).toHaveBeenCalled();
        });
        it('should throw error for invalid session', async () => {
            // Arrange
            const tokenPayload = {
                userId: mockUser.id,
                email: mockUser.email,
                role: mockUser.role,
                sessionId: 'session-123',
                iat: Math.floor(Date.now() / 1000),
                exp: Math.floor(Date.now() / 1000) + 3600
            };
            jest.spyOn(authService, 'verifyRefreshToken').mockReturnValue(tokenPayload);
            sessionService.validateSession.mockResolvedValue(false);
            // Act & Assert
            await expect(authService.refreshToken(refreshToken, mockAuthContext))
                .rejects.toThrow('Failed to refresh token');
        });
    });
    describe('logout', () => {
        it('should successfully log out a user', async () => {
            // Arrange
            const userId = 'user-123';
            const sessionId = 'session-123';
            sessionService.revokeSession.mockResolvedValue();
            databaseService.logAuditEvent.mockResolvedValue();
            // Act
            await authService.logout(userId, sessionId, mockAuthContext);
            // Assert
            expect(sessionService.revokeSession).toHaveBeenCalledWith(sessionId);
            expect(databaseService.logAuditEvent).toHaveBeenCalledWith(userId, auth_types_1.AuthAuditEvent.USER_LOGOUT, 'User logged out', mockAuthContext);
        });
        it('should handle logout errors gracefully', async () => {
            // Arrange
            const userId = 'user-123';
            const sessionId = 'session-123';
            sessionService.revokeSession.mockRejectedValue(new Error('Session error'));
            // Act & Assert - should not throw
            await expect(authService.logout(userId, sessionId, mockAuthContext))
                .resolves.toBeUndefined();
        });
    });
    describe('validateAccessToken', () => {
        it('should successfully validate a valid access token', async () => {
            // Arrange
            const accessToken = 'valid-access-token';
            const tokenPayload = {
                userId: mockUser.id,
                email: mockUser.email,
                role: mockUser.role,
                sessionId: 'session-123',
                iat: Math.floor(Date.now() / 1000),
                exp: Math.floor(Date.now() / 1000) + 900
            };
            // Mock jwt.verify to return the payload
            const jwt = require('jsonwebtoken');
            jest.spyOn(jwt, 'verify').mockReturnValue(tokenPayload);
            sessionService.getSession.mockResolvedValue({
                userId: mockUser.id,
                refreshToken: 'hashed-refresh-token',
                refreshTokenHash: 'hashed-refresh-token',
                expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
            });
            // Act
            const result = await authService.validateAccessToken(accessToken);
            // Assert
            expect(result).toEqual(tokenPayload);
            expect(sessionService.getSession).toHaveBeenCalledWith('session-123');
        });
        it('should throw error for token with non-existent session', async () => {
            // Arrange
            const accessToken = 'valid-access-token';
            const tokenPayload = {
                userId: mockUser.id,
                email: mockUser.email,
                role: mockUser.role,
                sessionId: 'session-123',
                iat: Math.floor(Date.now() / 1000),
                exp: Math.floor(Date.now() / 1000) + 900
            };
            const jwt = require('jsonwebtoken');
            jest.spyOn(jwt, 'verify').mockReturnValue(tokenPayload);
            sessionService.getSession.mockResolvedValue(null);
            // Act & Assert
            await expect(authService.validateAccessToken(accessToken))
                .rejects.toThrow('Invalid or expired token');
        });
    });
    describe('getUserById', () => {
        it('should successfully get user by ID', async () => {
            // Arrange
            databaseService.getUserById.mockResolvedValue(mockUser);
            // Act
            const result = await authService.getUserById(mockUser.id);
            // Assert
            expect(result).toEqual(mockUser);
            expect(databaseService.getUserById).toHaveBeenCalledWith(mockUser.id);
        });
        it('should throw error if user not found', async () => {
            // Arrange
            databaseService.getUserById.mockResolvedValue(null);
            // Act & Assert
            await expect(authService.getUserById('nonexistent-id'))
                .rejects.toThrow('User not found');
        });
    });
    describe('requestPasswordReset', () => {
        it('should successfully request password reset for existing user', async () => {
            // Arrange
            const email = 'test@example.com';
            databaseService.getUserByEmail.mockResolvedValue(mockUser);
            databaseService.storePasswordResetToken.mockResolvedValue();
            databaseService.logAuditEvent.mockResolvedValue();
            // Act
            await authService.requestPasswordReset(email, mockAuthContext);
            // Assert
            expect(databaseService.getUserByEmail).toHaveBeenCalledWith(email);
            expect(databaseService.storePasswordResetToken).toHaveBeenCalledWith(mockUser.id, expect.any(String));
            expect(databaseService.logAuditEvent).toHaveBeenCalledWith(mockUser.id, auth_types_1.AuthAuditEvent.PASSWORD_RESET_REQUESTED, 'Password reset requested', mockAuthContext);
        });
        it('should silently handle non-existent user', async () => {
            // Arrange
            const email = 'nonexistent@example.com';
            databaseService.getUserByEmail.mockResolvedValue(null);
            // Act & Assert - should not throw or reveal user doesn't exist
            await expect(authService.requestPasswordReset(email, mockAuthContext))
                .resolves.toBeUndefined();
            expect(databaseService.storePasswordResetToken).not.toHaveBeenCalled();
        });
    });
    describe('resetPassword', () => {
        it('should successfully reset password with valid token', async () => {
            // Arrange
            const resetToken = 'valid-reset-token';
            const newPassword = 'NewSecurePassword123!';
            const tokenPayload = {
                email: mockUser.email,
                userId: mockUser.id,
                iat: Math.floor(Date.now() / 1000),
                exp: Math.floor(Date.now() / 1000) + 3600
            };
            jest.spyOn(authService, 'verifyPasswordResetToken').mockReturnValue(tokenPayload);
            passwordService.validatePassword.mockReturnValue({
                isValid: true,
                errors: [],
                score: 4
            });
            databaseService.getUserById.mockResolvedValue(mockUser);
            passwordService.hashPassword.mockResolvedValue('new-hashed-password');
            databaseService.updateUserPassword.mockResolvedValue();
            databaseService.clearPasswordResetToken.mockResolvedValue();
            sessionService.revokeUserSessions.mockResolvedValue();
            databaseService.logAuditEvent.mockResolvedValue();
            // Act
            await authService.resetPassword(resetToken, newPassword, mockAuthContext);
            // Assert
            expect(passwordService.validatePassword).toHaveBeenCalledWith(newPassword);
            expect(databaseService.updateUserPassword).toHaveBeenCalledWith(mockUser.id, 'new-hashed-password');
            expect(databaseService.clearPasswordResetToken).toHaveBeenCalledWith(mockUser.id);
            expect(sessionService.revokeUserSessions).toHaveBeenCalledWith(mockUser.id);
        });
        it('should fail password reset with weak password', async () => {
            // Arrange
            const resetToken = 'valid-reset-token';
            const weakPassword = '123';
            const tokenPayload = {
                email: mockUser.email,
                userId: mockUser.id,
                iat: Math.floor(Date.now() / 1000),
                exp: Math.floor(Date.now() / 1000) + 3600
            };
            jest.spyOn(authService, 'verifyPasswordResetToken').mockReturnValue(tokenPayload);
            passwordService.validatePassword.mockReturnValue({
                isValid: false,
                errors: ['Password is too weak'],
                score: 1
            });
            // Act & Assert
            await expect(authService.resetPassword(resetToken, weakPassword, mockAuthContext))
                .rejects.toThrow('Password is too weak');
        });
    });
    describe('verifyEmail', () => {
        it('should successfully verify email with valid token', async () => {
            // Arrange
            const verificationToken = 'valid-verification-token';
            const tokenPayload = {
                email: mockUser.email,
                userId: mockUser.id,
                iat: Math.floor(Date.now() / 1000),
                exp: Math.floor(Date.now() / 1000) + 24 * 3600
            };
            jest.spyOn(authService, 'verifyEmailVerificationToken').mockReturnValue(tokenPayload);
            databaseService.markEmailAsVerified.mockResolvedValue();
            databaseService.logAuditEvent.mockResolvedValue();
            // Act
            await authService.verifyEmail(verificationToken, mockAuthContext);
            // Assert
            expect(databaseService.markEmailAsVerified).toHaveBeenCalledWith(mockUser.id);
            expect(databaseService.logAuditEvent).toHaveBeenCalledWith(mockUser.id, auth_types_1.AuthAuditEvent.EMAIL_VERIFIED, 'Email address verified', mockAuthContext);
        });
        it('should handle invalid verification token', async () => {
            // Arrange
            const invalidToken = 'invalid-token';
            jest.spyOn(authService, 'verifyEmailVerificationToken')
                .mockImplementation(() => {
                throw new Error('Invalid token');
            });
            // Act & Assert
            await expect(authService.verifyEmail(invalidToken, mockAuthContext))
                .rejects.toThrow('Invalid token');
        });
    });
});
//# sourceMappingURL=auth.service.test.js.map