// ============================================================================
// UNIVERSAL STAMPS PROTOCOL - API TYPES DEFINITION
// ============================================================================

export interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  message?: string;
  error?: string;
  timestamp?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface ApiError {
  message: string;
  status: number;
  code?: string;
  details?: any;
  timestamp?: string;
}

// ============================================================================
// STAMP RELATED TYPES
// ============================================================================

export type StampMode = 'INSTANT' | 'EFFICIENT' | 'BALANCED';
export type StampStatus = 'pending' | 'processing' | 'confirmed' | 'failed' | 'cancelled';
export type ContentType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp' | 'image/svg+xml';

export interface StampMetadata {
  title: string;
  description?: string;
  artist: string;
  tags?: string[];
  year: number;
  contentType: ContentType;
  fileSize: number;
  dimensions?: {
    width: number;
    height: number;
  };
  checksum?: string;
}

export interface StampRequest {
  metadata: StampMetadata;
  content: string; // Base64 encoded content
  mode: StampMode;
  walletAddress: string;
  userSignature?: string; // Optional wallet signature for authentication
}

export interface StampResponse {
  id: string;
  txid: string;
  status: StampStatus;
  metadata: StampMetadata;
  cost: {
    btc: number;
    usd: number;
    satoshis: number;
    feeRate: number; // sats/vB
  };
  estimatedConfirmationTime: string;
  createdAt: string;
  updatedAt: string;
  stampData: {
    imageHash: string;
    blockchainProof?: string;
    inscriptionId?: string;
    outputIndex?: number;
  };
  walletAddress: string;
  networkInfo?: {
    network: 'mainnet' | 'testnet' | 'regtest';
    blockHeight?: number;
    confirmations?: number;
  };
}

export interface StampVerification {
  valid: boolean;
  stamp: StampResponse;
  blockchain: {
    confirmed: boolean;
    blockHeight?: number;
    blockHash?: string;
    confirmations: number;
    timestamp?: string;
  };
  integrity: {
    checksumValid: boolean;
    metadataValid: boolean;
    contentValid: boolean;
  };
}

export interface UserStampsRequest {
  walletAddress: string;
  page?: number;
  limit?: number;
  status?: StampStatus;
  sortBy?: 'createdAt' | 'updatedAt' | 'cost' | 'title';
  sortOrder?: 'asc' | 'desc';
  search?: string;
  tags?: string[];
}

// ============================================================================
// TRANSACTION RELATED TYPES
// ============================================================================

export type TransactionStatus = 'pending' | 'confirmed' | 'failed' | 'cancelled' | 'expired';

export interface TransactionResponse {
  txid: string;
  status: TransactionStatus;
  confirmations: number;
  blockHeight?: number;
  blockHash?: string;
  timestamp?: string;
  fee: {
    btc: number;
    satoshis: number;
    feeRate: number; // sats/vB
  };
  inputs: Array<{
    txid: string;
    vout: number;
    value: number;
    address: string;
  }>;
  outputs: Array<{
    value: number;
    address: string;
    scriptPubKey: string;
  }>;
  size: number;
  virtualSize: number;
  weight: number;
  error?: string;
  estimatedConfirmationTime?: string;
  broadcastAt?: string;
  confirmedAt?: string;
}

export interface TransactionBroadcastRequest {
  rawTransaction: string;
  walletAddress: string;
  metadata?: {
    stampId?: string;
    purpose: string;
    notes?: string;
  };
}

export interface TransactionBroadcastResponse {
  txid: string;
  success: boolean;
  message: string;
  estimatedConfirmationTime: string;
}

export interface UTXO {
  txid: string;
  vout: number;
  value: number; // in satoshis
  scriptPubKey: string;
  address: string;
  confirmations: number;
  spendable: boolean;
}

export interface BalanceResponse {
  confirmed: number; // in satoshis
  unconfirmed: number; // in satoshis
  total: number; // in satoshis
  btc: {
    confirmed: number;
    unconfirmed: number;
    total: number;
  };
  usd: {
    confirmed: number;
    unconfirmed: number;
    total: number;
  };
  utxos: UTXO[];
}

// ============================================================================
// MODE RECOMMENDATION TYPES
// ============================================================================

export type UrgencyLevel = 'low' | 'medium' | 'high';
export type BudgetLevel = 'low' | 'medium' | 'high';

export interface ModeRecommendationRequest {
  contentSize: number; // in bytes
  contentType: ContentType;
  urgency?: UrgencyLevel;
  budget?: BudgetLevel;
  networkConditions?: {
    currentFeeRate?: number;
    mempoolSize?: number;
    blockHeight?: number;
  };
}

export interface ModeComparison {
  mode: StampMode;
  cost: {
    btc: number;
    usd: number;
    satoshis: number;
  };
  estimatedTime: string;
  confidence: number; // 0-1
  pros: string[];
  cons: string[];
  feeRate: number; // sats/vB
}

export interface ModeRecommendationResponse {
  recommended: StampMode;
  confidence: number; // 0-1
  reasoning: string;
  alternatives: ModeComparison[];
  networkAnalysis: {
    currentFeeRates: {
      fast: number; // sats/vB
      medium: number;
      slow: number;
    };
    mempoolSize: number;
    averageConfirmationTimes: {
      fast: string;
      medium: string;
      slow: string;
    };
    congestionLevel: 'low' | 'medium' | 'high';
  };
  costComparison: {
    instant: { btc: number; usd: number; time: string; feeRate: number };
    efficient: { btc: number; usd: number; time: string; feeRate: number };
    balanced: { btc: number; usd: number; time: string; feeRate: number };
  };
}

// ============================================================================
// ANALYTICS TYPES
// ============================================================================

export interface AnalyticsTimeframe {
  start: string; // ISO date string
  end: string; // ISO date string
}

export interface StampAnalytics {
  totalStamps: number;
  totalValue: {
    btc: number;
    usd: number;
    satoshis: number;
  };
  averageCost: {
    btc: number;
    usd: number;
    satoshis: number;
  };
  statusBreakdown: Record<StampStatus, number>;
  modeBreakdown: Record<StampMode, number>;
  contentTypeBreakdown: Record<ContentType, number>;
  timeSeriesData: Array<{
    date: string;
    count: number;
    value: number;
    averageCost: number;
  }>;
}

export interface UserAnalytics extends StampAnalytics {
  walletAddress: string;
  firstStamp: string; // ISO date string
  lastStamp: string; // ISO date string
  totalSpent: {
    btc: number;
    usd: number;
    satoshis: number;
  };
  averageStampSize: number; // in bytes
  favoriteMode: StampMode;
  mostUsedContentType: ContentType;
}

export interface NetworkAnalytics {
  totalStamps: number;
  totalUsers: number;
  networkValue: {
    btc: number;
    usd: number;
    satoshis: number;
  };
  dailyStats: Array<{
    date: string;
    stamps: number;
    users: number;
    volume: number; // in satoshis
  }>;
  modePopularity: Record<StampMode, {
    count: number;
    percentage: number;
    averageCost: number;
  }>;
  performanceMetrics: {
    averageProcessingTime: number; // in seconds
    successRate: number; // 0-1
    averageConfirmationTime: number; // in minutes
  };
}

export interface AnalyticsExportRequest {
  format: 'json' | 'csv' | 'xlsx';
  timeframe: AnalyticsTimeframe;
  metrics: Array<'stamps' | 'transactions' | 'costs' | 'users' | 'performance'>;
  walletAddress?: string; // For user-specific exports
}

export interface AnalyticsExportResponse {
  exportId: string;
  status: 'processing' | 'completed' | 'failed';
  downloadUrl?: string;
  expiresAt: string; // ISO date string
  fileSize?: number; // in bytes
}

// ============================================================================
// WEBSOCKET TYPES
// ============================================================================

export type WebSocketEventType = 
  | 'stamp_created'
  | 'stamp_processing'
  | 'stamp_confirmed'
  | 'stamp_failed'
  | 'transaction_broadcast'
  | 'transaction_confirmed'
  | 'network_update'
  | 'connection'
  | 'connected'
  | 'disconnected'
  | 'message'
  | 'auth-error'
  | 'auth-challenge'
  | 'auth-response'
  | 'ping'
  | 'pong'
  | 'subscription-error'
  | 'error'
  | 'heartbeat';

export interface WebSocketEvent<T = any> {
  type: WebSocketEventType;
  timestamp: string;
  data: T;
  userId?: string;
  sessionId?: string;
}

export interface StampUpdateEvent {
  stampId: string;
  txid: string;
  status: StampStatus;
  confirmations?: number;
  blockHeight?: number;
  estimatedConfirmationTime?: string;
  error?: string;
}

export interface TransactionUpdateEvent {
  txid: string;
  status: TransactionStatus;
  confirmations: number;
  blockHeight?: number;
  blockHash?: string;
  fee?: {
    btc: number;
    satoshis: number;
  };
}

export interface NetworkUpdateEvent {
  blockHeight: number;
  difficulty: number;
  hashRate: number;
  mempoolSize: number;
  feeEstimates: {
    fast: number;
    medium: number;
    slow: number;
  };
}

export interface WebSocketSubscription {
  id: string;
  type: string;
  channel?: string;
  filters?: {
    walletAddress?: string;
    stampId?: string;
    txid?: string;
    eventTypes?: WebSocketEventType[];
  };
}

// ============================================================================
// NETWORK AND SYSTEM TYPES
// ============================================================================

export interface NetworkStatus {
  connected: boolean;
  network: 'mainnet' | 'testnet' | 'regtest';
  blockHeight: number;
  blockHash: string;
  difficulty: number;
  hashRate: number;
  mempoolSize: number;
  feeEstimates: {
    fast: number; // sats/vB
    medium: number;
    slow: number;
    minimum: number;
  };
  averageBlockTime: number; // in seconds
  nodeVersion: string;
  protocolVersion: number;
  lastBlockTime: string; // ISO date string
}

export interface SystemHealth {
  status: 'healthy' | 'degraded' | 'down';
  services: {
    database: 'up' | 'down' | 'degraded';
    bitcoin: 'up' | 'down' | 'degraded';
    redis: 'up' | 'down' | 'degraded';
    storage: 'up' | 'down' | 'degraded';
  };
  metrics: {
    responseTime: number; // in ms
    uptime: number; // in seconds
    cpuUsage: number; // percentage
    memoryUsage: number; // percentage
    diskUsage: number; // percentage
  };
  lastCheck: string; // ISO date string
}

// ============================================================================
// FILE UPLOAD TYPES
// ============================================================================

export interface FileUploadProgress {
  loaded: number; // bytes uploaded
  total: number; // total bytes
  percentage: number; // 0-100
  speed: number; // bytes per second
  timeRemaining: number; // estimated seconds remaining
}

export interface FileValidation {
  valid: boolean;
  errors: string[];
  warnings: string[];
  fileInfo: {
    name: string;
    size: number;
    type: string;
    lastModified: number;
    checksum: string;
  };
}

export interface UploadResult {
  success: boolean;
  fileId: string;
  url: string;
  metadata: {
    filename: string;
    size: number;
    contentType: string;
    checksum: string;
    uploadedAt: string;
  };
  error?: string;
}

// ============================================================================
// ERROR HANDLING TYPES
// ============================================================================

export interface ValidationError {
  field: string;
  code: string;
  message: string;
  value?: any;
}

export interface DetailedApiError extends ApiError {
  validationErrors?: ValidationError[];
  requestId?: string;
  timestamp: string;
  path?: string;
  method?: string;
}

// ============================================================================
// AUTHENTICATION TYPES
// ============================================================================

export interface WalletAuthRequest {
  walletAddress: string;
  signature: string;
  message: string;
  publicKey?: string;
  walletProvider: 'xverse' | 'leather' | 'unisat' | 'custom';
}

export interface AuthToken {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: 'Bearer';
  scope: string[];
}

export interface UserProfile {
  id: string;
  walletAddress: string;
  username?: string;
  email?: string;
  createdAt: string;
  lastLoginAt: string;
  preferences: {
    defaultMode: StampMode;
    notifications: boolean;
    theme: 'light' | 'dark' | 'auto';
  };
  stats: {
    totalStamps: number;
    totalSpent: {
      btc: number;
      usd: number;
    };
  };
}