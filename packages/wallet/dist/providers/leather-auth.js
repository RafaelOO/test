"use strict";
/**
 * Leather Wallet Authentication Provider
 * Implements wallet-based authentication for Leather (formerly Hiro) Bitcoin wallet
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeatherAuthProvider = void 0;
const auth_extension_1 = require("./auth-extension");
class LeatherAuthProvider extends auth_extension_1.BaseAuthExtension {
    constructor() {
        super();
    }
    /**
     * Check if Leather wallet is available
     */
    isAvailable() {
        return typeof window !== 'undefined' &&
            (typeof window.LeatherProvider !== 'undefined' ||
                typeof window.HiroWalletProvider !== 'undefined');
    }
    /**
     * Initialize connection to Leather provider
     */
    async initProvider() {
        if (!this.isAvailable()) {
            throw new Error('Leather wallet not found. Please install Leather extension.');
        }
        if (!this.provider) {
            // Try both LeatherProvider and legacy HiroWalletProvider names
            this.provider = window.LeatherProvider || window.HiroWalletProvider;
        }
        return this.provider;
    }
    /**
     * Get wallet address
     */
    async getAddress() {
        const provider = await this.initProvider();
        try {
            const result = await provider.request('getAddresses', {});
            if (!result || !result.addresses || result.addresses.length === 0) {
                throw new Error('No addresses available. Please connect your Leather wallet.');
            }
            // Return the Bitcoin address (not STX address)
            const btcAddress = result.addresses.find((addr) => addr.type === 'p2wpkh' || addr.type === 'p2pkh' || addr.symbol === 'BTC');
            if (btcAddress) {
                return btcAddress.address;
            }
            // Fallback to first address
            return result.addresses[0].address;
        }
        catch (error) {
            throw new Error(`Failed to get Leather address: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Get wallet public key
     */
    async getPublicKey() {
        const provider = await this.initProvider();
        try {
            const result = await provider.request('getAddresses', {});
            if (!result || !result.addresses || result.addresses.length === 0) {
                throw new Error('No addresses available');
            }
            // Look for Bitcoin address with public key
            const btcAddress = result.addresses.find((addr) => (addr.type === 'p2wpkh' || addr.type === 'p2pkh' || addr.symbol === 'BTC') &&
                addr.publicKey);
            if (btcAddress && btcAddress.publicKey) {
                return btcAddress.publicKey;
            }
            // Try to get account info for public key
            const accountResult = await provider.request('getAccountInfo', {});
            if (accountResult && accountResult.publicKey) {
                return accountResult.publicKey;
            }
            throw new Error('Unable to retrieve public key from Leather wallet');
        }
        catch (error) {
            throw new Error(`Failed to get Leather public key: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Sign authentication message using Leather
     */
    async signAuthMessage(message) {
        const provider = await this.initProvider();
        try {
            const result = await provider.request('signMessage', {
                message,
                paymentType: 'p2wpkh' // Use native segwit for consistency
            });
            if (!result || !result.signature) {
                throw new Error('No signature returned from Leather');
            }
            return result.signature;
        }
        catch (error) {
            // Handle user rejection specifically
            if (error?.code === 4001 || (error instanceof Error &&
                (error.message?.includes('rejected') || error.message?.includes('denied') || error.message?.includes('cancelled')))) {
                throw new Error('User rejected the signing request');
            }
            throw new Error(`Failed to sign message with Leather: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Verify signature using Leather wallet
     */
    async verifySignature(message, signature, address) {
        try {
            // Use the built-in Bitcoin message verification from base class
            return await this.verifyBitcoinSignature(message, signature, address);
        }
        catch (error) {
            console.error('Leather signature verification failed:', error);
            return false;
        }
    }
    /**
     * Get wallet identifier for authentication messages
     */
    async getWalletIdentifier() {
        try {
            const address = await this.getAddress();
            return `Leather Wallet (${address})`;
        }
        catch {
            return 'Leather Wallet';
        }
    }
    /**
     * Request wallet connection (for authentication flow)
     */
    async requestConnection() {
        const provider = await this.initProvider();
        try {
            // Get addresses
            const addressResult = await provider.request('getAddresses', {});
            if (!addressResult || !addressResult.addresses || addressResult.addresses.length === 0) {
                throw new Error('No addresses available. Please connect your Leather wallet.');
            }
            // Get Bitcoin address
            let btcAddress = addressResult.addresses.find((addr) => addr.type === 'p2wpkh' || addr.type === 'p2pkh' || addr.symbol === 'BTC');
            if (!btcAddress) {
                btcAddress = addressResult.addresses[0];
            }
            const address = btcAddress.address;
            let publicKey = btcAddress.publicKey;
            // Try to get public key if not available
            if (!publicKey) {
                try {
                    publicKey = await this.getPublicKey();
                }
                catch {
                    // Public key is optional for authentication
                }
            }
            // Get network info
            let network = 'mainnet'; // Default
            try {
                const networkResult = await provider.request('getNetwork', {});
                if (networkResult && networkResult.network) {
                    network = networkResult.network === 'testnet' ? 'testnet' : 'mainnet';
                }
            }
            catch {
                // Network detection failed, use default
            }
            return {
                address,
                publicKey,
                network
            };
        }
        catch (error) {
            throw new Error(`Failed to connect to Leather: ${error instanceof Error ? error.message : String(error)}`);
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
     * Switch network in Leather
     */
    async switchNetwork(network) {
        const provider = await this.initProvider();
        try {
            await provider.request('switchNetwork', {
                network: network
            });
        }
        catch (error) {
            throw new Error(`Failed to switch network in Leather: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Check if Leather is currently connected
     */
    async isConnected() {
        try {
            const provider = await this.initProvider();
            const result = await provider.request('getAddresses', {});
            return result && result.addresses && result.addresses.length > 0;
        }
        catch {
            return false;
        }
    }
    /**
     * Listen for Leather events
     */
    setupEventListeners(onAccountChange, onNetworkChange, onDisconnect) {
        if (!this.isAvailable())
            return;
        const provider = window.LeatherProvider || window.HiroWalletProvider;
        if (!provider || !provider.listen)
            return;
        if (onAccountChange) {
            provider.listen('addressesChanged', (result) => {
                if (result && result.addresses && result.addresses.length > 0) {
                    const btcAddress = result.addresses.find((addr) => addr.type === 'p2wpkh' || addr.type === 'p2pkh' || addr.symbol === 'BTC');
                    if (btcAddress) {
                        onAccountChange(btcAddress.address);
                    }
                    else {
                        onAccountChange(result.addresses[0].address);
                    }
                }
                else if (onDisconnect) {
                    onDisconnect();
                }
            });
        }
        if (onNetworkChange) {
            provider.listen('networkChanged', (result) => {
                if (result && result.network) {
                    const network = result.network === 'testnet' ? 'testnet' : 'mainnet';
                    onNetworkChange(network);
                }
            });
        }
    }
    /**
     * Request access to Leather wallet
     */
    async requestAccess() {
        const provider = await this.initProvider();
        try {
            await provider.request('getAddresses', {});
        }
        catch (error) {
            throw new Error(`Failed to request access to Leather wallet: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Cleanup resources
     */
    destroy() {
        // Leather doesn't have explicit cleanup methods
        // Just clear the provider reference
        this.provider = undefined;
    }
}
exports.LeatherAuthProvider = LeatherAuthProvider;
//# sourceMappingURL=leather-auth.js.map