/**
 * OAuth Routes
 * Universal Stamps Protocol - Social Authentication Routes
 * 
 * Express routes for OAuth 2.0 authentication flow
 */

import { Router, Request, Response } from 'express';
import { oauthService, OAuthProvider, OAuthError } from '../services/auth/oauth.service';
import { oauthConfig } from '../config/oauth.config';

export interface OAuthRequest extends Request {
  query: {
    code?: string;
    state?: string;
    error?: string;
    error_description?: string;
  };
}

export interface OAuthAuthRequest extends Request {
  query: {
    returnUrl?: string;
  };
}

export interface OAuthCallbackResponse {
  success: boolean;
  user?: {
    id: string;
    email: string;
    name: string;
    provider: OAuthProvider;
  };
  token?: string;
  redirectUrl?: string;
  error?: string;
}

/**
 * OAuth Routes Handler
 */
class OAuthRoutes {
  private router: Router;

  constructor() {
    this.router = Router();
    this.setupRoutes();
  }

  /**
   * Setup OAuth routes
   */
  private setupRoutes(): void {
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
  private async handleGoogleAuth(req: OAuthAuthRequest, res: Response): Promise<void> {
    try {
      const { returnUrl } = req.query;
      
      const { url } = await oauthService.generateAuthorizationUrl(
        OAuthProvider.GOOGLE,
        returnUrl
      );

      // Redirect to Google OAuth
      res.redirect(url);

    } catch (error) {
      console.error('Google OAuth initiation error:', error);
      this.handleOAuthError(res, 'Failed to initiate Google authentication');
    }
  }

  /**
   * Handle Google OAuth callback
   * GET /google/callback
   */
  private async handleGoogleCallback(req: OAuthRequest, res: Response): Promise<void> {
    try {
      const { code, state, error } = req.query;

      if (error) {
        return this.handleOAuthError(res, `Google OAuth error: ${error}`);
      }

      if (!code || !state) {
        return this.handleOAuthError(res, 'Missing authorization code or state');
      }

      const { profile, tokens } = await oauthService.handleCallback(
        OAuthProvider.GOOGLE,
        code,
        state
      );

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

    } catch (error) {
      console.error('Google OAuth callback error:', error);
      this.handleOAuthError(res, 'Google authentication failed');
    }
  }

  /**
   * Handle GitHub OAuth initiation
   * GET /github
   */
  private async handleGitHubAuth(req: OAuthAuthRequest, res: Response): Promise<void> {
    try {
      const { returnUrl } = req.query;
      
      const { url } = await oauthService.generateAuthorizationUrl(
        OAuthProvider.GITHUB,
        returnUrl
      );

      // Redirect to GitHub OAuth
      res.redirect(url);

    } catch (error) {
      console.error('GitHub OAuth initiation error:', error);
      this.handleOAuthError(res, 'Failed to initiate GitHub authentication');
    }
  }

  /**
   * Handle GitHub OAuth callback
   * GET /github/callback
   */
  private async handleGitHubCallback(req: OAuthRequest, res: Response): Promise<void> {
    try {
      const { code, state, error } = req.query;

      if (error) {
        return this.handleOAuthError(res, `GitHub OAuth error: ${error}`);
      }

      if (!code || !state) {
        return this.handleOAuthError(res, 'Missing authorization code or state');
      }

      const { profile, tokens } = await oauthService.handleCallback(
        OAuthProvider.GITHUB,
        code,
        state
      );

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

    } catch (error) {
      console.error('GitHub OAuth callback error:', error);
      this.handleOAuthError(res, 'GitHub authentication failed');
    }
  }


  /**
   * Get OAuth configuration for client
   * GET /config
   */
  private async handleOAuthConfig(req: Request, res: Response): Promise<void> {
    try {
      await oauthConfig.initialize();
      const clientConfig = oauthConfig.getClientConfig();
      
      res.json(clientConfig);

    } catch (error) {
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
  private async handleAvailableProviders(req: Request, res: Response): Promise<void> {
    try {
      await oauthConfig.initialize();
      const enabledProviders = oauthConfig.getEnabledProviders();
      
      const providers = enabledProviders.map(provider => {
        const config = oauthConfig.getProviderConfig(provider)!;
        return {
          type: provider,
          name: provider === OAuthProvider.GOOGLE ? 'Google' : 'GitHub',
          authUrl: `/api/oauth/${provider}`,
          callbackUrl: config.callbackUrl,
          scopes: config.scopes
        };
      });

      res.json({
        providers,
        total: providers.length
      });

    } catch (error) {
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
  private handleOAuthError(res: Response, message: string): void {
    console.error('OAuth error:', message);
    
    if (process.env.NODE_ENV === 'development') {
      res.status(500).json({
        error: message,
        timestamp: new Date().toISOString()
      });
    } else {
      const errorUrl = process.env.OAUTH_FAILURE_REDIRECT || '/login?error=oauth_failed';
      res.redirect(errorUrl);
    }
  }

  /**
   * Get Express router
   */
  public getRouter(): Router {
    return this.router;
  }
}

// Export router instance
export const oauthRoutes = new OAuthRoutes().getRouter();