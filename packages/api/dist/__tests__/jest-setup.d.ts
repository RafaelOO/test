import 'jest';
declare global {
    namespace jest {
        interface Matchers<R> {
            toBeArray(): R;
            toBeValidBitcoinAddress(): R;
        }
    }
}
//# sourceMappingURL=jest-setup.d.ts.map