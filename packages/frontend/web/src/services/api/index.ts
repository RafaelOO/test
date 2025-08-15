/**
 * Universal Stamps Protocol - API Layer Index
 * 
 * Central export point for all API services, types, and utilities
 */

// Core API Client (Legacy)
export { default as apiClient } from './client';
export type { ApiError, ApiResponse, RetryConfig } from './client';

// Enhanced Authenticated API Client
export { default as authenticatedApiClient } from './authenticated-client';
export type { AuthTokens } from './authenticated-client';

// API Services
export { default as StampsAPIService } from './stamps.api';
export { default as TransactionsAPIService } from './transactions.api';
export { default as AnalyticsAPIService } from './analytics.api';

// Import for internal use
import StampsAPIService from './stamps.api';
import TransactionsAPIService from './transactions.api';
import AnalyticsAPIService from './analytics.api';

// WebSocket Client
export { 
  default as WebSocketClient,
  getWebSocketClient,
  initializeWebSocketClient,
  cleanupWebSocketClient
} from './websocket.client';

// Import for internal use
import {
  getWebSocketClient,
  initializeWebSocketClient,
  cleanupWebSocketClient
} from './websocket.client';

// Types
export * from './types';
import type { AnalyticsTimeframe } from './types';

// Re-export commonly used types for convenience
export type {
  // Stamp types
  StampRequest,
  StampResponse,
  StampStatus,
  StampMode,
  StampMetadata,
  StampVerification,
  UserStampsRequest,
  ContentType,

  // Transaction types
  TransactionResponse,
  TransactionStatus,
  TransactionBroadcastRequest,
  TransactionBroadcastResponse,
  UTXO,
  BalanceResponse,

  // Analytics types
  AnalyticsTimeframe,
  StampAnalytics,
  UserAnalytics,
  NetworkAnalytics,
  AnalyticsExportRequest,
  AnalyticsExportResponse,

  // WebSocket types
  WebSocketEvent,
  WebSocketEventType,
  WebSocketSubscription,
  StampUpdateEvent,
  TransactionUpdateEvent,
  NetworkUpdateEvent,

  // Network types
  NetworkStatus,
  SystemHealth,
  
  // Common types
  PaginatedResponse,
  FileUploadProgress,
  FileValidation,
  UrgencyLevel,
  BudgetLevel,
  ModeRecommendationRequest,
  ModeRecommendationResponse,
} from './types';

/**
 * API Configuration
 */
export const API_CONFIG = {
  BASE_URL: process.env.REACT_APP_API_URL || 'http://localhost:3001/api',
  WS_URL: process.env.REACT_APP_WS_URL || 'ws://localhost:3001',
  TIMEOUT: 30000,
  MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB
  SUPPORTED_FORMATS: ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'] as const,
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
};

/**
 * Utility functions
 */
export const apiUtils = {
  /**
   * Check if file is supported
   */
  isSupportedFileType: (file: File): boolean => {
    return (API_CONFIG.SUPPORTED_FORMATS as readonly string[]).includes(file.type);
  },

  /**
   * Check if file size is within limits
   */
  isValidFileSize: (file: File): boolean => {
    return file.size > 0 && file.size <= API_CONFIG.MAX_FILE_SIZE;
  },

  /**
   * Validate file for stamp creation
   */
  validateFileForStamp: (file: File): { valid: boolean; errors: string[] } => {
    const errors: string[] = [];

    if (!apiUtils.isSupportedFileType(file)) {
      errors.push(`Unsupported file type: ${file.type}. Supported types: ${API_CONFIG.SUPPORTED_FORMATS.join(', ')}`);
    }

    if (!apiUtils.isValidFileSize(file)) {
      if (file.size === 0) {
        errors.push('File is empty');
      } else {
        errors.push(`File too large: ${(file.size / 1024 / 1024).toFixed(2)}MB. Maximum: ${API_CONFIG.MAX_FILE_SIZE / 1024 / 1024}MB`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  },

  /**
   * Format file size for display
   */
  formatFileSize: (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  },

  /**
   * Generate timestamp for API requests
   */
  getTimestamp: (): string => new Date().toISOString(),

  /**
   * Create timeframe for analytics
   */
  createTimeframe: (start: Date, end: Date): AnalyticsTimeframe => ({
    start: start.toISOString(),
    end: end.toISOString(),
  }),

  /**
   * Convert satoshis to BTC
   */
  satoshisToBTC: (satoshis: number): number => satoshis / 100000000,

  /**
   * Convert BTC to satoshis
   */
  btcToSatoshis: (btc: number): number => Math.round(btc * 100000000),

  /**
   * Format Bitcoin value for display
   */
  formatBitcoinValue: (satoshis: number, format: 'BTC' | 'sats' | 'both' = 'both'): string => {
    const btc = apiUtils.satoshisToBTC(satoshis);
    
    switch (format) {
      case 'BTC':
        return `${btc.toFixed(8)} BTC`;
      case 'sats':
        return `${satoshis.toLocaleString()} sats`;
      case 'both':
        return `${btc.toFixed(8)} BTC (${satoshis.toLocaleString()} sats)`;
      default:
        return `${btc.toFixed(8)} BTC`;
    }
  },

  /**
   * Check if transaction ID is valid
   */
  isValidTxid: (txid: string): boolean => /^[0-9A-Fa-f]{64}$/.test(txid),

  /**
   * Check if Bitcoin address format is valid (basic check)
   */
  isValidBitcoinAddress: (address: string): boolean => {
    // Basic validation - in production, use a proper Bitcoin address validation library
    return /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(address) || // Legacy
           /^bc1[a-z0-9]{39,59}$/.test(address) || // Bech32
           /^3[a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(address); // P2SH
  },

  /**
   * Estimate confirmation time based on fee rate
   */
  estimateConfirmationTime: (feeRate: number): string => {
    if (feeRate >= 50) return '~10 minutes (next block)';
    if (feeRate >= 20) return '~20 minutes (1-2 blocks)';
    if (feeRate >= 10) return '~30 minutes (2-3 blocks)';
    if (feeRate >= 5) return '~1 hour (3-6 blocks)';
    if (feeRate >= 2) return '~2 hours (6-12 blocks)';
    return '~6+ hours (12+ blocks)';
  },

  /**
   * Get transaction priority level
   */
  getTransactionPriority: (feeRate: number): 'low' | 'medium' | 'high' => {
    if (feeRate >= 20) return 'high';
    if (feeRate >= 10) return 'medium';
    return 'low';
  },

  /**
   * Generate unique request ID for debugging
   */
  generateRequestId: (): string => {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  },
};

/**
 * Error handling utilities
 */
export const errorUtils = {
  /**
   * Check if error is a network error
   */
  isNetworkError: (error: any): boolean => {
    return !error.response && error.request;
  },

  /**
   * Check if error is a timeout error
   */
  isTimeoutError: (error: any): boolean => {
    return error.code === 'ECONNABORTED' || error.message?.includes('timeout');
  },

  /**
   * Check if error is a server error
   */
  isServerError: (error: any): boolean => {
    return error.response?.status >= 500;
  },

  /**
   * Check if error is a client error
   */
  isClientError: (error: any): boolean => {
    return error.response?.status >= 400 && error.response?.status < 500;
  },

  /**
   * Get user-friendly error message
   */
  getUserFriendlyMessage: (error: any): string => {
    if (errorUtils.isNetworkError(error)) {
      return 'Network error. Please check your internet connection.';
    }
    
    if (errorUtils.isTimeoutError(error)) {
      return 'Request timed out. Please try again.';
    }
    
    if (errorUtils.isServerError(error)) {
      return 'Server error. Please try again later.';
    }
    
    if (error.response?.data?.message) {
      return error.response.data.message;
    }
    
    if (error.message) {
      return error.message;
    }
    
    return 'An unexpected error occurred. Please try again.';
  },
};

/**
 * Constants for common operations
 */
export const CONSTANTS = {
  SATOSHIS_PER_BTC: 100000000,
  MIN_RELAY_FEE: 1, // satoshi per byte
  DUST_THRESHOLD: 546, // satoshis
  MAX_SCRIPT_SIZE: 10000, // bytes
  MAX_TX_SIZE: 100000, // bytes
  AVERAGE_BLOCK_TIME: 600, // seconds (10 minutes)
  CONFIRMATIONS_FOR_FINAL: 6,
  
  // Stamp specific constants
  MAX_STAMP_SIZE: 10 * 1024 * 1024, // 10MB
  MIN_STAMP_SIZE: 1024, // 1KB
  MAX_METADATA_LENGTH: 1000, // characters
  
  // API limits
  MAX_BATCH_SIZE: 100,
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
  
  // Timeouts
  API_TIMEOUT: 30000, // 30 seconds
  WS_PING_INTERVAL: 30000, // 30 seconds
  WS_RECONNECT_DELAY: 1000, // 1 second
  WS_MAX_RECONNECT_ATTEMPTS: 10,
} as const;

/**
 * Default export - main API interface
 */
const USP_API = {
  stamps: StampsAPIService,
  transactions: TransactionsAPIService,
  analytics: AnalyticsAPIService,
  websocket: {
    client: getWebSocketClient,
    initialize: initializeWebSocketClient,
    cleanup: cleanupWebSocketClient,
  },
  utils: apiUtils,
  errors: errorUtils,
  config: API_CONFIG,
  constants: CONSTANTS,
};

export default USP_API;