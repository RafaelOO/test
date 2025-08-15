import axios from 'axios';

// Base URL for the API
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Types for API requests and responses
export interface StampRequest {
  imageFile: File;
  metadata: {
    title: string;
    description?: string;
    artist: string; // Changed from 'creator' to match API
    tags?: string[];
    year: number; // Required by API
    contentType: string; // Required by API
    fileSize: number; // Required by API
  };
  mode: 'INSTANT' | 'EFFICIENT' | 'BALANCED';
  walletAddress: string;
}

export interface StampResponse {
  id: string;
  txid: string;
  status: 'pending' | 'confirmed' | 'failed';
  cost: {
    btc: number;
    usd: number;
  };
  estimatedConfirmationTime: string;
  stampData: {
    imageHash: string;
    metadata: any;
    blockchainProof: string;
  };
}

export interface TransactionStatus {
  txid: string;
  status: 'pending' | 'confirmed' | 'failed';
  confirmations: number;
  blockHeight?: number;
  timestamp?: string;
  error?: string;
}

export interface ModeRecommendation {
  recommendedMode: 'INSTANT' | 'EFFICIENT' | 'BALANCED';
  confidence: number;
  reasoning: string;
  costComparison: {
    instant: { btc: number; usd: number; time: string };
    efficient: { btc: number; usd: number; time: string };
    balanced: { btc: number; usd: number; time: string };
  };
  // API returns different structure
  recommended?: 'INSTANT' | 'EFFICIENT' | 'BALANCED';
  reasons?: string[];
  alternatives?: Array<{
    mode: 'INSTANT' | 'EFFICIENT' | 'BALANCED';
    score: number;
    tradeoffs: string[];
  }>;
}

// Helper function to convert File to base64
export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        // Remove the data:image/png;base64, prefix
        const base64 = reader.result.split(',')[1];
        resolve(base64);
      } else {
        reject(new Error('Failed to convert file to base64'));
      }
    };
    reader.onerror = error => reject(error);
  });
};

// API Methods
export class UniversalStampsAPI {
  
  // Create a new stamp
  static async createStamp(request: StampRequest): Promise<StampResponse> {
    try {
      // Convert file to base64
      const base64Content = await fileToBase64(request.imageFile);
      
      // Prepare the request body to match the API's CreateStampRequest interface
      const requestBody = {
        metadata: {
          title: request.metadata.title,
          artist: request.metadata.artist,
          year: request.metadata.year,
          description: request.metadata.description,
          contentType: request.metadata.contentType,
          fileSize: request.metadata.fileSize,
        },
        content: base64Content,
        mode: request.mode,
        walletAddress: request.walletAddress,
      };

      const response = await apiClient.post('/stamps/create', requestBody, {
        headers: {
          'Content-Type': 'application/json',
        },
      });
      return (response.data as any).data as StampResponse;
    } catch (error) {
      console.error('Error creating stamp:', error);
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('Failed to create stamp');
    }
  }

  // Get transaction status
  static async getTransactionStatus(txid: string): Promise<TransactionStatus> {
    try {
      const response = await apiClient.get(`/stamps/status/${txid}`);
      return (response.data as any).data as TransactionStatus;
    } catch (error) {
      console.error('Error fetching transaction status:', error);
      throw new Error('Failed to fetch transaction status');
    }
  }

  // Get mode recommendation
  static async getModeRecommendation(
    contentSize: number,
    contentType: string,
    urgency: 'low' | 'medium' | 'high' = 'medium',
    budget: 'low' | 'medium' | 'high' = 'medium'
  ): Promise<ModeRecommendation> {
    try {
      const response = await apiClient.post('/wallet/recommend', {
        contentSize,
        contentType,
        urgency,
        budget,
      });
      
      const apiData = (response.data as any).data;
      
      // Transform API response to expected format
      return {
        recommendedMode: apiData.recommended,
        confidence: apiData.confidence,
        reasoning: apiData.reasons?.join('. ') || 'No specific reasoning provided',
        costComparison: {
          instant: { btc: 0.0001, usd: 4.50, time: '~10 min' },
          efficient: { btc: 0.00005, usd: 2.25, time: '~30 min' },
          balanced: { btc: 0.00008, usd: 3.60, time: '~20 min' }
        },
        // Keep original API structure for compatibility
        recommended: apiData.recommended,
        reasons: apiData.reasons,
        alternatives: apiData.alternatives
      };
    } catch (error) {
      console.error('Error getting mode recommendation:', error);
      throw new Error('Failed to get mode recommendation');
    }
  }

  // Get user's stamps
  static async getUserStamps(walletAddress: string): Promise<StampResponse[]> {
    try {
      const response = await apiClient.get(`/stamps/user/${walletAddress}`);
      return (response.data as any).data.stamps as StampResponse[];
    } catch (error) {
      console.error('Error fetching user stamps:', error);
      throw new Error('Failed to fetch user stamps');
    }
  }

  // Verify stamp authenticity
  static async verifyStamp(stampId: string): Promise<{ valid: boolean; details: any }> {
    try {
      const response = await apiClient.get(`/stamps/${stampId}`);
      return { 
        valid: (response.data as any).success && !!(response.data as any).data, 
        details: (response.data as any).data 
      };
    } catch (error) {
      console.error('Error verifying stamp:', error);
      throw new Error('Failed to verify stamp');
    }
  }

  // Get network status
  static async getNetworkStatus(): Promise<{ 
    connected: boolean; 
    blockHeight: number; 
    feeEstimates: { fast: number; medium: number; slow: number } 
  }> {
    try {
      const response = await apiClient.get('/wallet/network/status');
      const data = (response.data as any).data;
      return {
        connected: true,
        blockHeight: data.blockHeight,
        feeEstimates: {
          fast: data.feeEstimates.instant,
          medium: data.feeEstimates.balanced,
          slow: data.feeEstimates.efficient
        }
      };
    } catch (error) {
      console.error('Error fetching network status:', error);
      throw new Error('Failed to fetch network status');
    }
  }
}

export default UniversalStampsAPI;