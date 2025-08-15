/**
 * OAuth Configuration Module
 * Universal Stamps Protocol - OAuth Provider Configuration
 * 
 * This module provides centralized OAuth configuration for Google and GitHub providers,
 * integrated with AWS Cognito User Pool and AWS Secrets Manager.
 * 
 * Features:
 * - OAuth 2.0 configuration for Google and GitHub
 * - Integration with AWS Cognito eu-central-1
 * - Secure secrets management via AWS Secrets Manager
 * - GDPR compliance for EU users
 * - Environment-specific configuration
 */

import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';

/**
 * OAuth Provider Types
 */
export enum OAuthProvider {
  GOOGLE = 'google',
  GITHUB = 'github'
}

/**
 * OAuth Provider Configuration Interface
 */
export interface OAuthProviderConfig {
  clientId: string;
  clientSecret: string;
  authorizeUrl: string;
  tokenUrl: string;
  scopes: string[];
  callbackUrl: string;
  userInfoUrl: string;
}

/**
 * Complete OAuth Configuration
 */
export interface OAuthConfig {
  providers: {
    [OAuthProvider.GOOGLE]?: OAuthProviderConfig;
    [OAuthProvider.GITHUB]?: OAuthProviderConfig;
  };
  cognito: {
    region: string;
    userPoolId: string;
    clientId: string;
    domain: string;
  };
  security: {
    stateLength: number;
    tokenCacheTtl: number;
    maxRetryAttempts: number;
  };
  cors: {
    allowedOrigins: string[];
    allowCredentials: boolean;
  };
}

/**
 * OAuth Secrets Interface (stored in AWS Secrets Manager)
 */
interface OAuthSecrets {
  google?: {
    clientId: string;
    clientSecret: string;
  };
  github?: {
    clientId: string;
    clientSecret: string;
  };
}

/**
 * OAuth Configuration Manager
 */
export class OAuthConfigManager {
  private config: OAuthConfig | null = null;
  private secretsClient: SecretsManagerClient;
  private readonly secretsName = 'usp/oauth/providers';

  constructor() {
    this.secretsClient = new SecretsManagerClient({
      region: process.env.COGNITO_REGION || 'eu-central-1'
    });
  }

  /**
   * Initialize OAuth configuration
   */
  async initialize(): Promise<void> {
    try {
      const secrets = await this.loadSecretsFromAWS();
      this.config = this.buildConfiguration(secrets);
    } catch (error) {
      console.error('Failed to initialize OAuth configuration:', error);
      throw new Error(`OAuth initialization failed: ${error}`);
    }
  }

  /**
   * Get OAuth configuration
   */
  getConfig(): OAuthConfig {
    if (!this.config) {
      throw new Error('OAuth configuration not initialized. Call initialize() first.');
    }
    return this.config;
  }

  /**
   * Get provider configuration
   */
  getProviderConfig(provider: OAuthProvider): OAuthProviderConfig | null {
    if (!this.config) {
      throw new Error('OAuth configuration not initialized. Call initialize() first.');
    }
    return this.config.providers[provider] || null;
  }

  /**
   * Check if provider is enabled
   */
  isProviderEnabled(provider: OAuthProvider): boolean {
    return this.getProviderConfig(provider) !== null;
  }

  /**
   * Get enabled providers
   */
  getEnabledProviders(): OAuthProvider[] {
    if (!this.config) {
      return [];
    }
    return Object.keys(this.config.providers) as OAuthProvider[];
  }

  /**
   * Get client-safe configuration (without secrets)
   */
  getClientConfig(): {
    providers: Array<{
      provider: OAuthProvider;
      clientId: string;
      scopes: string[];
      authorizeUrl: string;
    }>;
    cognito: {
      region: string;
      userPoolId: string;
      clientId: string;
      domain: string;
    };
  } {
    if (!this.config) {
      throw new Error('OAuth configuration not initialized. Call initialize() first.');
    }

    const providers = Object.entries(this.config.providers).map(([provider, config]) => ({
      provider: provider as OAuthProvider,
      clientId: config!.clientId,
      scopes: config!.scopes,
      authorizeUrl: config!.authorizeUrl
    }));

    return {
      providers,
      cognito: this.config.cognito
    };
  }

  /**
   * Load secrets from AWS Secrets Manager
   */
  private async loadSecretsFromAWS(): Promise<OAuthSecrets> {
    try {
      const command = new GetSecretValueCommand({
        SecretId: this.secretsName
      });

      const response = await this.secretsClient.send(command);
      
      if (!response.SecretString) {
        throw new Error('No secret string found');
      }

      return JSON.parse(response.SecretString) as OAuthSecrets;
    } catch (error) {
      console.error('Failed to load OAuth secrets from AWS:', error);
      
      // Fallback to environment variables for development
      if (process.env.NODE_ENV === 'development') {
        console.warn('Using fallback environment variables for OAuth configuration');
        return this.loadSecretsFromEnvironment();
      }
      
      throw error;
    }
  }

  /**
   * Fallback: Load secrets from environment variables
   */
  private loadSecretsFromEnvironment(): OAuthSecrets {
    const secrets: OAuthSecrets = {};

    // Google OAuth
    if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
      secrets.google = {
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET
      };
    }

    // GitHub OAuth
    if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
      secrets.github = {
        clientId: process.env.GITHUB_CLIENT_ID,
        clientSecret: process.env.GITHUB_CLIENT_SECRET
      };
    }

    return secrets;
  }

  /**
   * Build complete OAuth configuration
   */
  private buildConfiguration(secrets: OAuthSecrets): OAuthConfig {
    const environment = process.env.NODE_ENV || 'development';
    const baseUrl = this.getBaseUrl(environment);

    const config: OAuthConfig = {
      providers: {},
      cognito: {
        region: process.env.COGNITO_REGION || 'eu-central-1',
        userPoolId: process.env.COGNITO_USER_POOL_ID || '',
        clientId: process.env.COGNITO_WEB_CLIENT_ID || '',
        domain: process.env.COGNITO_DOMAIN || ''
      },
      security: {
        stateLength: 32,
        tokenCacheTtl: 300, // 5 minutes
        maxRetryAttempts: 3
      },
      cors: {
        allowedOrigins: this.getAllowedOrigins(environment),
        allowCredentials: true
      }
    };

    // Configure Google OAuth if secrets are available
    if (secrets.google) {
      config.providers[OAuthProvider.GOOGLE] = {
        clientId: secrets.google.clientId,
        clientSecret: secrets.google.clientSecret,
        authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
        tokenUrl: 'https://oauth2.googleapis.com/token',
        userInfoUrl: 'https://www.googleapis.com/oauth2/v2/userinfo',
        scopes: ['openid', 'profile', 'email'],
        callbackUrl: `${baseUrl}/api/oauth/callback/google`
      };
    }

    // Configure GitHub OAuth if secrets are available
    if (secrets.github) {
      config.providers[OAuthProvider.GITHUB] = {
        clientId: secrets.github.clientId,
        clientSecret: secrets.github.clientSecret,
        authorizeUrl: 'https://github.com/login/oauth/authorize',
        tokenUrl: 'https://github.com/login/oauth/access_token',
        userInfoUrl: 'https://api.github.com/user',
        scopes: ['user:email', 'read:user'],
        callbackUrl: `${baseUrl}/api/oauth/callback/github`
      };
    }

    return config;
  }

  /**
   * Get base URL for environment
   */
  private getBaseUrl(environment: string): string {
    switch (environment) {
      case 'development':
        return process.env.DEV_BASE_URL || 'http://localhost:3000';
      case 'staging':
        return process.env.STAGING_BASE_URL || 'https://staging.universalstamps.io';
      case 'production':
        return process.env.PROD_BASE_URL || 'https://universalstamps.io';
      default:
        return 'http://localhost:3000';
    }
  }

  /**
   * Get allowed origins for CORS
   */
  private getAllowedOrigins(environment: string): string[] {
    switch (environment) {
      case 'development':
        return [
          'http://localhost:3000',
          'http://localhost:3001',
          'http://127.0.0.1:3000'
        ];
      case 'staging':
        return [
          'https://staging.universalstamps.io',
          'https://staging-app.universalstamps.io'
        ];
      case 'production':
        return [
          'https://universalstamps.io',
          'https://app.universalstamps.io'
        ];
      default:
        return ['http://localhost:3000'];
    }
  }

  /**
   * Validate configuration
   */
  validateConfiguration(): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!this.config) {
      errors.push('Configuration not initialized');
      return { isValid: false, errors, warnings };
    }

    // Validate Cognito configuration
    if (!this.config.cognito.userPoolId) {
      errors.push('COGNITO_USER_POOL_ID is required');
    }
    if (!this.config.cognito.clientId) {
      errors.push('COGNITO_WEB_CLIENT_ID is required');
    }
    if (!this.config.cognito.region) {
      errors.push('COGNITO_REGION is required');
    }

    // Validate at least one provider is configured
    if (Object.keys(this.config.providers).length === 0) {
      warnings.push('No OAuth providers configured');
    }

    // Validate each provider configuration
    for (const [provider, config] of Object.entries(this.config.providers)) {
      if (!config) continue;

      if (!config.clientId) {
        errors.push(`${provider} client ID is required`);
      }
      if (!config.clientSecret) {
        errors.push(`${provider} client secret is required`);
      }
      if (!config.callbackUrl) {
        errors.push(`${provider} callback URL is required`);
      }
      if (!config.scopes || config.scopes.length === 0) {
        warnings.push(`${provider} has no scopes configured`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }
}

// Export singleton instance
export const oauthConfig = new OAuthConfigManager();