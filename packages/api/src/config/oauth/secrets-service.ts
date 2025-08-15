/**
 * OAuth Secrets Management Service
 * Universal Stamps Protocol - OAuth Configuration
 * 
 * Manages OAuth credentials securely using AWS Secrets Manager
 * Implements caching for performance optimization
 */

import {
  SecretsManagerClient,
  GetSecretValueCommand,
  CreateSecretCommand,
  UpdateSecretCommand,
  DeleteSecretCommand,
  DescribeSecretCommand,
  PutSecretValueCommand
} from '@aws-sdk/client-secrets-manager';

import {
  OAuthCredentials,
  OAuthProviderType,
  OAuthEnvironmentConfig
} from './types';

/**
 * Secret Cache Entry
 */
interface SecretCacheEntry {
  value: OAuthCredentials;
  timestamp: number;
  ttl: number;
}

/**
 * OAuth Secrets Service
 * 
 * Handles secure storage and retrieval of OAuth credentials
 * from AWS Secrets Manager with optional caching
 */
export class OAuthSecretsService {
  private readonly client: SecretsManagerClient;
  private readonly secretPrefix: string;
  private readonly cacheEnabled: boolean;
  private readonly cacheTtl: number;
  private readonly cache = new Map<string, SecretCacheEntry>();

  constructor(config: OAuthEnvironmentConfig['secretsManager']) {
    this.client = new SecretsManagerClient({
      region: config.region
    });
    this.secretPrefix = config.secretPrefix;
    this.cacheEnabled = config.cacheEnabled;
    this.cacheTtl = config.cacheTtl;
  }

  /**
   * Get OAuth credentials for a provider
   */
  public async getOAuthCredentials(
    provider: OAuthProviderType,
    environment: string = process.env.NODE_ENV || 'development'
  ): Promise<OAuthCredentials | null> {
    const secretName = this.getSecretName(provider, environment);

    // Check cache first if enabled
    if (this.cacheEnabled) {
      const cached = this.getFromCache(secretName);
      if (cached) {
        return cached;
      }
    }

    try {
      const command = new GetSecretValueCommand({
        SecretId: secretName
      });

      const response = await this.client.send(command);

      if (!response.SecretString) {
        return null;
      }

      const secretData = JSON.parse(response.SecretString);
      const credentials: OAuthCredentials = {
        clientId: secretData.clientId,
        clientSecret: secretData.clientSecret,
        provider,
        environment: environment as any,
        createdAt: new Date(secretData.createdAt),
        updatedAt: new Date(secretData.updatedAt || secretData.createdAt)
      };

      // Cache the result if caching is enabled
      if (this.cacheEnabled) {
        this.setCache(secretName, credentials);
      }

      return credentials;

    } catch (error: any) {
      if (error.name === 'ResourceNotFoundException') {
        return null;
      }
      throw new Error(`Failed to retrieve OAuth credentials for ${provider}: ${error.message}`);
    }
  }

  /**
   * Store OAuth credentials for a provider
   */
  public async storeOAuthCredentials(
    provider: OAuthProviderType,
    credentials: {
      clientId: string;
      clientSecret: string;
    },
    environment: string = process.env.NODE_ENV || 'development'
  ): Promise<void> {
    const secretName = this.getSecretName(provider, environment);
    const now = new Date().toISOString();

    const secretValue = {
      clientId: credentials.clientId,
      clientSecret: credentials.clientSecret,
      provider,
      environment,
      createdAt: now,
      updatedAt: now
    };

    try {
      // Try to update existing secret first
      const updateCommand = new PutSecretValueCommand({
        SecretId: secretName,
        SecretString: JSON.stringify(secretValue)
      });

      await this.client.send(updateCommand);

    } catch (error: any) {
      if (error.name === 'ResourceNotFoundException') {
        // Create new secret if it doesn't exist
        const createCommand = new CreateSecretCommand({
          Name: secretName,
          SecretString: JSON.stringify(secretValue),
          Description: `OAuth credentials for ${provider} (${environment})`
        });

        await this.client.send(createCommand);
      } else {
        throw new Error(`Failed to store OAuth credentials for ${provider}: ${error.message}`);
      }
    }

    // Invalidate cache for this secret
    if (this.cacheEnabled) {
      this.cache.delete(secretName);
    }
  }

  /**
   * Delete OAuth credentials for a provider
   */
  public async deleteOAuthCredentials(
    provider: OAuthProviderType,
    environment: string = process.env.NODE_ENV || 'development'
  ): Promise<void> {
    const secretName = this.getSecretName(provider, environment);

    try {
      const command = new DeleteSecretCommand({
        SecretId: secretName,
        ForceDeleteWithoutRecovery: false, // Allow 30-day recovery period
        RecoveryWindowInDays: 30
      });

      await this.client.send(command);

      // Remove from cache
      if (this.cacheEnabled) {
        this.cache.delete(secretName);
      }

    } catch (error: any) {
      if (error.name !== 'ResourceNotFoundException') {
        throw new Error(`Failed to delete OAuth credentials for ${provider}: ${error.message}`);
      }
    }
  }

  /**
   * Check if credentials exist for a provider
   */
  public async hasOAuthCredentials(
    provider: OAuthProviderType,
    environment: string = process.env.NODE_ENV || 'development'
  ): Promise<boolean> {
    const secretName = this.getSecretName(provider, environment);

    try {
      const command = new DescribeSecretCommand({
        SecretId: secretName
      });

      const response = await this.client.send(command);
      return response.DeletedDate === undefined;

    } catch (error: any) {
      if (error.name === 'ResourceNotFoundException') {
        return false;
      }
      throw new Error(`Failed to check OAuth credentials for ${provider}: ${error.message}`);
    }
  }

  /**
   * List all OAuth providers with credentials
   */
  public async listOAuthProviders(
    environment: string = process.env.NODE_ENV || 'development'
  ): Promise<OAuthProviderType[]> {
    const providers: OAuthProviderType[] = [];

    for (const provider of Object.values(OAuthProviderType)) {
      if (await this.hasOAuthCredentials(provider, environment)) {
        providers.push(provider);
      }
    }

    return providers;
  }

  /**
   * Clear all cached credentials
   */
  public clearCache(): void {
    this.cache.clear();
  }

  /**
   * Get cache statistics
   */
  public getCacheStats(): {
    size: number;
    entries: Array<{ key: string; timestamp: number; ttl: number }>;
  } {
    return {
      size: this.cache.size,
      entries: Array.from(this.cache.entries()).map(([key, entry]) => ({
        key,
        timestamp: entry.timestamp,
        ttl: entry.ttl
      }))
    };
  }

  /**
   * Generate secret name for AWS Secrets Manager
   */
  private getSecretName(provider: OAuthProviderType, environment: string): string {
    return `${this.secretPrefix}${provider}/${environment}`;
  }

  /**
   * Get credentials from cache
   */
  private getFromCache(secretName: string): OAuthCredentials | null {
    const entry = this.cache.get(secretName);

    if (!entry) {
      return null;
    }

    // Check if cache entry has expired
    const now = Date.now();
    if (now - entry.timestamp > entry.ttl) {
      this.cache.delete(secretName);
      return null;
    }

    return entry.value;
  }

  /**
   * Store credentials in cache
   */
  private setCache(secretName: string, credentials: OAuthCredentials): void {
    this.cache.set(secretName, {
      value: credentials,
      timestamp: Date.now(),
      ttl: this.cacheTtl
    });

    // Clean up expired entries periodically
    if (this.cache.size % 10 === 0) {
      this.cleanupCache();
    }
  }

  /**
   * Remove expired entries from cache
   */
  private cleanupCache(): void {
    const now = Date.now();
    
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > entry.ttl) {
        this.cache.delete(key);
      }
    }
  }
}

/**
 * OAuth Secrets Service Factory
 */
export class OAuthSecretsServiceFactory {
  /**
   * Create secrets service instance
   */
  public static create(config?: Partial<OAuthEnvironmentConfig['secretsManager']>): OAuthSecretsService {
    const defaultConfig: OAuthEnvironmentConfig['secretsManager'] = {
      region: process.env.AWS_REGION || 'us-east-1',
      secretPrefix: process.env.SECRETS_PREFIX || 'usp/oauth/',
      cacheEnabled: process.env.OAUTH_CACHE_ENABLED !== 'false',
      cacheTtl: parseInt(process.env.OAUTH_CACHE_TTL || '300000') // 5 minutes default
    };

    return new OAuthSecretsService({
      ...defaultConfig,
      ...config
    });
  }

  /**
   * Create service for specific environment
   */
  public static createForEnvironment(
    environment: 'development' | 'staging' | 'production'
  ): OAuthSecretsService {
    const envConfigs = {
      development: {
        region: 'us-east-1',
        secretPrefix: 'usp/oauth/dev/',
        cacheEnabled: true,
        cacheTtl: 600000 // 10 minutes for development
      },
      staging: {
        region: 'us-east-1',
        secretPrefix: 'usp/oauth/staging/',
        cacheEnabled: true,
        cacheTtl: 300000 // 5 minutes for staging
      },
      production: {
        region: 'us-east-1',
        secretPrefix: 'usp/oauth/prod/',
        cacheEnabled: true,
        cacheTtl: 300000 // 5 minutes for production
      }
    };

    return new OAuthSecretsService(envConfigs[environment]);
  }
}