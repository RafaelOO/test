import { Request } from 'express';

// Base API Response Types
export interface APIResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  timestamp: string;
}

// Artwork/Stamp Types
export interface ArtworkMetadata {
  title: string;
  artist: string;
  year: number;
  description?: string;
  thumbnail?: string;
  contentType: string;
  fileSize: number;
}

export interface CreateStampRequest {
  metadata: ArtworkMetadata;
  content: Buffer | string; // Base64 encoded or binary
  mode?: 'INSTANT' | 'EFFICIENT' | 'BALANCED';
  walletAddress: string;
}

export interface BatchStampRequest {
  stamps: CreateStampRequest[];
  walletAddress: string;
}

export interface StampDetails {
  id: string;
  txid?: string;
  metadata: ArtworkMetadata;
  status: 'PENDING' | 'CONFIRMED' | 'FAILED';
  mode: 'INSTANT' | 'EFFICIENT' | 'BALANCED';
  fee?: number;
  timestamp: string;
  confirmations?: number;
  blockHeight?: number;
}

// Fee Estimation Types
export interface FeeEstimate {
  instant: number;
  efficient: number;
  balanced: number;
  currentBlockHeight: number;
  estimatedConfirmationTimes: {
    instant: string; // "~10 minutes"
    efficient: string; // "~30 minutes"  
    balanced: string; // "~20 minutes"
  };
}

// Wallet Types
export enum WalletProvider {
  XVERSE = 'xverse',
  LEATHER = 'leather',
  UNISAT = 'unisat',
  ORDINALS_WALLET = 'ordinals-wallet',
}

export interface WalletConnection {
  address: string;
  walletType: 'xverse' | 'leather' | 'unisat' | 'ordinals-wallet';
  publicKey?: string;
  balance?: number;
}

export interface ConnectWalletRequest {
  walletType: 'xverse' | 'leather' | 'unisat' | 'ordinals-wallet';
  signature?: string;
  message?: string;
}

// Smart Mode Types
export interface ModeRecommendation {
  recommended: 'INSTANT' | 'EFFICIENT' | 'BALANCED';
  confidence: number; // 0-1
  reasons: string[];
  alternatives: {
    mode: 'INSTANT' | 'EFFICIENT' | 'BALANCED';
    score: number;
    tradeoffs: string[];
  }[];
}

export interface ModeRecommendationRequest {
  contentSize: number;
  contentType: string;
  urgency: 'low' | 'medium' | 'high';
  budget: 'low' | 'medium' | 'high';
  networkConditions?: {
    congestion: number; // 0-1
    avgFee: number;
  };
}

// Transaction Types
export interface TransactionStatus {
  txid: string;
  status: 'PENDING' | 'CONFIRMED' | 'FAILED';
  confirmations: number;
  fee: number;
  timestamp: string;
  blockHeight?: number;
  rawTransaction?: string;
}

// Import User type
import { User } from '../database/entities/User';

// Extended Express Request for legacy wallet auth
export interface AuthenticatedRequest extends Request {
  wallet?: WalletConnection;
  // Legacy user type for backward compatibility
  user?: {
    address: string;
    walletType: string;
  };
}

// New authenticated request type for JWT auth
export interface JWTAuthenticatedRequest extends Request {
  user?: User;
  session?: {
    id: string;
    userId: string;
    data: any;
  };
  authContext?: {
    ipAddress?: string;
    userAgent?: string;
    origin?: string;
    referer?: string;
    acceptLanguage?: string;
  };
  tokenPayload?: {
    userId: string;
    email: string;
    role: string;
    sessionId: string;
    iat: number;
    exp: number;
    jti?: string;
  };
}

// WebSocket Message Types
export interface WSMessage {
  type: 'TRANSACTION_UPDATE' | 'STAMP_STATUS' | 'ERROR' | 'SUBSCRIPTION';
  data: any;
  timestamp: string;
}

export interface TransactionUpdate {
  txid: string;
  status: 'PENDING' | 'CONFIRMED' | 'FAILED';
  confirmations: number;
  blockHeight?: number;
}

// Error Types
export enum APIErrorCode {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  WALLET_ERROR = 'WALLET_ERROR',
  BITCOIN_ERROR = 'BITCOIN_ERROR',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  UNAUTHORIZED = 'UNAUTHORIZED',
  NOT_FOUND = 'NOT_FOUND',
  RATE_LIMIT = 'RATE_LIMIT'
}

export class APIError extends Error {
  constructor(
    public code: APIErrorCode,
    public message: string,
    public statusCode: number = 400,
    public details?: any
  ) {
    super(message);
    this.name = 'APIError';
  }
}