/**
 * GitHub OAuth Provider Implementation
 * Universal Stamps Protocol - OAuth Configuration
 * 
 * Implements Requirement 5.2.2: GitHub OAuth Configuration
 * - OAuth App registered in GitHub Settings
 * - Scopes: user:email
 * - Callback URL configured in Cognito
 */

import { BaseOAuthProvider } from './base-provider';
import {
  OAuthProviderType,
  GitHubOAuthConfig,
  OAuthUserProfile,
  OAuthError
} from './types';

/**
 * GitHub OAuth Provider
 * 
 * Follows GitHub OAuth 2.0 specification:
 * https://docs.github.com/en/apps/oauth-apps/building-oauth-apps
 */
export class GitHubOAuthProvider extends BaseOAuthProvider {
  private readonly allowSignup: boolean;

  constructor(config: GitHubOAuthConfig) {
    // Set GitHub-specific defaults
    const githubConfig = {
      ...config,
      provider: OAuthProviderType.GITHUB,
      authorizeUrl: 'https://github.com/login/oauth/authorize',
      tokenUrl: 'https://github.com/login/oauth/access_token',
      scopes: config.scopes || ['user:email'],
    };

    super(githubConfig);

    // GitHub-specific configuration
    this.allowSignup = config.allowSignup ?? true;
  }

  /**
   * Validate GitHub-specific configuration
   */
  protected validateProviderSpecific(): string[] {
    const errors: string[] = [];

    // Validate required scopes
    const requiredScopes = ['user:email'];
    for (const scope of requiredScopes) {
      if (!this.scopes.includes(scope)) {
        errors.push(`Missing required scope: ${scope}`);
      }
    }

    return errors;
  }

  /**
   * Get GitHub-specific authorization parameters
   */
  protected getProviderSpecificAuthParams(): Record<string, string | number> {
    const params: Record<string, string | number> = {};

    if (!this.allowSignup) {
      params.allow_signup = 'false';
    }

    return params;
  }

  /**
   * Get GitHub-specific token request parameters
   */
  protected getProviderSpecificTokenParams(): Record<string, string> {
    return {};
  }

  /**
   * Get GitHub-specific token request headers
   */
  protected getTokenRequestHeaders(): Record<string, string> {
    return {
      'Accept': 'application/json',
      'User-Agent': 'Universal-Stamps-Protocol/1.0'
    };
  }

  /**
   * Get user profile from GitHub APIs
   */
  public async getUserProfile(accessToken: string): Promise<OAuthUserProfile | OAuthError> {
    try {
      // Get user basic information
      const userResponse = await fetch('https://api.github.com/user', {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Accept': 'application/vnd.github.v3+json',
          'User-Agent': 'Universal-Stamps-Protocol/1.0'
        }
      });

      if (!userResponse.ok) {
        const error = await userResponse.json() as any;
        return {
          error: 'server_error' as any,
          error_description: error.message || 'Failed to fetch user profile'
        };
      }

      const userData = await userResponse.json() as any;

      // Get user emails (required for email scope)
      const emailsResponse = await fetch('https://api.github.com/user/emails', {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Accept': 'application/vnd.github.v3+json',
          'User-Agent': 'Universal-Stamps-Protocol/1.0'
        }
      });

      let primaryEmail = userData.email;

      if (emailsResponse.ok) {
        const emails = await emailsResponse.json() as any[];
        // Find primary email
        const primary = emails.find((email: any) => email.primary);
        if (primary) {
          primaryEmail = primary.email;
        }
      }

      // Validate required fields
      if (!userData.id) {
        return {
          error: 'server_error' as any,
          error_description: 'Missing user ID from GitHub'
        };
      }

      if (!primaryEmail) {
        return {
          error: 'server_error' as any,
          error_description: 'No email address available from GitHub'
        };
      }

      return {
        id: String(userData.id),
        email: primaryEmail,
        name: userData.name || userData.login,
        picture: userData.avatar_url,
        provider: OAuthProviderType.GITHUB,
        raw: {
          ...(userData as Record<string, unknown>),
          primary_email: primaryEmail
        }
      };

    } catch (error) {
      return {
        error: 'server_error' as any,
        error_description: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}

/**
 * GitHub OAuth Provider Configuration Factory
 */
export class GitHubOAuthConfigFactory {
  /**
   * Create GitHub OAuth configuration
   */
  public static create(options: {
    clientId: string;
    clientSecret?: string;
    callbackUrl: string;
    allowSignup?: boolean;
    additionalScopes?: string[];
  }): GitHubOAuthConfig {
    const baseScopes = ['user:email'];
    const scopes = options.additionalScopes 
      ? [...baseScopes, ...options.additionalScopes]
      : baseScopes;

    return {
      provider: OAuthProviderType.GITHUB,
      clientId: options.clientId,
      clientSecret: options.clientSecret,
      authorizeUrl: 'https://github.com/login/oauth/authorize',
      tokenUrl: 'https://github.com/login/oauth/access_token',
      scopes: [...new Set(scopes)], // Remove duplicates
      callbackUrl: options.callbackUrl,
      allowSignup: options.allowSignup ?? true
    };
  }

  /**
   * Create configuration for different environments
   */
  public static createForEnvironment(
    environment: 'development' | 'staging' | 'production',
    options: {
      clientId: string;
      baseCallbackUrl: string;
      allowSignup?: boolean;
    }
  ): GitHubOAuthConfig {
    const callbackUrls = {
      development: `${options.baseCallbackUrl}/auth/callback/github`,
      staging: `${options.baseCallbackUrl}/auth/callback/github`,
      production: `${options.baseCallbackUrl}/auth/callback/github`
    };

    return this.create({
      clientId: options.clientId,
      callbackUrl: callbackUrls[environment],
      allowSignup: options.allowSignup ?? (environment !== 'production'),
      additionalScopes: environment === 'development' ? ['read:user'] : undefined
    });
  }
}