"use strict";
/**
 * Universal Stamps Protocol - Wallet Manager
 * Central manager for Bitcoin wallet integrations
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletManager = void 0;
const events_1 = require("events");
const bitcoin = __importStar(require("bitcoinjs-lib"));
const types_1 = require("./types");
// Import providers
const xverse_provider_1 = require("./providers/xverse-provider");
const leather_provider_1 = require("./providers/leather-provider");
const unisat_provider_1 = require("./providers/unisat-provider");
class WalletManager extends events_1.EventEmitter {
    constructor(config) {
        super();
        this.providers = new Map();
        this.currentProvider = null;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 3;
        this.config = {
            defaultNetwork: 'testnet',
            autoReconnect: true,
            reconnectDelay: 3000,
            ...config
        };
        this.initializeProviders();
    }
    /**
     * Initialize all wallet providers
     */
    initializeProviders() {
        // Register available wallet providers
        this.providers.set(types_1.WalletType.XVERSE, new xverse_provider_1.XverseProvider());
        this.providers.set(types_1.WalletType.LEATHER, new leather_provider_1.LeatherProvider());
        this.providers.set(types_1.WalletType.UNISAT, new unisat_provider_1.UnisatProvider());
        // Setup event listeners for all providers
        this.providers.forEach((provider) => {
            provider.on('connection-changed', this.handleProviderConnectionChange.bind(this));
            provider.on('account-changed', this.handleAccountChange.bind(this));
            provider.on('network-changed', this.handleNetworkChange.bind(this));
            provider.on('error', this.handleProviderError.bind(this));
        });
    }
    /**
     * Detect available wallets in the current environment
     */
    detectAvailableWallets() {
        const available = [];
        this.providers.forEach((provider, type) => {
            if (provider.isAvailable()) {
                available.push(type);
            }
        });
        return available;
    }
    /**
     * Get provider instance by wallet type
     */
    getProvider(walletType) {
        return this.providers.get(walletType) || null;
    }
    /**
     * Connect to a specific wallet
     */
    async connectWallet(walletType) {
        const provider = this.providers.get(walletType);
        if (!provider) {
            throw new Error(`Unsupported wallet type: ${walletType}`);
        }
        if (!provider.isAvailable()) {
            throw new Error(`${walletType} wallet is not available. Please install the extension.`);
        }
        try {
            // Disconnect current wallet if connected
            if (this.currentProvider && this.currentProvider !== provider) {
                await this.disconnect();
            }
            // Connect to new wallet
            const connection = await provider.connect();
            this.currentProvider = provider;
            this.reconnectAttempts = 0;
            // Store preference
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('usp-preferred-wallet', walletType);
            }
            this.emit('wallet-connected', connection);
            this.emit('wallet-changed', walletType);
            return connection;
        }
        catch (error) {
            // Check if error is already a WalletError
            if (error && typeof error === 'object' && 'code' in error && 'message' in error) {
                // It's already a WalletError, don't wrap it again
                this.emit('error', error);
                throw error;
            }
            // Create new WalletError for non-wallet errors
            const walletError = {
                code: error?.code || 'CONNECTION_FAILED',
                message: error?.message || `Failed to connect to ${walletType}`,
                details: error
            };
            this.emit('error', walletError);
            throw walletError;
        }
    }
    /**
     * Auto-connect to preferred or first available wallet
     */
    async autoConnect() {
        try {
            // Try preferred wallet first
            const preferredWallet = this.config.preferredWallet ||
                (typeof localStorage !== 'undefined' ? localStorage.getItem('usp-preferred-wallet') : null);
            if (preferredWallet && this.providers.get(preferredWallet)?.isAvailable()) {
                return await this.connectWallet(preferredWallet);
            }
            // Try first available wallet
            const available = this.detectAvailableWallets();
            if (available.length > 0) {
                return await this.connectWallet(available[0]);
            }
            return null;
        }
        catch (error) {
            console.warn('Auto-connect failed:', error);
            return null;
        }
    }
    /**
     * Disconnect current wallet
     */
    async disconnect() {
        if (this.currentProvider) {
            try {
                await this.currentProvider.disconnect();
            }
            catch (error) {
                console.warn('Error during disconnect:', error);
            }
            this.currentProvider = null;
            this.emit('wallet-disconnected');
            // Clear stored preference
            if (typeof localStorage !== 'undefined') {
                localStorage.removeItem('usp-preferred-wallet');
            }
        }
    }
    /**
     * Check if wallet is currently connected
     */
    isConnected() {
        return this.currentProvider?.isConnected() || false;
    }
    /**
     * Get current wallet connection
     */
    getCurrentConnection() {
        return this.currentProvider?.getConnection() || null;
    }
    /**
     * Get current wallet type
     */
    getCurrentWalletType() {
        return this.currentProvider?.type || null;
    }
    /**
     * Get current wallet address
     */
    async getAddress() {
        this.ensureConnected();
        return this.currentProvider.getAddress();
    }
    /**
     * Get current wallet public key
     */
    async getPublicKey() {
        this.ensureConnected();
        return this.currentProvider.getPublicKey();
    }
    /**
     * Get wallet balance
     */
    async getBalance() {
        this.ensureConnected();
        return this.currentProvider.getBalance();
    }
    /**
     * Get UTXOs for current wallet
     */
    async getUTXOs() {
        this.ensureConnected();
        if (!this.currentProvider.capabilities.canGetUTXOs) {
            throw new Error('Current wallet does not support UTXO querying');
        }
        return this.currentProvider.getUTXOs();
    }
    /**
     * Sign USP transaction
     */
    async signUSPTransaction(psbt) {
        this.ensureConnected();
        // Create signing request for all inputs
        const inputsToSign = [];
        for (let i = 0; i < psbt.inputCount; i++) {
            inputsToSign.push({ index: i });
        }
        const request = {
            psbt,
            inputsToSign
        };
        return this.currentProvider.signTransaction(request);
    }
    /**
     * Sign message for authentication
     */
    async signMessage(message, address) {
        this.ensureConnected();
        const request = {
            message,
            address
        };
        return this.currentProvider.signMessage(request);
    }
    /**
     * Switch network
     */
    async switchNetwork(network) {
        this.ensureConnected();
        await this.currentProvider.switchNetwork(network);
    }
    /**
     * Preview transaction before signing
     */
    async previewTransaction(psbt) {
        const tx = psbt.extractTransaction(true); // Don't validate signatures for preview
        const inputs = [];
        let totalInput = 0;
        // Extract input information
        for (let i = 0; i < psbt.inputCount; i++) {
            const input = psbt.data.inputs[i];
            const prevTxId = psbt.txInputs[i].hash.reverse().toString('hex');
            const vout = psbt.txInputs[i].index;
            const value = input.witnessUtxo?.value || 0;
            inputs.push({
                txid: prevTxId,
                vout,
                value,
                scriptPubKey: input.witnessUtxo?.script.toString('hex') || ''
            });
            totalInput += value;
        }
        // Extract output information
        const outputs = tx.outs.map((output, index) => {
            let type = 'payment';
            let address;
            // Try to decode address
            try {
                address = bitcoin.address.fromOutputScript(output.script, this.config.defaultNetwork === 'mainnet'
                    ? bitcoin.networks.bitcoin
                    : bitcoin.networks.testnet);
                // Check if this looks like a change output (usually last non-data output)
                if (index === tx.outs.length - 1 && output.value > 546) {
                    type = 'change';
                }
            }
            catch {
                // If can't decode address, likely a data output
                type = 'data';
            }
            return {
                address,
                value: output.value,
                script: output.script.toString('hex'),
                type
            };
        });
        const totalOutput = outputs.reduce((sum, output) => sum + output.value, 0);
        const fee = totalInput - totalOutput;
        const change = outputs.filter(o => o.type === 'change')
            .reduce((sum, output) => sum + output.value, 0);
        // Estimate transaction size
        const size = tx.virtualSize();
        return {
            inputs,
            outputs,
            fee,
            total: totalInput,
            change,
            size
        };
    }
    /**
     * Handle provider connection state changes
     */
    handleProviderConnectionChange(state, connection) {
        if (state === types_1.ConnectionState.CONNECTED && connection) {
            this.emit('wallet-connected', connection);
        }
        else if (state === types_1.ConnectionState.DISCONNECTED) {
            this.emit('wallet-disconnected');
            // Auto-reconnect if enabled
            if (this.config.autoReconnect && this.reconnectAttempts < this.maxReconnectAttempts) {
                this.attemptReconnection();
            }
        }
    }
    /**
     * Handle account changes
     */
    handleAccountChange(address) {
        this.emit('account-changed', address);
    }
    /**
     * Handle network changes
     */
    handleNetworkChange(network) {
        this.emit('network-changed', network);
    }
    /**
     * Handle provider errors
     */
    handleProviderError(error) {
        this.emit('error', error);
    }
    /**
     * Attempt to reconnect to wallet
     */
    async attemptReconnection() {
        if (!this.currentProvider)
            return;
        this.reconnectAttempts++;
        setTimeout(async () => {
            try {
                if (this.currentProvider && this.currentProvider.isAvailable()) {
                    await this.currentProvider.connect();
                    this.reconnectAttempts = 0;
                }
            }
            catch (error) {
                console.warn('Reconnection failed:', error);
                if (this.reconnectAttempts < this.maxReconnectAttempts) {
                    this.attemptReconnection();
                }
            }
        }, this.config.reconnectDelay);
    }
    /**
     * Ensure wallet is connected
     */
    ensureConnected() {
        if (!this.isConnected()) {
            throw new Error('No wallet connected. Please connect a wallet first.');
        }
    }
    /**
     * Get wallet capabilities
     */
    getCapabilities() {
        return this.currentProvider?.capabilities || null;
    }
    /**
     * Cleanup resources
     */
    destroy() {
        // Cleanup all providers
        this.providers.forEach(provider => {
            provider.destroy();
        });
        this.providers.clear();
        this.currentProvider = null;
        this.removeAllListeners();
    }
    // EventEmitter type-safe wrapper methods
    on(event, listener) {
        super.on(event, listener);
        return this;
    }
    off(event, listener) {
        super.off(event, listener);
        return this;
    }
    emit(event, ...args) {
        return super.emit(event, ...args);
    }
}
exports.WalletManager = WalletManager;
//# sourceMappingURL=wallet-manager.js.map