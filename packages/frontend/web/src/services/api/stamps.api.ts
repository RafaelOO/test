import authenticatedApiClient from './client';
import {
  StampRequest,
  StampResponse,
  StampVerification,
  UserStampsRequest,
  PaginatedResponse,
  ApiResponse,
  FileUploadProgress,
  FileValidation,
  ContentType,
} from './types';

/**
 * Universal Stamps API Service
 * 
 * Handles all stamp-related operations including creation, retrieval,
 * verification, and file uploads with comprehensive error handling.
 */
export class StampsAPIService {
  private static readonly BASE_PATH = '/stamps';

  /**
   * Create a new stamp on the blockchain
   */
  static async createStamp(
    request: StampRequest,
    onProgress?: (progress: FileUploadProgress) => void
  ): Promise<ApiResponse<StampResponse>> {
    try {
      // Validate request before sending
      this.validateStampRequest(request);

      const response = await authenticatedApiClient.post<StampResponse>(
        `${this.BASE_PATH}/create`,
        request,
        undefined,
        { retries: 2, retryDelay: 2000 } // Custom retry for stamp creation
      );

      return response;
    } catch (error) {
      console.error('Failed to create stamp:', error);
      throw error;
    }
  }

  /**
   * Create a stamp with file upload (multipart form data)
   */
  static async createStampWithFileUpload(
    file: File,
    metadata: StampRequest['metadata'],
    mode: StampRequest['mode'],
    walletAddress: string,
    onProgress?: (progress: number) => void
  ): Promise<ApiResponse<StampResponse>> {
    try {
      // Validate file
      const validation = await this.validateFile(file);
      if (!validation.valid) {
        throw new Error(`File validation failed: ${validation.errors.join(', ')}`);
      }

      const additionalData = {
        metadata: JSON.stringify(metadata),
        mode,
        walletAddress,
      };

      const response = await authenticatedApiClient.uploadFile<StampResponse>(
        `${this.BASE_PATH}/create/upload`,
        file,
        'imageFile',
        additionalData,
        onProgress,
        { retries: 1, retryDelay: 3000 } // Limited retries for file uploads
      );

      return response;
    } catch (error) {
      console.error('Failed to create stamp with file upload:', error);
      throw error;
    }
  }

  /**
   * Get a specific stamp by ID
   */
  static async getStamp(stampId: string): Promise<ApiResponse<StampResponse>> {
    try {
      if (!stampId || stampId.trim().length === 0) {
        throw new Error('Stamp ID is required');
      }

      const response = await authenticatedApiClient.get<StampResponse>(
        `${this.BASE_PATH}/${stampId}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error(`Failed to get stamp ${stampId}:`, error);
      throw error;
    }
  }

  /**
   * Get stamps for a specific user with pagination and filtering
   */
  static async getUserStamps(
    request: UserStampsRequest
  ): Promise<PaginatedResponse<StampResponse>> {
    try {
      if (!request.walletAddress || request.walletAddress.trim().length === 0) {
        throw new Error('Wallet address is required');
      }

      const params = new URLSearchParams();
      params.append('walletAddress', request.walletAddress);
      
      if (request.page) params.append('page', request.page.toString());
      if (request.limit) params.append('limit', request.limit.toString());
      if (request.status) params.append('status', request.status);
      if (request.sortBy) params.append('sortBy', request.sortBy);
      if (request.sortOrder) params.append('sortOrder', request.sortOrder);
      if (request.search) params.append('search', request.search);
      if (request.tags && request.tags.length > 0) {
        request.tags.forEach(tag => params.append('tags', tag));
      }

      const response = await authenticatedApiClient.get<StampResponse[]>(
        `${this.BASE_PATH}/user/${request.walletAddress}?${params.toString()}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      // Transform response to match PaginatedResponse type
      return response as PaginatedResponse<StampResponse>;
    } catch (error) {
      console.error('Failed to get user stamps:', error);
      throw error;
    }
  }

  /**
   * Verify stamp authenticity and blockchain proof
   */
  static async verifyStamp(stampId: string): Promise<ApiResponse<StampVerification>> {
    try {
      if (!stampId || stampId.trim().length === 0) {
        throw new Error('Stamp ID is required');
      }

      const response = await authenticatedApiClient.get<StampVerification>(
        `${this.BASE_PATH}/${stampId}/verify`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error(`Failed to verify stamp ${stampId}:`, error);
      throw error;
    }
  }

  /**
   * Get stamp content/image data
   */
  static async getStampContent(
    stampId: string,
    format: 'base64' | 'url' | 'blob' = 'url'
  ): Promise<ApiResponse<string | Blob>> {
    try {
      if (!stampId || stampId.trim().length === 0) {
        throw new Error('Stamp ID is required');
      }

      const params = new URLSearchParams();
      if (format !== 'url') params.append('format', format);

      const config = format === 'blob' ? { responseType: 'blob' as const } : undefined;

      const response = await authenticatedApiClient.get<string | Blob>(
        `${this.BASE_PATH}/${stampId}/content?${params.toString()}`,
        config,
        { retries: 2, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error(`Failed to get stamp content for ${stampId}:`, error);
      throw error;
    }
  }

  /**
   * Update stamp metadata (if allowed)
   */
  static async updateStampMetadata(
    stampId: string,
    metadata: Partial<StampRequest['metadata']>,
    walletSignature: string
  ): Promise<ApiResponse<StampResponse>> {
    try {
      if (!stampId || stampId.trim().length === 0) {
        throw new Error('Stamp ID is required');
      }
      if (!walletSignature || walletSignature.trim().length === 0) {
        throw new Error('Wallet signature is required for updates');
      }

      const response = await authenticatedApiClient.patch<StampResponse>(
        `${this.BASE_PATH}/${stampId}/metadata`,
        { metadata, signature: walletSignature },
        undefined,
        { retries: 1, retryDelay: 2000 }
      );

      return response;
    } catch (error) {
      console.error(`Failed to update stamp metadata for ${stampId}:`, error);
      throw error;
    }
  }

  /**
   * Delete/cancel a stamp (if still pending)
   */
  static async cancelStamp(
    stampId: string,
    walletSignature: string,
    reason?: string
  ): Promise<ApiResponse<{ cancelled: boolean; message: string }>> {
    try {
      if (!stampId || stampId.trim().length === 0) {
        throw new Error('Stamp ID is required');
      }
      if (!walletSignature || walletSignature.trim().length === 0) {
        throw new Error('Wallet signature is required for cancellation');
      }

      const response = await authenticatedApiClient.delete<{ cancelled: boolean; message: string }>(
        `${this.BASE_PATH}/${stampId}`,
        {
          data: { signature: walletSignature, reason },
        },
        { retries: 1, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error(`Failed to cancel stamp ${stampId}:`, error);
      throw error;
    }
  }

  /**
   * Search stamps across the network
   */
  static async searchStamps(
    query: string,
    filters?: {
      contentType?: ContentType;
      minCost?: number;
      maxCost?: number;
      dateFrom?: string;
      dateTo?: string;
      tags?: string[];
      artist?: string;
    },
    page = 1,
    limit = 20
  ): Promise<PaginatedResponse<StampResponse>> {
    try {
      if (!query || query.trim().length === 0) {
        throw new Error('Search query is required');
      }

      const params = new URLSearchParams();
      params.append('q', query);
      params.append('page', page.toString());
      params.append('limit', limit.toString());

      if (filters) {
        Object.entries(filters).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            if (Array.isArray(value)) {
              value.forEach(v => params.append(key, v.toString()));
            } else {
              params.append(key, value.toString());
            }
          }
        });
      }

      const response = await authenticatedApiClient.get<StampResponse[]>(
        `${this.BASE_PATH}/search?${params.toString()}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response as PaginatedResponse<StampResponse>;
    } catch (error) {
      console.error('Failed to search stamps:', error);
      throw error;
    }
  }

  /**
   * Get stamp transaction history
   */
  static async getStampTransactionHistory(
    stampId: string
  ): Promise<ApiResponse<Array<{
    txid: string;
    type: 'creation' | 'transfer' | 'update';
    timestamp: string;
    blockHeight?: number;
    fee: number;
    from: string;
    to?: string;
  }>>> {
    try {
      if (!stampId || stampId.trim().length === 0) {
        throw new Error('Stamp ID is required');
      }

      const response = await authenticatedApiClient.get(
        `${this.BASE_PATH}/${stampId}/history`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      return response;
    } catch (error) {
      console.error(`Failed to get stamp transaction history for ${stampId}:`, error);
      throw error;
    }
  }

  /**
   * Batch operations for multiple stamps
   */
  static async batchVerifyStamps(
    stampIds: string[]
  ): Promise<ApiResponse<Record<string, StampVerification>>> {
    try {
      if (!stampIds || stampIds.length === 0) {
        throw new Error('At least one stamp ID is required');
      }

      if (stampIds.length > 100) {
        throw new Error('Maximum 100 stamps can be verified in a batch');
      }

      const response = await authenticatedApiClient.post<Record<string, StampVerification>>(
        `${this.BASE_PATH}/batch/verify`,
        { stampIds },
        undefined,
        { retries: 2, retryDelay: 2000 }
      );

      return response;
    } catch (error) {
      console.error('Failed to batch verify stamps:', error);
      throw error;
    }
  }

  /**
   * Private helper methods
   */

  private static validateStampRequest(request: StampRequest): void {
    const errors: string[] = [];

    // Validate metadata
    if (!request.metadata) {
      errors.push('Metadata is required');
    } else {
      if (!request.metadata.title || request.metadata.title.trim().length === 0) {
        errors.push('Title is required');
      }
      if (request.metadata.title && request.metadata.title.length > 100) {
        errors.push('Title must be less than 100 characters');
      }
      if (!request.metadata.artist || request.metadata.artist.trim().length === 0) {
        errors.push('Artist name is required');
      }
      if (!request.metadata.year || request.metadata.year < 1900 || request.metadata.year > new Date().getFullYear()) {
        errors.push('Valid year is required');
      }
      if (!request.metadata.contentType) {
        errors.push('Content type is required');
      }
      if (!request.metadata.fileSize || request.metadata.fileSize <= 0) {
        errors.push('Valid file size is required');
      }
      if (request.metadata.fileSize > 10 * 1024 * 1024) { // 10MB limit
        errors.push('File size cannot exceed 10MB');
      }
    }

    // Validate content
    if (!request.content || request.content.trim().length === 0) {
      errors.push('Content is required');
    }

    // Validate mode
    if (!['INSTANT', 'EFFICIENT', 'BALANCED'].includes(request.mode)) {
      errors.push('Valid mode is required (INSTANT, EFFICIENT, or BALANCED)');
    }

    // Validate wallet address
    if (!request.walletAddress || request.walletAddress.trim().length === 0) {
      errors.push('Wallet address is required');
    }

    if (errors.length > 0) {
      throw new Error(`Validation failed: ${errors.join(', ')}`);
    }
  }

  private static async validateFile(file: File): Promise<FileValidation> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // File size validation
    if (file.size > 10 * 1024 * 1024) { // 10MB limit
      errors.push('File size cannot exceed 10MB');
    }
    if (file.size === 0) {
      errors.push('File is empty');
    }

    // File type validation
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'];
    if (!allowedTypes.includes(file.type)) {
      errors.push(`File type ${file.type} is not supported. Allowed types: ${allowedTypes.join(', ')}`);
    }

    // File name validation
    if (file.name.length > 255) {
      errors.push('File name is too long');
    }

    // Generate checksum (simplified - in production you'd use a proper hash)
    const checksum = await this.generateFileChecksum(file);

    // Size warnings
    if (file.size > 5 * 1024 * 1024) { // 5MB
      warnings.push('Large files may take longer to process and cost more');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      fileInfo: {
        name: file.name,
        size: file.size,
        type: file.type,
        lastModified: file.lastModified,
        checksum,
      },
    };
  }

  private static async generateFileChecksum(file: File): Promise<string> {
    // Simple checksum based on file properties
    // In production, you'd use crypto.subtle.digest or similar
    const data = `${file.name}-${file.size}-${file.lastModified}-${file.type}`;
    return btoa(data).replace(/[^a-zA-Z0-9]/g, '').substr(0, 32);
  }

  /**
   * Utility method to convert File to base64
   */
  static fileToBase64(file: File): Promise<string> {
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
  }

  /**
   * Utility method to create stamp request from file and metadata
   */
  static async createStampRequestFromFile(
    file: File,
    metadata: Omit<StampRequest['metadata'], 'contentType' | 'fileSize'>,
    mode: StampRequest['mode'],
    walletAddress: string
  ): Promise<StampRequest> {
    const content = await this.fileToBase64(file);
    
    return {
      metadata: {
        ...metadata,
        contentType: file.type as ContentType,
        fileSize: file.size,
      },
      content,
      mode,
      walletAddress,
    };
  }
}

export default StampsAPIService;