# Universal Stamps Protocol - Wallet Integration

A comprehensive Bitcoin wallet integration layer for the Universal Stamps Protocol, supporting multiple popular Bitcoin wallets with a unified interface.

## Features

- **Multi-Wallet Support**: Xverse, Leather (Hiro), UniSat, and extensible architecture
- **Unified API**: Consistent interface across all wallet providers
- **Bitcoin Native**: Built specifically for Bitcoin transactions and PSBT signing
- **Event-Driven**: Real-time updates for connection, account, and network changes
- **TypeScript**: Full type safety and IntelliSense support
- **Auto-Detection**: Automatic detection of available wallets
- **Reconnection**: Automatic reconnection on connection loss
- **USP Integration**: Direct integration with USP transaction builder

## Supported Wallets

| Wallet | Status | Features |
|--------|--------|----------|
| **Xverse** | ✅ Full | Transaction signing, message signing, UTXO access |
| **Leather** | ✅ Full | Transaction signing, message signing |  
| **UniSat** | ✅ Partial | Transaction signing, message signing (no UTXO access) |
| **OKX** | 🔄 Planned | Coming soon |
| **Ordinals Wallet** | 🔄 Planned | Coming soon |

## Installation

```bash
npm install @usp/wallet
# or
yarn add @usp/wallet
```

## Quick Start

```typescript
import { WalletManager, WalletType, detectWallets } from '@usp/wallet';

// Create wallet manager
const walletManager = new WalletManager({
  defaultNetwork: 'testnet',
  autoReconnect: true
});

// Detect available wallets
const { available } = detectWallets();
console.log('Available wallets:', available);

// Connect to first available wallet
if (available.length > 0) {
  const connection = await walletManager.connectWallet(available[0]);
  console.log('Connected:', connection);
}
```

## API Reference

### WalletManager

The main class for managing wallet connections.

```typescript
// Create instance
const walletManager = new WalletManager({
  defaultNetwork: 'mainnet' | 'testnet',
  autoReconnect: boolean,
  reconnectDelay: number,
  preferredWallet?: WalletType
});
```

#### Methods

```typescript
// Connection management
await walletManager.connectWallet(walletType: WalletType)
await walletManager.autoConnect()
await walletManager.disconnect()
walletManager.isConnected(): boolean

// Wallet operations
await walletManager.getAddress(): string
await walletManager.getBalance(): number
await walletManager.getUTXOs(): UTXO[]
await walletManager.signUSPTransaction(psbt: bitcoin.Psbt): bitcoin.Psbt
await walletManager.signMessage(message: string): string
await walletManager.switchNetwork(network: 'mainnet' | 'testnet')

// Utility methods
walletManager.detectAvailableWallets(): WalletType[]
walletManager.getCurrentConnection(): WalletConnection | null
walletManager.previewTransaction(psbt: bitcoin.Psbt): TransactionPreview
```

### Events

```typescript
walletManager.on('wallet-connected', (connection: WalletConnection) => {
  console.log('Wallet connected:', connection);
});

walletManager.on('wallet-disconnected', () => {
  console.log('Wallet disconnected');
});

walletManager.on('account-changed', (address: string) => {
  console.log('Account changed:', address);
});

walletManager.on('network-changed', (network: 'mainnet' | 'testnet') => {
  console.log('Network changed:', network);
});

walletManager.on('error', (error: WalletError) => {
  console.error('Wallet error:', error);
});
```

## USP Integration Example

```typescript
import { WalletManager } from '@usp/wallet';
import { UTXOTransactionBuilder } from '@usp/core';

const walletManager = new WalletManager();
const transactionBuilder = new UTXOTransactionBuilder('testnet');

// Connect to wallet
await walletManager.connectWallet(WalletType.XVERSE);

// Get wallet address and UTXOs
const address = await walletManager.getAddress();
const utxos = await walletManager.getUTXOs();

// Create USP data
const uspData = {
  protocol: 'USP/1.0',
  mode: 'SIMPLE',
  timestamp: Date.now(),
  artwork: {
    title: 'My Digital Art',
    artist: 'Artist Name',
    year: 2024,
    thumbnail: Buffer.from('image data'),
    metadata: {
      title: 'My Digital Art',
      artist: 'Artist Name', 
      year: 2024,
      hash_original: 'abc123...',
      type: 'image',
      description: 'A beautiful digital artwork'
    }
  }
};

// Build transaction
const psbt = await transactionBuilder.buildUSPTransaction(
  uspData,
  utxos,
  address
);

// Preview before signing
const preview = await walletManager.previewTransaction(psbt);
console.log('Transaction preview:', preview);

// Sign with wallet
const signedPsbt = await walletManager.signUSPTransaction(psbt);

// Broadcast (using transaction builder)
const txid = await transactionBuilder.signAndBroadcast(signedPsbt);
console.log('Transaction broadcast:', txid);
```

## Error Handling

The wallet integration provides detailed error information:

```typescript
try {
  await walletManager.connectWallet(WalletType.XVERSE);
} catch (error) {
  switch (error.code) {
    case 'USER_REJECTED':
      console.log('User rejected the connection');
      break;
    case 'WALLET_LOCKED':
      console.log('Please unlock your wallet');
      break;
    case 'CONNECTION_FAILED':
      console.log('Failed to connect to wallet');
      break;
    default:
      console.error('Unexpected error:', error);
  }
}
```

## Wallet-Specific Features

### Xverse
- Full Bitcoin support
- UTXO management
- Both mainnet and testnet
- Message signing
- Event listening

### Leather (Hiro)
- Bitcoin and Stacks support
- PSBT signing
- Native segwit addresses
- Message signing (BIP322)

### UniSat
- Bitcoin-native wallet
- Ordinals support
- BIP322 message signing
- Network switching

## Development

```bash
# Install dependencies
npm install

# Build
npm run build

# Watch mode
npm run dev

# Run tests
npm run test

# Type checking
npm run type-check
```

## Browser Compatibility

The wallet integration works in modern browsers that support:
- ES2020
- WebCrypto API
- LocalStorage
- EventTarget/EventEmitter

## Security Considerations

- **Never store private keys**: The library only interacts with wallet interfaces
- **Validate all inputs**: All addresses and transaction data are validated
- **User confirmation**: All signing operations require user approval
- **Secure communication**: Uses wallet-provided secure channels
- **Rate limiting**: Built-in protection against rapid signing requests

## Contributing

1. Fork the repository
2. Create a feature branch
3. Add wallet provider in `src/providers/`
4. Update types and wallet manager
5. Add tests
6. Submit pull request

### Adding New Wallet

To add support for a new wallet:

1. Create provider class extending `BaseWalletProvider`
2. Implement all required methods
3. Add wallet type to `WalletType` enum
4. Register in `WalletManager.initializeProviders()`
5. Update detection logic in `utils.ts`
6. Add tests and documentation

## License

MIT License - see LICENSE file for details.