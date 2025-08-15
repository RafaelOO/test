"use strict";
/**
 * OAuth Routes
 * Universal Stamps Protocol - Social Authentication Routes
 *
 * Express routes for OAuth 2.0 authentication flow
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.oauthRoutes = void 0;
const express_1 = require("express");
const oauth_service_1 = require("../services/auth/oauth.service");
const oauth_config_1 = require("../config/oauth.config");
/**
 * OAuth Routes Handler
 */
class OAuthRoutes {
    constructor() {
        this.router = (0, express_1.Router)();
        this.setupRoutes();
    }
    /**
     * Setup OAuth routes
     */
    setupRoutes() {
        // Google OAuth routes
        this.router.get('/google', this.handleGoogleAuth.bind(this));
        this.router.get('/google/callback', this.handleGoogleCallback.bind(this));
        // GitHub OAuth routes  
        this.router.get('/github', this.handleGitHubAuth.bind(this));
        this.router.get('/github/callback', this.handleGitHubCallback.bind(this));
        // OAuth configuration endpoints
        this.router.get('/config', this.handleOAuthConfig.bind(this));
        this.router.get('/providers', this.handleAvailableProviders.bind(this));
    }
    /**
     * Handle Google OAuth initiation
     * GET /google
     */
    async handleGoogleAuth(req, res) {
        try {
            const { returnUrl } = req.query;
            const { url } = await oauth_service_1.oauthService.generateAuthorizationUrl(oauth_service_1.OAuthProvider.GOOGLE, returnUrl);
            // Redirect to Google OAuth
            res.redirect(url);
        }
        catch (error) {
            console.error('Google OAuth initiation error:', error);
            this.handleOAuthError(res, 'Failed to initiate Google authentication');
        }
    }
    /**
     * Handle Google OAuth callback
     * GET /google/callback
     */
    async handleGoogleCallback(req, res) {
        try {
            const { code, state, error } = req.query;
            if (error) {
                return this.handleOAuthError(res, `Google OAuth error: ${error}`);
            }
            if (!code || !state) {
                return this.handleOAuthError(res, 'Missing authorization code or state');
            }
            const { profile, tokens } = await oauth_service_1.oauthService.handleCallback(oauth_service_1.OAuthProvider.GOOGLE, code, state);
            // For development, return JSON response with user info
            if (process.env.NODE_ENV === 'development') {
                res.json({
                    success: true,
                    user: {
                        id: profile.id,
                        email: profile.email,
                        name: profile.name,
                        provider: profile.provider,
                        picture: profile.picture
                    },
                    tokens: {
                        access_token: tokens.access_token,
                        expires_in: tokens.expires_in
                    }
                });
                return;
            }
            // In production, redirect to success page
            const redirectUrl = process.env.OAUTH_SUCCESS_REDIRECT || '/dashboard';
            res.redirect(`${redirectUrl}?user=${encodeURIComponent(profile.email)}`);
        }
        catch (error) {
            console.error('Google OAuth callback error:', error);
            this.handleOAuthError(res, 'Google authentication failed');
        }
    }
    /**
     * Handle GitHub OAuth initiation
     * GET /github
     */
    async handleGitHubAuth(req, res) {
        try {
            const { returnUrl } = req.query;
            const { url } = await oauth_service_1.oauthService.generateAuthorizationUrl(oauth_service_1.OAuthProvider.GITHUB, returnUrl);
            // Redirect to GitHub OAuth
            res.redirect(url);
        }
        catch (error) {
            console.error('GitHub OAuth initiation error:', error);
            this.handleOAuthError(res, 'Failed to initiate GitHub authentication');
        }
    }
    /**
     * Handle GitHub OAuth callback
     * GET /github/callback
     */
    async handleGitHubCallback(req, res) {
        try {
            const { code, state, error } = req.query;
            if (error) {
                return this.handleOAuthError(res, `GitHub OAuth error: ${error}`);
            }
            if (!code || !state) {
                return this.handleOAuthError(res, 'Missing authorization code or state');
            }
            const { profile, tokens } = await oauth_service_1.oauthService.handleCallback(oauth_service_1.OAuthProvider.GITHUB, code, state);
            // For development, return JSON response with user info
            if (process.env.NODE_ENV === 'development') {
                res.json({
                    success: true,
                    user: {
                        id: profile.id,
                        email: profile.email,
                        name: profile.name,
                        provider: profile.provider,
                        picture: profile.picture
                    },
                    tokens: {
                        access_token: tokens.access_token,
                        expires_in: tokens.expires_in
                    }
                });
                return;
            }
            // In production, redirect to success page
            const redirectUrl = process.env.OAUTH_SUCCESS_REDIRECT || '/dashboard';
            res.redirect(`${redirectUrl}?user=${encodeURIComponent(profile.email)}`);
        }
        catch (error) {
            console.error('GitHub OAuth callback error:', error);
            this.handleOAuthError(res, 'GitHub authentication failed');
        }
    }
    /**
     * Get OAuth configuration for client
     * GET /config
     */
    async handleOAuthConfig(req, res) {
        try {
            await oauth_config_1.oauthConfig.initialize();
            const clientConfig = oauth_config_1.oauthConfig.getClientConfig();
            res.json(clientConfig);
        }
        catch (error) {
            console.error('OAuth config error:', error);
            res.status(500).json({
                error: 'Failed to get OAuth configuration',
                details: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }
    /**
     * Get available OAuth providers
     * GET /providers
     */
    async handleAvailableProviders(req, res) {
        try {
            await oauth_config_1.oauthConfig.initialize();
            const enabledProviders = oauth_config_1.oauthConfig.getEnabledProviders();
            const providers = enabledProviders.map(provider => {
                const config = oauth_config_1.oauthConfig.getProviderConfig(provider);
                return {
                    type: provider,
                    name: provider === oauth_service_1.OAuthProvider.GOOGLE ? 'Google' : 'GitHub',
                    authUrl: `/api/oauth/${provider}`,
                    callbackUrl: config.callbackUrl,
                    scopes: config.scopes
                };
            });
            res.json({
                providers,
                total: providers.length
            });
        }
        catch (error) {
            console.error('Available providers error:', error);
            res.status(500).json({
                error: 'Failed to get available providers',
                details: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }
    /**
     * Handle OAuth errors
     */
    handleOAuthError(res, message) {
        console.error('OAuth error:', message);
        if (process.env.NODE_ENV === 'development') {
            res.status(500).json({
                error: message,
                timestamp: new Date().toISOString()
            });
        }
        else {
            const errorUrl = process.env.OAUTH_FAILURE_REDIRECT || '/login?error=oauth_failed';
            res.redirect(errorUrl);
        }
    }
    /**
     * Get Express router
     */
    getRouter() {
        return this.router;
    }
}
// Export router instance
exports.oauthRoutes = new OAuthRoutes().getRouter();
//# sourceMappingURL=oauth.routes.js.map