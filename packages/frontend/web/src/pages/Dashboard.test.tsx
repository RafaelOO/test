import React from 'react';
import { render, screen } from '@testing-library/react';
import Dashboard from './Dashboard';

// Mock the API service
jest.mock('../services/api', () => ({
  UniversalStampsAPI: {
    getUserStamps: jest.fn().mockResolvedValue([]),
    getModeRecommendation: jest.fn().mockResolvedValue({
      recommendedMode: 'BALANCED',
      confidence: 0.8,
      reasoning: 'Test recommendation',
      costComparison: {
        instant: { btc: 0.0005, usd: 25, time: '10-30 minutes' },
        efficient: { btc: 0.0001, usd: 6, time: '1-6 hours' },
        balanced: { btc: 0.0002, usd: 12, time: '30-90 minutes' },
      },
    }),
    createStamp: jest.fn().mockResolvedValue({
      txid: 'test-txid',
      status: 'pending',
      cost: { btc: 0.0002, usd: 12 },
      estimatedConfirmationTime: '30-90 minutes',
      stampData: {
        imageHash: 'test-hash',
        metadata: {},
        blockchainProof: 'test-proof',
      },
    }),
    getTransactionStatus: jest.fn().mockResolvedValue({
      txid: 'test-txid',
      status: 'pending',
      confirmations: 0,
    }),
  },
}));

describe('Dashboard', () => {
  test('renders dashboard with initial connect step', () => {
    render(<Dashboard />);
    
    expect(screen.getByText('Universal Stamps Protocol')).toBeInTheDocument();
    expect(screen.getByText('Permanent artwork protection on Bitcoin blockchain')).toBeInTheDocument();
    expect(screen.getByText('Connect')).toBeInTheDocument();
  });

  test('displays progress bar', () => {
    render(<Dashboard />);
    
    const progressBar = document.querySelector('.progress-bar');
    expect(progressBar).toBeInTheDocument();
    
    const stepLabels = screen.getAllByText(/Connect|Upload|Configure|Process/);
    expect(stepLabels.length).toBeGreaterThan(0);
  });

  test('shows wallet connection component initially', () => {
    render(<Dashboard />);
    
    expect(screen.getByText('Connect Your Bitcoin Wallet')).toBeInTheDocument();
    expect(screen.getByText('Choose a Bitcoin wallet to securely create and manage your Universal Stamps')).toBeInTheDocument();
  });
});