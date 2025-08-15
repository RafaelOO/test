import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import TransactionStatus, { TransactionStatusData } from './TransactionStatus';

// Mock timers for testing
jest.useFakeTimers();

describe('TransactionStatus', () => {
  const mockOnRefresh = jest.fn();
  const mockOnDownloadCertificate = jest.fn();

  const pendingTransaction: TransactionStatusData = {
    txid: '0x123abc',
    status: 'pending',
    confirmations: 0,
    timestamp: new Date().toISOString(),
    estimatedConfirmationTime: '10 minutes',
    networkFee: {
      btc: 0.0001,
      usd: 5
    }
  };

  const confirmedTransaction: TransactionStatusData = {
    txid: '0x456def',
    status: 'confirmed',
    confirmations: 6,
    blockHeight: 750000,
    timestamp: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
    networkFee: {
      btc: 0.0002,
      usd: 10
    },
    stampData: {
      imageHash: 'hash123',
      metadata: { title: 'Test Art' },
      blockchainProof: 'proof123'
    }
  };

  const failedTransaction: TransactionStatusData = {
    txid: '0x789ghi',
    status: 'failed',
    confirmations: 0,
    error: 'Insufficient funds',
    timestamp: new Date().toISOString()
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.clearAllTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  describe('Basic Rendering', () => {
    test('renders transaction ID', () => {
      render(<TransactionStatus transaction={pendingTransaction} onRefresh={mockOnRefresh} />);
      expect(screen.getByText(/0x123abc/)).toBeInTheDocument();
    });

    test('displays correct status icon for pending', () => {
      render(<TransactionStatus transaction={pendingTransaction} onRefresh={mockOnRefresh} />);
      expect(screen.getByText('🟡')).toBeInTheDocument();
    });

    test('displays correct status icon for confirmed', () => {
      render(<TransactionStatus transaction={confirmedTransaction} onRefresh={mockOnRefresh} />);
      expect(screen.getByText('✅')).toBeInTheDocument();
    });

    test('displays correct status icon for failed', () => {
      render(<TransactionStatus transaction={failedTransaction} onRefresh={mockOnRefresh} />);
      expect(screen.getByText('❌')).toBeInTheDocument();
    });

    test('shows confirmations count', () => {
      render(<TransactionStatus transaction={confirmedTransaction} onRefresh={mockOnRefresh} />);
      expect(screen.getByText(/6 confirmations/i)).toBeInTheDocument();
    });

    test('shows block height when available', () => {
      render(<TransactionStatus transaction={confirmedTransaction} onRefresh={mockOnRefresh} />);
      expect(screen.getByText(/750000/)).toBeInTheDocument();
    });

    test('displays error message for failed transactions', () => {
      render(<TransactionStatus transaction={failedTransaction} onRefresh={mockOnRefresh} />);
      expect(screen.getByText('Insufficient funds')).toBeInTheDocument();
    });
  });

  describe('Time Elapsed Display', () => {
    test('shows "Just now" for recent transactions', () => {
      const recentTx = {
        ...pendingTransaction,
        timestamp: new Date().toISOString()
      };
      render(<TransactionStatus transaction={recentTx} onRefresh={mockOnRefresh} />);
      expect(screen.getByText(/Just now/)).toBeInTheDocument();
    });

    test('shows minutes for transactions less than an hour old', () => {
      const minutesAgoTx = {
        ...pendingTransaction,
        timestamp: new Date(Date.now() - 15 * 60 * 1000).toISOString() // 15 minutes ago
      };
      render(<TransactionStatus transaction={minutesAgoTx} onRefresh={mockOnRefresh} />);
      expect(screen.getByText(/15m ago/)).toBeInTheDocument();
    });

    test('shows hours for transactions less than a day old', () => {
      const hoursAgoTx = {
        ...pendingTransaction,
        timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString() // 2 hours ago
      };
      render(<TransactionStatus transaction={hoursAgoTx} onRefresh={mockOnRefresh} />);
      expect(screen.getByText(/2h.*ago/)).toBeInTheDocument();
    });

    test('updates time elapsed periodically', () => {
      const tx = {
        ...pendingTransaction,
        timestamp: new Date(Date.now() - 59 * 60 * 1000).toISOString() // 59 minutes ago
      };
      render(<TransactionStatus transaction={tx} onRefresh={mockOnRefresh} />);
      
      expect(screen.getByText(/59m ago/)).toBeInTheDocument();
      
      // Fast-forward 2 minutes
      act(() => {
        jest.advanceTimersByTime(2 * 60 * 1000);
      });
      
      // Should now show 1h 1m ago
      waitFor(() => expect(screen.getByText(/1h 1m ago/)).toBeInTheDocument());
    });
  });

  describe('Auto Refresh', () => {
    test('auto-refreshes pending transactions', () => {
      render(<TransactionStatus transaction={pendingTransaction} onRefresh={mockOnRefresh} />);
      
      expect(mockOnRefresh).not.toHaveBeenCalled();
      
      act(() => {
        jest.advanceTimersByTime(30000); // 30 seconds
      });
      
      expect(mockOnRefresh).toHaveBeenCalledTimes(1);
      
      act(() => {
        jest.advanceTimersByTime(30000); // Another 30 seconds
      });
      
      expect(mockOnRefresh).toHaveBeenCalledTimes(2);
    });

    test('does not auto-refresh confirmed transactions', () => {
      render(<TransactionStatus transaction={confirmedTransaction} onRefresh={mockOnRefresh} />);
      
      act(() => {
        jest.advanceTimersByTime(60000);
      });
      
      expect(mockOnRefresh).not.toHaveBeenCalled();
    });

    test('does not auto-refresh failed transactions', () => {
      render(<TransactionStatus transaction={failedTransaction} onRefresh={mockOnRefresh} />);
      
      act(() => {
        jest.advanceTimersByTime(60000);
      });
      
      expect(mockOnRefresh).not.toHaveBeenCalled();
    });

    test('respects custom refresh interval', () => {
      render(
        <TransactionStatus 
          transaction={pendingTransaction} 
          onRefresh={mockOnRefresh}
          refreshInterval={10000} // 10 seconds
        />
      );
      
      act(() => {
        jest.advanceTimersByTime(10000);
      });
      
      expect(mockOnRefresh).toHaveBeenCalledTimes(1);
    });

    test('can disable auto-refresh', () => {
      render(
        <TransactionStatus 
          transaction={pendingTransaction} 
          onRefresh={mockOnRefresh}
          autoRefresh={false}
        />
      );
      
      act(() => {
        jest.advanceTimersByTime(60000);
      });
      
      expect(mockOnRefresh).not.toHaveBeenCalled();
    });
  });

  describe('Manual Refresh', () => {
    test('calls onRefresh when refresh button is clicked', () => {
      render(<TransactionStatus transaction={pendingTransaction} onRefresh={mockOnRefresh} />);
      
      const refreshButton = screen.getByRole('button', { name: /refresh/i });
      fireEvent.click(refreshButton);
      
      expect(mockOnRefresh).toHaveBeenCalledTimes(1);
    });

    test('shows loading state when refreshing', () => {
      render(
        <TransactionStatus 
          transaction={pendingTransaction} 
          onRefresh={mockOnRefresh}
          isRefreshing={true}
        />
      );
      
      expect(screen.getByText(/refreshing/i)).toBeInTheDocument();
    });

    test('disables refresh button while refreshing', () => {
      render(
        <TransactionStatus 
          transaction={pendingTransaction} 
          onRefresh={mockOnRefresh}
          isRefreshing={true}
        />
      );
      
      const refreshButton = screen.getByRole('button', { name: /refresh/i });
      expect(refreshButton).toBeDisabled();
    });
  });

  describe('Certificate Download', () => {
    test('shows download certificate button for confirmed transactions', () => {
      render(
        <TransactionStatus 
          transaction={confirmedTransaction} 
          onRefresh={mockOnRefresh}
          onDownloadCertificate={mockOnDownloadCertificate}
        />
      );
      
      expect(screen.getByRole('button', { name: /download certificate/i })).toBeInTheDocument();
    });

    test('hides download button for pending transactions', () => {
      render(
        <TransactionStatus 
          transaction={pendingTransaction} 
          onRefresh={mockOnRefresh}
          onDownloadCertificate={mockOnDownloadCertificate}
        />
      );
      
      expect(screen.queryByRole('button', { name: /download certificate/i })).not.toBeInTheDocument();
    });

    test('calls onDownloadCertificate when button is clicked', () => {
      render(
        <TransactionStatus 
          transaction={confirmedTransaction} 
          onRefresh={mockOnRefresh}
          onDownloadCertificate={mockOnDownloadCertificate}
        />
      );
      
      const downloadButton = screen.getByRole('button', { name: /download certificate/i });
      fireEvent.click(downloadButton);
      
      expect(mockOnDownloadCertificate).toHaveBeenCalledTimes(1);
    });
  });

  describe('Network Fee Display', () => {
    test('displays network fee in BTC and USD', () => {
      render(<TransactionStatus transaction={confirmedTransaction} onRefresh={mockOnRefresh} />);
      
      expect(screen.getByText(/0.0002 BTC/)).toBeInTheDocument();
      expect(screen.getByText(/\$10/)).toBeInTheDocument();
    });

    test('handles missing network fee gracefully', () => {
      const txWithoutFee = {
        ...pendingTransaction,
        networkFee: undefined
      };
      render(<TransactionStatus transaction={txWithoutFee} onRefresh={mockOnRefresh} />);
      
      expect(screen.queryByText(/BTC/)).not.toBeInTheDocument();
    });
  });

  describe('Stamp Data Display', () => {
    test('displays stamp data for confirmed transactions', () => {
      render(<TransactionStatus transaction={confirmedTransaction} onRefresh={mockOnRefresh} />);
      
      expect(screen.getByText(/hash123/)).toBeInTheDocument();
      expect(screen.getByText(/Test Art/)).toBeInTheDocument();
    });

    test('hides stamp data section for pending transactions', () => {
      render(<TransactionStatus transaction={pendingTransaction} onRefresh={mockOnRefresh} />);
      
      expect(screen.queryByText(/Image Hash/i)).not.toBeInTheDocument();
    });
  });

  describe('Estimated Confirmation Time', () => {
    test('shows estimated confirmation time for pending transactions', () => {
      render(<TransactionStatus transaction={pendingTransaction} onRefresh={mockOnRefresh} />);
      
      expect(screen.getByText(/10 minutes/)).toBeInTheDocument();
    });

    test('hides estimated time for confirmed transactions', () => {
      render(<TransactionStatus transaction={confirmedTransaction} onRefresh={mockOnRefresh} />);
      
      expect(screen.queryByText(/estimated.*time/i)).not.toBeInTheDocument();
    });
  });

  describe('Progress Bar', () => {
    test('shows progress bar for pending transactions', () => {
      const { container } = render(<TransactionStatus transaction={pendingTransaction} onRefresh={mockOnRefresh} />);
      
      expect(container.querySelector('.progress-bar')).toBeInTheDocument();
    });

    test('shows full progress bar for confirmed transactions', () => {
      const { container } = render(<TransactionStatus transaction={confirmedTransaction} onRefresh={mockOnRefresh} />);
      
      const progressBar = container.querySelector('.progress-bar');
      expect(progressBar).toHaveClass('complete');
    });

    test('shows partial progress based on confirmations', () => {
      const partiallyConfirmed = {
        ...pendingTransaction,
        confirmations: 3
      };
      const { container } = render(<TransactionStatus transaction={partiallyConfirmed} onRefresh={mockOnRefresh} />);
      
      const progressBar = container.querySelector('.progress-bar');
      expect(progressBar).toHaveStyle('width: 50%'); // 3 out of 6 confirmations
    });
  });

  describe('Edge Cases', () => {
    test('handles missing timestamp gracefully', () => {
      const txWithoutTimestamp = {
        ...pendingTransaction,
        timestamp: undefined
      };
      render(<TransactionStatus transaction={txWithoutTimestamp} onRefresh={mockOnRefresh} />);
      
      expect(screen.queryByText(/ago/)).not.toBeInTheDocument();
    });

    test('handles missing block height', () => {
      const txWithoutBlockHeight = {
        ...confirmedTransaction,
        blockHeight: undefined
      };
      render(<TransactionStatus transaction={txWithoutBlockHeight} onRefresh={mockOnRefresh} />);
      
      expect(screen.queryByText(/Block:/)).not.toBeInTheDocument();
    });

    test('cleans up intervals on unmount', () => {
      const { unmount } = render(<TransactionStatus transaction={pendingTransaction} onRefresh={mockOnRefresh} />);
      
      unmount();
      
      act(() => {
        jest.advanceTimersByTime(60000);
      });
      
      // Should not call refresh after unmount
      expect(mockOnRefresh).not.toHaveBeenCalled();
    });
  });
});