import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';

// Mock the UniversalStampsAPI
jest.mock('./services/api', () => ({
  UniversalStampsAPI: {
    createStamp: jest.fn(),
    getTransactionStatus: jest.fn(),
    getModeRecommendation: jest.fn(),
    getUserStamps: jest.fn(),
    verifyStamp: jest.fn(),
    getNetworkStatus: jest.fn(),
  },
  default: {
    createStamp: jest.fn(),
    getTransactionStatus: jest.fn(),
    getModeRecommendation: jest.fn(),
    getUserStamps: jest.fn(),
    verifyStamp: jest.fn(),
    getNetworkStatus: jest.fn(),
  }
}));

// Mock window.XverseProviders, etc. for wallet detection
Object.defineProperty(window, 'XverseProviders', {
  value: undefined,
  writable: true,
});

Object.defineProperty(window, 'LeatherProvider', {
  value: undefined,
  writable: true,
});

Object.defineProperty(window, 'unisat', {
  value: undefined,
  writable: true,
});

test('renders Universal Stamps Protocol title', () => {
  render(<App />);
  const titleElement = screen.getByText(/Universal Stamps Protocol/i);
  expect(titleElement).toBeInTheDocument();
});

test('renders connect wallet step initially', () => {
  render(<App />);
  const connectWalletText = screen.getByText(/Connect Your Bitcoin Wallet/i);
  expect(connectWalletText).toBeInTheDocument();
});

test('renders step indicator', () => {
  render(<App />);
  const step1 = screen.getByText(/1\. Connect Wallet/i);
  const step2 = screen.getByText(/2\. Upload Artwork/i);
  const step3 = screen.getByText(/3\. Select Mode/i);
  const step4 = screen.getByText(/4\. Blockchain Status/i);
  
  expect(step1).toBeInTheDocument();
  expect(step2).toBeInTheDocument();
  expect(step3).toBeInTheDocument();
  expect(step4).toBeInTheDocument();
});
