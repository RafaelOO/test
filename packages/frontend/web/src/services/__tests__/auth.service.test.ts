import { authService, UserRole, RegisterData } from '../auth.service';
import axios from 'axios';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};

  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

// Mock console methods
const originalConsoleError = console.error;
beforeAll(() => {
  console.error = jest.fn();
});

afterAll(() => {
  console.error = originalConsoleError;
});

describe('AuthService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.clear();
    authService.clearTokens();
  });

  describe('Token Management', () => {
    it('should store and retrieve tokens', () => {
      const accessToken = 'access-token';
      const refreshToken = 'refresh-token';

      authService.setTokens(accessToken, refreshToken);

      expect(authService.getAccessToken()).toBe(accessToken);
      expect(authService.getRefreshToken()).toBe(refreshToken);
    });

    it('should clear tokens', () => {
      authService.setTokens('access', 'refresh');
      authService.clearTokens();

      expect(authService.getAccessToken()).toBeNull();
      expect(authService.getRefreshToken()).toBeNull();
    });

    it('should validate token expiration', () => {
      // Valid JWT token (expires in future)
      const validToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjk5OTk5OTk5OTl9.Lf9MWTL0N94bPE0HNjdHs6K8e8iI00lHI0QlVgGVn-w';
      
      // Expired JWT token
      const expiredToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjE1MTYyMzkwMjJ9.MmLWjiL5iYWrK_I18FgHyzGwyUffaK_3LM8WBVdMqXs';

      expect(authService.isTokenExpired(validToken)).toBe(false);
      expect(authService.isTokenExpired(expiredToken)).toBe(true);
      expect(authService.isTokenExpired('invalid-token')).toBe(true);
    });
  });

  describe('User Management', () => {
    const mockUser = {
      id: '123',
      email: 'test@example.com',
      name: 'Test User',
      role: UserRole.USER,
      isEmailVerified: true,
      createdAt: '2023-01-01T00:00:00Z',
      updatedAt: '2023-01-01T00:00:00Z'
    };

    it('should store and retrieve user data', () => {
      authService.setUser(mockUser);
      const storedUser = authService.getUser();

      expect(storedUser).toEqual(mockUser);
    });

    it('should return null for invalid user data', () => {
      localStorageMock.setItem('usp_user', 'invalid-json');
      const user = authService.getUser();

      expect(user).toBeNull();
    });

    it('should check user roles correctly', () => {
      authService.setUser(mockUser);

      expect(authService.hasRole(UserRole.USER)).toBe(true);
      expect(authService.hasRole(UserRole.PREMIUM)).toBe(false);
      expect(authService.hasRole(UserRole.ADMIN)).toBe(false);
    });

    it('should handle role hierarchy correctly', () => {
      const adminUser = { ...mockUser, role: UserRole.ADMIN };
      authService.setUser(adminUser);

      expect(authService.hasRole(UserRole.USER)).toBe(true);
      expect(authService.hasRole(UserRole.PREMIUM)).toBe(true);
      expect(authService.hasRole(UserRole.ADMIN)).toBe(true);
    });
  });

  describe('Authentication Methods', () => {
    const mockAuthResponse = {
      user: {
        id: '123',
        email: 'test@example.com',
        name: 'Test User',
        role: UserRole.USER,
        isEmailVerified: true,
        createdAt: '2023-01-01T00:00:00Z',
        updatedAt: '2023-01-01T00:00:00Z'
      },
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      expiresIn: 3600
    };

    it('should login successfully', async () => {
      mockedAxios.post.mockResolvedValueOnce({ data: mockAuthResponse });

      const result = await authService.login('test@example.com', 'password');

      expect(mockedAxios.post).toHaveBeenCalledWith('/api/auth/login', {
        email: 'test@example.com',
        password: 'password',
        rememberMe: false
      });
      expect(result).toEqual(mockAuthResponse);
      expect(authService.getAccessToken()).toBe('access-token');
      expect(authService.getRefreshToken()).toBe('refresh-token');
    });

    it('should register successfully', async () => {
      const registerData: RegisterData = {
        email: 'test@example.com',
        password: 'password123',
        confirmPassword: 'password123',
        name: 'Test User',
        acceptTerms: true
      };

      mockedAxios.post.mockResolvedValueOnce({ data: mockAuthResponse });

      const result = await authService.register(registerData);

      expect(mockedAxios.post).toHaveBeenCalledWith('/api/auth/register', registerData);
      expect(result).toEqual(mockAuthResponse);
    });

    it('should handle login errors', async () => {
      const errorResponse = {
        response: {
          data: {
            message: 'Invalid credentials'
          }
        }
      };

      mockedAxios.post.mockRejectedValueOnce(errorResponse);

      await expect(authService.login('test@example.com', 'wrong-password'))
        .rejects.toThrow('Invalid credentials');
    });

    it('should logout successfully', async () => {
      authService.setTokens('access-token', 'refresh-token');
      mockedAxios.post.mockResolvedValueOnce({});

      await authService.logout();

      expect(mockedAxios.post).toHaveBeenCalledWith('/api/auth/logout', {
        refreshToken: 'refresh-token'
      });
      expect(authService.getAccessToken()).toBeNull();
      expect(authService.getRefreshToken()).toBeNull();
    });

    it('should handle logout even if API call fails', async () => {
      authService.setTokens('access-token', 'refresh-token');
      mockedAxios.post.mockRejectedValueOnce(new Error('Network error'));

      await authService.logout();

      expect(authService.getAccessToken()).toBeNull();
      expect(authService.getRefreshToken()).toBeNull();
    });
  });

  describe('Password Management', () => {
    it('should request password reset', async () => {
      mockedAxios.post.mockResolvedValueOnce({});

      await authService.requestPasswordReset('test@example.com');

      expect(mockedAxios.post).toHaveBeenCalledWith('/api/auth/password-reset/request', {
        email: 'test@example.com'
      });
    });

    it('should reset password with token', async () => {
      mockedAxios.post.mockResolvedValueOnce({});

      await authService.resetPassword('reset-token', 'new-password');

      expect(mockedAxios.post).toHaveBeenCalledWith('/api/auth/password-reset/confirm', {
        token: 'reset-token',
        password: 'new-password'
      });
    });

    it('should change password', async () => {
      mockedAxios.post.mockResolvedValueOnce({});

      await authService.changePassword('current-password', 'new-password');

      expect(mockedAxios.post).toHaveBeenCalledWith('/api/auth/change-password', {
        currentPassword: 'current-password',
        newPassword: 'new-password'
      });
    });
  });

  describe('Token Refresh', () => {
    it('should refresh access token', async () => {
      const newAccessToken = 'new-access-token';
      const newRefreshToken = 'new-refresh-token';

      authService.setTokens('old-access', 'old-refresh');
      mockedAxios.post.mockResolvedValueOnce({
        data: {
          accessToken: newAccessToken,
          refreshToken: newRefreshToken
        }
      });

      const result = await authService.refreshAccessToken();

      expect(mockedAxios.post).toHaveBeenCalledWith('/api/auth/refresh', {
        refreshToken: 'old-refresh'
      });
      expect(result).toBe(newAccessToken);
      expect(authService.getAccessToken()).toBe(newAccessToken);
      expect(authService.getRefreshToken()).toBe(newRefreshToken);
    });

    it('should clear tokens if refresh fails', async () => {
      authService.setTokens('access-token', 'refresh-token');
      mockedAxios.post.mockRejectedValueOnce(new Error('Refresh failed'));

      await expect(authService.refreshAccessToken()).rejects.toThrow();
      
      expect(authService.getAccessToken()).toBeNull();
      expect(authService.getRefreshToken()).toBeNull();
    });
  });

  describe('Utility Methods', () => {
    it('should check authentication status', () => {
      expect(authService.isAuthenticated()).toBe(false);

      // Set valid token
      const validToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjk5OTk5OTk5OTl9.Lf9MWTL0N94bPE0HNjdHs6K8e8iI00lHI0QlVgGVn-w';
      authService.setTokens(validToken, 'refresh');

      expect(authService.isAuthenticated()).toBe(true);
    });

    it('should return social login URL', async () => {
      const googleUrl = await authService.loginWithSocial('google');
      const githubUrl = await authService.loginWithSocial('github');

      expect(googleUrl).toBe('/api/auth/oauth/google');
      expect(githubUrl).toBe('/api/auth/oauth/github');
    });
  });
});