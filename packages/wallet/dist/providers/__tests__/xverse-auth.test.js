"use strict";
/**
 * Xverse Wallet Authentication Provider Tests
 */
Object.defineProperty(exports, "__esModule", { value: true });
const xverse_auth_1 = require("../xverse-auth");
// Mock window.XverseProviders
const mockXverseProvider = {
    request: jest.fn(),
    on: jest.fn(),
    removeAllListeners: jest.fn(),
};
// Mock bitcoinjs-message
jest.mock('bitcoinjs-message', () => ({
    verify: jest.fn()
}));
const bitcoinMessage = require('bitcoinjs-message');
Object.defineProperty(window, 'XverseProviders', {
    writable: true,
    value: {
        BitcoinProvider: mockXverseProvider
    }
});
describe('XverseAuthProvider', () => {
    let provider;
    beforeEach(() => {
        provider = new xverse_auth_1.XverseAuthProvider();
        jest.clearAllMocks();
        bitcoinMessage.verify.mockReturnValue(true);
    });
    afterEach(() => {
        provider.destroy();
    });
    describe('isAvailable', () => {
        it('should return true when Xverse provider is available', () => {
            expect(provider.isAvailable()).toBe(true);
        });
        it('should return false when Xverse provider is not available', () => {
            // Temporarily remove the provider
            Object.defineProperty(window, 'XverseProviders', {
                value: undefined,
                writable: true,
                configurable: true
            });
            const testProvider = new xverse_auth_1.XverseAuthProvider();
            expect(testProvider.isAvailable()).toBe(false);
            // Restore for other tests
            Object.defineProperty(window, 'XverseProviders', {
                value: { BitcoinProvider: mockXverseProvider },
                writable: true,
                configurable: true
            });
        });
    });
    describe('getAddress', () => {
        it('should get address from connected wallet', async () => {
            const mockAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            mockXverseProvider.request.mockResolvedValue([mockAddress]);
            const address = await provider.getAddress();
            expect(address).toBe(mockAddress);
            expect(mockXverseProvider.request).toHaveBeenCalledWith({
                method: 'getAccounts',
                params: []
            });
        });
        it('should throw error when no accounts available', async () => {
            mockXverseProvider.request.mockResolvedValue([]);
            await expect(provider.getAddress()).rejects.toThrow('Failed to connect to Xverse wallet: No accounts found. Please unlock your Xverse wallet.');
        });
        it('should throw error when Xverse is not available', async () => {
            Object.defineProperty(window, 'XverseProviders', {
                value: undefined,
                writable: true,
                configurable: true
            });
            const testProvider = new xverse_auth_1.XverseAuthProvider();
            await expect(testProvider.getAddress()).rejects.toThrow('Xverse wallet not found');
            // Restore for other tests
            Object.defineProperty(window, 'XverseProviders', {
                value: { BitcoinProvider: mockXverseProvider },
                writable: true,
                configurable: true
            });
        });
    });
    describe('getPublicKey', () => {
        it('should get public key from connected wallet', async () => {
            const mockPublicKey = '0279BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798';
            const mockAccountInfo = [{ publicKey: mockPublicKey }];
            mockXverseProvider.request.mockImplementation((request) => {
                if (request.method === 'getAccounts') {
                    return Promise.resolve(['bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh']);
                }
                if (request.method === 'getAccountsInfo') {
                    return Promise.resolve(mockAccountInfo);
                }
            });
            const publicKey = await provider.getPublicKey();
            expect(publicKey).toBe(mockPublicKey);
        });
        it('should throw error when public key not available', async () => {
            mockXverseProvider.request.mockImplementation((request) => {
                if (request.method === 'getAccounts') {
                    return Promise.resolve(['bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh']);
                }
                if (request.method === 'getAccountsInfo') {
                    return Promise.resolve([{}]);
                }
            });
            await expect(provider.getPublicKey()).rejects.toThrow('Unable to retrieve public key');
        });
    });
    describe('signAuthMessage', () => {
        it('should sign authentication message', async () => {
            const message = 'Test authentication message';
            const mockSignature = 'mock-signature-123';
            const mockAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            mockXverseProvider.request.mockImplementation((request) => {
                if (request.method === 'getAccounts') {
                    return Promise.resolve([mockAddress]);
                }
                if (request.method === 'signMessage') {
                    return Promise.resolve({ signature: mockSignature });
                }
            });
            const signature = await provider.signAuthMessage(message);
            expect(signature).toBe(mockSignature);
            expect(mockXverseProvider.request).toHaveBeenCalledWith({
                method: 'signMessage',
                params: [{
                        message,
                        address: mockAddress
                    }]
            });
        });
        it('should throw error when signing is rejected', async () => {
            const message = 'Test message';
            const mockAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            mockXverseProvider.request.mockImplementation((request) => {
                if (request.method === 'getAccounts') {
                    return Promise.resolve([mockAddress]);
                }
                if (request.method === 'signMessage') {
                    const error = new Error('User rejected the request');
                    error.code = 4001;
                    throw error;
                }
            });
            await expect(provider.signAuthMessage(message))
                .rejects.toThrow('User rejected the signing request');
        });
        it('should throw error when no signature returned', async () => {
            const message = 'Test message';
            const mockAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            mockXverseProvider.request.mockImplementation((request) => {
                if (request.method === 'getAccounts') {
                    return Promise.resolve([mockAddress]);
                }
                if (request.method === 'signMessage') {
                    return Promise.resolve({});
                }
            });
            await expect(provider.signAuthMessage(message))
                .rejects.toThrow('No signature returned from Xverse');
        });
    });
    describe('verifySignature', () => {
        it('should verify valid signature', async () => {
            bitcoinMessage.verify.mockReturnValue(true);
            const message = 'Test message';
            const signature = 'valid-signature';
            const address = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            const isValid = await provider.verifySignature(message, signature, address);
            expect(isValid).toBe(true);
        });
        it('should reject invalid signature', async () => {
            bitcoinMessage.verify.mockReturnValue(false);
            const message = 'Test message';
            const signature = 'invalid-signature';
            const address = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            const isValid = await provider.verifySignature(message, signature, address);
            expect(isValid).toBe(false);
        });
        it('should handle verification errors gracefully', async () => {
            bitcoinMessage.verify.mockImplementation(() => {
                throw new Error('Verification failed');
            });
            const message = 'Test message';
            const signature = 'signature';
            const address = 'address';
            const isValid = await provider.verifySignature(message, signature, address);
            expect(isValid).toBe(false);
        });
    });
    describe('requestConnection', () => {
        it('should request wallet connection with complete info', async () => {
            const mockAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            const mockPublicKey = '0279BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798';
            const mockNetwork = 'Mainnet';
            mockXverseProvider.request.mockImplementation((request) => {
                switch (request.method) {
                    case 'getAccounts':
                        return Promise.resolve([mockAddress]);
                    case 'getAccountsInfo':
                        return Promise.resolve([{ publicKey: mockPublicKey }]);
                    case 'getNetwork':
                        return Promise.resolve(mockNetwork);
                    default:
                        return Promise.reject(new Error('Unknown method'));
                }
            });
            const connection = await provider.requestConnection();
            expect(connection).toEqual({
                address: mockAddress,
                publicKey: mockPublicKey,
                network: 'mainnet'
            });
        });
        it('should handle connection without public key', async () => {
            const mockAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            const mockNetwork = 'Testnet';
            mockXverseProvider.request.mockImplementation((request) => {
                switch (request.method) {
                    case 'getAccounts':
                        return Promise.resolve([mockAddress]);
                    case 'getAccountsInfo':
                        return Promise.reject(new Error('Public key not available'));
                    case 'getNetwork':
                        return Promise.resolve(mockNetwork);
                    default:
                        return Promise.reject(new Error('Unknown method'));
                }
            });
            const connection = await provider.requestConnection();
            expect(connection).toEqual({
                address: mockAddress,
                publicKey: undefined,
                network: 'testnet'
            });
        });
    });
    describe('authenticateWallet', () => {
        it('should complete full authentication flow', async () => {
            const mockAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            const mockPublicKey = '0279BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798';
            const mockSignature = 'mock-signature-123';
            mockXverseProvider.request.mockImplementation((request) => {
                switch (request.method) {
                    case 'getAccounts':
                        return Promise.resolve([mockAddress]);
                    case 'getAccountsInfo':
                        return Promise.resolve([{ publicKey: mockPublicKey }]);
                    case 'getNetwork':
                        return Promise.resolve('Mainnet');
                    case 'signMessage':
                        return Promise.resolve({ signature: mockSignature });
                    default:
                        return Promise.reject(new Error('Unknown method'));
                }
            });
            const authResult = await provider.authenticateWallet();
            expect(authResult).toMatchObject({
                address: mockAddress,
                signature: mockSignature,
                publicKey: mockPublicKey
            });
            expect(authResult.message).toContain('Universal Stamps Protocol');
            expect(authResult.nonce).toHaveLength(64);
            expect(authResult.timestamp).toBeGreaterThan(0);
        });
    });
    describe('switchNetwork', () => {
        it('should switch to mainnet', async () => {
            mockXverseProvider.request.mockImplementation((request) => {
                if (request.method === 'getAccounts') {
                    return Promise.resolve(['bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh']);
                }
                if (request.method === 'switchNetwork') {
                    return Promise.resolve();
                }
            });
            await expect(provider.switchNetwork('mainnet')).resolves.not.toThrow();
            expect(mockXverseProvider.request).toHaveBeenCalledWith({
                method: 'switchNetwork',
                params: ['Mainnet']
            });
        });
        it('should switch to testnet', async () => {
            mockXverseProvider.request.mockImplementation((request) => {
                if (request.method === 'getAccounts') {
                    return Promise.resolve(['bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh']);
                }
                if (request.method === 'switchNetwork') {
                    return Promise.resolve();
                }
            });
            await expect(provider.switchNetwork('testnet')).resolves.not.toThrow();
            expect(mockXverseProvider.request).toHaveBeenCalledWith({
                method: 'switchNetwork',
                params: ['Testnet']
            });
        });
    });
    describe('isConnected', () => {
        it('should return true when wallet is connected', async () => {
            mockXverseProvider.request.mockResolvedValue(['bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh']);
            const isConnected = await provider.isConnected();
            expect(isConnected).toBe(true);
        });
        it('should return false when wallet is not connected', async () => {
            mockXverseProvider.request.mockResolvedValue([]);
            const isConnected = await provider.isConnected();
            expect(isConnected).toBe(false);
        });
        it('should return false when connection fails', async () => {
            mockXverseProvider.request.mockRejectedValue(new Error('Connection failed'));
            const isConnected = await provider.isConnected();
            expect(isConnected).toBe(false);
        });
    });
    describe('setupEventListeners', () => {
        it('should setup event listeners for wallet events', () => {
            const onAccountChange = jest.fn();
            const onNetworkChange = jest.fn();
            const onDisconnect = jest.fn();
            provider.setupEventListeners(onAccountChange, onNetworkChange, onDisconnect);
            expect(mockXverseProvider.on).toHaveBeenCalledWith('accountsChanged', expect.any(Function));
            expect(mockXverseProvider.on).toHaveBeenCalledWith('networkChanged', expect.any(Function));
        });
        it('should handle account change events', () => {
            const onAccountChange = jest.fn();
            let accountChangeHandler;
            mockXverseProvider.on.mockImplementation((event, handler) => {
                if (event === 'accountsChanged') {
                    accountChangeHandler = handler;
                }
            });
            provider.setupEventListeners(onAccountChange);
            // Simulate account change
            const newAccounts = ['bc1qnew-address'];
            accountChangeHandler(newAccounts);
            expect(onAccountChange).toHaveBeenCalledWith(newAccounts[0]);
        });
        it('should handle disconnection events', () => {
            const onAccountChange = jest.fn(); // Need to provide this for disconnect to work
            const onDisconnect = jest.fn();
            let accountChangeHandler;
            mockXverseProvider.on.mockImplementation((event, handler) => {
                if (event === 'accountsChanged') {
                    accountChangeHandler = handler;
                }
            });
            // Pass onAccountChange as well since onDisconnect is called within the account change handler
            provider.setupEventListeners(onAccountChange, undefined, onDisconnect);
            // Simulate disconnection (empty accounts)
            if (accountChangeHandler) {
                accountChangeHandler([]);
            }
            expect(onDisconnect).toHaveBeenCalled();
        });
        it('should handle network change events', () => {
            const onNetworkChange = jest.fn();
            let networkChangeHandler;
            mockXverseProvider.on.mockImplementation((event, handler) => {
                if (event === 'networkChanged') {
                    networkChangeHandler = handler;
                }
            });
            provider.setupEventListeners(undefined, onNetworkChange);
            // Simulate network change
            networkChangeHandler('Testnet');
            expect(onNetworkChange).toHaveBeenCalledWith('testnet');
        });
    });
    describe('error handling', () => {
        it('should handle wallet not installed error', async () => {
            Object.defineProperty(window, 'XverseProviders', {
                value: undefined,
                writable: true,
                configurable: true
            });
            const testProvider = new xverse_auth_1.XverseAuthProvider();
            await expect(testProvider.getAddress()).rejects.toThrow('Xverse wallet not found');
            // Restore for other tests
            Object.defineProperty(window, 'XverseProviders', {
                value: { BitcoinProvider: mockXverseProvider },
                writable: true,
                configurable: true
            });
        });
        it('should handle user rejection errors', async () => {
            const mockAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            const rejectionError = new Error('User rejected the request');
            rejectionError.code = 4001;
            mockXverseProvider.request.mockImplementation((request) => {
                if (request.method === 'getAccounts') {
                    return Promise.resolve([mockAddress]);
                }
                if (request.method === 'signMessage') {
                    throw rejectionError;
                }
            });
            await expect(provider.signAuthMessage('test message'))
                .rejects.toThrow('User rejected the signing request');
        });
        it('should handle general wallet errors', async () => {
            const mockAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
            const generalError = new Error('Wallet locked');
            mockXverseProvider.request.mockImplementation((request) => {
                if (request.method === 'getAccounts') {
                    return Promise.resolve([mockAddress]);
                }
                if (request.method === 'signMessage') {
                    throw generalError;
                }
            });
            await expect(provider.signAuthMessage('test message'))
                .rejects.toThrow('Failed to sign message with Xverse: Wallet locked');
        });
    });
    describe('cleanup', () => {
        it('should cleanup resources on destroy', async () => {
            // First initialize the provider by calling a method that triggers initProvider
            mockXverseProvider.request.mockResolvedValue(['bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh']);
            await provider.getAddress(); // This initializes the provider
            // Now destroy should call removeAllListeners
            provider.destroy();
            expect(mockXverseProvider.removeAllListeners).toHaveBeenCalled();
        });
    });
});
//# sourceMappingURL=xverse-auth.test.js.map