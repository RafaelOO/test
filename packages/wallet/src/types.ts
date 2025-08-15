/**
 * Universal Stamps Protocol - Wallet Integration Types
 * Types and interfaces for Bitcoin wallet integration
 */

import * as bitcoin from 'bitcoinjs-lib';

export interface UTXO {
  txid: string;
  vout: number;
  value: number;
  scriptPubKey: string;
}

export interface WalletConnection {
  address: string;
  publicKey?: string;
  network: 'mainnet' | 'testnet';
  connected: boolean;
  walletName: string;
}

export interface SignTransactionRequest {
  psbt: bitcoin.Psbt;
  inputsToSign: Array<{
    index: number;
    sighashTypes?: number[];
  }>;
}

export interface SignMessageRequest {
  message: string;
  address?: string;
}

export interface WalletCapabilities {
  canSignTransaction: boolean;
  canSignMessage: boolean;
  canGetBalance: boolean;
  canGetUTXOs: boolean;
  supportsTestnet: boolean;
  supportsMainnet: boolean;
}

export enum WalletType {
  XVERSE = 'xverse',
  LEATHER = 'leather',
  UNISAT = 'unisat',
  ORDINALS_WALLET = 'ordinals',
  OKX = 'okx'
}

export enum ConnectionState {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  ERROR = 'error'
}

export interface WalletError {
  code: string;
  message: string;
  details?: any;
}

export interface WalletEvents {
  'connection-changed': (state: ConnectionState, connection?: WalletConnection) => void;
  'account-changed': (address: string) => void;
  'network-changed': (network: 'mainnet' | 'testnet') => void;
  'error': (error: WalletError) => void;
}

export interface WalletProvider {
  readonly name: string;
  readonly type: WalletType;
  readonly capabilities: WalletCapabilities;
  
  // Connection management
  isAvailable(): boolean;
  connect(): Promise<WalletConnection>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  getConnection(): WalletConnection | null;
  
  // Bitcoin operations
  getAddress(): Promise<string>;
  getPublicKey(): Promise<string>;
  getBalance(): Promise<number>;
  getUTXOs(): Promise<UTXO[]>;
  
  // Transaction signing
  signTransaction(request: SignTransactionRequest): Promise<bitcoin.Psbt>;
  signMessage(request: SignMessageRequest): Promise<string>;
  
  // Network operations
  switchNetwork(network: 'mainnet' | 'testnet'): Promise<void>;
  
  // Event handling
  on<K extends keyof WalletEvents>(event: K, listener: WalletEvents[K]): void;
  off<K extends keyof WalletEvents>(event: K, listener: WalletEvents[K]): void;
  
  // Cleanup
  destroy(): void;
}

export interface WalletManagerConfig {
  defaultNetwork: 'mainnet' | 'testnet';
  autoReconnect: boolean;
  reconnectDelay: number;
  preferredWallet?: WalletType;
}

export interface TransactionPreview {
  inputs: UTXO[];
  outputs: Array<{
    address?: string;
    value: number;
    script?: string;
    type: 'data' | 'payment' | 'change';
  }>;
  fee: number;
  total: number;
  change: number;
  size: number;
}

// Wallet-specific window extensions
declare global {
  interface Window {
    // Xverse
    BitcoinProvider?: {
      request: (args: { method: string; params?: any[] }) => Promise<any>;
      on: (event: string, callback: Function) => void;
      removeListener: (event: string, callback: Function) => void;
    };
    
    // Leather (formerly Hiro)
    LeatherProvider?: {
      request: (method: string, params?: any) => Promise<any>;
      listen: (event: string, callback: Function) => void;
    };
    
    // UniSat
    unisat?: {
      requestAccounts: () => Promise<string[]>;
      getAccounts: () => Promise<string[]>;
      getNetwork: () => Promise<string>;
      switchNetwork: (network: string) => Promise<void>;
      getBalance: () => Promise<{ confirmed: number; unconfirmed: number; total: number }>;
      signPsbt: (psbtHex: string, options?: any) => Promise<string>;
      signMessage: (message: string, type?: string) => Promise<string>;
      getPublicKey: () => Promise<string>;
      on: (event: string, callback: Function) => void;
      removeListener: (event: string, callback: Function) => void;
    };
    
    // OKX Wallet
    okxwallet?: {
      bitcoin: {
        connect: () => Promise<{ address: string; publicKey: string }>;
        getAccounts: () => Promise<string[]>;
        getNetwork: () => Promise<string>;
        getBalance: () => Promise<{ confirmed: number; unconfirmed: number; total: number }>;
        signPsbt: (psbtHex: string, options?: any) => Promise<string>;
        signMessage: (message: string) => Promise<string>;
        on: (event: string, callback: Function) => void;
      };
    };
  }
}