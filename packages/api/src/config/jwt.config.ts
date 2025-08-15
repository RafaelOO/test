/**
 * JWT Configuration for Universal Stamps Protocol
 * 
 * This module defines the JWT token configuration for different types of tokens
 * used in the authentication system.
 */

export const jwtConfig = {
  accessToken: {
    secret: process.env.JWT_ACCESS_SECRET || 'change-this-secret-in-production',
    expiresIn: '15m',
  },
  refreshToken: {
    secret: process.env.JWT_REFRESH_SECRET || 'change-this-refresh-secret-in-production',
    expiresIn: '7d',
  },
  emailVerification: {
    secret: process.env.JWT_EMAIL_SECRET || 'change-this-email-secret-in-production',
    expiresIn: '24h',
  },
  passwordReset: {
    secret: process.env.JWT_RESET_SECRET || 'change-this-reset-secret-in-production',
    expiresIn: '1h',
  },
};

/**
 * Validates that all required JWT secrets are configured for production
 * @returns Array of missing environment variables
 */
export const validateJwtConfig = (): string[] => {
  const missing: string[] = [];
  
  if (!process.env.JWT_ACCESS_SECRET || process.env.JWT_ACCESS_SECRET === 'change-this-secret-in-production') {
    missing.push('JWT_ACCESS_SECRET');
  }
  
  if (!process.env.JWT_REFRESH_SECRET || process.env.JWT_REFRESH_SECRET === 'change-this-refresh-secret-in-production') {
    missing.push('JWT_REFRESH_SECRET');
  }
  
  if (!process.env.JWT_EMAIL_SECRET || process.env.JWT_EMAIL_SECRET === 'change-this-email-secret-in-production') {
    missing.push('JWT_EMAIL_SECRET');
  }
  
  if (!process.env.JWT_RESET_SECRET || process.env.JWT_RESET_SECRET === 'change-this-reset-secret-in-production') {
    missing.push('JWT_RESET_SECRET');
  }
  
  return missing;
};