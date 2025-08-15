"use strict";
/**
 * UniSat Wallet Authentication Provider
 * Implements wallet-based authentication for UniSat Bitcoin wallet
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.UniSatAuthProvider = void 0;
const auth_extension_1 = require("./auth-extension");
class UniSatAuthProvider extends auth_extension_1.BaseAuthExtension {
    constructor() {
        super();
    }
    /**
     * Check if UniSat wallet is available
     */
    isAvailable() {
        return typeof window !== 'undefined' &&
            typeof window.unisat !== 'undefined';
    }
    /**
     * Initialize connection to UniSat provider
     */
    async initProvider() {
        if (!this.isAvailable()) {
            throw new Error('UniSat wallet not found. Please install UniSat extension.');
        }
        if (!this.provider) {
            this.provider = window.unisat;
        }
        // Ensure wallet is connected
        try {
            const accounts = await this.provider.getAccounts();
            if (!accounts || accounts.length === 0) {
                // Try to request accounts if none are connected
                await this.provider.requestAccounts();
            }
        }
        catch (error) {
            throw new Error(`Failed to connect to UniSat wallet: ${error instanceof Error ? error.message : String(error)}`);
        }
        return this.provider;
    }
    /**
     * Get wallet address
     */
    async getAddress() {
        const provider = await this.initProvider();
        try {
            const accounts = await provider.getAccounts();
            if (!accounts || accounts.length === 0) {
                throw new Error('No accounts available. Please connect your UniSat wallet.');
            }
            return accounts[0];
        }
        catch (error) {
            throw new Error(`Failed to get UniSat address: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Get wallet public key
     */
    async getPublicKey() {
        const provider = await this.initProvider();
        try {
            const publicKey = await provider.getPublicKey();
            if (!publicKey) {
                throw new Error('Unable to retrieve public key from UniSat');
            }
            return publicKey;
        }
        catch (error) {
            throw new Error(`Failed to get UniSat public key: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Sign authentication message using UniSat
     */
    async signAuthMessage(message) {
        const provider = await this.initProvider();
        try {
            // UniSat supports different message signing types
            // 'ecdsa' is the default and compatible with Bitcoin message signing
            const signature = await provider.signMessage(message, 'ecdsa');
            if (!signature) {
                throw new Error('No signature returned from UniSat');
            }
            return signature;
        }
        catch (error) {
            // Handle user rejection specifically
            if (error?.code === 4001 || (error instanceof Error &&
                (error.message?.includes('rejected') || error.message?.includes('denied') || error.message?.includes('cancelled')))) {
                throw new Error('User rejected the signing request');
            }
            throw new Error(`Failed to sign message with UniSat: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Verify signature using UniSat wallet
     */
    async verifySignature(message, signature, address) {
        try {
            // Use the built-in Bitcoin message verification from base class
            return await this.verifyBitcoinSignature(message, signature, address);
        }
        catch (error) {
            console.error('UniSat signature verification failed:', error);
            return false;
        }
    }
    /**
     * Get wallet identifier for authentication messages
     */
    async getWalletIdentifier() {
        try {
            const address = await this.getAddress();
            return `UniSat Wallet (${address})`;
        }
        catch {
            return 'UniSat Wallet';
        }
    }
    /**
     * Request wallet connection (for authentication flow)
     */
    async requestConnection() {
        const provider = await this.initProvider();
        try {
            // Ensure accounts are connected
            const accounts = await provider.requestAccounts();
            if (!accounts || accounts.length === 0) {
                throw new Error('No accounts available. Please connect your UniSat wallet.');
            }
            const address = accounts[0];
            // Get public key
            let publicKey;
            try {
                publicKey = await provider.getPublicKey();
            }
            catch {
                // Public key is optional for authentication
            }
            // Get network
            const networkResult = await provider.getNetwork();
            const network = networkResult === 'testnet' ? 'testnet' : 'mainnet';
            return {
                address,
                publicKey,
                network
            };
        }
        catch (error) {
            throw new Error(`Failed to connect to UniSat: ${error instanceof Error ? error.message : String(error)}`);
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
     * Switch network in UniSat
     */
    async switchNetwork(network) {
        const provider = await this.initProvider();
        try {
            await provider.switchNetwork(network);
        }
        catch (error) {
            throw new Error(`Failed to switch network in UniSat: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Get wallet balance
     */
    async getBalance() {
        const provider = await this.initProvider();
        try {
            return await provider.getBalance();
        }
        catch (error) {
            throw new Error(`Failed to get balance from UniSat: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Check if UniSat is currently connected
     */
    async isConnected() {
        try {
            const provider = await this.initProvider();
            const accounts = await provider.getAccounts();
            return accounts && accounts.length > 0;
        }
        catch {
            return false;
        }
    }
    /**
     * Listen for UniSat events
     */
    setupEventListeners(onAccountChange, onNetworkChange, onDisconnect) {
        if (!this.isAvailable())
            return;
        const provider = window.unisat;
        if (!provider)
            return;
        if (onAccountChange) {
            provider.on('accountsChanged', (accounts) => {
                if (accounts && accounts.length > 0) {
                    onAccountChange(accounts[0]);
                }
                else if (onDisconnect) {
                    onDisconnect();
                }
            });
        }
        if (onNetworkChange) {
            provider.on('networkChanged', (network) => {
                const normalizedNetwork = network === 'testnet' ? 'testnet' : 'mainnet';
                onNetworkChange(normalizedNetwork);
            });
        }
    }
    /**
     * Request access to UniSat wallet
     */
    async requestAccess() {
        const provider = await this.initProvider();
        try {
            return await provider.requestAccounts();
        }
        catch (error) {
            throw new Error(`Failed to request access to UniSat wallet: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Sign PSBT with UniSat (for transaction authentication)
     */
    async signPsbt(psbtHex, options) {
        const provider = await this.initProvider();
        try {
            return await provider.signPsbt(psbtHex, options);
        }
        catch (error) {
            throw new Error(`Failed to sign PSBT with UniSat: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Get current network from UniSat
     */
    async getCurrentNetwork() {
        const provider = await this.initProvider();
        try {
            const network = await provider.getNetwork();
            return network === 'testnet' ? 'testnet' : 'mainnet';
        }
        catch (error) {
            console.error('Failed to get current network:', error);
            return 'mainnet'; // Default fallback
        }
    }
    /**
     * Cleanup resources
     */
    destroy() {
        if (this.provider) {
            try {
                // Remove all listeners
                this.provider.removeAllListeners?.();
            }
            catch (error) {
                console.warn('Error cleaning up UniSat auth provider:', error);
            }
        }
        this.provider = undefined;
    }
}
exports.UniSatAuthProvider = UniSatAuthProvider;
//# sourceMappingURL=unisat-auth.js.map