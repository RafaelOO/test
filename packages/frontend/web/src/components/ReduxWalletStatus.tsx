/**
 * Redux-integrated Wallet Status Component
 * Demonstrates how to use Redux state and actions in components
 */

import React, { useEffect } from 'react';
import { useAppSelector, useAppDispatch } from '../store';
import {
  fetchAvailableProviders,
  connectWallet,
  disconnectWallet,
  fetchBalance,
  selectWalletConnected,
  selectWalletProvider,
  selectWalletAddress,
  selectWalletBalance,
  selectWalletProviders,
  selectInstalledProviders,
  selectWalletConnectionState,
  selectWalletSummary
} from '../store/wallet/walletSlice';
import './ReduxWalletStatus.css';

interface ReduxWalletStatusProps {
  showProviders?: boolean;
  autoConnect?: boolean;
}

const ReduxWalletStatus: React.FC<ReduxWalletStatusProps> = ({
  showProviders = true,
  autoConnect = false
}) => {
  const dispatch = useAppDispatch();

  // Select wallet state from Redux
  const isConnected = useAppSelector(selectWalletConnected);
  const provider = useAppSelector(selectWalletProvider);
  const address = useAppSelector(selectWalletAddress);
  const balance = useAppSelector(selectWalletBalance);
  const providers = useAppSelector(selectWalletProviders);
  const installedProviders = useAppSelector(selectInstalledProviders);
  const connectionState = useAppSelector(selectWalletConnectionState);
  const walletSummary = useAppSelector(selectWalletSummary);

  // Load available providers on component mount
  useEffect(() => {
    dispatch(fetchAvailableProviders());
  }, [dispatch]);

  // Auto-connect if requested and providers are available
  useEffect(() => {
    if (autoConnect && !isConnected && installedProviders.length > 0 && !connectionState.isConnecting) {
      handleConnect(installedProviders[0].id);
    }
  }, [autoConnect, isConnected, installedProviders, connectionState.isConnecting]);

  // Refresh balance periodically when connected
  useEffect(() => {
    if (isConnected && address) {
      const interval = setInterval(() => {
        dispatch(fetchBalance(address));
      }, 30000); // Refresh every 30 seconds

      return () => clearInterval(interval);
    }
  }, [isConnected, address, dispatch]);

  // Handle wallet connection
  const handleConnect = async (providerId: string) => {
    try {
      await dispatch(connectWallet({ providerId })).unwrap();
    } catch (error) {
      console.error('Failed to connect wallet:', error);
    }
  };

  // Handle wallet disconnection
  const handleDisconnect = async () => {
    try {
      await dispatch(disconnectWallet()).unwrap();
    } catch (error) {
      console.error('Failed to disconnect wallet:', error);
    }
  };

  // Handle balance refresh
  const handleRefreshBalance = () => {
    if (address) {
      dispatch(fetchBalance(address));
    }
  };

  // Render connection status indicator
  const renderStatusIndicator = () => {
    switch (walletSummary.status) {
      case 'connecting':
        return <div className="status-indicator connecting" title="Connecting...">⟳</div>;
      case 'connected':
        return <div className="status-indicator connected" title="Connected">✓</div>;
      case 'error':
        return <div className="status-indicator error" title="Connection error">⚠</div>;
      default:
        return <div className="status-indicator disconnected" title="Disconnected">○</div>;
    }
  };

  // Render wallet providers
  const renderProviders = () => {
    if (!showProviders || providers.length === 0) return null;

    return (
      <div className="wallet-providers">
        <h4>Available Wallets:</h4>
        <div className="provider-list">
          {providers.map((provider) => (
            <button
              key={provider.id}
              className={`provider-button ${provider.installed ? 'available' : 'not-installed'} ${
                provider.connected ? 'connected' : ''
              }`}
              onClick={() => handleConnect(provider.id)}
              disabled={!provider.installed || connectionState.isConnecting}
              title={
                !provider.installed
                  ? `${provider.name} is not installed`
                  : provider.connected
                  ? `${provider.name} is connected`
                  : `Connect with ${provider.name}`
              }
            >
              <img src={provider.icon} alt={provider.name} className="provider-icon" />
              <span className="provider-name">{provider.name}</span>
              {!provider.installed && <span className="not-installed-badge">Not Installed</span>}
              {provider.connected && <span className="connected-badge">Connected</span>}
            </button>
          ))}
        </div>
      </div>
    );
  };

  // Render connected wallet info
  const renderWalletInfo = () => {
    if (!isConnected || !provider) return null;

    return (
      <div className="wallet-info">
        <div className="wallet-header">
          <img src={provider.icon} alt={provider.name} className="wallet-icon" />
          <div className="wallet-details">
            <div className="wallet-name">{provider.name}</div>
            <div className="wallet-address">{walletSummary.addressShort}</div>
          </div>
          {renderStatusIndicator()}
        </div>

        {balance && (
          <div className="wallet-balance">
            <div className="balance-section">
              <label>Total Balance:</label>
              <span className="balance-value">{walletSummary.balanceFormatted}</span>
            </div>
            <div className="balance-breakdown">
              <div className="balance-item">
                <span>Confirmed:</span>
                <span>{balance.confirmed.toFixed(6)} BTC</span>
              </div>
              <div className="balance-item">
                <span>Unconfirmed:</span>
                <span>{balance.unconfirmed.toFixed(6)} BTC</span>
              </div>
            </div>
            <button 
              className="refresh-button"
              onClick={handleRefreshBalance}
              title="Refresh balance"
            >
              ⟳ Refresh
            </button>
          </div>
        )}

        <div className="wallet-actions">
          <button 
            className="disconnect-button"
            onClick={handleDisconnect}
          >
            Disconnect
          </button>
        </div>
      </div>
    );
  };

  // Render connection errors
  const renderErrors = () => {
    if (!connectionState.hasError) return null;

    return (
      <div className="connection-error">
        <p>Connection failed. {connectionState.canRetry && 'Please try again.'}</p>
        {connectionState.attempts > 1 && (
          <p>Attempts: {connectionState.attempts}/3</p>
        )}
      </div>
    );
  };

  return (
    <div className="redux-wallet-status">
      <div className="wallet-status-header">
        <h3>Wallet Status</h3>
        {renderStatusIndicator()}
      </div>

      {renderErrors()}

      {isConnected ? renderWalletInfo() : renderProviders()}

      {/* Debug info (only in development) */}
      {process.env.NODE_ENV === 'development' && (
        <details className="debug-info">
          <summary>Debug Info</summary>
          <pre>{JSON.stringify({
            isConnected,
            provider: provider?.name,
            address: walletSummary.addressShort,
            balance: balance?.total,
            connectionState,
            installedProviders: installedProviders.length
          }, null, 2)}</pre>
        </details>
      )}
    </div>
  );
};

export default ReduxWalletStatus;