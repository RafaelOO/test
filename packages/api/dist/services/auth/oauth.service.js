"use strict";
/**
 * OAuth Service
 * Universal Stamps Protocol - OAuth Authentication Service
 *
 * This service handles OAuth 2.0 flows for Google and GitHub providers,
 * integrates with AWS Cognito, and manages user profile mapping.
 *
 * Features:
 * - OAuth 2.0 authorization code flow
 * - Token exchange and validation
 * - User profile normalization
 * - Cognito integration
 * - CSRF protection with state parameter
 * - Error handling and retry logic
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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OAuthProvider = exports.oauthService = exports.OAuthService = exports.OAuthError = void 0;
const crypto = __importStar(require("crypto"));
const axios_1 = __importDefault(require("axios"));
const client_cognito_identity_provider_1 = require("@aws-sdk/client-cognito-identity-provider");
const oauth_config_1 = require("../../config/oauth.config");
Object.defineProperty(exports, "OAuthProvider", { enumerable: true, get: function () { return oauth_config_1.OAuthProvider; } });
/**
 * OAuth Error
 */
class OAuthError extends Error {
    constructor(message, code, provider, details) {
        super(message);
        this.code = code;
        this.provider = provider;
        this.details = details;
        this.name = 'OAuthError';
    }
}
exports.OAuthError = OAuthError;
/**
 * OAuth Service Implementation
 */
class OAuthService {
    constructor() {
        this.stateStore = new Map();
        this.cognitoClient = new client_cognito_identity_provider_1.CognitoIdentityProviderClient({
            region: process.env.COGNITO_REGION || 'eu-central-1'
        });
    }
    /**
     * Generate authorization URL for OAuth provider
     */
    async generateAuthorizationUrl(provider, returnUrl) {
        const config = oauth_config_1.oauthConfig.getProviderConfig(provider);
        if (!config) {
            throw new OAuthError(`Provider ${provider} not configured`, 'PROVIDER_NOT_CONFIGURED', provider);
        }
        // Generate state parameter for CSRF protection
        const state = this.generateState(provider, returnUrl);
        // Build authorization URL
        const params = new URLSearchParams({
            client_id: config.clientId,
            response_type: 'code',
            scope: config.scopes.join(' '),
            redirect_uri: config.callbackUrl,
            state: state.nonce
        });
        // Add provider-specific parameters
        if (provider === oauth_config_1.OAuthProvider.GOOGLE) {
            params.set('access_type', 'offline');
            params.set('prompt', 'consent');
        }
        else if (provider === oauth_config_1.OAuthProvider.GITHUB) {
            params.set('allow_signup', 'true');
        }
        const authUrl = `${config.authorizeUrl}?${params.toString()}`;
        return {
            url: authUrl,
            state: state.nonce
        };
    }
    /**
     * Handle OAuth callback and exchange code for tokens
     */
    async handleCallback(provider, code, state) {
        // Validate state parameter
        const stateData = this.validateState(state, provider);
        const config = oauth_config_1.oauthConfig.getProviderConfig(provider);
        if (!config) {
            throw new OAuthError(`Provider ${provider} not configured`, 'PROVIDER_NOT_CONFIGURED', provider);
        }
        try {
            // Exchange authorization code for tokens
            const tokens = await this.exchangeCodeForTokens(provider, code, config);
            // Get user profile from provider
            const profile = await this.getUserProfile(provider, tokens.access_token, config);
            // Create or update user in Cognito
            await this.syncUserWithCognito(profile);
            return { profile, tokens };
        }
        catch (error) {
            if (error instanceof OAuthError) {
                throw error;
            }
            throw new OAuthError(`OAuth callback failed: ${error}`, 'CALLBACK_FAILED', provider, { originalError: error });
        }
    }
    /**
     * Refresh OAuth access token
     */
    async refreshAccessToken(provider, refreshToken) {
        const config = oauth_config_1.oauthConfig.getProviderConfig(provider);
        if (!config) {
            throw new OAuthError(`Provider ${provider} not configured`, 'PROVIDER_NOT_CONFIGURED', provider);
        }
        try {
            const response = await axios_1.default.post(config.tokenUrl, {
                grant_type: 'refresh_token',
                refresh_token: refreshToken,
                client_id: config.clientId,
                client_secret: config.clientSecret
            }, {
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/x-www-form-urlencoded'
                },
                timeout: 10000
            });
            return this.normalizeTokenResponse(response.data, provider);
        }
        catch (error) {
            throw new OAuthError(`Token refresh failed: ${error}`, 'TOKEN_REFRESH_FAILED', provider, { originalError: error });
        }
    }
    /**
     * Generate state parameter for CSRF protection
     */
    generateState(provider, returnUrl) {
        const nonce = crypto.randomBytes(16).toString('hex');
        const state = {
            provider,
            nonce,
            timestamp: Date.now(),
            returnUrl
        };
        // Store state temporarily (5 minutes)
        this.stateStore.set(nonce, state);
        setTimeout(() => {
            this.stateStore.delete(nonce);
        }, 5 * 60 * 1000);
        return state;
    }
    /**
     * Validate state parameter
     */
    validateState(nonce, expectedProvider) {
        const state = this.stateStore.get(nonce);
        if (!state) {
            throw new OAuthError('Invalid or expired state parameter', 'INVALID_STATE');
        }
        if (state.provider !== expectedProvider) {
            throw new OAuthError('State parameter provider mismatch', 'STATE_PROVIDER_MISMATCH');
        }
        // Check if state is not too old (5 minutes)
        const age = Date.now() - state.timestamp;
        if (age > 5 * 60 * 1000) {
            this.stateStore.delete(nonce);
            throw new OAuthError('State parameter expired', 'STATE_EXPIRED');
        }
        return state;
    }
    /**
     * Exchange authorization code for access tokens
     */
    async exchangeCodeForTokens(provider, code, config) {
        const params = {
            grant_type: 'authorization_code',
            code,
            client_id: config.clientId,
            client_secret: config.clientSecret,
            redirect_uri: config.callbackUrl
        };
        try {
            const response = await axios_1.default.post(config.tokenUrl, params, {
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/x-www-form-urlencoded'
                },
                timeout: 10000
            });
            return this.normalizeTokenResponse(response.data, provider);
        }
        catch (error) {
            const axiosError = error;
            throw new OAuthError(`Token exchange failed: ${axiosError.message}`, 'TOKEN_EXCHANGE_FAILED', provider, {
                statusCode: axiosError.response?.status,
                responseData: axiosError.response?.data
            });
        }
    }
    /**
     * Get user profile from OAuth provider
     */
    async getUserProfile(provider, accessToken, config) {
        try {
            const response = await axios_1.default.get(config.userInfoUrl, {
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Accept': 'application/json'
                },
                timeout: 10000
            });
            return this.normalizeUserProfile(response.data, provider);
        }
        catch (error) {
            const axiosError = error;
            throw new OAuthError(`Failed to fetch user profile: ${axiosError.message}`, 'PROFILE_FETCH_FAILED', provider, {
                statusCode: axiosError.response?.status,
                responseData: axiosError.response?.data
            });
        }
    }
    /**
     * Normalize token response across providers
     */
    normalizeTokenResponse(data, provider) {
        return {
            access_token: data.access_token,
            token_type: data.token_type || 'Bearer',
            expires_in: data.expires_in || 3600,
            refresh_token: data.refresh_token,
            scope: data.scope || '',
            id_token: data.id_token
        };
    }
    /**
     * Normalize user profile across providers
     */
    normalizeUserProfile(data, provider) {
        switch (provider) {
            case oauth_config_1.OAuthProvider.GOOGLE:
                return {
                    id: data.id,
                    email: data.email,
                    name: data.name,
                    picture: data.picture,
                    provider,
                    verified: data.verified_email === true,
                    raw: data
                };
            case oauth_config_1.OAuthProvider.GITHUB:
                return {
                    id: data.id.toString(),
                    email: data.email || `${data.login}@github.local`,
                    name: data.name || data.login,
                    picture: data.avatar_url,
                    provider,
                    verified: data.email !== null,
                    raw: data
                };
            default:
                throw new OAuthError(`Unsupported provider: ${provider}`, 'UNSUPPORTED_PROVIDER');
        }
    }
    /**
     * Create or update user in AWS Cognito
     */
    async syncUserWithCognito(profile) {
        try {
            const userPoolId = process.env.COGNITO_USER_POOL_ID;
            if (!userPoolId) {
                throw new Error('COGNITO_USER_POOL_ID not configured');
            }
            // Generate a temporary password for Cognito user
            const tempPassword = crypto.randomBytes(16).toString('base64') + 'A1!';
            const createUserCommand = new client_cognito_identity_provider_1.AdminCreateUserCommand({
                UserPoolId: userPoolId,
                Username: profile.email,
                UserAttributes: [
                    { Name: 'email', Value: profile.email },
                    { Name: 'email_verified', Value: profile.verified.toString() },
                    { Name: 'name', Value: profile.name },
                    { Name: 'picture', Value: profile.picture || '' },
                    { Name: 'custom:oauth_provider', Value: profile.provider },
                    { Name: 'custom:oauth_id', Value: profile.id }
                ],
                TemporaryPassword: tempPassword,
                MessageAction: 'SUPPRESS', // Don't send welcome email
                ForceAliasCreation: true
            });
            await this.cognitoClient.send(createUserCommand);
            // Set permanent password to bypass temporary password requirement
            const setPasswordCommand = new client_cognito_identity_provider_1.AdminSetUserPasswordCommand({
                UserPoolId: userPoolId,
                Username: profile.email,
                Password: tempPassword,
                Permanent: true
            });
            await this.cognitoClient.send(setPasswordCommand);
        }
        catch (error) {
            // User might already exist, which is fine
            if (error.name === 'UsernameExistsException') {
                console.log(`User ${profile.email} already exists in Cognito`);
                return;
            }
            throw new OAuthError(`Failed to sync user with Cognito: ${error.message}`, 'COGNITO_SYNC_FAILED', profile.provider, { originalError: error });
        }
    }
    /**
     * Validate OAuth provider configuration
     */
    validateProvider(provider) {
        const config = oauth_config_1.oauthConfig.getProviderConfig(provider);
        const errors = [];
        if (!config) {
            errors.push(`Provider ${provider} not configured`);
            return { isValid: false, errors };
        }
        if (!config.clientId)
            errors.push('Client ID not configured');
        if (!config.clientSecret)
            errors.push('Client secret not configured');
        if (!config.authorizeUrl)
            errors.push('Authorization URL not configured');
        if (!config.tokenUrl)
            errors.push('Token URL not configured');
        if (!config.userInfoUrl)
            errors.push('User info URL not configured');
        if (!config.callbackUrl)
            errors.push('Callback URL not configured');
        if (!config.scopes || config.scopes.length === 0)
            errors.push('Scopes not configured');
        return {
            isValid: errors.length === 0,
            errors
        };
    }
    /**
     * Clean up expired state parameters
     */
    cleanup() {
        const now = Date.now();
        const entries = Array.from(this.stateStore.entries());
        for (const [nonce, state] of entries) {
            if (now - state.timestamp > 5 * 60 * 1000) {
                this.stateStore.delete(nonce);
            }
        }
    }
}
exports.OAuthService = OAuthService;
// Export singleton instance
exports.oauthService = new OAuthService();
//# sourceMappingURL=oauth.service.js.map