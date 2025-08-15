import axios from 'axios';
import { authenticatedApiClient, AuthTokens } from '../authenticated-client';
import authService from '../../auth.service';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// Mock auth service
jest.mock('../../auth.service');
const mockedAuthService = authService as jest.Mocked<typeof authService>;

// Mock sessionStorage
const mockSessionStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
  length: 0,
  key: jest.fn(),
};
Object.defineProperty(window, 'sessionStorage', {
  value: mockSessionStorage,
});

// Mock window.dispatchEvent
Object.defineProperty(window, 'dispatchEvent', {
  value: jest.fn(),
});

describe('AuthenticatedAPIClient', () => {
  const mockTokens: AuthTokens = {
    accessToken: 'mock-access-token',
    refreshToken: 'mock-refresh-token',
    expiresAt: Date.now() + 3600000, // 1 hour from now
  };

  const mockAxiosInstance = {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
    interceptors: {
      request: {
        use: jest.fn(),
        clear: jest.fn(),
      },
      response: {
        use: jest.fn(),
        clear: jest.fn(),
      },
    },
    defaults: {
      baseURL: 'http://localhost:3001/api',
      timeout: 30000,
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockedAxios.create.mockReturnValue(mockAxiosInstance as any);
    
    // Reset auth service mocks
    mockedAuthService.getAccessToken.mockReturnValue(mockTokens.accessToken);
    mockedAuthService.getRefreshToken.mockReturnValue(mockTokens.refreshToken);
    mockedAuthService.setTokens.mockImplementation(() => {});
    mockedAuthService.clearTokens.mockImplementation(() => {});
    
    // Reset sessionStorage mocks
    mockSessionStorage.getItem.mockImplementation((key) => {
      if (key === 'usp_token_expires_at') return mockTokens.expiresAt.toString();
      return null;
    });
  });

  describe('Token Management', () => {
    test('should set tokens correctly', () => {
      authenticatedApiClient.setTokens(mockTokens);

      expect(mockSessionStorage.setItem).toHaveBeenCalledWith('usp_access_token', mockTokens.accessToken);
      expect(mockSessionStorage.setItem).toHaveBeenCalledWith('usp_token_expires_at', mockTokens.expiresAt.toString());
      expect(mockedAuthService.setTokens).toHaveBeenCalledWith(mockTokens.accessToken, mockTokens.refreshToken);
    });

    test('should get tokens correctly', () => {
      const tokens = authenticatedApiClient.getTokens();

      expect(tokens).toEqual(mockTokens);
      expect(mockedAuthService.getAccessToken).toHaveBeenCalled();
      expect(mockedAuthService.getRefreshToken).toHaveBeenCalled();
      expect(mockSessionStorage.getItem).toHaveBeenCalledWith('usp_token_expires_at');
    });

    test('should return null when no tokens available', () => {
      mockedAuthService.getAccessToken.mockReturnValue(null);
      mockedAuthService.getRefreshToken.mockReturnValue(null);

      const tokens = authenticatedApiClient.getTokens();

      expect(tokens).toBeNull();
    });

    test('should detect expired tokens', () => {
      const expiredTokens: AuthTokens = {
        ...mockTokens,
        expiresAt: Date.now() - 1000, // Expired 1 second ago
      };

      mockSessionStorage.getItem.mockImplementation((key) => {
        if (key === 'usp_token_expires_at') return expiredTokens.expiresAt.toString();
        return null;
      });

      const isExpired = authenticatedApiClient.isTokenExpired();

      expect(isExpired).toBe(true);
    });

    test('should detect valid tokens', () => {
      const isExpired = authenticatedApiClient.isTokenExpired();

      expect(isExpired).toBe(false);
    });

    test('should clear tokens correctly', () => {
      authenticatedApiClient.clearTokens();

      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('usp_access_token');
      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('usp_token_expires_at');
      expect(mockedAuthService.clearTokens).toHaveBeenCalled();
    });
  });

  describe('Token Refresh', () => {
    test('should refresh tokens successfully', async () => {
      const newTokens = {
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
        expiresIn: 3600,
      };

      mockedAxios.post.mockResolvedValueOnce({ data: newTokens });

      const refreshedTokens = await authenticatedApiClient.refreshTokens();

      expect(mockedAxios.post).toHaveBeenCalledWith('/api/auth/refresh', {
        refreshToken: mockTokens.refreshToken,
      }, expect.objectContaining({
        withCredentials: true,
        timeout: 10000,
      }));

      expect(refreshedTokens.accessToken).toBe(newTokens.accessToken);
      expect(refreshedTokens.refreshToken).toBe(newTokens.refreshToken);
    });

    test('should handle refresh token failure', async () => {
      mockedAxios.post.mockRejectedValueOnce(new Error('Refresh failed'));

      await expect(authenticatedApiClient.refreshTokens()).rejects.toThrow('Token refresh failed');
      expect(mockedAuthService.clearTokens).toHaveBeenCalled();
    });

    test('should handle multiple simultaneous refresh requests', async () => {
      const newTokens = {
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
        expiresIn: 3600,
      };

      mockedAxios.post.mockResolvedValueOnce({ data: newTokens });

      // Start multiple refresh requests simultaneously
      const promise1 = authenticatedApiClient.refreshTokens();
      const promise2 = authenticatedApiClient.refreshTokens();
      const promise3 = authenticatedApiClient.refreshTokens();

      const results = await Promise.all([promise1, promise2, promise3]);

      // Should only make one actual API call
      expect(mockedAxios.post).toHaveBeenCalledTimes(1);
      
      // All promises should resolve to the same tokens
      expect(results[0]).toEqual(results[1]);
      expect(results[1]).toEqual(results[2]);
    });
  });

  describe('Request Headers', () => {
    test('should add auth headers to requests', () => {
      const config = {
        url: '/api/stamps',
        headers: {},
        method: 'GET',
      };

      const enhancedConfig = authenticatedApiClient.addAuthHeaders(config);

      expect(enhancedConfig.headers.Authorization).toBe(`Bearer ${mockTokens.accessToken}`);
      expect(enhancedConfig.headers['X-Request-ID']).toBeDefined();
      expect(enhancedConfig.headers['X-Client-Version']).toBeDefined();
      expect(enhancedConfig.headers['X-Timestamp']).toBeDefined();
    });

    test('should not add auth headers to excluded endpoints', () => {
      const config = {
        url: '/api/auth/login',
        headers: {},
        method: 'POST',
      };

      const enhancedConfig = authenticatedApiClient.addAuthHeaders(config);

      expect(enhancedConfig.headers.Authorization).toBeUndefined();
    });

    test('should add CSRF token for state-changing requests', () => {
      // Mock CSRF token in DOM
      const mockCsrfMeta = document.createElement('meta');
      mockCsrfMeta.setAttribute('name', 'csrf-token');
      mockCsrfMeta.setAttribute('content', 'mock-csrf-token');
      document.head.appendChild(mockCsrfMeta);

      const config = {
        url: '/api/stamps',
        headers: {},
        method: 'POST',
      };

      const enhancedConfig = authenticatedApiClient.addAuthHeaders(config);

      expect(enhancedConfig.headers['X-CSRF-Token']).toBe('mock-csrf-token');

      // Cleanup
      document.head.removeChild(mockCsrfMeta);
    });
  });

  describe('Authentication Failures', () => {
    test('should handle 401 errors with token refresh', async () => {
      const originalRequest = {
        url: '/api/stamps',
        headers: {},
        method: 'GET',
      };

      const authError = {
        response: { status: 401 },
        config: originalRequest,
      };

      const newTokens = {
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
        expiresIn: 3600,
      };

      const successResponse = { data: { success: true, data: [] } };

      // Mock refresh token success
      mockedAxios.post.mockResolvedValueOnce({ data: newTokens });
      // Mock retry success
      mockAxiosInstance.get.mockResolvedValueOnce(successResponse);

      const result = await authenticatedApiClient.handleAuthFailure(authError as any);

      expect(mockedAxios.post).toHaveBeenCalledWith('/api/auth/refresh', {
        refreshToken: mockTokens.refreshToken,
      }, expect.any(Object));

      expect(mockAxiosInstance.get).toHaveBeenCalledWith(
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: `Bearer ${newTokens.accessToken}`,
          }),
        })
      );

      expect(result).toEqual(successResponse);
    });

    test('should clear tokens and redirect on refresh failure', async () => {
      const originalRequest = {
        url: '/api/stamps',
        headers: {},
        method: 'GET',
      };

      const authError = {
        response: { status: 401 },
        config: originalRequest,
      };

      // Mock refresh token failure
      mockedAxios.post.mockRejectedValueOnce(new Error('Refresh failed'));

      await expect(authenticatedApiClient.handleAuthFailure(authError as any)).rejects.toThrow('Refresh failed');

      expect(mockedAuthService.clearTokens).toHaveBeenCalled();
      expect(window.dispatchEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'auth:token-expired',
        })
      );
    });
  });

  describe('Error Handling', () => {
    test('should handle network errors', () => {
      const networkError = {
        message: 'Network Error',
        request: {},
      };

      const apiError = authenticatedApiClient['handleError'](networkError);

      expect(apiError.status).toBe(0);
      expect(apiError.code).toBe('NETWORK_ERROR');
      expect(apiError.message).toBe('Network error - please check your connection');
    });

    test('should handle server errors', () => {
      const serverError = {
        response: {
          status: 500,
          data: { message: 'Internal server error' },
        },
      };

      const apiError = authenticatedApiClient['handleError'](serverError);

      expect(apiError.status).toBe(500);
      expect(apiError.code).toBe('INTERNAL_SERVER_ERROR');
      expect(apiError.message).toBe('Internal server error');
    });

    test('should handle rate limiting', async () => {
      const rateLimitError = {
        response: {
          status: 429,
          headers: { 'retry-after': '5' },
        },
        config: { url: '/api/stamps' },
      };

      const originalRequest = { url: '/api/stamps' };
      const successResponse = { data: { success: true } };

      // Mock the retry success after delay
      setTimeout(() => {
        mockAxiosInstance.get.mockResolvedValueOnce(successResponse);
      }, 5000);

      const startTime = Date.now();
      const result = await authenticatedApiClient['handleRateLimit'](rateLimitError as any, originalRequest);
      const endTime = Date.now();

      // Should wait approximately 5 seconds
      expect(endTime - startTime).toBeGreaterThanOrEqual(4900);
      expect(result).toEqual(successResponse);
    });
  });

  describe('API Methods', () => {
    test('should make GET requests with retry logic', async () => {
      const mockResponse = { data: { success: true, data: [] } };
      mockAxiosInstance.get.mockResolvedValueOnce(mockResponse);

      const result = await authenticatedApiClient.get('/stamps');

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/stamps', undefined);
      expect(result).toEqual(mockResponse.data);
    });

    test('should make POST requests with data', async () => {
      const mockResponse = { data: { success: true, data: { id: '123' } } };
      const postData = { title: 'Test Stamp', artist: 'Test Artist' };
      
      mockAxiosInstance.post.mockResolvedValueOnce(mockResponse);

      const result = await authenticatedApiClient.post('/stamps', postData);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith('/stamps', postData, undefined);
      expect(result).toEqual(mockResponse.data);
    });

    test('should retry failed requests based on retry config', async () => {
      const networkError = new Error('Network error');
      const mockResponse = { data: { success: true } };

      // Fail twice, then succeed
      mockAxiosInstance.get
        .mockRejectedValueOnce(networkError)
        .mockRejectedValueOnce(networkError)
        .mockResolvedValueOnce(mockResponse);

      const result = await authenticatedApiClient.get('/stamps', undefined, {
        retries: 3,
        retryDelay: 100,
        retryCondition: () => true,
      });

      expect(mockAxiosInstance.get).toHaveBeenCalledTimes(3);
      expect(result).toEqual(mockResponse.data);
    });

    test('should handle file uploads with progress tracking', async () => {
      const mockFile = new File(['test content'], 'test.jpg', { type: 'image/jpeg' });
      const mockResponse = { data: { success: true, data: { id: '123' } } };
      const progressCallback = jest.fn();

      mockAxiosInstance.post.mockResolvedValueOnce(mockResponse);

      const result = await authenticatedApiClient.uploadFile(
        '/stamps/upload',
        mockFile,
        'file',
        { title: 'Test' },
        progressCallback
      );

      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        '/stamps/upload',
        expect.any(FormData),
        expect.objectContaining({
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: expect.any(Function),
        })
      );
      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('Authentication State', () => {
    test('should correctly identify authenticated state', () => {
      expect(authenticatedApiClient.isAuthenticated()).toBe(true);
    });

    test('should correctly identify unauthenticated state when no tokens', () => {
      mockedAuthService.getAccessToken.mockReturnValue(null);
      mockedAuthService.getRefreshToken.mockReturnValue(null);

      expect(authenticatedApiClient.isAuthenticated()).toBe(false);
    });

    test('should correctly identify unauthenticated state when token expired', () => {
      mockSessionStorage.getItem.mockImplementation((key) => {
        if (key === 'usp_token_expires_at') return (Date.now() - 1000).toString(); // Expired
        return null;
      });

      expect(authenticatedApiClient.isAuthenticated()).toBe(false);
    });

    test('should return current tokens', () => {
      const tokens = authenticatedApiClient.getCurrentTokens();
      expect(tokens).toEqual(mockTokens);
    });
  });

  describe('Cleanup', () => {
    test('should clear interceptors and state', () => {
      authenticatedApiClient.clearInterceptors();

      expect(mockAxiosInstance.interceptors.request.clear).toHaveBeenCalled();
      expect(mockAxiosInstance.interceptors.response.clear).toHaveBeenCalled();
    });
  });
});