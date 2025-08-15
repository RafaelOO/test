"use strict";
/**
 * Base Wallet Provider
 * Abstract base class for Bitcoin wallet providers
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
exports.BaseWalletProvider = void 0;
const events_1 = require("events");
const bitcoin = __importStar(require("bitcoinjs-lib"));
const types_1 = require("../types");
class BaseWalletProvider extends events_1.EventEmitter {
    constructor() {
        super();
        this.connection = null;
        this.connectionState = types_1.ConnectionState.DISCONNECTED;
    }
    /**
     * Connect to the wallet
     */
    async connect() {
        try {
            this.setConnectionState(types_1.ConnectionState.CONNECTING);
            if (!this.isAvailable()) {
                throw new Error(`${this.name} wallet is not available`);
            }
            const connection = await this.performConnection();
            this.connection = connection;
            this.setConnectionState(types_1.ConnectionState.CONNECTED);
            this.emit('connection-changed', types_1.ConnectionState.CONNECTED, connection);
            return connection;
        }
        catch (error) {
            this.setConnectionState(types_1.ConnectionState.ERROR);
            const walletError = this.createWalletError('CONNECTION_FAILED', error);
            this.emit('error', walletError);
            // Throw the original error to maintain compatibility with tests
            throw error;
        }
    }
    /**
     * Disconnect from the wallet
     */
    async disconnect() {
        try {
            await this.performDisconnection();
            this.connection = null;
            this.setConnectionState(types_1.ConnectionState.DISCONNECTED);
            this.emit('connection-changed', types_1.ConnectionState.DISCONNECTED);
        }
        catch (error) {
            const walletError = this.createWalletError('DISCONNECTION_FAILED', error);
            this.emit('error', walletError);
            // Throw the original error to maintain compatibility with tests
            throw error;
        }
    }
    /**
     * Check if wallet is currently connected
     */
    isConnected() {
        return this.connectionState === types_1.ConnectionState.CONNECTED && this.connection !== null;
    }
    /**
     * Get current connection info
     */
    getConnection() {
        return this.connection;
    }
    /**
     * Get current wallet address
     */
    async getAddress() {
        this.ensureConnected();
        return this.connection.address;
    }
    /**
     * Set connection state and emit events if changed
     */
    setConnectionState(state) {
        if (this.connectionState !== state) {
            const previousState = this.connectionState;
            this.connectionState = state;
            // Emit state change if listeners are present
            if (this.listenerCount('connection-changed') > 0) {
                this.emit('connection-changed', state, this.connection || undefined);
            }
        }
    }
    /**
     * Ensure wallet is connected before operations
     */
    ensureConnected() {
        if (!this.isConnected()) {
            throw new Error(`${this.name} wallet is not connected`);
        }
    }
    /**
     * Create standardized wallet error
     */
    createWalletError(code, error) {
        // Prevent nested "Unhandled error:" messages
        let message = error?.message || error?.toString() || 'Unknown wallet error';
        // Strip nested "Unhandled error:" prefixes
        while (message.startsWith('Unhandled error: ')) {
            message = message.substring('Unhandled error: '.length);
        }
        return {
            code,
            message,
            details: error
        };
    }
    /**
     * Validate network parameter
     */
    validateNetwork(network) {
        if (network !== 'mainnet' && network !== 'testnet') {
            throw new Error(`Invalid network: ${network}. Must be 'mainnet' or 'testnet'`);
        }
        return network;
    }
    /**
     * Validate Bitcoin address format
     */
    validateAddress(address, network) {
        try {
            const bitcoinNetwork = network === 'mainnet'
                ? bitcoin.networks.bitcoin
                : bitcoin.networks.testnet;
            bitcoin.address.toOutputScript(address, bitcoinNetwork);
            return true;
        }
        catch {
            return false;
        }
    }
    /**
     * Convert PSBT to hex string
     */
    psbtToHex(psbt) {
        return psbt.toHex();
    }
    /**
     * Convert hex string to PSBT
     */
    hexToPsbt(hex) {
        return bitcoin.Psbt.fromHex(hex);
    }
    /**
     * Handle wallet events (account/network changes)
     */
    handleAccountChange(newAddress) {
        if (this.connection && this.connection.address !== newAddress) {
            this.connection.address = newAddress;
            this.emit('account-changed', newAddress);
        }
    }
    /**
     * Handle network change events
     */
    handleNetworkChange(newNetwork) {
        if (this.connection && this.connection.network !== newNetwork) {
            this.connection.network = newNetwork;
            this.emit('network-changed', newNetwork);
        }
    }
    /**
     * Generic method to handle wallet provider errors
     */
    handleProviderError(error, operation) {
        let code = 'UNKNOWN_ERROR';
        let message = `${operation} failed`;
        // Map common wallet errors
        if (error?.code === 4001 || error?.message?.includes('rejected')) {
            code = 'USER_REJECTED';
            message = 'User rejected the request';
        }
        else if (error?.message?.includes('locked')) {
            code = 'WALLET_LOCKED';
            message = 'Wallet is locked';
        }
        else if (error?.message?.includes('network')) {
            code = 'NETWORK_ERROR';
            message = 'Network connection error';
        }
        else if (error?.message?.includes('insufficient')) {
            code = 'INSUFFICIENT_FUNDS';
            message = 'Insufficient funds';
        }
        const walletError = this.createWalletError(code, { ...error, message });
        this.emit('error', walletError);
        throw walletError;
    }
    /**
     * Cleanup resources and event listeners
     */
    destroy() {
        this.removeAllListeners();
        this.connection = null;
        this.connectionState = types_1.ConnectionState.DISCONNECTED;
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
exports.BaseWalletProvider = BaseWalletProvider;
//# sourceMappingURL=base-provider.js.map