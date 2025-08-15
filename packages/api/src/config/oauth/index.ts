/**
 * OAuth Configuration Module - Main Exports
 * Universal Stamps Protocol - OAuth Configuration
 */

// Types and interfaces
export * from './types';

// Base provider and factory
export * from './base-provider';

// Provider implementations
export * from './google-provider';
export * from './github-provider';

// Secrets management
export * from './secrets-service';

// Configuration manager
export * from './config';

// Re-export singleton for convenience
export { oauthConfig } from './config';