import StampsAPIService from '../stamps.api';
import apiClient from '../client';
import {
  StampRequest,
  StampResponse,
  StampVerification,
  UserStampsRequest,
  ContentType
} from '../types';

// Mock the API client
jest.mock('../client');
const mockedApiClient = apiClient as jest.Mocked<typeof apiClient>;

// Mock FileReader
const mockFileReader = {
  readAsDataURL: jest.fn(),
  result: 'data:image/png;base64,mock-base64-data',
  onload: null as any,
  onerror: null as any
};

(global as any).FileReader = jest.fn(() => mockFileReader);

describe('StampsAPIService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createStamp', () => {
    const mockStampRequest: StampRequest = {
      metadata: {
        title: 'Test Stamp',
        description: 'A test stamp',
        artist: 'Test Artist',
        year: 2024,
        contentType: 'image/png',
        fileSize: 1024,
        tags: ['test'],
      },
      content: 'mock-base64-content',
      mode: 'BALANCED',
      walletAddress: 'bc1test123'
    };

    const mockStampResponse: StampResponse = {
      id: 'stamp-123',
      txid: '0123456789abcdef',
      status: 'pending',
      metadata: mockStampRequest.metadata,
      cost: {
        btc: 0.0001,
        usd: 4.5,
        satoshis: 10000,
        feeRate: 10
      },
      estimatedConfirmationTime: '~20 minutes',
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
      stampData: {
        imageHash: 'hash123',
        blockchainProof: 'proof123',
        inscriptionId: 'inscription123',
        outputIndex: 0
      },
      walletAddress: mockStampRequest.walletAddress
    };

    it('should create a stamp successfully', async () => {
      mockedApiClient.post.mockResolvedValue({
        success: true,
        data: mockStampResponse
      });

      const result = await StampsAPIService.createStamp(mockStampRequest);

      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/stamps/create',
        mockStampRequest,
        undefined,
        { retries: 2, retryDelay: 2000 }
      );

      expect(result.data).toEqual(mockStampResponse);
    });

    it('should validate stamp request before sending', async () => {
      const invalidRequest = {
        ...mockStampRequest,
        metadata: {
          ...mockStampRequest.metadata,
          title: '' // Invalid: empty title
        }
      };

      await expect(StampsAPIService.createStamp(invalidRequest))
        .rejects
        .toThrow('Validation failed: Title is required');
    });

    it('should validate file size limits', async () => {
      const largeFileRequest = {
        ...mockStampRequest,
        metadata: {
          ...mockStampRequest.metadata,
          fileSize: 15 * 1024 * 1024 // 15MB - exceeds 10MB limit
        }
      };

      await expect(StampsAPIService.createStamp(largeFileRequest))
        .rejects
        .toThrow('File size cannot exceed 10MB');
    });

    it('should validate required fields', async () => {
      const missingFieldsRequest = {
        ...mockStampRequest,
        walletAddress: '' // Invalid: empty wallet address
      };

      await expect(StampsAPIService.createStamp(missingFieldsRequest))
        .rejects
        .toThrow('Wallet address is required');
    });
  });

  describe('createStampWithFileUpload', () => {
    it('should upload file and create stamp', async () => {
      const mockFile = new File(['test'], 'test.png', { type: 'image/png' });
      const mockMetadata = {
        title: 'Test Stamp',
        artist: 'Test Artist',
        year: 2024,
        contentType: 'image/png' as ContentType,
        fileSize: 1024
      };
      const onProgress = jest.fn();

      const mockResponse = {
        success: true,
        data: { id: 'stamp-123' }
      };

      mockedApiClient.uploadFile.mockResolvedValue(mockResponse);

      const result = await StampsAPIService.createStampWithFileUpload(
        mockFile,
        mockMetadata,
        'BALANCED',
        'bc1test123',
        onProgress
      );

      expect(mockedApiClient.uploadFile).toHaveBeenCalledWith(
        '/stamps/create/upload',
        mockFile,
        'imageFile',
        {
          metadata: JSON.stringify(mockMetadata),
          mode: 'BALANCED',
          walletAddress: 'bc1test123'
        },
        onProgress,
        { retries: 1, retryDelay: 3000 }
      );

      expect(result).toEqual(mockResponse);
    });

    it('should validate file before upload', async () => {
      const invalidFile = new File(['test'], 'test.txt', { type: 'text/plain' });
      const mockMetadata = {
        title: 'Test',
        artist: 'Artist',
        year: 2024,
        contentType: 'text/plain' as ContentType,
        fileSize: 4
      };

      await expect(StampsAPIService.createStampWithFileUpload(
        invalidFile,
        mockMetadata,
        'BALANCED',
        'bc1test123'
      )).rejects.toThrow('File validation failed');
    });
  });

  describe('getStamp', () => {
    it('should get stamp by ID', async () => {
      const stampId = 'stamp-123';
      const mockResponse = {
        success: true,
        data: { id: stampId, title: 'Test Stamp' }
      };

      mockedApiClient.get.mockResolvedValue(mockResponse);

      const result = await StampsAPIService.getStamp(stampId);

      expect(mockedApiClient.get).toHaveBeenCalledWith(
        `/stamps/${stampId}`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      expect(result).toEqual(mockResponse);
    });

    it('should throw error for empty stamp ID', async () => {
      await expect(StampsAPIService.getStamp(''))
        .rejects
        .toThrow('Stamp ID is required');
    });
  });

  describe('getUserStamps', () => {
    const mockUserStampsRequest: UserStampsRequest = {
      walletAddress: 'bc1test123',
      page: 1,
      limit: 10,
      status: 'confirmed',
      sortBy: 'createdAt',
      sortOrder: 'desc'
    };

    it('should get user stamps with filters', async () => {
      const mockResponse = {
        success: true,
        data: [{ id: 'stamp-1' }, { id: 'stamp-2' }]
      };

      mockedApiClient.get.mockResolvedValue(mockResponse);

      const result = await StampsAPIService.getUserStamps(mockUserStampsRequest);

      expect(mockedApiClient.get).toHaveBeenCalledWith(
        expect.stringContaining('/stamps/user/bc1test123'),
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      // Check that query parameters are included
      const callArgs = mockedApiClient.get.mock.calls[0];
      const url = callArgs[0];
      expect(url).toContain('page=1');
      expect(url).toContain('limit=10');
      expect(url).toContain('status=confirmed');
      expect(url).toContain('sortBy=createdAt');
      expect(url).toContain('sortOrder=desc');
    });

    it('should throw error for empty wallet address', async () => {
      await expect(StampsAPIService.getUserStamps({
        ...mockUserStampsRequest,
        walletAddress: ''
      })).rejects.toThrow('Wallet address is required');
    });
  });

  describe('verifyStamp', () => {
    it('should verify stamp authenticity', async () => {
      const stampId = 'stamp-123';
      const mockVerification: StampVerification = {
        valid: true,
        stamp: {} as StampResponse,
        blockchain: {
          confirmed: true,
          confirmations: 6,
          blockHeight: 800000
        },
        integrity: {
          checksumValid: true,
          metadataValid: true,
          contentValid: true
        }
      };

      const mockResponse = {
        success: true,
        data: mockVerification
      };

      mockedApiClient.get.mockResolvedValue(mockResponse);

      const result = await StampsAPIService.verifyStamp(stampId);

      expect(mockedApiClient.get).toHaveBeenCalledWith(
        `/stamps/${stampId}/verify`,
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      expect(result.data).toEqual(mockVerification);
    });
  });

  describe('getStampContent', () => {
    it('should get stamp content as URL by default', async () => {
      const stampId = 'stamp-123';
      const mockResponse = {
        success: true,
        data: 'https://example.com/stamp-content'
      };

      mockedApiClient.get.mockResolvedValue(mockResponse);

      const result = await StampsAPIService.getStampContent(stampId);

      expect(mockedApiClient.get).toHaveBeenCalledWith(
        `/stamps/${stampId}/content?`,
        undefined,
        { retries: 2, retryDelay: 1000 }
      );

      expect(result.data).toEqual('https://example.com/stamp-content');
    });

    it('should get stamp content as base64', async () => {
      const stampId = 'stamp-123';
      const mockResponse = {
        success: true,
        data: 'base64-encoded-content'
      };

      mockedApiClient.get.mockResolvedValue(mockResponse);

      const result = await StampsAPIService.getStampContent(stampId, 'base64');

      expect(mockedApiClient.get).toHaveBeenCalledWith(
        `/stamps/${stampId}/content?format=base64`,
        undefined,
        { retries: 2, retryDelay: 1000 }
      );
    });

    it('should get stamp content as blob', async () => {
      const stampId = 'stamp-123';
      const mockBlob = new Blob(['content'], { type: 'image/png' });
      const mockResponse = {
        success: true,
        data: mockBlob
      };

      mockedApiClient.get.mockResolvedValue(mockResponse);

      const result = await StampsAPIService.getStampContent(stampId, 'blob');

      expect(mockedApiClient.get).toHaveBeenCalledWith(
        `/stamps/${stampId}/content?format=blob`,
        { responseType: 'blob' },
        { retries: 2, retryDelay: 1000 }
      );

      expect(result.data).toEqual(mockBlob);
    });
  });

  describe('searchStamps', () => {
    it('should search stamps with filters', async () => {
      const mockResponse = {
        success: true,
        data: [{ id: 'stamp-1' }]
      };

      mockedApiClient.get.mockResolvedValue(mockResponse);

      const filters = {
        contentType: 'image/png' as ContentType,
        minCost: 0.0001,
        maxCost: 0.01,
        tags: ['art', 'digital']
      };

      const result = await StampsAPIService.searchStamps('test query', filters, 1, 20);

      expect(mockedApiClient.get).toHaveBeenCalledWith(
        expect.stringContaining('/stamps/search'),
        undefined,
        { retries: 3, retryDelay: 1000 }
      );

      const callArgs = mockedApiClient.get.mock.calls[0];
      const url = callArgs[0];
      expect(url).toContain('q=test%20query');
      expect(url).toContain('contentType=image%2Fpng');
      expect(url).toContain('minCost=0.0001');
    });

    it('should throw error for empty query', async () => {
      await expect(StampsAPIService.searchStamps(''))
        .rejects
        .toThrow('Search query is required');
    });
  });

  describe('batchVerifyStamps', () => {
    it('should verify multiple stamps in batch', async () => {
      const stampIds = ['stamp-1', 'stamp-2', 'stamp-3'];
      const mockResponse = {
        success: true,
        data: {
          'stamp-1': { valid: true },
          'stamp-2': { valid: true },
          'stamp-3': { valid: false }
        }
      };

      mockedApiClient.post.mockResolvedValue(mockResponse);

      const result = await StampsAPIService.batchVerifyStamps(stampIds);

      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/stamps/batch/verify',
        { stampIds },
        undefined,
        { retries: 2, retryDelay: 2000 }
      );

      expect(result.data).toEqual(mockResponse.data);
    });

    it('should throw error for empty stamp IDs array', async () => {
      await expect(StampsAPIService.batchVerifyStamps([]))
        .rejects
        .toThrow('At least one stamp ID is required');
    });

    it('should throw error for too many stamp IDs', async () => {
      const tooManyStampIds = Array.from({ length: 101 }, (_, i) => `stamp-${i}`);
      
      await expect(StampsAPIService.batchVerifyStamps(tooManyStampIds))
        .rejects
        .toThrow('Maximum 100 stamps can be verified in a batch');
    });
  });

  describe('Utility Methods', () => {
    describe('fileToBase64', () => {
      it('should convert file to base64', async () => {
        const mockFile = new File(['test content'], 'test.txt', { type: 'text/plain' });
        
        // Mock FileReader success
        mockFileReader.readAsDataURL.mockImplementation(() => {
          setTimeout(() => {
            mockFileReader.onload?.();
          }, 0);
        });

        const result = await StampsAPIService.fileToBase64(mockFile);
        
        expect(result).toBe('mock-base64-data');
      });

      it('should handle FileReader errors', async () => {
        const mockFile = new File(['test'], 'test.txt', { type: 'text/plain' });
        
        mockFileReader.readAsDataURL.mockImplementation(() => {
          setTimeout(() => {
            mockFileReader.onerror?.(new Error('Read error'));
          }, 0);
        });

        await expect(StampsAPIService.fileToBase64(mockFile))
          .rejects
          .toThrow();
      });
    });

    describe('createStampRequestFromFile', () => {
      it('should create stamp request from file and metadata', async () => {
        const mockFile = new File(['test'], 'test.png', { type: 'image/png' });
        const metadata = {
          title: 'Test Stamp',
          artist: 'Artist',
          year: 2024
        };

        mockFileReader.readAsDataURL.mockImplementation(() => {
          setTimeout(() => {
            mockFileReader.onload?.();
          }, 0);
        });

        const result = await StampsAPIService.createStampRequestFromFile(
          mockFile,
          metadata,
          'BALANCED',
          'bc1test123'
        );

        expect(result).toMatchObject({
          metadata: {
            ...metadata,
            contentType: 'image/png',
            fileSize: 4
          },
          content: 'mock-base64-data',
          mode: 'BALANCED',
          walletAddress: 'bc1test123'
        });
      });
    });
  });
});