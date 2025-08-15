"use strict";
/**
 * Leather Wallet Provider (formerly Hiro Wallet)
 * Integration with Leather Bitcoin/Stacks wallet
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeatherProvider = void 0;
const base_provider_1 = require("./base-provider");
const types_1 = require("../types");
class LeatherProvider extends base_provider_1.BaseWalletProvider {
    constructor() {
        super();
        this.name = 'Leather';
        this.type = types_1.WalletType.LEATHER;
        this.capabilities = {
            canSignTransaction: true,
            canSignMessage: true,
            canGetBalance: true,
            canGetUTXOs: true,
            supportsTestnet: true,
            supportsMainnet: true
        };
        this.setupEventListeners();
    }
    /**
     * Check if Leather wallet is available
     */
    isAvailable() {
        return typeof window !== 'undefined' &&
            typeof window.LeatherProvider !== 'undefined';
    }
    /**
     * Connect to Leather wallet
     */
    async performConnection() {
        if (!window.LeatherProvider) {
            throw new Error('Leather wallet not found. Please install Leather extension.');
        }
        this.provider = window.LeatherProvider;
        try {
            // Request Bitcoin address
            const addressResult = await this.provider.request('getAddresses');
            if (!addressResult || !addressResult.result || !addressResult.result.addresses) {
                throw new Error('Failed to get addresses from Leather wallet');
            }
            // Get the Bitcoin address (P2WPKH preferred)
            const addresses = addressResult.result.addresses;
            const btcAddress = addresses.find((addr) => addr.type === 'p2wpkh' || addr.symbol === 'BTC');
            if (!btcAddress) {
                throw new Error('No Bitcoin address found in Leather wallet');
            }
            // Get network information
            const networkResult = await this.provider.request('getInfo');
            const isMainnet = networkResult?.result?.network === 'mainnet';
            const network = isMainnet ? 'mainnet' : 'testnet';
            return {
                address: btcAddress.address,
                publicKey: btcAddress.publicKey,
                network,
                connected: true,
                walletName: this.name
            };
        }
        catch (error) {
            this.handleProviderError(error, 'Connection');
        }
    }
    /**
     * Disconnect from Leather wallet
     */
    async performDisconnection() {
        // Leather doesn't have explicit disconnect
        // Just clean up local state
        this.provider = undefined;
    }
    /**
     * Get wallet public key
     */
    async getPublicKey() {
        this.ensureConnected();
        if (this.connection?.publicKey) {
            return this.connection.publicKey;
        }
        if (!this.provider) {
            throw new Error('Leather provider not available');
        }
        try {
            const result = await this.provider.request('getAddresses');
            if (!result?.result?.addresses) {
                throw new Error('Unable to retrieve addresses from Leather');
            }
            const btcAddress = result.result.addresses.find((addr) => addr.type === 'p2wpkh' || addr.symbol === 'BTC');
            if (!btcAddress?.publicKey) {
                throw new Error('No public key available from Leather');
            }
            return btcAddress.publicKey;
        }
        catch (error) {
            this.handleProviderError(error, 'Get public key');
        }
    }
    /**
     * Get wallet balance
     */
    async getBalance() {
        this.ensureConnected();
        if (!this.provider) {
            throw new Error('Leather provider not available');
        }
        try {
            const result = await this.provider.request('btc_getBalance');
            return result?.result?.total || 0;
        }
        catch (error) {
            // Fallback: Leather might not support direct balance query
            // In production, you'd use a Bitcoin API service
            console.warn('Direct balance query not supported by Leather:', error);
            return 0;
        }
    }
    /**
     * Get UTXOs for wallet address
     */
    async getUTXOs() {
        this.ensureConnected();
        if (!this.provider) {
            throw new Error('Leather provider not available');
        }
        try {
            const result = await this.provider.request('btc_getUtxos');
            if (!result?.result) {
                return [];
            }
            return result.result.map((utxo) => ({
                txid: utxo.txid,
                vout: utxo.vout,
                value: utxo.value,
                scriptPubKey: utxo.scriptPubKey
            }));
        }
        catch (error) {
            // Leather might not support UTXO query directly
            console.warn('Direct UTXO query not supported by Leather:', error);
            return [];
        }
    }
    /**
     * Sign Bitcoin transaction
     */
    async signTransaction(request) {
        this.ensureConnected();
        if (!this.provider) {
            throw new Error('Leather provider not available');
        }
        try {
            const psbtHex = this.psbtToHex(request.psbt);
            const signRequest = {
                hex: psbtHex,
                network: this.connection.network,
                signAtIndex: request.inputsToSign.map(input => input.index),
                broadcast: false
            };
            const result = await this.provider.request('btc_signPsbt', signRequest);
            if (!result?.result?.hex) {
                throw new Error('No signed PSBT returned from Leather');
            }
            return this.hexToPsbt(result.result.hex);
        }
        catch (error) {
            this.handleProviderError(error, 'Sign transaction');
        }
    }
    /**
     * Sign message
     */
    async signMessage(request) {
        this.ensureConnected();
        if (!this.provider) {
            throw new Error('Leather provider not available');
        }
        try {
            const signRequest = {
                message: request.message,
                paymentType: 'p2wpkh' // Default to native segwit
            };
            const result = await this.provider.request('btc_signMessage', signRequest);
            if (!result?.result?.signature) {
                throw new Error('No signature returned from Leather');
            }
            return result.result.signature;
        }
        catch (error) {
            this.handleProviderError(error, 'Sign message');
        }
    }
    /**
     * Switch network
     */
    async switchNetwork(network) {
        this.ensureConnected();
        if (!this.provider) {
            throw new Error('Leather provider not available');
        }
        try {
            const result = await this.provider.request('btc_switchNetwork', {
                network: network
            });
            if (result?.result?.network) {
                // Update connection info
                if (this.connection) {
                    this.connection.network = network;
                    this.handleNetworkChange(network);
                }
            }
        }
        catch (error) {
            // Leather might not support network switching
            this.handleProviderError(error, 'Switch network');
        }
    }
    /**
     * Setup event listeners for Leather wallet events
     */
    setupEventListeners() {
        if (typeof window === 'undefined')
            return;
        const setupProviderListeners = () => {
            if (window.LeatherProvider) {
                // Leather uses different event system
                window.LeatherProvider.listen('accountChanged', (account) => {
                    if (account?.address && this.connection) {
                        this.handleAccountChange(account.address);
                    }
                });
                window.LeatherProvider.listen('networkChanged', (network) => {
                    const normalizedNetwork = network === 'mainnet' ? 'mainnet' : 'testnet';
                    this.handleNetworkChange(normalizedNetwork);
                });
            }
        };
        // Setup listeners immediately if available
        setupProviderListeners();
        // Also setup listeners when DOM is ready
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', setupProviderListeners);
        }
    }
    /**
     * Check if Leather supports a specific feature
     */
    async checkFeatureSupport(feature) {
        if (!this.provider)
            return false;
        try {
            const result = await this.provider.request('getCapabilities');
            return result?.result?.features?.includes(feature) || false;
        }
        catch {
            return false;
        }
    }
    /**
     * Cleanup Leather-specific resources
     */
    destroy() {
        // Leather doesn't have removeListener method
        // Event listeners are automatically cleaned up
        super.destroy();
    }
}
exports.LeatherProvider = LeatherProvider;
//# sourceMappingURL=leather-provider.js.map