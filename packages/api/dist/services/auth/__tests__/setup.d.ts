/**
 * Test setup file for authentication services
 * This file is run before each test suite
 */
declare global {
    namespace jest {
        interface Matchers<R> {
            toBeValidJWT(): R;
        }
    }
}
export {};
//# sourceMappingURL=setup.d.ts.map