/**
 * Test setup file for authentication services
 * This file is run before each test suite
 */
declare const mockRedisClient: {
    get: any;
    setex: any;
    del: any;
    sadd: any;
    srem: any;
    smembers: any;
    expire: any;
    pipeline: any;
    query: any;
};
declare global {
    namespace jest {
        interface Matchers<R> {
            toBeValidJWT(): R;
        }
    }
}
//# sourceMappingURL=setup.d.ts.map