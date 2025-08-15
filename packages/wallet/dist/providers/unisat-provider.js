"use strict";
/**
 * UniSat Wallet Provider
 * Integration with UniSat Bitcoin wallet
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.UnisatProvider = void 0;
const base_provider_1 = require("./base-provider");
const types_1 = require("../types");
class UnisatProvider extends base_provider_1.BaseWalletProvider {
    constructor() {
        super();
        this.name = 'UniSat';
        this.type = types_1.WalletType.UNISAT;
        this.capabilities = {
            canSignTransaction: true,
            canSignMessage: true,
            canGetBalance: true,
            canGetUTXOs: false, // UniSat doesn't expose UTXOs directly
            supportsTestnet: true,
            supportsMainnet: true
        };
        this.setupEventListeners();
    }
    /**
     * Check if UniSat wallet is available
     */
    isAvailable() {
        return typeof window !== 'undefined' &&
            typeof window.unisat !== 'undefined';
    }
    /**
     * Connect to UniSat wallet
     */
    async performConnection() {
        if (!window.unisat) {
            throw new Error('UniSat wallet not found. Please install UniSat extension.');
        }
        this.provider = window.unisat;
        try {
            // Request account access
            const accounts = await this.provider.requestAccounts();
            if (!accounts || accounts.length === 0) {
                throw new Error('No accounts found. Please unlock your UniSat wallet.');
            }
            const address = accounts[0];
            // Get network info
            const network = await this.provider.getNetwork();
            const normalizedNetwork = network.toLowerCase() === 'mainnet' ? 'mainnet' : 'testnet';
            return {
                address,
                network: normalizedNetwork,
                connected: true,
                walletName: this.name
            };
        }
        catch (error) {
            this.handleProviderError(error, 'Connection');
        }
    }
    /**
     * Disconnect from UniSat wallet
     */
    async performDisconnection() {
        // UniSat doesn't have explicit disconnect method
        // Just clean up local state
        this.provider = undefined;
    }
    /**
     * Get wallet public key
     */
    async getPublicKey() {
        this.ensureConnected();
        if (!this.provider) {
            throw new Error('UniSat provider not available');
        }
        try {
            const publicKey = await this.provider.getPublicKey();
            if (!publicKey) {
                throw new Error('Unable to retrieve public key from UniSat');
            }
            return publicKey;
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
            throw new Error('UniSat provider not available');
        }
        try {
            const balance = await this.provider.getBalance();
            // UniSat returns balance object with confirmed, unconfirmed, total
            return balance.total || 0;
        }
        catch (error) {
            this.handleProviderError(error, 'Get balance');
        }
    }
    /**
     * Get UTXOs - UniSat doesn't expose UTXOs directly
     */
    async getUTXOs() {
        throw new Error('UniSat does not support direct UTXO querying. Use external Bitcoin API.');
    }
    /**
     * Sign Bitcoin transaction
     */
    async signTransaction(request) {
        this.ensureConnected();
        if (!this.provider) {
            throw new Error('UniSat provider not available');
        }
        try {
            const psbtHex = this.psbtToHex(request.psbt);
            const signOptions = {
                autoFinalized: false // We want to handle finalization ourselves
            };
            const signedPsbtHex = await this.provider.signPsbt(psbtHex, signOptions);
            if (!signedPsbtHex) {
                throw new Error('No signed PSBT returned from UniSat');
            }
            return this.hexToPsbt(signedPsbtHex);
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
            throw new Error('UniSat provider not available');
        }
        try {
            // UniSat supports BIP322 message signing
            const signature = await this.provider.signMessage(request.message, 'bip322-simple');
            if (!signature) {
                throw new Error('No signature returned from UniSat');
            }
            return signature;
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
            throw new Error('UniSat provider not available');
        }
        const unisatNetwork = network === 'mainnet' ? 'livenet' : 'testnet';
        try {
            await this.provider.switchNetwork(unisatNetwork);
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
     * Setup event listeners for UniSat wallet events
     */
    setupEventListeners() {
        if (typeof window === 'undefined')
            return;
        const setupProviderListeners = () => {
            if (window.unisat) {
                // Listen for account changes
                window.unisat.on('accountsChanged', (accounts) => {
                    if (accounts.length > 0 && this.connection) {
                        this.handleAccountChange(accounts[0]);
                    }
                    else if (accounts.length === 0) {
                        // Wallet disconnected
                        this.disconnect().catch(console.error);
                    }
                });
                // Listen for network changes
                window.unisat.on('networkChanged', (network) => {
                    const normalizedNetwork = network.toLowerCase() === 'mainnet' ? 'mainnet' : 'testnet';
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
     * Get current UniSat version
     */
    async getVersion() {
        if (!this.provider) {
            throw new Error('UniSat provider not available');
        }
        try {
            // UniSat might expose version info
            return '1.0.0'; // Fallback version
        }
        catch (error) {
            return 'unknown';
        }
    }
    /**
     * Check if UniSat supports Ordinals/Inscriptions
     */
    async supportsOrdinals() {
        if (!this.provider)
            return false;
        try {
            // UniSat has strong Ordinals support
            return true;
        }
        catch {
            return false;
        }
    }
    /**
     * Cleanup UniSat-specific resources
     */
    destroy() {
        if (this.provider) {
            try {
                this.provider.removeListener('accountsChanged', () => { });
                this.provider.removeListener('networkChanged', () => { });
            }
            catch (error) {
                console.warn('Error cleaning up UniSat listeners:', error);
            }
        }
        super.destroy();
    }
}
exports.UnisatProvider = UnisatProvider;
//# sourceMappingURL=unisat-provider.js.map