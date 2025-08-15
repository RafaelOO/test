import { jwtDecode } from 'jwt-decode';
import axios from 'axios';

// Types
export interface User {
  id: string;
  email: string;
  name?: string;
  role: UserRole;
  isEmailVerified: boolean;
  walletAddress?: string;
  provider?: 'email' | 'google' | 'github' | 'wallet';
  createdAt: string;
  updatedAt: string;
}

export enum UserRole {
  USER = 'user',
  ADMIN = 'admin',
  PREMIUM = 'premium'
}

export interface RegisterData {
  email: string;
  password: string;
  confirmPassword: string;
  name?: string;
  acceptTerms: boolean;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface JWTPayload {
  sub: string;
  email: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export interface WalletProvider {
  name: 'xverse' | 'leather' | 'unisat';
  isInstalled: boolean;
  connect: () => Promise<string>;
}

// Token storage keys
const ACCESS_TOKEN_KEY = 'usp_access_token';
const REFRESH_TOKEN_KEY = 'usp_refresh_token';
const USER_KEY = 'usp_user';

class AuthService {
  private refreshTokenPromise: Promise<string> | null = null;
  private refreshTimeoutId: NodeJS.Timeout | null = null;

  // Token storage methods
  setTokens(accessToken: string, refreshToken: string): void {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    this.scheduleTokenRefresh();
  }

  getAccessToken(): string | null {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  }

  getRefreshToken(): string | null {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  }

  clearTokens(): void {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.cancelTokenRefresh();
  }

  // User storage methods
  setUser(user: User): void {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  getUser(): User | null {
    const userStr = localStorage.getItem(USER_KEY);
    if (!userStr) return null;
    
    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  }

  // Token validation methods
  isTokenExpired(token: string): boolean {
    try {
      const decoded = jwtDecode<JWTPayload>(token);
      const now = Date.now() / 1000;
      return decoded.exp < now;
    } catch {
      return true;
    }
  }

  getTokenExpiration(token: string): Date | null {
    try {
      const decoded = jwtDecode<JWTPayload>(token);
      return new Date(decoded.exp * 1000);
    } catch {
      return null;
    }
  }

  // Token refresh scheduling
  scheduleTokenRefresh(): void {
    this.cancelTokenRefresh();
    
    const token = this.getAccessToken();
    if (!token || this.isTokenExpired(token)) return;

    const expiration = this.getTokenExpiration(token);
    if (!expiration) return;

    // Schedule refresh 5 minutes before expiration
    const refreshTime = expiration.getTime() - Date.now() - 5 * 60 * 1000;
    
    if (refreshTime > 0) {
      this.refreshTimeoutId = setTimeout(() => {
        this.refreshAccessToken().catch(console.error);
      }, refreshTime);
    }
  }

  cancelTokenRefresh(): void {
    if (this.refreshTimeoutId) {
      clearTimeout(this.refreshTimeoutId);
      this.refreshTimeoutId = null;
    }
  }

  async refreshAccessToken(): Promise<string> {
    // Prevent multiple simultaneous refresh requests
    if (this.refreshTokenPromise) {
      return this.refreshTokenPromise;
    }

    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    this.refreshTokenPromise = this._performTokenRefresh(refreshToken);
    
    try {
      const newAccessToken = await this.refreshTokenPromise;
      return newAccessToken;
    } finally {
      this.refreshTokenPromise = null;
    }
  }

  private async _performTokenRefresh(refreshToken: string): Promise<string> {
    try {
      const response = await axios.post('/api/auth/refresh', {
        refreshToken
      });

      const { accessToken, refreshToken: newRefreshToken } = response.data as { accessToken: string; refreshToken: string };
      this.setTokens(accessToken, newRefreshToken);
      
      return accessToken;
    } catch (error) {
      // If refresh fails, clear all tokens and throw
      this.clearTokens();
      throw error;
    }
  }

  // Authentication methods
  async login(email: string, password: string, rememberMe = false): Promise<AuthResponse> {
    try {
      const response = await axios.post('/api/auth/login', {
        email,
        password,
        rememberMe
      });

      const authData = response.data as AuthResponse;
      this.setTokens(authData.accessToken, authData.refreshToken);
      this.setUser(authData.user);
      
      return authData;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Login failed');
    }
  }

  async register(data: RegisterData): Promise<AuthResponse> {
    try {
      const response = await axios.post('/api/auth/register', data);

      const authData = response.data as AuthResponse;
      this.setTokens(authData.accessToken, authData.refreshToken);
      this.setUser(authData.user);
      
      return authData;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Registration failed');
    }
  }

  async loginWithSocial(provider: 'google' | 'github'): Promise<string> {
    // Return the OAuth URL - the actual authentication happens via redirect
    return `/api/auth/oauth/${provider}`;
  }

  async loginWithWallet(walletProvider: WalletProvider): Promise<AuthResponse> {
    try {
      // Connect to wallet and get address
      const address = await walletProvider.connect();
      
      // Request a message to sign from the backend
      const messageResponse = await axios.post('/api/auth/wallet/message', {
        address,
        provider: walletProvider.name
      });

      const { message, nonce } = messageResponse.data as { message: string; nonce: string };
      
      // For now, we'll mock the signing since wallet integration is handled separately
      const signature = 'mock_signature_' + Date.now();
      
      // Send the signed message to authenticate
      const response = await axios.post('/api/auth/wallet/verify', {
        address,
        message,
        signature,
        nonce,
        provider: walletProvider.name
      });

      const authData = response.data as AuthResponse;
      this.setTokens(authData.accessToken, authData.refreshToken);
      this.setUser(authData.user);
      
      return authData;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Wallet authentication failed');
    }
  }

  async logout(): Promise<void> {
    const refreshToken = this.getRefreshToken();
    
    try {
      if (refreshToken) {
        await axios.post('/api/auth/logout', { refreshToken });
      }
    } catch (error) {
      // Continue with logout even if API call fails
      console.error('Logout API call failed:', error);
    } finally {
      this.clearTokens();
    }
  }

  async getCurrentUser(): Promise<User> {
    try {
      const response = await axios.get('/api/auth/me');
      const user = response.data as User;
      this.setUser(user);
      return user;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to get current user');
    }
  }

  async requestPasswordReset(email: string): Promise<void> {
    try {
      await axios.post('/api/auth/password-reset/request', { email });
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to request password reset');
    }
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    try {
      await axios.post('/api/auth/password-reset/confirm', {
        token,
        password: newPassword
      });
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to reset password');
    }
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    try {
      await axios.post('/api/auth/change-password', {
        currentPassword,
        newPassword
      });
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to change password');
    }
  }

  async updateProfile(updates: Partial<Pick<User, 'name' | 'email'>>): Promise<User> {
    try {
      const response = await axios.put('/api/auth/profile', updates);
      const user = response.data as User;
      this.setUser(user);
      return user;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to update profile');
    }
  }

  // Utility methods
  isAuthenticated(): boolean {
    const token = this.getAccessToken();
    return token !== null && !this.isTokenExpired(token);
  }

  hasRole(requiredRole: UserRole): boolean {
    const user = this.getUser();
    if (!user) return false;

    const roleHierarchy = {
      [UserRole.USER]: 0,
      [UserRole.PREMIUM]: 1,
      [UserRole.ADMIN]: 2
    };

    return roleHierarchy[user.role] >= roleHierarchy[requiredRole];
  }

  // Initialize service
  init(): void {
    // Check for existing valid tokens and schedule refresh
    const token = this.getAccessToken();
    if (token && !this.isTokenExpired(token)) {
      this.scheduleTokenRefresh();
    } else {
      this.clearTokens();
    }
  }
}

// Export singleton instance
export const authService = new AuthService();
export default authService;