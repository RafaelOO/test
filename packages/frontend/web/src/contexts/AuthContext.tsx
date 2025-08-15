import React, { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '../store';
import authService, { User, UserRole, RegisterData, WalletProvider } from '../services/auth.service';

// Define user permissions
export type UserPermission = 
  | 'stamps:create' 
  | 'stamps:read' 
  | 'stamps:update' 
  | 'stamps:delete'
  | 'analytics:read'
  | 'admin:manage_users'
  | 'admin:system_config'
  | 'wallet:connect'
  | 'wallet:sign'
  | 'transactions:create'
  | 'transactions:read';

// Role-based permissions mapping
const ROLE_PERMISSIONS: Record<UserRole, UserPermission[]> = {
  [UserRole.USER]: [
    'stamps:create',
    'stamps:read',
    'wallet:connect',
    'wallet:sign',
    'transactions:create',
    'transactions:read'
  ],
  [UserRole.PREMIUM]: [
    'stamps:create',
    'stamps:read',
    'stamps:update',
    'analytics:read',
    'wallet:connect',
    'wallet:sign',
    'transactions:create',
    'transactions:read'
  ],
  [UserRole.ADMIN]: [
    'stamps:create',
    'stamps:read',
    'stamps:update',
    'stamps:delete',
    'analytics:read',
    'admin:manage_users',
    'admin:system_config',
    'wallet:connect',
    'wallet:sign',
    'transactions:create',
    'transactions:read'
  ]
};

interface AuthContextValue {
  // Authentication state
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  
  // Authentication methods
  login: (provider: 'google' | 'github' | 'email', credentials?: any) => Promise<void>;
  loginWithWallet: (provider: WalletProvider) => Promise<void>;
  loginWithSocial: (provider: 'google' | 'github') => void;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  refreshToken: () => Promise<void>;
  clearError: () => void;
  updateProfile: (updates: Partial<Pick<User, 'name' | 'email'>>) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  
  // Permission helpers (supporting both typed and string permissions)
  hasPermission: (permission: UserPermission | string) => boolean;
  hasRole: (role: UserRole) => boolean;
  
  // Session management
  isSessionValid: () => boolean;
  getTimeToExpiry: () => number | null;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const dispatch = useAppDispatch();
  const walletState = useAppSelector(state => state.wallet);
  
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTimeoutId, setRefreshTimeoutId] = useState<NodeJS.Timeout | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const handleError = useCallback((error: any) => {
    const message = error?.message || 'An unexpected error occurred';
    setError(message);
    console.error('Auth error:', error);
  }, []);

  // Permission checking helper is now defined later with enhanced functionality

  // Role checking helper
  const hasRole = useCallback((role: UserRole): boolean => {
    return authService.hasRole(role);
  }, []);

  // Session validation
  const isSessionValid = useCallback((): boolean => {
    const token = authService.getAccessToken();
    return token !== null && !authService.isTokenExpired(token);
  }, []);

  // Get time to token expiry in milliseconds
  const getTimeToExpiry = useCallback((): number | null => {
    const token = authService.getAccessToken();
    if (!token) return null;
    
    const expiration = authService.getTokenExpiration(token);
    if (!expiration) return null;
    
    const timeToExpiry = expiration.getTime() - Date.now();
    return timeToExpiry > 0 ? timeToExpiry : 0;
  }, []);

  // Schedule token refresh
  const scheduleTokenRefresh = useCallback(() => {
    // Clear existing timeout
    if (refreshTimeoutId) {
      clearTimeout(refreshTimeoutId);
      setRefreshTimeoutId(null);
    }

    const timeToExpiry = getTimeToExpiry();
    if (!timeToExpiry || timeToExpiry <= 0) return;

    // Schedule refresh 5 minutes before expiration
    const refreshTime = Math.max(timeToExpiry - 5 * 60 * 1000, 60 * 1000); // At least 1 minute from now
    
    const timeoutId = setTimeout(async () => {
      try {
        await authService.refreshAccessToken();
        scheduleTokenRefresh(); // Reschedule next refresh
      } catch (error) {
        console.error('Automatic token refresh failed:', error);
        // If refresh fails, logout user
        setUser(null);
        authService.clearTokens();
        setError('Session expired. Please log in again.');
      }
    }, refreshTime);
    
    setRefreshTimeoutId(timeoutId);
  }, [refreshTimeoutId, getTimeToExpiry]);

  // Initialize auth state on mount
  useEffect(() => {
    const initAuth = async () => {
      try {
        setIsLoading(true);
        
        // Initialize the auth service
        authService.init();
        
        // Check if user is authenticated
        if (authService.isAuthenticated()) {
          const storedUser = authService.getUser();
          if (storedUser) {
            setUser(storedUser);
            scheduleTokenRefresh(); // Schedule token refresh for existing session
          } else {
            // If no stored user but we have a valid token, fetch user data
            try {
              const currentUser = await authService.getCurrentUser();
              setUser(currentUser);
              scheduleTokenRefresh(); // Schedule token refresh after fetching user
            } catch (error) {
              // If fetching user fails, clear tokens
              authService.clearTokens();
            }
          }
        }
      } catch (error) {
        handleError(error);
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, [handleError, scheduleTokenRefresh]);

  // Enhanced login method that supports multiple providers
  const login = useCallback(async (provider: 'google' | 'github' | 'email', credentials?: any) => {
    try {
      setIsLoading(true);
      setError(null);
      
      let authData;
      
      if (provider === 'email') {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Email and password are required for email login');
        }
        authData = await authService.login(
          credentials.email, 
          credentials.password, 
          credentials.rememberMe || false
        );
      } else {
        // For social logins, redirect to OAuth URL
        loginWithSocial(provider);
        return;
      }
      
      setUser(authData.user);
      scheduleTokenRefresh(); // Schedule token refresh for new session
    } catch (error) {
      handleError(error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [handleError, scheduleTokenRefresh]);

  const loginWithWallet = useCallback(async (provider: WalletProvider) => {
    try {
      setIsLoading(true);
      setError(null);
      
      const authData = await authService.loginWithWallet(provider);
      setUser(authData.user);
      scheduleTokenRefresh(); // Schedule token refresh for new session
    } catch (error) {
      handleError(error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [handleError, scheduleTokenRefresh]);

  const loginWithSocial = useCallback((provider: 'google' | 'github') => {
    try {
      setError(null);
      const oauthUrl = `/api/auth/oauth/${provider}`;
      window.location.href = oauthUrl;
    } catch (error) {
      handleError(error);
    }
  }, [handleError]);

  const register = useCallback(async (data: RegisterData) => {
    try {
      setIsLoading(true);
      setError(null);
      
      const authData = await authService.register(data);
      setUser(authData.user);
      scheduleTokenRefresh(); // Schedule token refresh for new session
    } catch (error) {
      handleError(error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [handleError, scheduleTokenRefresh]);

  const logout = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      // Clear token refresh timeout
      if (refreshTimeoutId) {
        clearTimeout(refreshTimeoutId);
        setRefreshTimeoutId(null);
      }
      
      await authService.logout();
      setUser(null);
    } catch (error) {
      // Even if logout API call fails, clear local state
      setUser(null);
      handleError(error);
    } finally {
      setIsLoading(false);
    }
  }, [handleError, refreshTimeoutId]);

  const refreshToken = useCallback(async () => {
    try {
      await authService.refreshAccessToken();
      // Token is automatically updated in the service
      // Reschedule the next refresh
      scheduleTokenRefresh();
    } catch (error) {
      // If refresh fails, logout user
      setUser(null);
      authService.clearTokens();
      
      // Clear refresh timeout
      if (refreshTimeoutId) {
        clearTimeout(refreshTimeoutId);
        setRefreshTimeoutId(null);
      }
      
      handleError(error);
      throw error;
    }
  }, [handleError, scheduleTokenRefresh, refreshTimeoutId]);

  const updateProfile = useCallback(async (updates: Partial<Pick<User, 'name' | 'email'>>) => {
    try {
      setIsLoading(true);
      setError(null);
      
      const updatedUser = await authService.updateProfile(updates);
      setUser(updatedUser);
    } catch (error) {
      handleError(error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [handleError]);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    try {
      setIsLoading(true);
      setError(null);
      
      await authService.changePassword(currentPassword, newPassword);
    } catch (error) {
      handleError(error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [handleError]);

  const hasPermission = useCallback((permission: UserPermission | string): boolean => {
    if (!user) return false;
    
    // Support typed permissions from ROLE_PERMISSIONS
    const typedPermissions = ROLE_PERMISSIONS[user.role] || [];
    if (typedPermissions.includes(permission as UserPermission)) {
      return true;
    }
    
    // Support string-based permissions with wildcards
    if (typeof permission === 'string') {
      const [resource, action] = permission.split(':');
      if (!resource || !action) return false;
      
      // Extended role-based permissions mapping for string permissions
      const stringPermissions: Record<UserRole, string[]> = {
        [UserRole.ADMIN]: [
          'users:*', 'stamps:*', 'analytics:*', 'settings:*', 'admin:*'
        ],
        [UserRole.PREMIUM]: [
          'stamps:create', 'stamps:read', 'stamps:update', 'stamps:delete',
          'stamps:manage', 'analytics:read', 'profile:*'
        ],
        [UserRole.USER]: [
          'stamps:create', 'stamps:read', 'stamps:update', 'stamps:delete',
          'profile:read', 'profile:update'
        ]
      };
      
      const userStringPermissions = stringPermissions[user.role] || [];
      
      // Check for exact match or wildcard permissions
      return userStringPermissions.some(perm => {
        if (perm === permission) return true;
        if (perm.endsWith(':*') && perm.startsWith(resource + ':')) return true;
        if (perm === '*') return true;
        return false;
      });
    }
    
    return false;
  }, [user]);

  const isAuthenticated = user !== null && authService.isAuthenticated();

  // Add cleanup effect for token refresh timeout
  useEffect(() => {
    return () => {
      if (refreshTimeoutId) {
        clearTimeout(refreshTimeoutId);
      }
    };
  }, [refreshTimeoutId]);

  const value: AuthContextValue = {
    // Authentication state
    user,
    isAuthenticated,
    isLoading,
    error,
    
    // Authentication methods
    login,
    loginWithWallet,
    loginWithSocial,
    register,
    logout,
    refreshToken,
    clearError,
    updateProfile,
    changePassword,
    
    // Permission helpers
    hasPermission,
    hasRole,
    
    // Session management
    isSessionValid,
    getTimeToExpiry
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;