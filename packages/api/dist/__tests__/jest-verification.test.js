"use strict";
/**
 * Jest Verification Test
 * Simple test to verify Jest configuration is working correctly
 */
describe('Jest Configuration', () => {
    test('should have access to expect', () => {
        expect(true).toBe(true);
    });
    test('should handle async operations', async () => {
        const promise = Promise.resolve('test');
        const result = await promise;
        expect(result).toBe('test');
    });
    test('should handle mock functions', () => {
        const mockFn = jest.fn();
        mockFn('test');
        expect(mockFn).toHaveBeenCalledWith('test');
    });
    test('should have access to process.env', () => {
        expect(process.env.NODE_ENV).toBe('test');
    });
});
//# sourceMappingURL=jest-verification.test.js.map