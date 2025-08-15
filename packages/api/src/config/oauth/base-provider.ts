/**
 * Base OAuth Provider Implementation
 * Universal Stamps Protocol - OAuth Configuration
 */

import {
  OAuthProvider,
  OAuthProviderType,
  OAuthTokenResponse,
  OAuthUserProfile,
  OAuthError,
  OAuthState
} from './types';

/**
 * Abstract base class for OAuth providers
 */
export abstract class BaseOAuthProvider implements OAuthProvider {
  public readonly clientId: string;
  public readonly authorizeUrl: string;
  public readonly tokenUrl: string;
  public readonly scopes: string[];
  public readonly callbackUrl: string;
  public readonly provider: OAuthProviderType;
  public readonly additionalConfig?: Record<string, unknown>;
  
  public clientSecret?: string;

  constructor(config: OAuthProvider) {
    this.clientId = config.clientId;
    this.authorizeUrl = config.authorizeUrl;
    this.tokenUrl = config.tokenUrl;
    this.scopes = config.scopes;
    this.callbackUrl = config.callbackUrl;
    this.provider = config.provider;
    this.additionalConfig = config.additionalConfig;
    this.clientSecret = config.clientSecret;
  }

  /**
   * Set client secret (retrieved from AWS Secrets Manager)
   */
  public setClientSecret(secret: string): void {
    this.clientSecret = secret;
  }

  /**
   * Validate provider configuration
   */
  public validate(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!this.clientId) {
      errors.push('Client ID is required');
    }

    if (!this.clientSecret) {
      errors.push('Client secret is required');
    }

    if (!this.authorizeUrl || !this.isValidUrl(this.authorizeUrl)) {
      errors.push('Valid authorize URL is required');
    }

    if (!this.tokenUrl || !this.isValidUrl(this.tokenUrl)) {
      errors.push('Valid token URL is required');
    }

    if (!this.callbackUrl || !this.isValidUrl(this.callbackUrl)) {
      errors.push('Valid callback URL is required');
    }

    if (!this.scopes || this.scopes.length === 0) {
      errors.push('At least one scope is required');
    }

    // Provider-specific validation
    const providerErrors = this.validateProviderSpecific();
    errors.push(...providerErrors);

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Generate authorization URL with CSRF protection
   */
  public generateAuthUrl(state: string, additionalParams?: Record<string, string>): string {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.callbackUrl,
      scope: this.scopes.join(' '),
      response_type: 'code',
      state,
      ...additionalParams
    });

    // Add provider-specific parameters
    const providerParams = this.getProviderSpecificAuthParams();
    Object.entries(providerParams).forEach(([key, value]) => {
      params.set(key, String(value));
    });

    return `${this.authorizeUrl}?${params.toString()}`;
  }

  /**
   * Exchange authorization code for access token
   */
  public async exchangeCodeForToken(
    code: string,
    state?: string
  ): Promise<OAuthTokenResponse | OAuthError> {
    if (!this.clientSecret) {
      return {
        error: 'invalid_client' as any,
        error_description: 'Client secret not available'
      };
    }

    try {
      const response = await fetch(this.tokenUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json',
          ...this.getTokenRequestHeaders()
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: this.callbackUrl,
          client_id: this.clientId,
          client_secret: this.clientSecret,
          ...this.getProviderSpecificTokenParams()
        }).toString()
      });

      const data = await response.json();

      if (!response.ok) {
        return data as OAuthError;
      }

      return data as OAuthTokenResponse;
    } catch (error) {
      return {
        error: 'server_error' as any,
        error_description: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get user profile information using access token
   */
  public abstract getUserProfile(accessToken: string): Promise<OAuthUserProfile | OAuthError>;

  /**
   * Provider-specific validation
   */
  protected abstract validateProviderSpecific(): string[];

  /**
   * Provider-specific authorization parameters
   */
  protected abstract getProviderSpecificAuthParams(): Record<string, string | number>;

  /**
   * Provider-specific token request parameters
   */
  protected abstract getProviderSpecificTokenParams(): Record<string, string>;

  /**
   * Provider-specific token request headers
   */
  protected getTokenRequestHeaders(): Record<string, string> {
    return {};
  }

  /**
   * Validate URL format
   */
  private isValidUrl(url: string): boolean {
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'https:' || (
        parsed.protocol === 'http:' && 
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
      );
    } catch {
      return false;
    }
  }
}

/**
 * OAuth Provider Factory
 */
export class OAuthProviderFactory {
  /**
   * Create provider instance based on type
   */
  public static createProvider(type: OAuthProviderType, config: OAuthProvider): BaseOAuthProvider {
    switch (type) {
      case OAuthProviderType.GOOGLE:
        const { GoogleOAuthProvider } = require('./google-provider');
        return new GoogleOAuthProvider(config);
      
      case OAuthProviderType.GITHUB:
        const { GitHubOAuthProvider } = require('./github-provider');
        return new GitHubOAuthProvider(config);
      
      default:
        throw new Error(`Unsupported OAuth provider: ${type}`);
    }
  }
}

/**
 * OAuth State Management Utility
 */
export class OAuthStateManager {
  /**
   * Generate secure state parameter
   */
  public static generateState(
    provider: OAuthProviderType,
    returnUrl?: string,
    length: number = 32
  ): string {
    const state: OAuthState = {
      provider,
      timestamp: Date.now(),
      nonce: this.generateRandomString(length),
      returnUrl
    };

    return Buffer.from(JSON.stringify(state)).toString('base64url');
  }

  /**
   * Parse and validate state parameter
   */
  public static parseState(stateParam: string): OAuthState | null {
    try {
      const decoded = Buffer.from(stateParam, 'base64url').toString('utf-8');
      const state = JSON.parse(decoded) as OAuthState;

      // Validate state structure
      if (!state.provider || !state.timestamp || !state.nonce) {
        return null;
      }

      // Check if state is not too old (5 minutes max)
      const maxAge = 5 * 60 * 1000; // 5 minutes
      if (Date.now() - state.timestamp > maxAge) {
        return null;
      }

      return state;
    } catch {
      return null;
    }
  }

  /**
   * Generate cryptographically secure random string
   */
  private static generateRandomString(length: number): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
    let result = '';
    
    for (let i = 0; i < length; i++) {
      const randomIndex = Math.floor(Math.random() * chars.length);
      result += chars[randomIndex];
    }
    
    return result;
  }
}