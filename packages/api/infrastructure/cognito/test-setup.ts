/**
 * Test setup for Cognito infrastructure tests
 */

import 'aws-cdk-lib/assertions';

// Mock CDK environment
process.env.CDK_DEFAULT_ACCOUNT = '123456789012';
process.env.CDK_DEFAULT_REGION = 'us-east-1';

// Global test timeout
jest.setTimeout(30000);

// Console warning suppression for CDK
const originalWarn = console.warn;
console.warn = (message: string) => {
  // Suppress CDK feature flag warnings in tests
  if (message.includes('@aws-cdk') && message.includes('feature flag')) {
    return;
  }
  originalWarn(message);
};

// Mock functions for reuse
export const mockCognitoConfig = {
  environment: 'test' as const,
  domainPrefix: 'usp-test',
  callbackUrls: ['http://localhost:3000/auth/callback'],
  logoutUrls: ['http://localhost:3000/logout'],
};

export const mockEnvVars = {
  AWS_COGNITO_REGION: 'us-east-1',
  AWS_COGNITO_USER_POOL_ID: 'us-east-1_TestPool123',
  AWS_COGNITO_CLIENT_ID: 'abcdefghijklmnopqrstuvwxyz',
  AWS_COGNITO_DOMAIN: 'usp-test',
  AWS_COGNITO_IDENTITY_POOL_ID: 'us-east-1:12345678-1234-1234-1234-123456789012',
};