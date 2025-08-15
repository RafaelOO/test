module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts', '**/?(*.)+(spec|test).ts'],
  collectCoverage: false, // Disabled by default, enabled via npm script
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  coveragePathIgnorePatterns: [
    '/node_modules/',
    '/dist/',
    '/coverage/'
  ],
  transform: {
    '^.+\\.ts$': 'ts-jest'
  },
  globals: {
    'ts-jest': {
      tsconfig: 'tsconfig.json'
    }
  },
  moduleFileExtensions: ['ts', 'js', 'json'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@usp/core/(.*)$': '<rootDir>/../core/src/$1',
    '^@usp/wallet/(.*)$': '<rootDir>/../wallet/src/$1',
    '^@usp/smart-mode/(.*)$': '<rootDir>/../smart-mode/src/$1'
  },
  testTimeout: 15000,
  setupFilesAfterEnv: ['<rootDir>/src/__tests__/setup.ts'],
  clearMocks: true,
  restoreMocks: true,
  forceExit: true,
  detectOpenHandles: true,
  // Memory optimization settings
  maxWorkers: 1,
  workerIdleMemoryLimit: '512MB',
  // Prevent memory leaks
  resetMocks: true,
  resetModules: false
};