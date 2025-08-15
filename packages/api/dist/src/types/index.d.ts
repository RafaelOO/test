import { Request } from 'express';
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
    content: Buffer | string;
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
export interface FeeEstimate {
    instant: number;
    efficient: number;
    balanced: number;
    currentBlockHeight: number;
    estimatedConfirmationTimes: {
        instant: string;
        efficient: string;
        balanced: string;
    };
}
export interface WalletConnection {
    address: string;
    walletType: 'xverse' | 'leather' | 'unisat';
    publicKey?: string;
    balance?: number;
}
export interface ConnectWalletRequest {
    walletType: 'xverse' | 'leather' | 'unisat';
    signature?: string;
    message?: string;
}
export interface ModeRecommendation {
    recommended: 'INSTANT' | 'EFFICIENT' | 'BALANCED';
    confidence: number;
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
        congestion: number;
        avgFee: number;
    };
}
export interface TransactionStatus {
    txid: string;
    status: 'PENDING' | 'CONFIRMED' | 'FAILED';
    confirmations: number;
    fee: number;
    timestamp: string;
    blockHeight?: number;
    rawTransaction?: string;
}
export interface AuthenticatedRequest extends Request {
    wallet?: WalletConnection;
    user?: {
        address: string;
        walletType: string;
    };
}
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
export declare enum APIErrorCode {
    VALIDATION_ERROR = "VALIDATION_ERROR",
    WALLET_ERROR = "WALLET_ERROR",
    BITCOIN_ERROR = "BITCOIN_ERROR",
    INTERNAL_ERROR = "INTERNAL_ERROR",
    UNAUTHORIZED = "UNAUTHORIZED",
    NOT_FOUND = "NOT_FOUND",
    RATE_LIMIT = "RATE_LIMIT"
}
export declare class APIError extends Error {
    code: APIErrorCode;
    message: string;
    statusCode: number;
    details?: any | undefined;
    constructor(code: APIErrorCode, message: string, statusCode?: number, details?: any | undefined);
}
//# sourceMappingURL=index.d.ts.map