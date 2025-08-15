// Jest globals setup
import 'jest';

// Ensure Jest globals are available
declare global {
  namespace jest {
    interface Matchers<R> {
      toBeArray(): R;
      toBeValidBitcoinAddress(): R;
    }
  }
}

// Mock timers setup
jest.useFakeTimers();