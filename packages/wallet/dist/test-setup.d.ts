/**
 * Jest test setup for wallet integration tests
 */
declare const localStorageMock: {
    getItem: jest.Mock<any, any>;
    setItem: jest.Mock<any, any>;
    removeItem: jest.Mock<any, any>;
    clear: jest.Mock<any, any>;
};
//# sourceMappingURL=test-setup.d.ts.map