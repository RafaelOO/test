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

import * as crypto from 'crypto';
import axios, { AxiosError } from 'axios';
import { CognitoIdentityProviderClient, AdminCreateUserCommand, AdminSetUserPasswordCommand } from '@aws-sdk/client-cognito-identity-provider';
import { oauthConfig, OAuthProvider, OAuthProviderConfig } from '../../config/oauth.config';

/**
 * OAuth Token Response from Provider
 */
export interface OAuthTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token?: string;
  scope: string;
  id_token?: string;
}

/**
 * Normalized User Profile
 */
export interface OAuthUserProfile {
  id: string;
  email: string;
  name: string;
  picture?: string;
  provider: OAuthProvider;
  verified: boolean;
  raw: Record<string, any>;
}

/**
 * OAuth State Parameter (for CSRF protection)
 */
export interface OAuthState {
  provider: OAuthProvider;
  nonce: string;
  timestamp: number;
  returnUrl?: string;
}

/**
 * OAuth Error
 */
export class OAuthError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly provider?: OAuthProvider,
    public readonly details?: Record<string, any>
  ) {
    super(message);
    this.name = 'OAuthError';
  }
}

/**
 * OAuth Service Implementation
 */
export class OAuthService {
  private cognitoClient: CognitoIdentityProviderClient;
  private stateStore = new Map<string, OAuthState>();

  constructor() {
    this.cognitoClient = new CognitoIdentityProviderClient({
      region: process.env.COGNITO_REGION || 'eu-central-1'
    });
  }

  /**
   * Generate authorization URL for OAuth provider
   */
  async generateAuthorizationUrl(
    provider: OAuthProvider, 
    returnUrl?: string
  ): Promise<{ url: string; state: string }> {
    const config = oauthConfig.getProviderConfig(provider);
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
    if (provider === OAuthProvider.GOOGLE) {
      params.set('access_type', 'offline');
      params.set('prompt', 'consent');
    } else if (provider === OAuthProvider.GITHUB) {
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
  async handleCallback(
    provider: OAuthProvider,
    code: string,
    state: string
  ): Promise<{
    profile: OAuthUserProfile;
    tokens: OAuthTokenResponse;
  }> {
    // Validate state parameter
    const stateData = this.validateState(state, provider);
    
    const config = oauthConfig.getProviderConfig(provider);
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
    } catch (error) {
      if (error instanceof OAuthError) {
        throw error;
      }
      
      throw new OAuthError(
        `OAuth callback failed: ${error}`,
        'CALLBACK_FAILED',
        provider,
        { originalError: error }
      );
    }
  }

  /**
   * Refresh OAuth access token
   */
  async refreshAccessToken(
    provider: OAuthProvider,
    refreshToken: string
  ): Promise<OAuthTokenResponse> {
    const config = oauthConfig.getProviderConfig(provider);
    if (!config) {
      throw new OAuthError(`Provider ${provider} not configured`, 'PROVIDER_NOT_CONFIGURED', provider);
    }

    try {
      const response = await axios.post(config.tokenUrl, {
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
    } catch (error) {
      throw new OAuthError(
        `Token refresh failed: ${error}`,
        'TOKEN_REFRESH_FAILED',
        provider,
        { originalError: error }
      );
    }
  }

  /**
   * Generate state parameter for CSRF protection
   */
  private generateState(provider: OAuthProvider, returnUrl?: string): OAuthState {
    const nonce = crypto.randomBytes(16).toString('hex');
    const state: OAuthState = {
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
  private validateState(nonce: string, expectedProvider: OAuthProvider): OAuthState {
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
  private async exchangeCodeForTokens(
    provider: OAuthProvider,
    code: string,
    config: OAuthProviderConfig
  ): Promise<OAuthTokenResponse> {
    const params = {
      grant_type: 'authorization_code',
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.callbackUrl
    };

    try {
      const response = await axios.post(config.tokenUrl, params, {
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        timeout: 10000
      });

      return this.normalizeTokenResponse(response.data, provider);
    } catch (error) {
      const axiosError = error as AxiosError;
      throw new OAuthError(
        `Token exchange failed: ${axiosError.message}`,
        'TOKEN_EXCHANGE_FAILED',
        provider,
        { 
          statusCode: axiosError.response?.status,
          responseData: axiosError.response?.data 
        }
      );
    }
  }

  /**
   * Get user profile from OAuth provider
   */
  private async getUserProfile(
    provider: OAuthProvider,
    accessToken: string,
    config: OAuthProviderConfig
  ): Promise<OAuthUserProfile> {
    try {
      const response = await axios.get(config.userInfoUrl, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Accept': 'application/json'
        },
        timeout: 10000
      });

      return this.normalizeUserProfile(response.data, provider);
    } catch (error) {
      const axiosError = error as AxiosError;
      throw new OAuthError(
        `Failed to fetch user profile: ${axiosError.message}`,
        'PROFILE_FETCH_FAILED',
        provider,
        { 
          statusCode: axiosError.response?.status,
          responseData: axiosError.response?.data 
        }
      );
    }
  }

  /**
   * Normalize token response across providers
   */
  private normalizeTokenResponse(data: any, provider: OAuthProvider): OAuthTokenResponse {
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
  private normalizeUserProfile(data: any, provider: OAuthProvider): OAuthUserProfile {
    switch (provider) {
      case OAuthProvider.GOOGLE:
        return {
          id: data.id,
          email: data.email,
          name: data.name,
          picture: data.picture,
          provider,
          verified: data.verified_email === true,
          raw: data
        };

      case OAuthProvider.GITHUB:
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
  private async syncUserWithCognito(profile: OAuthUserProfile): Promise<void> {
    try {
      const userPoolId = process.env.COGNITO_USER_POOL_ID;
      if (!userPoolId) {
        throw new Error('COGNITO_USER_POOL_ID not configured');
      }

      // Generate a temporary password for Cognito user
      const tempPassword = crypto.randomBytes(16).toString('base64') + 'A1!';

      const createUserCommand = new AdminCreateUserCommand({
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
      const setPasswordCommand = new AdminSetUserPasswordCommand({
        UserPoolId: userPoolId,
        Username: profile.email,
        Password: tempPassword,
        Permanent: true
      });

      await this.cognitoClient.send(setPasswordCommand);

    } catch (error: any) {
      // User might already exist, which is fine
      if (error.name === 'UsernameExistsException') {
        console.log(`User ${profile.email} already exists in Cognito`);
        return;
      }
      
      throw new OAuthError(
        `Failed to sync user with Cognito: ${error.message}`,
        'COGNITO_SYNC_FAILED',
        profile.provider,
        { originalError: error }
      );
    }
  }

  /**
   * Validate OAuth provider configuration
   */
  validateProvider(provider: OAuthProvider): {
    isValid: boolean;
    errors: string[];
  } {
    const config = oauthConfig.getProviderConfig(provider);
    const errors: string[] = [];

    if (!config) {
      errors.push(`Provider ${provider} not configured`);
      return { isValid: false, errors };
    }

    if (!config.clientId) errors.push('Client ID not configured');
    if (!config.clientSecret) errors.push('Client secret not configured');
    if (!config.authorizeUrl) errors.push('Authorization URL not configured');
    if (!config.tokenUrl) errors.push('Token URL not configured');
    if (!config.userInfoUrl) errors.push('User info URL not configured');
    if (!config.callbackUrl) errors.push('Callback URL not configured');
    if (!config.scopes || config.scopes.length === 0) errors.push('Scopes not configured');

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Clean up expired state parameters
   */
  cleanup(): void {
    const now = Date.now();
    const entries = Array.from(this.stateStore.entries());
    for (const [nonce, state] of entries) {
      if (now - state.timestamp > 5 * 60 * 1000) {
        this.stateStore.delete(nonce);
      }
    }
  }
}

// Export singleton instance
export const oauthService = new OAuthService();

// Export types
export { OAuthProvider };