import React, { useEffect } from 'react';
import './WalletConnect.css';
import { useWallet, WalletType } from '../hooks/useWallet';

export interface ConnectedWallet {
  address: string;
  walletType: WalletType;
  network: 'mainnet' | 'testnet';
}

interface WalletConnectProps {
  onWalletConnected?: (connection: ConnectedWallet) => void;
  onWalletDisconnected?: () => void;
  onContinueToUpload?: () => void;
  showContinueButton?: boolean;
}

// Helper functions for wallet information
const getWalletDisplayName = (walletType: WalletType): string => {
  const names: Record<WalletType, string> = {
    [WalletType.XVERSE]: 'Xverse',
    [WalletType.LEATHER]: 'Leather',
    [WalletType.UNISAT]: 'UniSat',
    [WalletType.OKX]: 'OKX Wallet',
    [WalletType.ORDINALS_WALLET]: 'Ordinals Wallet'
  };
  return names[walletType] || walletType;
};

const getWalletDownloadUrl = (walletType: WalletType): string => {
  const urls: Record<WalletType, string> = {
    [WalletType.XVERSE]: 'https://xverse.app/',
    [WalletType.LEATHER]: 'https://leather.io/',
    [WalletType.UNISAT]: 'https://unisat.io/',
    [WalletType.OKX]: 'https://okx.com/web3',
    [WalletType.ORDINALS_WALLET]: 'https://ordinalswallet.com/'
  };
  return urls[walletType] || '#';
};

const formatAddress = (address: string): string => {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
};

// Wallet information for UI display
const WALLET_INFO: Record<WalletType, { icon: string; description: string; features: string[] }> = {
  [WalletType.XVERSE]: {
    icon: '🟢',
    description: 'Bitcoin & Ordinals wallet with multi-account support',
    features: ['Ordinals', 'Multi-account', 'Hardware support']
  },
  [WalletType.LEATHER]: {
    icon: '🟤',
    description: 'Open-source Bitcoin wallet with Stacks integration',
    features: ['Open source', 'Stacks', 'Privacy focused']
  },
  [WalletType.UNISAT]: {
    icon: '🟡',
    description: 'Bitcoin wallet with Ordinals and BRC-20 support',
    features: ['BRC-20', 'Ordinals', 'Fast transactions']
  },
  [WalletType.OKX]: {
    icon: '🔶',
    description: 'Multi-chain wallet with Bitcoin support',
    features: ['Multi-chain', 'DeFi', 'Trading']
  },
  [WalletType.ORDINALS_WALLET]: {
    icon: '🎨',
    description: 'Specialized wallet for Bitcoin Ordinals',
    features: ['Ordinals', 'NFTs', 'Inscriptions']
  }
};

const WalletConnect: React.FC<WalletConnectProps> = ({
  onWalletConnected,
  onWalletDisconnected,
  onContinueToUpload,
  showContinueButton = true
}) => {
  const {
    isConnected,
    isConnecting,
    connection,
    availableWallets,
    unavailableWallets,
    error,
    lastError,
    currentWalletType,
    balance,
    isLoading,
    connect,
    disconnect,
    clearError,
    getErrorMessage
  } = useWallet();

  // Watch for connection changes and notify parent
  useEffect(() => {
    if (isConnected && connection && currentWalletType && onWalletConnected) {
      console.log('Wallet connected, notifying parent:', connection);
      onWalletConnected({
        address: connection.address,
        walletType: currentWalletType,
        network: connection.network
      });
    }
  }, [isConnected, connection, currentWalletType, onWalletConnected]);

  // Handle wallet connection
  const handleConnect = async (walletType: WalletType) => {
    clearError();
    
    try {
      await connect(walletType);
      // Connection notification now handled by useEffect above
    } catch (error) {
      console.error('Connection failed:', error);
      // Error is handled by the hook
    }
  };

  // Handle wallet disconnection
  const handleDisconnect = async () => {
    try {
      await disconnect();
      
      // Notify parent component
      if (onWalletDisconnected) {
        onWalletDisconnected();
      }
    } catch (error) {
      console.error('Disconnection failed:', error);
    }
  };

  // Format balance for display
  const formatBalance = (satoshis?: number | null): string => {
    if (satoshis === null || satoshis === undefined) return '';
    return `${(satoshis / 100000000).toFixed(8)} BTC`;
  };

  // Remove unused variable

  // Connected state
  if (isConnected && connection && currentWalletType) {
    return (
      <div className="wallet-connected">
        <div className="wallet-info">
          <div className="wallet-header">
            <span className="wallet-icon">✅</span>
            <div className="wallet-details">
              <div className="wallet-name">
                {getWalletDisplayName(currentWalletType)} Connected
              </div>
              <div className="wallet-address">
                {formatAddress(connection.address)}
              </div>
              <div className="wallet-network">
                Network: {connection.network}
              </div>
              {balance !== null && (
                <div className="wallet-balance">
                  Balance: {formatBalance(balance)}
                  {isLoading && <span className="loading-spinner">⏳</span>}
                </div>
              )}
            </div>
          </div>
          <div className="wallet-actions">
            <button 
              className="disconnect-button"
              onClick={handleDisconnect}
              aria-label="Disconnect wallet"
            >
              Disconnect
            </button>
            {showContinueButton && onContinueToUpload && (
              <button 
                className="continue-button primary"
                onClick={onContinueToUpload}
                aria-label="Continue to upload artwork"
              >
                Continue to Upload →
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Connection state
  return (
    <div className="wallet-connect">
      <h3>Connect Your Bitcoin Wallet</h3>
      <p className="wallet-description">
        Choose a Bitcoin wallet to securely create and manage your Universal Stamps
      </p>

      {/* Error Display */}
      {(error || lastError) && (
        <div className="error-message">
          <span className="error-icon">⚠️</span>
          <div className="error-content">
            <div className="error-text">
              {error ? getErrorMessage(error) : lastError}
            </div>
            <button 
              className="error-dismiss"
              onClick={clearError}
              aria-label="Dismiss error"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Global connecting state */}
      {isConnecting && (
        <div className="connecting-overlay">
          <div className="connecting-message">
            <div className="loading-spinner"></div>
            <span>Connecting to wallet...</span>
            <small>Please check your wallet extension and approve the connection</small>
          </div>
        </div>
      )}

      {/* Available Wallets */}
      {availableWallets.length > 0 && (
        <div className="wallet-section">
          <h4>Available Wallets</h4>
          <div className="wallet-options">
            {availableWallets.map((walletType) => {
              const walletInfo = WALLET_INFO[walletType];
              const displayName = getWalletDisplayName(walletType);
              
              return (
                <div key={walletType} className="wallet-option">
                  <button
                    className="wallet-button available"
                    onClick={() => handleConnect(walletType)}
                    disabled={isConnecting}
                    aria-label={`Connect to ${displayName}`}
                  >
                    <div className="wallet-button-content">
                      <span className="wallet-icon">{walletInfo.icon}</span>
                      <div className="wallet-info-text">
                        <div className="wallet-name">{displayName}</div>
                        <div className="wallet-desc">{walletInfo.description}</div>
                        <div className="wallet-features">
                          {walletInfo.features.map((feature, index) => (
                            <span key={index} className="feature-tag">
                              {feature}
                            </span>
                          ))}
                        </div>
                      </div>
                      <span className="connect-arrow">→</span>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Unavailable Wallets */}
      {unavailableWallets.length > 0 && (
        <div className="wallet-section">
          <h4>Install a Wallet</h4>
          <p className="install-description">
            Install one of these Bitcoin wallets to get started:
          </p>
          <div className="wallet-options">
            {unavailableWallets.map((walletType) => {
              const walletInfo = WALLET_INFO[walletType];
              const displayName = getWalletDisplayName(walletType);
              const downloadUrl = getWalletDownloadUrl(walletType);
              
              return (
                <div key={walletType} className="wallet-option">
                  <div className="wallet-button unavailable">
                    <div className="wallet-button-content">
                      <span className="wallet-icon">{walletInfo.icon}</span>
                      <div className="wallet-info-text">
                        <div className="wallet-name">{displayName}</div>
                        <div className="wallet-desc">{walletInfo.description}</div>
                        <div className="wallet-features">
                          {walletInfo.features.map((feature, index) => (
                            <span key={index} className="feature-tag">
                              {feature}
                            </span>
                          ))}
                        </div>
                      </div>
                      <span className="not-installed">Not Installed</span>
                    </div>
                  </div>
                  <div className="install-link">
                    <a 
                      href={downloadUrl}
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="install-button"
                    >
                      Install {displayName} →
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* No Wallets Available */}
      {availableWallets.length === 0 && unavailableWallets.length === 0 && (
        <div className="no-wallets">
          <div className="no-wallets-icon">🔍</div>
          <h4>Searching for wallets...</h4>
          <p>Please wait while we check for available Bitcoin wallets.</p>
        </div>
      )}

      {/* Help Section */}
      <div className="wallet-help">
        <details>
          <summary>Need help choosing a wallet?</summary>
          <div className="help-content">
            <div className="help-section">
              <h5>For Beginners</h5>
              <p>
                <strong>Xverse</strong> offers an intuitive interface and excellent support for Bitcoin and Ordinals.
              </p>
            </div>
            
            <div className="help-section">
              <h5>For Privacy</h5>
              <p>
                <strong>Leather</strong> is open-source and privacy-focused with strong security features.
              </p>
            </div>
            
            <div className="help-section">
              <h5>For Ordinals & NFTs</h5>
              <p>
                <strong>UniSat</strong> provides excellent support for Ordinals, BRC-20 tokens, and inscriptions.
              </p>
            </div>
            
            <div className="help-section">
              <h5>Security Tips</h5>
              <ul>
                <li>Only download wallets from official websites</li>
                <li>Always verify wallet authenticity before installing</li>
                <li>Never share your seed phrase with anyone</li>
                <li>Use hardware wallets for large amounts</li>
              </ul>
            </div>
          </div>
        </details>
      </div>

      {/* Connection Status Debug (Development only) */}
      {process.env.NODE_ENV === 'development' && (
        <div className="debug-info">
          <details>
            <summary>Debug Information</summary>
            <pre>
              {JSON.stringify({
                availableWallets,
                unavailableWallets,
                isConnected,
                isConnecting,
                currentWalletType,
                hasConnection: !!connection,
                balance,
                isLoading,
                hasError: !!error
              }, null, 2)}
            </pre>
          </details>
        </div>
      )}
    </div>
  );
};

export default WalletConnect;
export type { WalletConnectProps };