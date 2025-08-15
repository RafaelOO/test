import React, { useState, useEffect } from 'react';
import './TransactionStatus.css';

export interface TransactionStatusData {
  txid: string;
  status: 'pending' | 'confirmed' | 'failed';
  confirmations: number;
  blockHeight?: number;
  timestamp?: string;
  error?: string;
  estimatedConfirmationTime?: string;
  networkFee?: {
    btc: number;
    usd: number;
  };
  stampData?: {
    imageHash: string;
    metadata: any;
    blockchainProof: string;
  };
}

interface TransactionStatusProps {
  transaction: TransactionStatusData;
  onRefresh: () => void;
  onDownloadCertificate?: () => void;
  isRefreshing?: boolean;
  autoRefresh?: boolean;
  refreshInterval?: number;
}

const TransactionStatus: React.FC<TransactionStatusProps> = ({
  transaction,
  onRefresh,
  onDownloadCertificate,
  isRefreshing = false,
  autoRefresh = true,
  refreshInterval = 30000, // 30 seconds
}) => {
  const [timeElapsed, setTimeElapsed] = useState<string>('');
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(autoRefresh);

  // Auto-refresh effect
  useEffect(() => {
    if (!autoRefreshEnabled || transaction.status === 'confirmed' || transaction.status === 'failed') {
      return;
    }

    const interval = setInterval(() => {
      onRefresh();
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [autoRefreshEnabled, transaction.status, refreshInterval, onRefresh]);

  // Time elapsed calculation
  useEffect(() => {
    if (!transaction.timestamp) return;

    const calculateTimeElapsed = () => {
      const now = new Date();
      const txTime = new Date(transaction.timestamp!);
      const elapsed = now.getTime() - txTime.getTime();

      const minutes = Math.floor(elapsed / (1000 * 60));
      const hours = Math.floor(minutes / 60);
      const days = Math.floor(hours / 24);

      if (days > 0) {
        setTimeElapsed(`${days}d ${hours % 24}h ago`);
      } else if (hours > 0) {
        setTimeElapsed(`${hours}h ${minutes % 60}m ago`);
      } else if (minutes > 0) {
        setTimeElapsed(`${minutes}m ago`);
      } else {
        setTimeElapsed('Just now');
      }
    };

    calculateTimeElapsed();
    const interval = setInterval(calculateTimeElapsed, 60000); // Update every minute

    return () => clearInterval(interval);
  }, [transaction.timestamp]);

  // Get status icon and color
  const getStatusIcon = (): string => {
    switch (transaction.status) {
      case 'pending':
        return '🟡';
      case 'confirmed':
        return '✅';
      case 'failed':
        return '❌';
      default:
        return '⏳';
    }
  };

  const getStatusColor = (): string => {
    switch (transaction.status) {
      case 'pending':
        return 'status-pending';
      case 'confirmed':
        return 'status-confirmed';
      case 'failed':
        return 'status-failed';
      default:
        return 'status-pending';
    }
  };

  // Get status description
  const getStatusDescription = (): string => {
    switch (transaction.status) {
      case 'pending':
        return `Waiting for confirmations (${transaction.confirmations}/6)`;
      case 'confirmed':
        return 'Successfully stamped on Bitcoin blockchain';
      case 'failed':
        return transaction.error || 'Transaction failed';
      default:
        return 'Processing...';
    }
  };

  // Get progress percentage
  const getProgressPercentage = (): number => {
    switch (transaction.status) {
      case 'pending':
        return Math.min((transaction.confirmations / 6) * 100, 99);
      case 'confirmed':
        return 100;
      case 'failed':
        return 0;
      default:
        return 0;
    }
  };

  // Format transaction ID
  const formatTxId = (txid: string): string => {
    return `${txid.slice(0, 8)}...${txid.slice(-8)}`;
  };

  // Copy to clipboard
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      // You could add a toast notification here
    });
  };

  return (
    <div className={`transaction-status ${getStatusColor()}`}>
      <div className="status-header">
        <div className="status-icon-container">
          <span className="status-icon">{getStatusIcon()}</span>
          {transaction.status === 'pending' && (
            <div className="status-spinner"></div>
          )}
        </div>
        <div className="status-info">
          <h3 className="status-title">
            {transaction.status.charAt(0).toUpperCase() + transaction.status.slice(1)}
          </h3>
          <p className="status-description">
            {getStatusDescription()}
          </p>
          {timeElapsed && (
            <p className="status-time">
              {timeElapsed}
            </p>
          )}
        </div>
        <div className="status-actions">
          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="refresh-button"
            title="Refresh status"
          >
            {isRefreshing ? (
              <div className="loading-spinner" />
            ) : (
              '🔄'
            )}
          </button>
          {autoRefresh && transaction.status === 'pending' && (
            <button
              onClick={() => setAutoRefreshEnabled(!autoRefreshEnabled)}
              className={`auto-refresh-toggle ${autoRefreshEnabled ? 'active' : ''}`}
              title={`${autoRefreshEnabled ? 'Disable' : 'Enable'} auto-refresh`}
            >
              {autoRefreshEnabled ? '🔄' : '⏸️'}
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      {transaction.status !== 'failed' && (
        <div className="progress-container">
          <div className="progress-bar">
            <div 
              className="progress-fill"
              style={{ width: `${getProgressPercentage()}%` }}
            />
          </div>
          <div className="progress-text">
            {transaction.status === 'confirmed' ? (
              'Complete'
            ) : (
              `${transaction.confirmations}/6 confirmations`
            )}
          </div>
        </div>
      )}

      {/* Transaction Details */}
      <div className="transaction-details">
        <div className="detail-row">
          <span className="detail-label">Transaction ID:</span>
          <div className="detail-value">
            <span className="txid-short">{formatTxId(transaction.txid)}</span>
            <button
              onClick={() => copyToClipboard(transaction.txid)}
              className="copy-button"
              title="Copy full transaction ID"
            >
              📋
            </button>
          </div>
        </div>

        {transaction.blockHeight && (
          <div className="detail-row">
            <span className="detail-label">Block Height:</span>
            <span className="detail-value">{transaction.blockHeight.toLocaleString()}</span>
          </div>
        )}

        {transaction.networkFee && (
          <div className="detail-row">
            <span className="detail-label">Network Fee:</span>
            <span className="detail-value">
              {transaction.networkFee.btc.toFixed(6)} BTC 
              <span className="fee-usd">(${transaction.networkFee.usd.toFixed(2)})</span>
            </span>
          </div>
        )}

        {transaction.estimatedConfirmationTime && transaction.status === 'pending' && (
          <div className="detail-row">
            <span className="detail-label">Est. Completion:</span>
            <span className="detail-value">{transaction.estimatedConfirmationTime}</span>
          </div>
        )}
      </div>

      {/* External Links */}
      <div className="external-links">
        <a
          href={`https://mempool.space/tx/${transaction.txid}`}
          target="_blank"
          rel="noopener noreferrer"
          className="explorer-link"
        >
          View on Block Explorer →
        </a>
      </div>

      {/* Error Details */}
      {transaction.status === 'failed' && transaction.error && (
        <div className="error-details">
          <h4>Error Details:</h4>
          <p>{transaction.error}</p>
          <div className="error-actions">
            <button onClick={onRefresh} className="retry-button">
              Try Again
            </button>
          </div>
        </div>
      )}

      {/* Success Actions */}
      {transaction.status === 'confirmed' && (
        <div className="success-actions">
          <div className="success-message">
            <h4>🎉 Your artwork is now permanently protected!</h4>
            <p>
              Your Universal Stamp has been successfully recorded on the Bitcoin blockchain 
              and is now immutable proof of your intellectual property.
            </p>
          </div>
          
          {onDownloadCertificate && (
            <button
              onClick={onDownloadCertificate}
              className="certificate-button"
            >
              📄 Download Certificate
            </button>
          )}
          
          <div className="sharing-options">
            <button
              onClick={() => copyToClipboard(`https://universalstamps.org/verify/${transaction.txid}`)}
              className="share-button"
            >
              📋 Copy Verification Link
            </button>
            <button
              onClick={() => {
                if (navigator.share) {
                  navigator.share({
                    title: 'Universal Stamp Verification',
                    text: 'My artwork is now protected on the Bitcoin blockchain!',
                    url: `https://universalstamps.org/verify/${transaction.txid}`,
                  });
                }
              }}
              className="share-button"
            >
              📤 Share Proof
            </button>
          </div>
        </div>
      )}

      {/* Auto-refresh indicator */}
      {autoRefreshEnabled && transaction.status === 'pending' && (
        <div className="auto-refresh-indicator">
          <span className="refresh-icon">🔄</span>
          Auto-refreshing every {refreshInterval / 1000}s
        </div>
      )}
    </div>
  );
};

export default TransactionStatus;