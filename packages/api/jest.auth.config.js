/**
 * Jest configuration specifically for authentication services
 * This configuration excludes database entities and focuses on auth service testing
 */

module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/src/services/auth/__tests__/setup.ts'],
  
  // Only test authentication services
  testMatch: [
    '<rootDir>/src/services/auth/**/*.test.ts',
    '<rootDir>/src/config/**/*.test.ts'
  ],
  
  // Coverage settings
  collectCoverageFrom: [
    'src/services/auth/*.ts',
    'src/config/jwt.config.ts',
    '!src/services/auth/**/*.test.ts',
    '!src/services/auth/__tests__/**/*'
  ],
  
  coverageDirectory: 'coverage-auth',
  coverageReporters: ['text', 'lcov', 'html'],
  
  // Transform settings
  transform: {
    '^.+\\.ts$': 'ts-jest'
  },
  
  // Module resolution
  moduleFileExtensions: ['ts', 'js', 'json'],
  
  // Mock settings
  clearMocks: true,
  restoreMocks: true,
  
  // Timeout for async tests
  testTimeout: 10000,
  
  // Ignore patterns
  testPathIgnorePatterns: [
    '/node_modules/',
    '/dist/',
    'src/database/',
    'src/repositories/'
  ],
  
  // TypeScript config
  globals: {
    'ts-jest': {
      tsconfig: {
        experimentalDecorators: true,
        emitDecoratorMetadata: true,
        target: 'es2020',
        module: 'commonjs',
        strict: true,
        esModuleInterop: true,
        skipLibCheck: true
      }
    }
  },
  
  // Verbose output
  verbose: true
};