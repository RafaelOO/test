/**
 * Unit tests for Cognito configuration module
 */

import {
  getCognitoConfig,
  validateCognitoConfig,
  getCognitoUrls,
  UserRole,
  UserPlan,
  DEFAULT_COGNITO_CONFIG,
  CognitoConfig,
} from '../config/cognito.config';

// Mock environment variables
const mockEnvVars = {
  AWS_COGNITO_REGION: 'us-east-1',
  AWS_COGNITO_USER_POOL_ID: 'us-east-1_TestPool123',
  AWS_COGNITO_CLIENT_ID: 'abcdefghijklmnopqrstuvwxyz',
  AWS_COGNITO_DOMAIN: 'usp-test',
  AWS_COGNITO_IDENTITY_POOL_ID: 'us-east-1:12345678-1234-1234-1234-123456789012',
};

describe('Cognito Configuration Module', () => {
  let originalEnv: NodeJS.ProcessEnv;

  beforeEach(() => {
    originalEnv = { ...process.env };
    // Clear environment variables
    Object.keys(process.env).forEach(key => {
      if (key.startsWith('AWS_COGNITO_')) {
        delete process.env[key];
      }
    });
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('getCognitoConfig', () => {
    it('should return valid configuration with all required environment variables', () => {
      // Set mock environment variables
      Object.assign(process.env, mockEnvVars);
      
      const config = getCognitoConfig();
      
      expect(config).toBeDefined();
      expect(config.region).toBe('us-east-1');
      expect(config.userPoolId).toBe('us-east-1_TestPool123');
      expect(config.clientId).toBe('abcdefghijklmnopqrstuvwxyz');
      expect(config.domain).toBe('usp-test');
      expect(config.identityPoolId).toBe('us-east-1:12345678-1234-1234-1234-123456789012');
    });

    it('should throw error when required environment variables are missing', () => {
      expect(() => getCognitoConfig()).toThrow('Missing required environment variable');
    });

    it('should throw error for specific missing variable', () => {
      const { AWS_COGNITO_CLIENT_ID, ...incompleteEnv } = mockEnvVars;
      Object.assign(process.env, incompleteEnv);
      
      expect(() => getCognitoConfig()).toThrow('AWS_COGNITO_CLIENT_ID');
    });

    it('should configure OAuth settings correctly', () => {
      Object.assign(process.env, mockEnvVars);
      
      const config = getCognitoConfig();
      
      expect(config.oauth.scopes).toEqual(['email', 'openid', 'profile']);
      expect(config.oauth.responseType).toBe('code');
      expect(config.oauth.callbackUrls).toBeDefined();
      expect(config.oauth.logoutUrls).toBeDefined();
    });

    it('should configure MFA settings correctly', () => {
      Object.assign(process.env, mockEnvVars);
      
      const config = getCognitoConfig();
      
      expect(config.mfa.mode).toBe('OPTIONAL');
      expect(config.mfa.methods).toEqual(['SOFTWARE_TOKEN_MFA']);
    });

    it('should configure password policy according to requirements', () => {
      Object.assign(process.env, mockEnvVars);
      
      const config = getCognitoConfig();
      
      expect(config.passwordPolicy.minLength).toBe(12);
      expect(config.passwordPolicy.requireUppercase).toBe(true);
      expect(config.passwordPolicy.requireLowercase).toBe(true);
      expect(config.passwordPolicy.requireNumbers).toBe(true);
      expect(config.passwordPolicy.requireSymbols).toBe(true);
    });

    it('should configure custom attributes correctly', () => {
      Object.assign(process.env, mockEnvVars);
      
      const config = getCognitoConfig();
      
      expect(config.customAttributes.role.name).toBe('custom:role');
      expect(config.customAttributes.role.mutable).toBe(false);
      expect(config.customAttributes.plan.name).toBe('custom:plan');
      expect(config.customAttributes.plan.mutable).toBe(true);
    });
  });

  describe('Environment-specific URLs', () => {
    beforeEach(() => {
      Object.assign(process.env, mockEnvVars);
    });

    it('should return development URLs for development environment', () => {
      process.env.NODE_ENV = 'development';
      
      const config = getCognitoConfig();
      
      expect(config.oauth.callbackUrls).toContain('http://localhost:3000/auth/callback');
      expect(config.oauth.callbackUrls).toContain('https://dev.universalstamps.io/auth/callback');
      expect(config.oauth.logoutUrls).toContain('http://localhost:3000/logout');
      expect(config.oauth.logoutUrls).toContain('https://dev.universalstamps.io/logout');
    });

    it('should return staging URLs for staging environment', () => {
      process.env.NODE_ENV = 'staging';
      
      const config = getCognitoConfig();
      
      expect(config.oauth.callbackUrls).toEqual(['https://staging.universalstamps.io/auth/callback']);
      expect(config.oauth.logoutUrls).toEqual(['https://staging.universalstamps.io/logout']);
    });

    it('should return production URLs for production environment', () => {
      process.env.NODE_ENV = 'production';
      
      const config = getCognitoConfig();
      
      expect(config.oauth.callbackUrls).toEqual(['https://app.universalstamps.io/auth/callback']);
      expect(config.oauth.logoutUrls).toEqual(['https://app.universalstamps.io/logout']);
    });

    it('should default to development URLs for unknown environment', () => {
      process.env.NODE_ENV = 'unknown';
      
      const config = getCognitoConfig();
      
      expect(config.oauth.callbackUrls).toContain('http://localhost:3000/auth/callback');
    });
  });

  describe('validateCognitoConfig', () => {
    let validConfig: CognitoConfig;

    beforeEach(() => {
      validConfig = {
        region: 'us-east-1',
        userPoolId: 'us-east-1_TestPool123',
        clientId: 'abcdefghijklmnopqrstuvwxyz',
        domain: 'usp-test',
        oauth: {
          callbackUrls: ['https://app.universalstamps.io/auth/callback'],
          logoutUrls: ['https://app.universalstamps.io/logout'],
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
    });

    it('should validate a correct configuration', () => {
      expect(validateCognitoConfig(validConfig)).toBe(true);
    });

    it('should reject configuration with missing region', () => {
      delete validConfig.region;
      expect(validateCognitoConfig(validConfig as any)).toBe(false);
    });

    it('should reject configuration with invalid region format', () => {
      validConfig.region = 'invalid-region';
      expect(validateCognitoConfig(validConfig)).toBe(false);
    });

    it('should reject configuration with missing userPoolId', () => {
      delete validConfig.userPoolId;
      expect(validateCognitoConfig(validConfig as any)).toBe(false);
    });

    it('should reject configuration with invalid userPoolId format', () => {
      validConfig.userPoolId = 'invalid-pool-id';
      expect(validateCognitoConfig(validConfig)).toBe(false);
    });

    it('should reject configuration with missing clientId', () => {
      delete validConfig.clientId;
      expect(validateCognitoConfig(validConfig as any)).toBe(false);
    });

    it('should reject configuration with invalid clientId format', () => {
      validConfig.clientId = 'invalid-client-id';
      expect(validateCognitoConfig(validConfig)).toBe(false);
    });

    it('should reject configuration with missing domain', () => {
      delete validConfig.domain;
      expect(validateCognitoConfig(validConfig as any)).toBe(false);
    });

    it('should reject configuration with invalid domain format', () => {
      validConfig.domain = 'invalid_domain!';
      expect(validateCognitoConfig(validConfig)).toBe(false);
    });

    it('should reject configuration with no callback URLs', () => {
      validConfig.oauth.callbackUrls = [];
      expect(validateCognitoConfig(validConfig)).toBe(false);
    });

    it('should reject configuration with no logout URLs', () => {
      validConfig.oauth.logoutUrls = [];
      expect(validateCognitoConfig(validConfig)).toBe(false);
    });

    it('should reject configuration with invalid callback URL', () => {
      validConfig.oauth.callbackUrls = ['invalid-url'];
      expect(validateCognitoConfig(validConfig)).toBe(false);
    });

    it('should reject configuration with invalid logout URL', () => {
      validConfig.oauth.logoutUrls = ['invalid-url'];
      expect(validateCognitoConfig(validConfig)).toBe(false);
    });

    it('should reject configuration with password length less than 12', () => {
      validConfig.passwordPolicy.minLength = 8;
      expect(validateCognitoConfig(validConfig)).toBe(false);
    });

    it('should accept valid HTTPS URLs', () => {
      validConfig.oauth.callbackUrls = ['https://app.universalstamps.io/auth/callback'];
      validConfig.oauth.logoutUrls = ['https://app.universalstamps.io/logout'];
      expect(validateCognitoConfig(validConfig)).toBe(true);
    });

    it('should accept valid HTTP URLs for localhost', () => {
      validConfig.oauth.callbackUrls = ['http://localhost:3000/auth/callback'];
      validConfig.oauth.logoutUrls = ['http://localhost:3000/logout'];
      expect(validateCognitoConfig(validConfig)).toBe(true);
    });
  });

  describe('getCognitoUrls', () => {
    let config: CognitoConfig;

    beforeEach(() => {
      config = {
        region: 'us-east-1',
        userPoolId: 'us-east-1_TestPool123',
        clientId: 'abcdefghijklmnopqrstuvwxyz',
        domain: 'usp-test',
        oauth: {
          callbackUrls: ['https://app.universalstamps.io/auth/callback'],
          logoutUrls: ['https://app.universalstamps.io/logout'],
          scopes: ['email', 'openid', 'profile'],
          responseType: 'code',
        },
      } as CognitoConfig;
    });

    it('should generate correct login URL', () => {
      const urls = getCognitoUrls(config);
      
      expect(urls.login).toContain('https://usp-test.auth.us-east-1.amazoncognito.com/login');
      expect(urls.login).toContain('client_id=abcdefghijklmnopqrstuvwxyz');
      expect(urls.login).toContain('response_type=code');
      expect(urls.login).toContain('scope=email+openid+profile');
    });

    it('should generate correct logout URL', () => {
      const urls = getCognitoUrls(config);
      
      expect(urls.logout).toContain('https://usp-test.auth.us-east-1.amazoncognito.com/logout');
      expect(urls.logout).toContain('client_id=abcdefghijklmnopqrstuvwxyz');
      expect(urls.logout).toContain(encodeURIComponent('https://app.universalstamps.io/logout'));
    });

    it('should generate correct token URL', () => {
      const urls = getCognitoUrls(config);
      
      expect(urls.token).toBe('https://usp-test.auth.us-east-1.amazoncognito.com/oauth2/token');
    });

    it('should generate correct user info URL', () => {
      const urls = getCognitoUrls(config);
      
      expect(urls.userInfo).toBe('https://usp-test.auth.us-east-1.amazoncognito.com/oauth2/userInfo');
    });

    it('should generate correct JWKS URL', () => {
      const urls = getCognitoUrls(config);
      
      expect(urls.jwks).toBe('https://cognito-idp.us-east-1.amazonaws.com/us-east-1_TestPool123/.well-known/jwks.json');
    });

    it('should generate correct OpenID configuration URL', () => {
      const urls = getCognitoUrls(config);
      
      expect(urls.openidConfiguration).toBe('https://cognito-idp.us-east-1.amazonaws.com/us-east-1_TestPool123/.well-known/openid_configuration');
    });
  });

  describe('User Roles and Plans Enums', () => {
    it('should define correct user roles', () => {
      expect(UserRole.ADMIN).toBe('admin');
      expect(UserRole.ARTIST).toBe('artist');
      expect(UserRole.COLLECTOR).toBe('collector');
      expect(UserRole.VIEWER).toBe('viewer');
    });

    it('should define correct user plans', () => {
      expect(UserPlan.FREE).toBe('free');
      expect(UserPlan.BASIC).toBe('basic');
      expect(UserPlan.PREMIUM).toBe('premium');
      expect(UserPlan.ENTERPRISE).toBe('enterprise');
    });
  });

  describe('Default Configuration', () => {
    it('should provide valid default configuration', () => {
      expect(DEFAULT_COGNITO_CONFIG.region).toBe('us-east-1');
      expect(DEFAULT_COGNITO_CONFIG.oauth?.scopes).toEqual(['email', 'openid', 'profile']);
      expect(DEFAULT_COGNITO_CONFIG.oauth?.responseType).toBe('code');
      expect(DEFAULT_COGNITO_CONFIG.mfa?.mode).toBe('OPTIONAL');
      expect(DEFAULT_COGNITO_CONFIG.mfa?.methods).toEqual(['SOFTWARE_TOKEN_MFA']);
      expect(DEFAULT_COGNITO_CONFIG.passwordPolicy?.minLength).toBe(12);
    });

    it('should include localhost URLs in default config', () => {
      expect(DEFAULT_COGNITO_CONFIG.oauth?.callbackUrls).toContain('http://localhost:3000/auth/callback');
      expect(DEFAULT_COGNITO_CONFIG.oauth?.logoutUrls).toContain('http://localhost:3000/logout');
    });
  });

  describe('Integration Tests', () => {
    it('should work with real environment variables', () => {
      // Set complete environment
      Object.assign(process.env, mockEnvVars);
      process.env.NODE_ENV = 'development';
      
      const config = getCognitoConfig();
      const isValid = validateCognitoConfig(config);
      const urls = getCognitoUrls(config);
      
      expect(isValid).toBe(true);
      expect(urls.login).toBeDefined();
      expect(urls.logout).toBeDefined();
    });

    it('should handle partial configuration gracefully', () => {
      // Set only required variables
      process.env.AWS_COGNITO_REGION = 'us-west-2';
      process.env.AWS_COGNITO_USER_POOL_ID = 'us-west-2_AnotherPool';
      process.env.AWS_COGNITO_CLIENT_ID = '1234567890abcdef1234567890';
      process.env.AWS_COGNITO_DOMAIN = 'usp-integration';
      
      const config = getCognitoConfig();
      expect(config.region).toBe('us-west-2');
      expect(config.identityPoolId).toBeUndefined();
    });
  });

  describe('Error Handling', () => {
    it('should handle validation errors gracefully', () => {
      const invalidConfig = {} as CognitoConfig;
      
      // Should not throw, but return false
      expect(() => validateCognitoConfig(invalidConfig)).not.toThrow();
      expect(validateCognitoConfig(invalidConfig)).toBe(false);
    });

    it('should log validation errors', () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      const invalidConfig = {} as CognitoConfig;
      
      validateCognitoConfig(invalidConfig);
      
      expect(consoleSpy).toHaveBeenCalledWith('Cognito configuration validation failed:', expect.any(Error));
      
      consoleSpy.mockRestore();
    });
  });

  describe('Type Safety', () => {
    it('should ensure config interface completeness', () => {
      Object.assign(process.env, mockEnvVars);
      
      const config = getCognitoConfig();
      
      // Type checking at compile time - these should all be defined
      expect(typeof config.region).toBe('string');
      expect(typeof config.userPoolId).toBe('string');
      expect(typeof config.clientId).toBe('string');
      expect(typeof config.domain).toBe('string');
      expect(typeof config.oauth).toBe('object');
      expect(typeof config.mfa).toBe('object');
      expect(typeof config.passwordPolicy).toBe('object');
      expect(typeof config.customAttributes).toBe('object');
    });
  });
});