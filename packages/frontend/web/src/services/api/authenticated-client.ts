import axios from 'axios';
import authService from '../auth.service';

// Types for axios compatibility (using any for broader compatibility)
type AxiosInstance = any;
type AxiosRequestConfig = any;
type AxiosResponse = any;
type AxiosError = any;

// Extended types for authentication
interface ExtendedAxiosRequestConfig extends AxiosRequestConfig {
  _retry?: boolean;
  _retryCount?: number;
}
// Enhanced types for authentication
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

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

export interface RequestQueueItem {
  config: ExtendedAxiosRequestConfig;
  resolve: (response: any) => void;
  reject: (error: any) => void;
}

/**
 * Enhanced API Client with comprehensive authentication support
 * 
 * Features:
 * - Automatic token refresh with queue management
 * - Request/response interceptors
 * - Retry logic with exponential backoff
 * - Secure token storage
 * - Comprehensive error handling
 */
class AuthenticatedAPIClient {
  private client: AxiosInstance;
  private isRefreshing = false;
  private failedQueue: Array<{
    resolve: (token: string) => void;
    reject: (error: any) => void;
  }> = [];
  private requestQueue: RequestQueueItem[] = [];
  private isQueuePaused = false;
  private refreshPromise: Promise<AuthTokens> | null = null;
  private retryTimeouts = new Map<string, NodeJS.Timeout>();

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
    this.initializeTokenRefresh();
  }

  // =================== TOKEN MANAGEMENT ===================

  /**
   * Set authentication tokens with secure storage
   */
  setTokens(tokens: AuthTokens): void {
    try {
      // Store access token in memory + sessionStorage (for tab restoration)
      sessionStorage.setItem('usp_access_token', tokens.accessToken);
      sessionStorage.setItem('usp_token_expires_at', tokens.expiresAt.toString());
      
      // Refresh token is handled via httpOnly cookies on the server side
      authService.setTokens(tokens.accessToken, tokens.refreshToken);
      
      // Schedule automatic refresh
      this.scheduleTokenRefresh(tokens.expiresAt);
    } catch (error) {
      console.error('Failed to store tokens:', error);
      throw new Error('Token storage failed');
    }
  }

  /**
   * Get current authentication tokens
   */
  getTokens(): AuthTokens | null {
    try {
      const accessToken = authService.getAccessToken();
      const refreshToken = authService.getRefreshToken();
      const expiresAtStr = sessionStorage.getItem('usp_token_expires_at');
      
      if (!accessToken || !refreshToken || !expiresAtStr) {
        return null;
      }

      return {
        accessToken,
        refreshToken,
        expiresAt: parseInt(expiresAtStr, 10)
      };
    } catch (error) {
      console.error('Failed to retrieve tokens:', error);
      return null;
    }
  }

  /**
   * Check if current token is expired
   */
  isTokenExpired(): boolean {
    const tokens = this.getTokens();
    if (!tokens) return true;

    // Add 30-second buffer for clock skew
    const bufferTime = 30 * 1000;
    return Date.now() + bufferTime >= tokens.expiresAt;
  }

  /**
   * Refresh authentication tokens
   */
  async refreshTokens(): Promise<AuthTokens> {
    // Prevent multiple simultaneous refresh requests
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = this._performTokenRefresh();
    
    try {
      const tokens = await this.refreshPromise;
      this.setTokens(tokens);
      return tokens;
    } catch (error) {
      this.clearTokens();
      throw error;
    } finally {
      this.refreshPromise = null;
    }
  }

  /**
   * Clear all stored tokens
   */
  clearTokens(): void {
    try {
      sessionStorage.removeItem('usp_access_token');
      sessionStorage.removeItem('usp_token_expires_at');
      authService.clearTokens();
      this.cancelTokenRefresh();
    } catch (error) {
      console.error('Failed to clear tokens:', error);
    }
  }

  // =================== INTERCEPTORS ===================

  private setupInterceptors(): void {
    // Request interceptor - Add auth headers
    this.client.interceptors.request.use(
      (config: AxiosRequestConfig) => {
        return this.addAuthHeaders(config);
      },
      (error: AxiosError) => {
        return Promise.reject(this.handleError(error));
      }
    );

    // Response interceptor - Handle auth failures
    this.client.interceptors.response.use(
      (response: AxiosResponse) => {
        return this.handleResponse(response);
      },
      async (error: AxiosError) => {
        return this.handleResponseError(error);
      }
    );
  }

  /**
   * Add authentication headers to requests
   */
  addAuthHeaders(config: AxiosRequestConfig): AxiosRequestConfig {
    // Skip auth headers for excluded endpoints
    if (!this.shouldAddAuthHeader(config.url)) {
      return config;
    }

    const tokens = this.getTokens();
    if (tokens && !this.isTokenExpired()) {
      config.headers = {
        ...config.headers,
        Authorization: `Bearer ${tokens.accessToken}`
      };
    }

    // Add additional headers
    config.headers = {
      ...config.headers,
      'X-Request-ID': this.generateRequestId(),
      'X-Client-Version': process.env.REACT_APP_VERSION || '1.0.0',
      'X-Timestamp': Date.now().toString()
    };

    // Add CSRF token for state-changing operations
    if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(config.method?.toUpperCase() || '')) {
      const csrfToken = this.getCSRFToken();
      if (csrfToken) {
        config.headers['X-CSRF-Token'] = csrfToken;
      }
    }

    return config;
  }

  private handleResponse(response: AxiosResponse): AxiosResponse {
    // Extract and store new tokens from response headers if present
    const newAccessToken = response.headers['x-new-access-token'];
    const newRefreshToken = response.headers['x-new-refresh-token'];
    const newExpiresAt = response.headers['x-token-expires-at'];

    if (newAccessToken && newRefreshToken && newExpiresAt) {
      this.setTokens({
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        expiresAt: parseInt(newExpiresAt, 10)
      });
    }

    return response;
  }

  private async handleResponseError(error: AxiosError): Promise<any> {
    const originalRequest = error.config as ExtendedAxiosRequestConfig;

    // Handle 401 Unauthorized - Token refresh
    if (error.response?.status === 401 && !originalRequest._retry && this.shouldAttemptRefresh(originalRequest.url)) {
      return this.handleAuthFailure(error);
    }

    // Handle rate limiting
    if (error.response?.status === 429) {
      return this.handleRateLimit(error, originalRequest);
    }

    // Handle server errors with exponential backoff
    if (error.response?.status && error.response.status >= 500) {
      return this.handleServerError(error, originalRequest);
    }

    // Handle other errors
    const apiError = this.handleError(error);
    return Promise.reject(apiError);
  }

  /**
   * Handle authentication failures with token refresh
   */
  async handleAuthFailure(error: AxiosError): Promise<any> {
    const originalRequest = error.config as ExtendedAxiosRequestConfig;
    
    if (this.isRefreshing) {
      // Queue the request if refresh is already in progress
      return new Promise((resolve, reject) => {
        this.failedQueue.push({ resolve, reject });
      }).then(token => {
        originalRequest.headers = {
          ...originalRequest.headers,
          Authorization: `Bearer ${token}`
        };
        return this.client(originalRequest);
      });
    }

    originalRequest._retry = true;
    this.isRefreshing = true;
    this.pauseRequestQueue();

    try {
      const tokens = await this.refreshTokens();
      this.processQueue(null, tokens.accessToken);
      this.resumeRequestQueue();
      
      // Retry the original request with the new token
      originalRequest.headers = {
        ...originalRequest.headers,
        Authorization: `Bearer ${tokens.accessToken}`
      };
      return this.client(originalRequest);
    } catch (refreshError) {
      this.processQueue(refreshError, null);
      this.clearRequestQueue();
      
      // Clear tokens and handle logout
      this.clearTokens();
      this.handleTokenExpiry();
      
      throw refreshError;
    } finally {
      this.isRefreshing = false;
    }
  }

  // =================== QUEUE MANAGEMENT ===================

  private pauseRequestQueue(): void {
    this.isQueuePaused = true;
  }

  private resumeRequestQueue(): void {
    this.isQueuePaused = false;
    this.processRequestQueue();
  }

  private clearRequestQueue(): void {
    this.requestQueue.forEach(item => {
      item.reject(new Error('Authentication failed - request cancelled'));
    });
    this.requestQueue = [];
    this.isQueuePaused = false;
  }

  private processRequestQueue(): void {
    if (this.isQueuePaused || this.requestQueue.length === 0) return;

    const queueCopy = [...this.requestQueue];
    this.requestQueue = [];

    queueCopy.forEach(async item => {
      try {
        const response = await this.client(item.config);
        item.resolve(response);
      } catch (error) {
        item.reject(error);
      }
    });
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

  // =================== ERROR HANDLING ===================

  private async handleRateLimit(error: AxiosError, originalRequest: ExtendedAxiosRequestConfig): Promise<any> {
    const retryAfter = error.response?.headers['retry-after'];
    const delay = retryAfter ? parseInt(retryAfter, 10) * 1000 : 5000; // Default 5 seconds

    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(async () => {
        try {
          const response = await this.client(originalRequest);
          resolve(response);
        } catch (retryError) {
          reject(retryError);
        }
      }, delay);

      this.retryTimeouts.set(this.generateRequestId(), timeoutId);
    });
  }

  private async handleServerError(error: AxiosError, originalRequest: ExtendedAxiosRequestConfig): Promise<any> {
    const maxRetries = 3;
    const baseDelay = 1000;
    const retryCount = originalRequest._retryCount || 0;

    if (retryCount >= maxRetries) {
      throw this.handleError(error);
    }

    const delay = baseDelay * Math.pow(2, retryCount); // Exponential backoff
    originalRequest._retryCount = retryCount + 1;

    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(async () => {
        try {
          const response = await this.client(originalRequest);
          resolve(response);
        } catch (retryError) {
          reject(retryError);
        }
      }, delay);

      this.retryTimeouts.set(this.generateRequestId(), timeoutId);
    });
  }

  private handleError(error: AxiosError): ApiError {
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
    const responseData = error.response.data as any;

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

  // =================== UTILITY METHODS ===================

  private async _performTokenRefresh(): Promise<AuthTokens> {
    const refreshToken = authService.getRefreshToken();
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    try {
      const response = await axios.post('/api/auth/refresh', {
        refreshToken
      }, {
        withCredentials: true,
        timeout: 10000, // Shorter timeout for refresh requests
      });

      const { accessToken, refreshToken: newRefreshToken, expiresIn } = response.data as any;
      
      return {
        accessToken,
        refreshToken: newRefreshToken,
        expiresAt: Date.now() + (expiresIn * 1000)
      };
    } catch (error) {
      console.error('Token refresh failed:', error);
      throw new Error('Token refresh failed');
    }
  }

  private initializeTokenRefresh(): void {
    const tokens = this.getTokens();
    if (tokens && !this.isTokenExpired()) {
      this.scheduleTokenRefresh(tokens.expiresAt);
    } else {
      this.clearTokens();
    }
  }

  private scheduleTokenRefresh(expiresAt: number): void {
    this.cancelTokenRefresh();
    
    // Schedule refresh 5 minutes before expiration
    const refreshTime = expiresAt - Date.now() - 5 * 60 * 1000;
    
    if (refreshTime > 0) {
      setTimeout(() => {
        this.refreshTokens().catch(console.error);
      }, refreshTime);
    }
  }

  private cancelTokenRefresh(): void {
    // Clear any existing refresh timeouts
    this.retryTimeouts.forEach(timeoutId => clearTimeout(timeoutId));
    this.retryTimeouts.clear();
  }

  private handleTokenExpiry(): void {
    // Clear tokens and notify the application
    this.clearTokens();
    
    // Emit custom event for application to handle
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('auth:token-expired'));
      
      // Redirect to login if not already on auth page
      if (!window.location.pathname.includes('/auth/')) {
        window.location.href = '/auth/login';
      }
    }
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

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // =================== PUBLIC API METHODS ===================

  public async get<T = any>(url: string, config?: AxiosRequestConfig, retryConfig?: RetryConfig): Promise<ApiResponse<T>> {
    return this.requestWithRetry(() => this.client.get(url, config), retryConfig);
  }

  public async post<T = any>(url: string, data?: any, config?: AxiosRequestConfig, retryConfig?: RetryConfig): Promise<ApiResponse<T>> {
    return this.requestWithRetry(() => this.client.post(url, data, config), retryConfig);
  }

  public async put<T = any>(url: string, data?: any, config?: AxiosRequestConfig, retryConfig?: RetryConfig): Promise<ApiResponse<T>> {
    return this.requestWithRetry(() => this.client.put(url, data, config), retryConfig);
  }

  public async patch<T = any>(url: string, data?: any, config?: AxiosRequestConfig, retryConfig?: RetryConfig): Promise<ApiResponse<T>> {
    return this.requestWithRetry(() => this.client.patch(url, data, config), retryConfig);
  }

  public async delete<T = any>(url: string, config?: AxiosRequestConfig, retryConfig?: RetryConfig): Promise<ApiResponse<T>> {
    return this.requestWithRetry(() => this.client.delete(url, config), retryConfig);
  }

  private async requestWithRetry<T>(
    requestFn: () => Promise<AxiosResponse>,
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

    const config: AxiosRequestConfig = {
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
    this.requestQueue = [];
  }

  public isAuthenticated(): boolean {
    const tokens = this.getTokens();
    return tokens !== null && !this.isTokenExpired();
  }

  public getCurrentTokens(): AuthTokens | null {
    return this.getTokens();
  }
}

// Create and export a singleton instance
export const authenticatedApiClient = new AuthenticatedAPIClient();
export default authenticatedApiClient;