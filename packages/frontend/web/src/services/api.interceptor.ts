import axios from 'axios';
import authService from './auth.service';

// Flag to prevent infinite refresh loops
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: any) => void;
}> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error);
    } else {
      resolve(token!);
    }
  });
  
  failedQueue = [];
};

// Request interceptor - Add auth token to headers
axios.interceptors.request.use(
  (config: any) => {
    // Don't add auth header for auth endpoints
    const authEndpoints = ['/api/auth/login', '/api/auth/register', '/api/auth/refresh'];
    if (authEndpoints.some(endpoint => config.url?.includes(endpoint))) {
      return config;
    }

    const token = authService.getAccessToken();
    if (token && !authService.isTokenExpired(token)) {
      config.headers = {
        ...config.headers,
        Authorization: `Bearer ${token}`
      };
    }

    // Add CSRF token if available
    const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
    if (csrfToken) {
      config.headers = {
        ...config.headers,
        'X-CSRF-Token': csrfToken
      };
    }

    return config;
  },
  (error: any) => {
    return Promise.reject(error);
  }
);

// Response interceptor - Handle 401 errors and token refresh
axios.interceptors.response.use(
  (response: any) => {
    return response;
  },
  async (error: any) => {
    const originalRequest = error.config as any & { _retry?: boolean };
    
    if (error.response?.status === 401 && !originalRequest._retry) {
      // Don't attempt refresh for auth endpoints
      const authEndpoints = ['/api/auth/login', '/api/auth/register', '/api/auth/refresh'];
      if (authEndpoints.some(endpoint => originalRequest.url?.includes(endpoint))) {
        return Promise.reject(error);
      }

      if (isRefreshing) {
        // If we're already refreshing, queue this request
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(token => {
          originalRequest.headers = {
            ...originalRequest.headers,
            Authorization: `Bearer ${token}`
          };
          return axios(originalRequest);
        }).catch(err => {
          return Promise.reject(err);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const newToken = await authService.refreshAccessToken();
        processQueue(null, newToken);
        
        // Retry the original request with the new token
        originalRequest.headers = {
          ...originalRequest.headers,
          Authorization: `Bearer ${newToken}`
        };
        
        return axios(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        
        // If refresh fails, redirect to login
        authService.clearTokens();
        
        // Only redirect if we're in a browser environment and not already on auth pages
        if (typeof window !== 'undefined' && !window.location.pathname.includes('/auth/')) {
          window.location.href = '/auth/login';
        }
        
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    // Handle other error responses
    if (error.response?.status === 403) {
      // Forbidden - insufficient permissions
      console.error('Access denied - insufficient permissions');
    }

    if (error.response?.status >= 500) {
      // Server error
      console.error('Server error occurred');
    }

    return Promise.reject(error);
  }
);

// Utility function to set base URL
export const setApiBaseUrl = (baseUrl: string) => {
  axios.defaults.baseURL = baseUrl;
};

// Utility function to clear interceptors (useful for testing)
export const clearInterceptors = () => {
  // TODO: Implement proper interceptor clearing for testing
  isRefreshing = false;
  failedQueue = [];
};

export default axios;