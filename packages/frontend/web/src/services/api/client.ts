import axios from 'axios';
import authService from '../auth.service';

export interface ApiError {
  message: string;
  status: number;
  code?: string;
  details?: any;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  message?: string;
  error?: string;
}

export interface RetryConfig {
  retries: number;
  retryDelay: number;
  retryCondition?: (error: any) => boolean;
}

class ApiClient {
  private client: any;
  private isRefreshing = false;
  private failedQueue: Array<{
    resolve: (token: string) => void;
    reject: (error: any) => void;
  }> = [];

  constructor() {
    this.client = axios.create({
      baseURL: process.env.REACT_APP_API_URL || 'http://localhost:3001/api',
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      withCredentials: true,
    });

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    // Request interceptor
    this.client.interceptors.request.use(
      (config: any) => {
        return this.handleRequest(config);
      },
      (error: any) => {
        return Promise.reject(this.handleError(error));
      }
    );

    // Response interceptor
    this.client.interceptors.response.use(
      (response: any) => {
        return this.handleResponse(response);
      },
      async (error: any) => {
        return this.handleResponseError(error);
      }
    );
  }

  private handleRequest(config: any): any {
    // Add authentication token
    if (this.shouldAddAuthHeader(config.url)) {
      const token = authService.getAccessToken();
      if (token && !authService.isTokenExpired(token)) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    // Add CSRF token for state-changing operations
    if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(config.method?.toUpperCase() || '')) {
      const csrfToken = this.getCSRFToken();
      if (csrfToken) {
        config.headers['X-CSRF-Token'] = csrfToken;
      }
    }

    return config;
  }

  private handleResponse(response: any): any {
    return response;
  }

  private async handleResponseError(error: any): Promise<any> {
    const originalRequest = error.config;

    // Handle 401 Unauthorized - Token refresh
    if (error.response?.status === 401 && !originalRequest._retry && this.shouldAttemptRefresh(originalRequest.url)) {
      return this.handleTokenRefresh(error, originalRequest);
    }

    // Handle other errors
    const apiError = this.handleError(error);
    return Promise.reject(apiError);
  }

  private async handleTokenRefresh(error: any, originalRequest: any): Promise<any> {
    if (this.isRefreshing) {
      // Queue the request if refresh is already in progress
      return new Promise((resolve, reject) => {
        this.failedQueue.push({ resolve, reject });
      }).then(token => {
        originalRequest.headers.Authorization = `Bearer ${token}`;
        return this.client(originalRequest);
      });
    }

    originalRequest._retry = true;
    this.isRefreshing = true;

    try {
      const newToken = await authService.refreshAccessToken();
      this.processQueue(null, newToken);
      
      // Retry the original request with the new token
      originalRequest.headers.Authorization = `Bearer ${newToken}`;
      return this.client(originalRequest);
    } catch (refreshError) {
      this.processQueue(refreshError, null);
      
      // Clear tokens and redirect to login
      authService.clearTokens();
      if (typeof window !== 'undefined' && !window.location.pathname.includes('/auth/')) {
        window.location.href = '/auth/login';
      }
      
      throw refreshError;
    } finally {
      this.isRefreshing = false;
    }
  }

  private processQueue(error: any, token: string | null = null): void {
    this.failedQueue.forEach(({ resolve, reject }) => {
      if (error) {
        reject(error);
      } else {
        resolve(token!);
      }
    });
    
    this.failedQueue = [];
  }

  private handleError(error: any): ApiError {
    if (!error.response) {
      // Network error
      return {
        message: 'Network error - please check your connection',
        status: 0,
        code: 'NETWORK_ERROR',
        details: error.message,
      };
    }

    const status = error.response.status;
    const responseData = error.response.data;

    let message = 'An unexpected error occurred';
    let code = 'UNKNOWN_ERROR';

    if (responseData?.message) {
      message = responseData.message;
    } else if (responseData?.error) {
      message = responseData.error;
    } else {
      // Default messages for common HTTP status codes
      switch (status) {
        case 400:
          message = 'Bad request - please check your input';
          code = 'BAD_REQUEST';
          break;
        case 401:
          message = 'Authentication required';
          code = 'UNAUTHORIZED';
          break;
        case 403:
          message = 'Access forbidden - insufficient permissions';
          code = 'FORBIDDEN';
          break;
        case 404:
          message = 'Resource not found';
          code = 'NOT_FOUND';
          break;
        case 409:
          message = 'Conflict - resource already exists';
          code = 'CONFLICT';
          break;
        case 422:
          message = 'Validation error - please check your input';
          code = 'VALIDATION_ERROR';
          break;
        case 429:
          message = 'Too many requests - please try again later';
          code = 'RATE_LIMIT_EXCEEDED';
          break;
        case 500:
          message = 'Internal server error - please try again later';
          code = 'INTERNAL_SERVER_ERROR';
          break;
        default:
          message = `HTTP ${status} error occurred`;
          code = `HTTP_${status}`;
      }
    }

    return {
      message,
      status,
      code: responseData?.code || code,
      details: responseData?.details || responseData,
    };
  }

  private shouldAddAuthHeader(url?: string): boolean {
    if (!url) return true;
    
    const authExcludedEndpoints = [
      '/auth/login',
      '/auth/register',
      '/auth/refresh',
      '/auth/forgot-password',
      '/auth/reset-password',
      '/health',
      '/status',
    ];
    
    return !authExcludedEndpoints.some(endpoint => url.includes(endpoint));
  }

  private shouldAttemptRefresh(url?: string): boolean {
    if (!url) return true;
    
    const refreshExcludedEndpoints = [
      '/auth/login',
      '/auth/register',
      '/auth/refresh',
      '/auth/logout',
    ];
    
    return !refreshExcludedEndpoints.some(endpoint => url.includes(endpoint));
  }

  private getCSRFToken(): string | null {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || null;
  }

  // Public methods for making requests with retry logic
  public async get<T = any>(url: string, config?: any, retryConfig?: RetryConfig): Promise<ApiResponse<T>> {
    return this.requestWithRetry(() => this.client.get(url, config), retryConfig);
  }

  public async post<T = any>(url: string, data?: any, config?: any, retryConfig?: RetryConfig): Promise<ApiResponse<T>> {
    return this.requestWithRetry(() => this.client.post(url, data, config), retryConfig);
  }

  public async put<T = any>(url: string, data?: any, config?: any, retryConfig?: RetryConfig): Promise<ApiResponse<T>> {
    return this.requestWithRetry(() => this.client.put(url, data, config), retryConfig);
  }

  public async patch<T = any>(url: string, data?: any, config?: any, retryConfig?: RetryConfig): Promise<ApiResponse<T>> {
    return this.requestWithRetry(() => this.client.patch(url, data, config), retryConfig);
  }

  public async delete<T = any>(url: string, config?: any, retryConfig?: RetryConfig): Promise<ApiResponse<T>> {
    return this.requestWithRetry(() => this.client.delete(url, config), retryConfig);
  }

  private async requestWithRetry<T>(
    requestFn: () => Promise<any>,
    retryConfig?: RetryConfig
  ): Promise<ApiResponse<T>> {
    const config = {
      retries: 3,
      retryDelay: 1000,
      retryCondition: (error: any) => {
        // Retry on network errors or 5xx server errors
        return !error.response || (error.response.status >= 500 && error.response.status < 600);
      },
      ...retryConfig,
    };

    let lastError: ApiError | null = null;

    for (let attempt = 0; attempt <= config.retries; attempt++) {
      try {
        const response = await requestFn();
        return response.data as ApiResponse<T>;
      } catch (error) {
        lastError = error as ApiError;

        // Don't retry if this is the last attempt or if retry condition is not met
        if (attempt === config.retries || !config.retryCondition(error)) {
          break;
        }

        // Wait before retrying (exponential backoff)
        const delay = config.retryDelay * Math.pow(2, attempt);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw lastError;
  }

  // Upload methods with progress tracking
  public async uploadFile<T = any>(
    url: string,
    file: File,
    fieldName = 'file',
    additionalData?: Record<string, any>,
    onProgress?: (progress: number) => void,
    retryConfig?: RetryConfig
  ): Promise<ApiResponse<T>> {
    const formData = new FormData();
    formData.append(fieldName, file);

    if (additionalData) {
      Object.entries(additionalData).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          formData.append(key, typeof value === 'string' ? value : JSON.stringify(value));
        }
      });
    }

    const config: any = {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: onProgress ? (progressEvent: any) => {
        if (progressEvent.total) {
          const progress = (progressEvent.loaded / progressEvent.total) * 100;
          onProgress(Math.round(progress));
        }
      } : undefined,
    };

    return this.requestWithRetry(() => this.client.post(url, formData, config), retryConfig);
  }

  // Utility methods
  public setBaseURL(baseURL: string): void {
    this.client.defaults.baseURL = baseURL;
  }

  public getBaseURL(): string | undefined {
    return this.client.defaults.baseURL;
  }

  public setTimeout(timeout: number): void {
    this.client.defaults.timeout = timeout;
  }

  public clearInterceptors(): void {
    this.client.interceptors.request.clear();
    this.client.interceptors.response.clear();
    this.isRefreshing = false;
    this.failedQueue = [];
  }
}

// Create and export a singleton instance
export const apiClient = new ApiClient();
export default apiClient;