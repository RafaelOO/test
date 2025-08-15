/**
 * Google OAuth Provider Implementation
 * Universal Stamps Protocol - OAuth Configuration
 * 
 * Implements Requirement 5.2.1: Google OAuth Configuration
 * - Client ID from Google Cloud Console
 * - Scopes: email, profile
 * - Callback URL configured in Cognito
 */

import { BaseOAuthProvider } from './base-provider';
import {
  OAuthProviderType,
  GoogleOAuthConfig,
  OAuthUserProfile,
  OAuthError
} from './types';

/**
 * Google OAuth Provider
 * 
 * Follows Google OAuth 2.0 specification:
 * https://developers.google.com/identity/protocols/oauth2
 */
export class GoogleOAuthProvider extends BaseOAuthProvider {
  private readonly hostedDomain?: string;
  private readonly accessType: 'online' | 'offline';
  private readonly approvalPrompt: 'force' | 'auto';

  constructor(config: GoogleOAuthConfig) {
    // Set Google-specific defaults
    const googleConfig = {
      ...config,
      provider: OAuthProviderType.GOOGLE,
      authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenUrl: 'https://oauth2.googleapis.com/token',
      scopes: config.scopes || ['email', 'profile'],
    };

    super(googleConfig);

    // Google-specific configuration
    this.hostedDomain = config.hostedDomain;
    this.accessType = config.accessType || 'online';
    this.approvalPrompt = config.approvalPrompt || 'auto';
  }

  /**
   * Validate Google-specific configuration
   */
  protected validateProviderSpecific(): string[] {
    const errors: string[] = [];

    // Validate required scopes
    const requiredScopes = ['email', 'profile'];
    for (const scope of requiredScopes) {
      if (!this.scopes.includes(scope)) {
        errors.push(`Missing required scope: ${scope}`);
      }
    }

    // Validate hosted domain format if provided
    if (this.hostedDomain && !this.isValidDomain(this.hostedDomain)) {
      errors.push('Invalid hosted domain format');
    }

    return errors;
  }

  /**
   * Get Google-specific authorization parameters
   */
  protected getProviderSpecificAuthParams(): Record<string, string | number> {
    const params: Record<string, string | number> = {
      access_type: this.accessType,
      include_granted_scopes: 'true'
    };

    if (this.approvalPrompt === 'force') {
      params.prompt = 'consent';
    }

    if (this.hostedDomain) {
      params.hd = this.hostedDomain;
    }

    return params;
  }

  /**
   * Get Google-specific token request parameters
   */
  protected getProviderSpecificTokenParams(): Record<string, string> {
    return {};
  }

  /**
   * Get user profile from Google APIs
   */
  public async getUserProfile(accessToken: string): Promise<OAuthUserProfile | OAuthError> {
    try {
      const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Accept': 'application/json'
        }
      });

      if (!response.ok) {
        const error = await response.json() as any;
        return {
          error: 'server_error' as any,
          error_description: error.error?.message || 'Failed to fetch user profile'
        };
      }

      const userData = await response.json() as any;

      // Validate required fields
      if (!userData.id || !userData.email) {
        return {
          error: 'server_error' as any,
          error_description: 'Missing required user data from Google'
        };
      }

      // Validate hosted domain if configured
      if (this.hostedDomain && userData.hd !== this.hostedDomain) {
        return {
          error: 'access_denied' as any,
          error_description: `User not from required domain: ${this.hostedDomain}`
        };
      }

      return {
        id: userData.id,
        email: userData.email,
        name: userData.name || userData.email,
        picture: userData.picture,
        provider: OAuthProviderType.GOOGLE,
        raw: userData as Record<string, unknown>
      };

    } catch (error) {
      return {
        error: 'server_error' as any,
        error_description: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Validate domain format
   */
  private isValidDomain(domain: string): boolean {
    const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    return domainRegex.test(domain) && domain.length <= 253;
  }
}

/**
 * Google OAuth Provider Configuration Factory
 */
export class GoogleOAuthConfigFactory {
  /**
   * Create Google OAuth configuration
   */
  public static create(options: {
    clientId: string;
    clientSecret?: string;
    callbackUrl: string;
    hostedDomain?: string;
    accessType?: 'online' | 'offline';
    approvalPrompt?: 'force' | 'auto';
    additionalScopes?: string[];
  }): GoogleOAuthConfig {
    const baseScopes = ['email', 'profile'];
    const scopes = options.additionalScopes 
      ? [...baseScopes, ...options.additionalScopes]
      : baseScopes;

    return {
      provider: OAuthProviderType.GOOGLE,
      clientId: options.clientId,
      clientSecret: options.clientSecret,
      authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenUrl: 'https://oauth2.googleapis.com/token',
      scopes: [...new Set(scopes)], // Remove duplicates
      callbackUrl: options.callbackUrl,
      hostedDomain: options.hostedDomain,
      accessType: options.accessType || 'online',
      approvalPrompt: options.approvalPrompt || 'auto'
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
      hostedDomain?: string;
    }
  ): GoogleOAuthConfig {
    const callbackUrls = {
      development: `${options.baseCallbackUrl}/auth/callback/google`,
      staging: `${options.baseCallbackUrl}/auth/callback/google`,
      production: `${options.baseCallbackUrl}/auth/callback/google`
    };

    return this.create({
      clientId: options.clientId,
      callbackUrl: callbackUrls[environment],
      hostedDomain: options.hostedDomain,
      accessType: environment === 'development' ? 'offline' : 'online',
      approvalPrompt: environment === 'development' ? 'force' : 'auto'
    });
  }
}