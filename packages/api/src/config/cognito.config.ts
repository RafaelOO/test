/**
 * AWS Cognito Configuration for Universal Stamps Protocol
 * 
 * This module provides configuration and utilities for AWS Cognito integration
 * according to requirements 4.1.1 and 4.1.2.
 */

export interface CognitoConfig {
  /** AWS Region for Cognito resources */
  region: string;
  
  /** Cognito User Pool ID */
  userPoolId: string;
  
  /** Cognito User Pool Client ID */
  clientId: string;
  
  /** Cognito Identity Pool ID */
  identityPoolId?: string;
  
  /** Cognito Hosted UI domain */
  domain: string;
  
  /** OAuth configuration */
  oauth: {
    /** Callback URLs for successful authentication */
    callbackUrls: string[];
    
    /** Logout URLs for sign out */
    logoutUrls: string[];
    
    /** OAuth scopes */
    scopes: string[];
    
    /** Response type */
    responseType: 'code' | 'token';
  };
  
  /** MFA configuration */
  mfa: {
    /** Whether MFA is required, optional, or disabled */
    mode: 'REQUIRED' | 'OPTIONAL' | 'DISABLED';
    
    /** MFA methods available */
    methods: ('SOFTWARE_TOKEN_MFA' | 'SMS_MFA')[];
  };
  
  /** Password policy settings */
  passwordPolicy: {
    minLength: number;
    requireUppercase: boolean;
    requireLowercase: boolean;
    requireNumbers: boolean;
    requireSymbols: boolean;
  };
  
  /** Custom attributes configuration */
  customAttributes: {
    role: {
      name: 'custom:role';
      mutable: false;
      description: 'User role in the USP system';
    };
    plan: {
      name: 'custom:plan';
      mutable: true;
      description: 'User subscription plan';
    };
  };
}

/**
 * Get Cognito configuration based on environment
 */
export function getCognitoConfig(): CognitoConfig {
  const environment = process.env.NODE_ENV || 'development';
  
  // Validate required environment variables
  const requiredVars = [
    'AWS_COGNITO_REGION',
    'AWS_COGNITO_USER_POOL_ID',
    'AWS_COGNITO_CLIENT_ID',
    'AWS_COGNITO_DOMAIN',
  ];
  
  for (const varName of requiredVars) {
    if (!process.env[varName]) {
      throw new Error(`Missing required environment variable: ${varName}`);
    }
  }
  
  const config: CognitoConfig = {
    region: process.env.AWS_COGNITO_REGION!,
    userPoolId: process.env.AWS_COGNITO_USER_POOL_ID!,
    clientId: process.env.AWS_COGNITO_CLIENT_ID!,
    identityPoolId: process.env.AWS_COGNITO_IDENTITY_POOL_ID,
    domain: process.env.AWS_COGNITO_DOMAIN!,
    
    oauth: {
      callbackUrls: getCallbackUrls(environment),
      logoutUrls: getLogoutUrls(environment),
      scopes: ['email', 'openid', 'profile'],
      responseType: 'code',
    },
    
    mfa: {
      mode: 'OPTIONAL',
      methods: ['SOFTWARE_TOKEN_MFA'],
    },
    
    passwordPolicy: {
      minLength: 12,
      requireUppercase: true,
      requireLowercase: true,
      requireNumbers: true,
      requireSymbols: true,
    },
    
    customAttributes: {
      role: {
        name: 'custom:role',
        mutable: false,
        description: 'User role in the USP system',
      },
      plan: {
        name: 'custom:plan',
        mutable: true,
        description: 'User subscription plan',
      },
    },
  };
  
  return config;
}

/**
 * Get callback URLs based on environment
 */
function getCallbackUrls(environment: string): string[] {
  switch (environment) {
    case 'production':
      return ['https://app.universalstamps.io/auth/callback'];
    case 'staging':
      return ['https://staging.universalstamps.io/auth/callback'];
    case 'development':
    default:
      return [
        'http://localhost:3000/auth/callback',
        'https://dev.universalstamps.io/auth/callback',
      ];
  }
}

/**
 * Get logout URLs based on environment
 */
function getLogoutUrls(environment: string): string[] {
  switch (environment) {
    case 'production':
      return ['https://app.universalstamps.io/logout'];
    case 'staging':
      return ['https://staging.universalstamps.io/logout'];
    case 'development':
    default:
      return [
        'http://localhost:3000/logout',
        'https://dev.universalstamps.io/logout',
      ];
  }
}

/**
 * Validate Cognito configuration
 */
export function validateCognitoConfig(config: CognitoConfig): boolean {
  try {
    // Validate required fields
    if (!config.region || !config.userPoolId || !config.clientId || !config.domain) {
      throw new Error('Missing required Cognito configuration fields');
    }
    
    // Validate region format
    if (!/^[a-z]{2}-[a-z]+-\d{1}$/.test(config.region)) {
      throw new Error('Invalid AWS region format');
    }
    
    // Validate User Pool ID format
    if (!/^[a-z]{2}-[a-z]+-\d{1}_[A-Za-z0-9]+$/.test(config.userPoolId)) {
      throw new Error('Invalid User Pool ID format');
    }
    
    // Validate Client ID format
    if (!/^[a-z0-9]{26}$/.test(config.clientId)) {
      throw new Error('Invalid Client ID format');
    }
    
    // Validate domain format
    if (!/^[a-z0-9-]+$/.test(config.domain)) {
      throw new Error('Invalid domain format');
    }
    
    // Validate OAuth configuration
    if (!config.oauth.callbackUrls.length) {
      throw new Error('At least one callback URL is required');
    }
    
    if (!config.oauth.logoutUrls.length) {
      throw new Error('At least one logout URL is required');
    }
    
    // Validate URLs
    for (const url of [...config.oauth.callbackUrls, ...config.oauth.logoutUrls]) {
      try {
        new URL(url);
      } catch {
        throw new Error(`Invalid URL: ${url}`);
      }
    }
    
    // Validate password policy
    if (config.passwordPolicy.minLength < 12) {
      throw new Error('Password minimum length must be at least 12 characters');
    }
    
    return true;
  } catch (error) {
    console.error('Cognito configuration validation failed:', error);
    return false;
  }
}

/**
 * Generate Cognito URLs for different operations
 */
export function getCognitoUrls(config: CognitoConfig) {
  const baseUrl = `https://${config.domain}.auth.${config.region}.amazoncognito.com`;
  
  return {
    /** Login URL */
    login: `${baseUrl}/login?client_id=${config.clientId}&response_type=${config.oauth.responseType}&scope=${config.oauth.scopes.join('+')}&redirect_uri=${encodeURIComponent(config.oauth.callbackUrls[0])}`,
    
    /** Logout URL */
    logout: `${baseUrl}/logout?client_id=${config.clientId}&logout_uri=${encodeURIComponent(config.oauth.logoutUrls[0])}`,
    
    /** Token endpoint */
    token: `${baseUrl}/oauth2/token`,
    
    /** User info endpoint */
    userInfo: `${baseUrl}/oauth2/userInfo`,
    
    /** JWKS endpoint */
    jwks: `https://cognito-idp.${config.region}.amazonaws.com/${config.userPoolId}/.well-known/jwks.json`,
    
    /** OpenID configuration */
    openidConfiguration: `https://cognito-idp.${config.region}.amazonaws.com/${config.userPoolId}/.well-known/openid_configuration`,
  };
}

/**
 * User roles supported by USP
 */
export enum UserRole {
  ADMIN = 'admin',
  ARTIST = 'artist',
  COLLECTOR = 'collector',
  VIEWER = 'viewer',
}

/**
 * User plans supported by USP
 */
export enum UserPlan {
  FREE = 'free',
  BASIC = 'basic',
  PREMIUM = 'premium',
  ENTERPRISE = 'enterprise',
}

/**
 * Default configuration for development
 */
export const DEFAULT_COGNITO_CONFIG: Partial<CognitoConfig> = {
  region: 'us-east-1',
  oauth: {
    scopes: ['email', 'openid', 'profile'],
    responseType: 'code',
    callbackUrls: ['http://localhost:3000/auth/callback'],
    logoutUrls: ['http://localhost:3000/logout'],
  },
  mfa: {
    mode: 'OPTIONAL',
    methods: ['SOFTWARE_TOKEN_MFA'],
  },
  passwordPolicy: {
    minLength: 12,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSymbols: true,
  },
};

export default getCognitoConfig;