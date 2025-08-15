"use strict";
/**
 * OAuth Secrets Management Service
 * Universal Stamps Protocol - OAuth Configuration
 *
 * Manages OAuth credentials securely using AWS Secrets Manager
 * Implements caching for performance optimization
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.OAuthSecretsServiceFactory = exports.OAuthSecretsService = void 0;
const client_secrets_manager_1 = require("@aws-sdk/client-secrets-manager");
const types_1 = require("./types");
/**
 * OAuth Secrets Service
 *
 * Handles secure storage and retrieval of OAuth credentials
 * from AWS Secrets Manager with optional caching
 */
class OAuthSecretsService {
    constructor(config) {
        this.cache = new Map();
        this.client = new client_secrets_manager_1.SecretsManagerClient({
            region: config.region
        });
        this.secretPrefix = config.secretPrefix;
        this.cacheEnabled = config.cacheEnabled;
        this.cacheTtl = config.cacheTtl;
    }
    /**
     * Get OAuth credentials for a provider
     */
    async getOAuthCredentials(provider, environment = process.env.NODE_ENV || 'development') {
        const secretName = this.getSecretName(provider, environment);
        // Check cache first if enabled
        if (this.cacheEnabled) {
            const cached = this.getFromCache(secretName);
            if (cached) {
                return cached;
            }
        }
        try {
            const command = new client_secrets_manager_1.GetSecretValueCommand({
                SecretId: secretName
            });
            const response = await this.client.send(command);
            if (!response.SecretString) {
                return null;
            }
            const secretData = JSON.parse(response.SecretString);
            const credentials = {
                clientId: secretData.clientId,
                clientSecret: secretData.clientSecret,
                provider,
                environment: environment,
                createdAt: new Date(secretData.createdAt),
                updatedAt: new Date(secretData.updatedAt || secretData.createdAt)
            };
            // Cache the result if caching is enabled
            if (this.cacheEnabled) {
                this.setCache(secretName, credentials);
            }
            return credentials;
        }
        catch (error) {
            if (error.name === 'ResourceNotFoundException') {
                return null;
            }
            throw new Error(`Failed to retrieve OAuth credentials for ${provider}: ${error.message}`);
        }
    }
    /**
     * Store OAuth credentials for a provider
     */
    async storeOAuthCredentials(provider, credentials, environment = process.env.NODE_ENV || 'development') {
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
            const updateCommand = new client_secrets_manager_1.PutSecretValueCommand({
                SecretId: secretName,
                SecretString: JSON.stringify(secretValue)
            });
            await this.client.send(updateCommand);
        }
        catch (error) {
            if (error.name === 'ResourceNotFoundException') {
                // Create new secret if it doesn't exist
                const createCommand = new client_secrets_manager_1.CreateSecretCommand({
                    Name: secretName,
                    SecretString: JSON.stringify(secretValue),
                    Description: `OAuth credentials for ${provider} (${environment})`
                });
                await this.client.send(createCommand);
            }
            else {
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
    async deleteOAuthCredentials(provider, environment = process.env.NODE_ENV || 'development') {
        const secretName = this.getSecretName(provider, environment);
        try {
            const command = new client_secrets_manager_1.DeleteSecretCommand({
                SecretId: secretName,
                ForceDeleteWithoutRecovery: false, // Allow 30-day recovery period
                RecoveryWindowInDays: 30
            });
            await this.client.send(command);
            // Remove from cache
            if (this.cacheEnabled) {
                this.cache.delete(secretName);
            }
        }
        catch (error) {
            if (error.name !== 'ResourceNotFoundException') {
                throw new Error(`Failed to delete OAuth credentials for ${provider}: ${error.message}`);
            }
        }
    }
    /**
     * Check if credentials exist for a provider
     */
    async hasOAuthCredentials(provider, environment = process.env.NODE_ENV || 'development') {
        const secretName = this.getSecretName(provider, environment);
        try {
            const command = new client_secrets_manager_1.DescribeSecretCommand({
                SecretId: secretName
            });
            const response = await this.client.send(command);
            return response.DeletedDate === undefined;
        }
        catch (error) {
            if (error.name === 'ResourceNotFoundException') {
                return false;
            }
            throw new Error(`Failed to check OAuth credentials for ${provider}: ${error.message}`);
        }
    }
    /**
     * List all OAuth providers with credentials
     */
    async listOAuthProviders(environment = process.env.NODE_ENV || 'development') {
        const providers = [];
        for (const provider of Object.values(types_1.OAuthProviderType)) {
            if (await this.hasOAuthCredentials(provider, environment)) {
                providers.push(provider);
            }
        }
        return providers;
    }
    /**
     * Clear all cached credentials
     */
    clearCache() {
        this.cache.clear();
    }
    /**
     * Get cache statistics
     */
    getCacheStats() {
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
    getSecretName(provider, environment) {
        return `${this.secretPrefix}${provider}/${environment}`;
    }
    /**
     * Get credentials from cache
     */
    getFromCache(secretName) {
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
    setCache(secretName, credentials) {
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
    cleanupCache() {
        const now = Date.now();
        for (const [key, entry] of this.cache.entries()) {
            if (now - entry.timestamp > entry.ttl) {
                this.cache.delete(key);
            }
        }
    }
}
exports.OAuthSecretsService = OAuthSecretsService;
/**
 * OAuth Secrets Service Factory
 */
class OAuthSecretsServiceFactory {
    /**
     * Create secrets service instance
     */
    static create(config) {
        const defaultConfig = {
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
    static createForEnvironment(environment) {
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
exports.OAuthSecretsServiceFactory = OAuthSecretsServiceFactory;
//# sourceMappingURL=secrets-service.js.map