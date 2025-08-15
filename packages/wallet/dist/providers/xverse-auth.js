"use strict";
/**
 * Xverse Wallet Authentication Provider
 * Implements wallet-based authentication for Xverse Bitcoin wallet
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.XverseAuthProvider = void 0;
const auth_extension_1 = require("./auth-extension");
class XverseAuthProvider extends auth_extension_1.BaseAuthExtension {
    constructor() {
        super();
    }
    /**
     * Check if Xverse wallet is available
     */
    isAvailable() {
        return typeof window !== 'undefined' &&
            typeof window.XverseProviders?.BitcoinProvider !== 'undefined';
    }
    /**
     * Initialize connection to Xverse provider
     */
    async initProvider() {
        if (!this.isAvailable()) {
            throw new Error('Xverse wallet not found. Please install Xverse extension.');
        }
        if (!this.provider) {
            this.provider = window.XverseProviders?.BitcoinProvider;
        }
        // Ensure wallet is connected
        try {
            const accounts = await this.provider.request({
                method: 'getAccounts',
                params: []
            });
            if (!accounts || accounts.length === 0) {
                throw new Error('No accounts found. Please unlock your Xverse wallet.');
            }
        }
        catch (error) {
            throw new Error(`Failed to connect to Xverse wallet: ${error instanceof Error ? error.message : String(error)}`);
        }
        return this.provider;
    }
    /**
     * Get wallet address
     */
    async getAddress() {
        const provider = await this.initProvider();
        try {
            const accounts = await provider.request({
                method: 'getAccounts',
                params: []
            });
            if (!accounts || accounts.length === 0) {
                throw new Error('No accounts available');
            }
            return accounts[0];
        }
        catch (error) {
            throw new Error(`Failed to get Xverse address: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Get wallet public key
     */
    async getPublicKey() {
        const provider = await this.initProvider();
        try {
            const result = await provider.request({
                method: 'getAccountsInfo',
                params: []
            });
            if (!result || !result.length || !result[0].publicKey) {
                throw new Error('Unable to retrieve public key from Xverse');
            }
            return result[0].publicKey;
        }
        catch (error) {
            throw new Error(`Failed to get Xverse public key: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Sign authentication message using Xverse
     */
    async signAuthMessage(message) {
        const provider = await this.initProvider();
        const address = await this.getAddress();
        try {
            const result = await provider.request({
                method: 'signMessage',
                params: [{
                        message,
                        address
                    }]
            });
            if (!result || !result.signature) {
                throw new Error('No signature returned from Xverse');
            }
            return result.signature;
        }
        catch (error) {
            // Handle user rejection specifically
            if (error?.code === 4001 || (error instanceof Error && error.message?.includes('rejected'))) {
                throw new Error('User rejected the signing request');
            }
            throw new Error(`Failed to sign message with Xverse: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Verify signature using Xverse wallet
     */
    async verifySignature(message, signature, address) {
        try {
            // Use the built-in Bitcoin message verification from base class
            return await this.verifyBitcoinSignature(message, signature, address);
        }
        catch (error) {
            console.error('Xverse signature verification failed:', error);
            return false;
        }
    }
    /**
     * Get wallet identifier for authentication messages
     */
    async getWalletIdentifier() {
        try {
            const address = await this.getAddress();
            return `Xverse Wallet (${address})`;
        }
        catch {
            return 'Xverse Wallet';
        }
    }
    /**
     * Request wallet connection (for authentication flow)
     */
    async requestConnection() {
        const provider = await this.initProvider();
        try {
            // Get account info
            const accounts = await provider.request({
                method: 'getAccounts',
                params: []
            });
            if (!accounts || accounts.length === 0) {
                throw new Error('No accounts available');
            }
            const address = accounts[0];
            // Get public key
            let publicKey;
            try {
                publicKey = await this.getPublicKey();
            }
            catch {
                // Public key is optional for authentication
            }
            // Get network
            const networkResult = await provider.request({
                method: 'getNetwork',
                params: []
            });
            const network = networkResult === 'Mainnet' ? 'mainnet' : 'testnet';
            return {
                address,
                publicKey,
                network
            };
        }
        catch (error) {
            throw new Error(`Failed to connect to Xverse: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Complete authentication flow
     */
    async authenticateWallet() {
        // Create authentication challenge
        const challenge = this.createAuthChallenge();
        // Get wallet info
        const walletInfo = await this.requestConnection();
        // Sign the authentication message
        const signature = await this.signAuthMessage(challenge.message);
        return {
            address: walletInfo.address,
            signature,
            message: challenge.message,
            nonce: challenge.nonce,
            timestamp: challenge.timestamp,
            publicKey: walletInfo.publicKey
        };
    }
    /**
     * Switch network in Xverse
     */
    async switchNetwork(network) {
        const provider = await this.initProvider();
        const xverseNetwork = network === 'mainnet' ? 'Mainnet' : 'Testnet';
        try {
            await provider.request({
                method: 'switchNetwork',
                params: [xverseNetwork]
            });
        }
        catch (error) {
            throw new Error(`Failed to switch network in Xverse: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Check if Xverse is currently connected
     */
    async isConnected() {
        try {
            const provider = await this.initProvider();
            const accounts = await provider.request({
                method: 'getAccounts',
                params: []
            });
            return accounts && accounts.length > 0;
        }
        catch {
            return false;
        }
    }
    /**
     * Listen for Xverse events
     */
    setupEventListeners(onAccountChange, onNetworkChange, onDisconnect) {
        if (!this.isAvailable())
            return;
        const provider = window.XverseProviders?.BitcoinProvider;
        if (!provider)
            return;
        if (onAccountChange) {
            provider.on('accountsChanged', (accounts) => {
                if (accounts.length > 0) {
                    onAccountChange(accounts[0]);
                }
                else if (onDisconnect) {
                    onDisconnect();
                }
            });
        }
        if (onNetworkChange) {
            provider.on('networkChanged', (network) => {
                const normalizedNetwork = network === 'Mainnet' ? 'mainnet' : 'testnet';
                onNetworkChange(normalizedNetwork);
            });
        }
    }
    /**
     * Cleanup resources
     */
    destroy() {
        if (this.provider) {
            try {
                this.provider.removeAllListeners?.();
            }
            catch (error) {
                console.warn('Error cleaning up Xverse auth provider:', error);
            }
        }
        this.provider = undefined;
    }
}
exports.XverseAuthProvider = XverseAuthProvider;
//# sourceMappingURL=xverse-auth.js.map