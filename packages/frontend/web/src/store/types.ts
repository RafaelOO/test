/**
 * Redux State Types for Universal Stamps Protocol
 * Defines all TypeScript interfaces and types for state management
 */

// Common types
export interface AsyncState {
  loading: boolean;
  error: string | null;
}

export interface PaginationState {
  page: number;
  limit: number;
  total: number;
}

// Stamp related types
export interface Stamp {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  mimeType: string;
  size: number;
  createdAt: string;
  updatedAt: string;
  txid?: string;
  blockHeight?: number;
  status: 'pending' | 'confirmed' | 'failed';
  tags: string[];
  metadata: Record<string, any>;
}

export interface StampFilter {
  status?: 'pending' | 'confirmed' | 'failed';
  tags?: string[];
  search?: string;
  dateRange?: {
    start: Date;
    end: Date;
  };
}

export interface StampsState extends AsyncState {
  stamps: Stamp[];
  selectedStamp: Stamp | null;
  filter: StampFilter;
  pagination: PaginationState;
  totalStamps: number;
}

// Wallet related types
export interface WalletBalance {
  confirmed: number;
  unconfirmed: number;
  total: number;
}

export interface WalletProvider {
  id: string;
  name: string;
  icon: string;
  installed: boolean;
  connected: boolean;
}

export interface WalletState extends AsyncState {
  isConnected: boolean;
  provider: WalletProvider | null;
  address: string | null;
  publicKey: string | null;
  balance: WalletBalance | null;
  providers: WalletProvider[];
  connectionAttempts: number;
  lastConnected: string | null;
}

// Transaction related types
export interface TransactionFee {
  slow: number;
  standard: number;
  fast: number;
}

export interface Transaction {
  id: string;
  type: 'stamp' | 'transfer';
  status: 'queued' | 'broadcasting' | 'pending' | 'confirmed' | 'failed';
  txid?: string;
  blockHeight?: number;
  confirmations: number;
  fee: number;
  amount?: number;
  stampId?: string;
  fromAddress: string;
  toAddress?: string;
  createdAt: string;
  updatedAt: string;
  errorMessage?: string;
  retryCount: number;
  maxRetries: number;
}

export interface TransactionState extends AsyncState {
  transactions: Transaction[];
  queue: Transaction[];
  currentTransaction: Transaction | null;
  fees: TransactionFee | null;
  estimatedConfirmationTime: number;
}

// Analytics related types
export interface ModeUsage {
  instant: number;
  efficient: number;
  balanced: number;
}

export interface PerformanceMetrics {
  averageUploadTime: number;
  averageConfirmationTime: number;
  successRate: number;
  failureRate: number;
  totalStamps: number;
  totalTransactions: number;
}

export interface UsageStatistics {
  daily: Record<string, number>;
  weekly: Record<string, number>;
  monthly: Record<string, number>;
}

export interface AnalyticsState extends AsyncState {
  modeUsage: ModeUsage;
  performanceMetrics: PerformanceMetrics;
  usageStatistics: UsageStatistics;
  lastUpdated: string | null;
}

// Root state type
export interface RootState {
  stamps: StampsState;
  wallet: WalletState;
  transaction: TransactionState;
  analytics: AnalyticsState;
}

// Action payload types
export interface CreateStampPayload {
  name: string;
  description: string;
  file: File;
  tags: string[];
  metadata?: Record<string, any>;
}

export interface UpdateStampPayload {
  id: string;
  updates: Partial<Omit<Stamp, 'id' | 'createdAt' | 'updatedAt'>>;
}

export interface ConnectWalletPayload {
  providerId: string;
}

export interface UpdateBalancePayload {
  balance: WalletBalance;
}

export interface CreateTransactionPayload {
  type: 'stamp' | 'transfer';
  stampId?: string;
  amount?: number;
  toAddress?: string;
  fee: number;
}

export interface UpdateTransactionStatusPayload {
  id: string;
  status: Transaction['status'];
  txid?: string;
  blockHeight?: number;
  confirmations?: number;
  errorMessage?: string;
}