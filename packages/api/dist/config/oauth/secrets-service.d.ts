/**
 * OAuth Secrets Management Service
 * Universal Stamps Protocol - OAuth Configuration
 *
 * Manages OAuth credentials securely using AWS Secrets Manager
 * Implements caching for performance optimization
 */
import { OAuthCredentials, OAuthProviderType, OAuthEnvironmentConfig } from './types';
/**
 * OAuth Secrets Service
 *
 * Handles secure storage and retrieval of OAuth credentials
 * from AWS Secrets Manager with optional caching
 */
export declare class OAuthSecretsService {
    private readonly client;
    private readonly secretPrefix;
    private readonly cacheEnabled;
    private readonly cacheTtl;
    private readonly cache;
    constructor(config: OAuthEnvironmentConfig['secretsManager']);
    /**
     * Get OAuth credentials for a provider
     */
    getOAuthCredentials(provider: OAuthProviderType, environment?: string): Promise<OAuthCredentials | null>;
    /**
     * Store OAuth credentials for a provider
     */
    storeOAuthCredentials(provider: OAuthProviderType, credentials: {
        clientId: string;
        clientSecret: string;
    }, environment?: string): Promise<void>;
    /**
     * Delete OAuth credentials for a provider
     */
    deleteOAuthCredentials(provider: OAuthProviderType, environment?: string): Promise<void>;
    /**
     * Check if credentials exist for a provider
     */
    hasOAuthCredentials(provider: OAuthProviderType, environment?: string): Promise<boolean>;
    /**
     * List all OAuth providers with credentials
     */
    listOAuthProviders(environment?: string): Promise<OAuthProviderType[]>;
    /**
     * Clear all cached credentials
     */
    clearCache(): void;
    /**
     * Get cache statistics
     */
    getCacheStats(): {
        size: number;
        entries: Array<{
            key: string;
            timestamp: number;
            ttl: number;
        }>;
    };
    /**
     * Generate secret name for AWS Secrets Manager
     */
    private getSecretName;
    /**
     * Get credentials from cache
     */
    private getFromCache;
    /**
     * Store credentials in cache
     */
    private setCache;
    /**
     * Remove expired entries from cache
     */
    private cleanupCache;
}
/**
 * OAuth Secrets Service Factory
 */
export declare class OAuthSecretsServiceFactory {
    /**
     * Create secrets service instance
     */
    static create(config?: Partial<OAuthEnvironmentConfig['secretsManager']>): OAuthSecretsService;
    /**
     * Create service for specific environment
     */
    static createForEnvironment(environment: 'development' | 'staging' | 'production'): OAuthSecretsService;
}
//# sourceMappingURL=secrets-service.d.ts.map