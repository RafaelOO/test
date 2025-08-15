"use strict";
/**
 * Xverse Wallet Provider
 * Integration with Xverse Bitcoin wallet
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.XverseProvider = void 0;
const base_provider_1 = require("./base-provider");
const types_1 = require("../types");
class XverseProvider extends base_provider_1.BaseWalletProvider {
    constructor() {
        super();
        this.name = 'Xverse';
        this.type = types_1.WalletType.XVERSE;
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
     * Check if Xverse wallet is available
     */
    isAvailable() {
        return typeof window !== 'undefined' &&
            typeof window.XverseProviders?.BitcoinProvider !== 'undefined';
    }
    /**
     * Connect to Xverse wallet
     */
    async performConnection() {
        const xverseProvider = window.XverseProviders?.BitcoinProvider;
        if (!xverseProvider) {
            throw new Error('Xverse wallet not found. Please install Xverse extension.');
        }
        this.provider = xverseProvider;
        // Setup event listeners when connecting
        this.attachProviderListeners();
        try {
            // Request account access
            const result = await this.provider.request({
                method: 'getAccounts',
                params: []
            });
            if (!result || !result.length) {
                throw new Error('No accounts found. Please unlock your Xverse wallet.');
            }
            const address = result[0];
            // Get network info
            const networkResult = await this.provider.request({
                method: 'getNetwork',
                params: []
            });
            const network = networkResult === 'Mainnet' ? 'mainnet' : 'testnet';
            return {
                address,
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
     * Disconnect from Xverse wallet
     */
    async performDisconnection() {
        // Clean up event listeners
        if (this.provider && this.provider.removeListener) {
            if (this.accountChangeHandler) {
                this.provider.removeListener('accountsChanged', this.accountChangeHandler);
            }
            if (this.networkChangeHandler) {
                this.provider.removeListener('networkChanged', this.networkChangeHandler);
            }
        }
        // Clear handlers
        this.accountChangeHandler = undefined;
        this.networkChangeHandler = undefined;
        // Xverse doesn't have explicit disconnect method
        // Just clean up local state
        this.provider = undefined;
    }
    /**
     * Get wallet public key
     */
    async getPublicKey() {
        this.ensureConnected();
        if (!this.provider) {
            throw new Error('Xverse provider not available');
        }
        try {
            const result = await this.provider.request({
                method: 'getAccountsInfo',
                params: []
            });
            if (!result || !result.length || !result[0].publicKey) {
                throw new Error('Unable to retrieve public key from Xverse');
            }
            return result[0].publicKey;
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
            throw new Error('Xverse provider not available');
        }
        try {
            const result = await this.provider.request({
                method: 'getBalance',
                params: []
            });
            return result.total || 0;
        }
        catch (error) {
            this.handleProviderError(error, 'Get balance');
        }
    }
    /**
     * Get UTXOs for wallet address
     */
    async getUTXOs() {
        this.ensureConnected();
        if (!this.provider) {
            throw new Error('Xverse provider not available');
        }
        try {
            const result = await this.provider.request({
                method: 'getUtxos',
                params: []
            });
            return (result || []).map((utxo) => ({
                txid: utxo.txid,
                vout: utxo.vout,
                value: utxo.value,
                scriptPubKey: utxo.scriptPubKey
            }));
        }
        catch (error) {
            this.handleProviderError(error, 'Get UTXOs');
        }
    }
    /**
     * Sign Bitcoin transaction
     */
    async signTransaction(request) {
        this.ensureConnected();
        if (!this.provider) {
            throw new Error('Xverse provider not available');
        }
        try {
            const psbtHex = this.psbtToHex(request.psbt);
            const signOptions = {
                psbtHex,
                broadcast: false,
                inputsToSign: request.inputsToSign
            };
            const result = await this.provider.request({
                method: 'signPsbt',
                params: [signOptions]
            });
            if (!result || !result.psbtHex) {
                throw new Error('No signed PSBT returned from Xverse');
            }
            return this.hexToPsbt(result.psbtHex);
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
            throw new Error('Xverse provider not available');
        }
        try {
            const result = await this.provider.request({
                method: 'signMessage',
                params: [{
                        message: request.message,
                        address: request.address || this.connection.address
                    }]
            });
            if (!result || !result.signature) {
                throw new Error('No signature returned from Xverse');
            }
            return result.signature;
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
            throw new Error('Xverse provider not available');
        }
        const xverseNetwork = network === 'mainnet' ? 'Mainnet' : 'Testnet';
        try {
            await this.provider.request({
                method: 'switchNetwork',
                params: [xverseNetwork]
            });
            // Update connection info
            if (this.connection) {
                this.connection.network = network;
                this.handleNetworkChange(network);
            }
        }
        catch (error) {
            this.handleProviderError(error, 'Switch network');
        }
    }
    /**
     * Attach event listeners to the provider
     */
    attachProviderListeners() {
        if (!this.provider)
            return;
        this.accountChangeHandler = (accounts) => {
            if (accounts.length > 0 && this.connection) {
                this.handleAccountChange(accounts[0]);
            }
        };
        this.networkChangeHandler = (network) => {
            const normalizedNetwork = network === 'Mainnet' ? 'mainnet' : 'testnet';
            this.handleNetworkChange(normalizedNetwork);
        };
        this.provider.on('accountsChanged', this.accountChangeHandler);
        this.provider.on('networkChanged', this.networkChangeHandler);
    }
    /**
     * Setup event listeners for Xverse wallet events
     */
    setupEventListeners() {
        if (typeof window === 'undefined')
            return;
        // Listen for account changes
        const handleAccountChange = (accounts) => {
            if (accounts.length > 0 && this.connection) {
                this.handleAccountChange(accounts[0]);
            }
            else if (accounts.length === 0) {
                // Wallet disconnected
                this.disconnect().catch(console.error);
            }
        };
        // Listen for network changes
        const handleNetworkChange = (network) => {
            const normalizedNetwork = network === 'Mainnet' ? 'mainnet' : 'testnet';
            this.handleNetworkChange(normalizedNetwork);
        };
        // Setup listeners when provider becomes available
        const setupProviderListeners = () => {
            if (window.BitcoinProvider) {
                window.BitcoinProvider.on('accountsChanged', handleAccountChange);
                window.BitcoinProvider.on('networkChanged', handleNetworkChange);
            }
        };
        // Setup listeners immediately if available
        setupProviderListeners();
        // Also setup listeners when DOM is ready (in case provider loads later)
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', setupProviderListeners);
        }
    }
    /**
     * Cleanup Xverse-specific resources
     */
    destroy() {
        if (this.provider) {
            try {
                this.provider.removeListener('accountsChanged', () => { });
                this.provider.removeListener('networkChanged', () => { });
            }
            catch (error) {
                console.warn('Error cleaning up Xverse listeners:', error);
            }
        }
        super.destroy();
    }
}
exports.XverseProvider = XverseProvider;
//# sourceMappingURL=xverse-provider.js.map