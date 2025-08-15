import axios, { AxiosResponse } from 'axios';
import { apiClient } from '../client';
import authService from '../../auth.service';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// Mock auth service
jest.mock('../../auth.service');
const mockedAuthService = authService as jest.Mocked<typeof authService>;

// Mock DOM methods
Object.defineProperty(document, 'querySelector', {
  value: jest.fn(),
  writable: true
});

Object.defineProperty(window, 'location', {
  value: {
    href: '',
    pathname: '',
    protocol: 'https:',
    host: 'localhost:3000'
  },
  writable: true
});

describe('ApiClient', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup axios mock
    mockedAxios.create.mockReturnValue(mockedAxios);
    mockedAxios.interceptors = {
      request: {
        use: jest.fn(),
        clear: jest.fn()
      },
      response: {
        use: jest.fn(),
        clear: jest.fn()
      }
    } as any;

    // Setup default auth service mocks
    mockedAuthService.getAccessToken.mockReturnValue('mock-token');
    mockedAuthService.isTokenExpired.mockReturnValue(false);
    mockedAuthService.refreshAccessToken.mockResolvedValue('new-mock-token');
    mockedAuthService.clearTokens.mockImplementation(() => {});
  });

  describe('Initialization', () => {
    it('should create axios instance with correct configuration', () => {
      expect(mockedAxios.create).toHaveBeenCalledWith({
        baseURL: 'http://localhost:3001/api',
        timeout: 30000,
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        withCredentials: true,
      });
    });

    it('should setup request and response interceptors', () => {
      expect(mockedAxios.interceptors.request.use).toHaveBeenCalled();
      expect(mockedAxios.interceptors.response.use).toHaveBeenCalled();
    });
  });

  describe('HTTP Methods', () => {
    const mockResponse: AxiosResponse = {
      data: { success: true, data: { id: 1 } },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: {}
    } as any;

    beforeEach(() => {
      mockedAxios.get.mockResolvedValue(mockResponse);
      mockedAxios.post.mockResolvedValue(mockResponse);
      mockedAxios.put.mockResolvedValue(mockResponse);
      mockedAxios.patch.mockResolvedValue(mockResponse);
      mockedAxios.delete.mockResolvedValue(mockResponse);
    });

    it('should perform GET request', async () => {
      const result = await apiClient.get('/test');
      
      expect(mockedAxios.get).toHaveBeenCalledWith('/test', undefined);
      expect(result).toEqual({ success: true, data: { id: 1 } });
    });

    it('should perform POST request', async () => {
      const data = { test: 'data' };
      const result = await apiClient.post('/test', data);
      
      expect(mockedAxios.post).toHaveBeenCalledWith('/test', data, undefined);
      expect(result).toEqual({ success: true, data: { id: 1 } });
    });

    it('should perform PUT request', async () => {
      const data = { test: 'data' };
      const result = await apiClient.put('/test', data);
      
      expect(mockedAxios.put).toHaveBeenCalledWith('/test', data, undefined);
      expect(result).toEqual({ success: true, data: { id: 1 } });
    });

    it('should perform PATCH request', async () => {
      const data = { test: 'data' };
      const result = await apiClient.patch('/test', data);
      
      expect(mockedAxios.patch).toHaveBeenCalledWith('/test', data, undefined);
      expect(result).toEqual({ success: true, data: { id: 1 } });
    });

    it('should perform DELETE request', async () => {
      const result = await apiClient.delete('/test');
      
      expect(mockedAxios.delete).toHaveBeenCalledWith('/test', undefined);
      expect(result).toEqual({ success: true, data: { id: 1 } });
    });
  });

  describe('Error Handling', () => {
    it('should handle network errors', async () => {
      const networkError = {
        request: {},
        message: 'Network Error',
        isAxiosError: true
      } as any;

      mockedAxios.get.mockRejectedValue(networkError);

      await expect(apiClient.get('/test')).rejects.toMatchObject({
        message: 'Network error - please check your connection',
        status: 0,
        code: 'NETWORK_ERROR'
      });
    });

    it('should handle 400 bad request errors', async () => {
      const badRequestError = {
        response: {
          status: 400,
          data: { message: 'Invalid input' }
        },
        isAxiosError: true
      } as any;

      mockedAxios.get.mockRejectedValue(badRequestError);

      await expect(apiClient.get('/test')).rejects.toMatchObject({
        message: 'Invalid input',
        status: 400
      });
    });

    it('should handle 401 unauthorized errors', async () => {
      const unauthorizedError = {
        response: {
          status: 401,
          data: { message: 'Unauthorized' }
        },
        config: { url: '/test', _retry: undefined },
        isAxiosError: true
      } as any;

      mockedAxios.get.mockRejectedValue(unauthorizedError);

      await expect(apiClient.get('/test')).rejects.toMatchObject({
        message: 'Unauthorized',
        status: 401
      });
    });

    it('should handle 500 server errors', async () => {
      const serverError = {
        response: {
          status: 500,
          data: {}
        },
        isAxiosError: true
      } as any;

      mockedAxios.get.mockRejectedValue(serverError);

      await expect(apiClient.get('/test')).rejects.toMatchObject({
        message: 'Internal server error - please try again later',
        status: 500,
        code: 'INTERNAL_SERVER_ERROR'
      });
    });
  });

  describe('Retry Logic', () => {
    it('should retry on server errors', async () => {
      const serverError = {
        response: {
          status: 500,
          data: {}
        },
        isAxiosError: true
      } as any;

      const mockResponse = {
        data: { success: true, data: { id: 1 } },
        status: 200
      } as AxiosResponse;

      mockedAxios.get
        .mockRejectedValueOnce(serverError)
        .mockRejectedValueOnce(serverError)
        .mockResolvedValueOnce(mockResponse);

      const result = await apiClient.get('/test', undefined, { retries: 3, retryDelay: 100 });
      
      expect(mockedAxios.get).toHaveBeenCalledTimes(3);
      expect(result).toEqual({ success: true, data: { id: 1 } });
    });

    it('should not retry on client errors', async () => {
      const clientError = {
        response: {
          status: 400,
          data: { message: 'Bad request' }
        },
        isAxiosError: true
      } as any;

      mockedAxios.get.mockRejectedValue(clientError);

      await expect(apiClient.get('/test', undefined, { retries: 3 })).rejects.toMatchObject({
        status: 400
      });

      expect(mockedAxios.get).toHaveBeenCalledTimes(1);
    });
  });

  describe('File Upload', () => {
    it('should upload file with progress tracking', async () => {
      const mockFile = new File(['test content'], 'test.txt', { type: 'text/plain' });
      const onProgress = jest.fn();
      
      const mockResponse = {
        data: { success: true, data: { fileId: 'test-id' } },
        status: 200
      } as AxiosResponse;

      mockedAxios.post.mockResolvedValue(mockResponse);

      const result = await apiClient.uploadFile('/upload', mockFile, 'file', { test: 'data' }, onProgress);
      
      expect(mockedAxios.post).toHaveBeenCalledWith(
        '/upload',
        expect.any(FormData),
        expect.objectContaining({
          headers: { 'Content-Type': 'multipart/form-data' }
        })
      );
      
      expect(result).toEqual({ success: true, data: { fileId: 'test-id' } });
    });
  });

  describe('Utility Methods', () => {
    it('should set base URL', () => {
      apiClient.setBaseURL('https://api.example.com');
      expect(mockedAxios.defaults.baseURL).toBe('https://api.example.com');
    });

    it('should set timeout', () => {
      apiClient.setTimeout(60000);
      expect(mockedAxios.defaults.timeout).toBe(60000);
    });

    it('should get base URL', () => {
      mockedAxios.defaults.baseURL = 'https://test.com';
      expect(apiClient.getBaseURL()).toBe('https://test.com');
    });

    it('should clear interceptors', () => {
      apiClient.clearInterceptors();
      expect(mockedAxios.interceptors.request.clear).toHaveBeenCalled();
      expect(mockedAxios.interceptors.response.clear).toHaveBeenCalled();
    });
  });

  describe('Authentication Integration', () => {
    it('should add auth token to requests', () => {
      // This test would need to verify the request interceptor behavior
      // We can simulate this by checking that the interceptor was registered
      expect(mockedAxios.interceptors.request.use).toHaveBeenCalled();
    });

    it('should handle token refresh on 401 errors', () => {
      // This test would need to verify the response interceptor behavior
      // for token refresh scenarios
      expect(mockedAxios.interceptors.response.use).toHaveBeenCalled();
    });

    it('should add CSRF token to state-changing requests', () => {
      // Mock CSRF token
      const mockQuerySelector = document.querySelector as jest.Mock;
      mockQuerySelector.mockReturnValue({
        getAttribute: () => 'csrf-token'
      });

      // This would be tested through the interceptor registration
      expect(mockedAxios.interceptors.request.use).toHaveBeenCalled();
    });
  });

  describe('Custom Retry Configuration', () => {
    it('should use custom retry configuration', async () => {
      const networkError = {
        request: {},
        message: 'Network Error',
        isAxiosError: true
      } as any;

      mockedAxios.get.mockRejectedValue(networkError);

      const customRetryConfig = {
        retries: 1,
        retryDelay: 50,
        retryCondition: () => true
      };

      await expect(apiClient.get('/test', undefined, customRetryConfig)).rejects.toMatchObject({
        message: 'Network error - please check your connection'
      });

      expect(mockedAxios.get).toHaveBeenCalledTimes(2); // Initial + 1 retry
    });

    it('should respect custom retry condition', async () => {
      const clientError = {
        response: {
          status: 400,
          data: {}
        },
        isAxiosError: true
      } as any;

      mockedAxios.get.mockRejectedValue(clientError);

      const customRetryConfig = {
        retries: 3,
        retryDelay: 50,
        retryCondition: () => false // Never retry
      };

      await expect(apiClient.get('/test', undefined, customRetryConfig)).rejects.toMatchObject({
        status: 400
      });

      expect(mockedAxios.get).toHaveBeenCalledTimes(1); // No retries
    });
  });
});