import React, { useState, useEffect, useCallback } from 'react';
import WalletConnect from '../components/WalletConnect';
import UploadComponent, { ArtworkMetadata } from '../components/UploadComponent';
import ModeSelector, { StampMode } from '../components/ModeSelector';
import TransactionStatus, { TransactionStatusData } from '../components/TransactionStatus';
import UniversalStampsAPI, { ModeRecommendation } from '../services/api';
import './Dashboard.css';

// Use wallet package types instead of local interface
interface ConnectedWallet {
  address: string;
  walletType: string;
  network: string;
}

interface DashboardState {
  currentStep: 'connect' | 'upload' | 'mode' | 'processing' | 'status';
  connectedWallet: ConnectedWallet | null;
  selectedFile: File | null;
  artworkMetadata: {
    title: string;
    description?: string;
    artist: string;
    tags?: string[];
    year: number;
    contentType: string;
    fileSize: number;
    creator?: string;
  } | null;
  selectedMode: StampMode;
  transaction: TransactionStatusData | null;
  isProcessing: boolean;
  error: string | null;
  modeRecommendation: ModeRecommendation | null;
  isLoadingRecommendation: boolean;
  recentStamps: any[];
}

const Dashboard: React.FC = () => {
  const [state, setState] = useState<DashboardState>({
    currentStep: 'connect',
    connectedWallet: null,
    selectedFile: null,
    artworkMetadata: null,
    selectedMode: 'BALANCED',
    transaction: null,
    isProcessing: false,
    error: null,
    modeRecommendation: null,
    isLoadingRecommendation: false,
    recentStamps: [],
  });

  const loadRecentStamps = useCallback(async () => {
    if (!state.connectedWallet) return;
    
    try {
      const stamps = await UniversalStampsAPI.getUserStamps(state.connectedWallet.address);
      setState(prev => ({ ...prev, recentStamps: stamps.slice(0, 5) }));
    } catch (error) {
      console.error('Failed to load recent stamps:', error);
    }
  }, [state.connectedWallet]);

  // Load user's recent stamps when wallet is connected
  useEffect(() => {
    if (state.connectedWallet) {
      loadRecentStamps();
    }
  }, [state.connectedWallet, loadRecentStamps]);

  // Handle wallet connection
  const handleWalletConnected = (wallet: ConnectedWallet) => {
    setState(prev => ({
      ...prev,
      connectedWallet: wallet,
      currentStep: 'upload',
      error: null,
    }));
  };

  // Handle wallet disconnection
  const handleWalletDisconnected = () => {
    setState(prev => ({
      ...prev,
      connectedWallet: null,
      currentStep: 'connect',
      selectedFile: null,
      artworkMetadata: null,
      transaction: null,
      error: null,
      recentStamps: [],
    }));
  };

  // Handle file upload
  const handleUpload = async (file: File, metadata: ArtworkMetadata) => {
    // Transform metadata to match API requirements
    // Create properly typed metadata for API
    const apiMetadata: {
      title: string;
      description?: string;
      artist: string;
      tags?: string[];
      year: number;
      contentType: string;
      fileSize: number;
      creator?: string; // Keep original creator field for reference
    } = {
      title: metadata.title,
      description: metadata.description,
      artist: metadata.creator, // Map creator to artist for API
      tags: metadata.tags,
      year: new Date().getFullYear(),
      contentType: file.type,
      fileSize: file.size,
      creator: metadata.creator, // Keep original for display
    };
    
    setState(prev => ({
      ...prev,
      selectedFile: file,
      artworkMetadata: apiMetadata, // Now properly typed
      currentStep: 'mode',
      error: null,
    }));
  };

  // Get mode recommendation
  const handleGetRecommendation = async (
    fileSize: number, 
    urgency: 'low' | 'medium' | 'high' = 'medium',
    budget: 'low' | 'medium' | 'high' = 'medium'
  ) => {
    if (!fileSize || !state.selectedFile) return;

    setState(prev => ({ ...prev, isLoadingRecommendation: true }));
    
    try {
      const recommendation = await UniversalStampsAPI.getModeRecommendation(
        fileSize,
        state.selectedFile.type,
        urgency,
        budget
      );
      setState(prev => ({
        ...prev,
        modeRecommendation: recommendation,
        selectedMode: recommendation.recommendedMode,
        isLoadingRecommendation: false,
      }));
    } catch (error) {
      console.error('Failed to get recommendation:', error);
      setState(prev => ({ 
        ...prev, 
        isLoadingRecommendation: false,
        error: 'Failed to get smart recommendation. Please select mode manually.',
      }));
    }
  };

  // Handle mode selection
  const handleModeSelect = (mode: StampMode) => {
    setState(prev => ({ ...prev, selectedMode: mode }));
  };

  // Create stamp
  const handleCreateStamp = async () => {
    if (!state.selectedFile || !state.artworkMetadata || !state.connectedWallet) {
      return;
    }

    setState(prev => ({
      ...prev,
      isProcessing: true,
      currentStep: 'processing',
      error: null,
    }));

    try {
      const response = await UniversalStampsAPI.createStamp({
        imageFile: state.selectedFile,
        metadata: state.artworkMetadata,
        mode: state.selectedMode,
        walletAddress: state.connectedWallet.address,
      });

      setState(prev => ({
        ...prev,
        transaction: {
          txid: response.txid,
          status: response.status,
          confirmations: 0,
          timestamp: new Date().toISOString(),
          estimatedConfirmationTime: response.estimatedConfirmationTime,
          networkFee: response.cost,
          stampData: response.stampData,
        },
        currentStep: 'status',
        isProcessing: false,
      }));
    } catch (error: any) {
      console.error('Failed to create stamp:', error);
      setState(prev => ({
        ...prev,
        error: error.message || 'Failed to create stamp',
        isProcessing: false,
        currentStep: 'mode',
      }));
    }
  };

  // Refresh transaction status
  const handleRefreshTransaction = async () => {
    if (!state.transaction) return;

    try {
      const status = await UniversalStampsAPI.getTransactionStatus(state.transaction.txid);
      setState(prev => ({
        ...prev,
        transaction: prev.transaction ? { ...prev.transaction, ...status } : null,
      }));
    } catch (error) {
      console.error('Failed to refresh transaction status:', error);
    }
  };

  // Download certificate
  const handleDownloadCertificate = () => {
    if (!state.transaction || !state.artworkMetadata) return;
    
    const certificateData = {
      artwork: state.artworkMetadata,
      transaction: state.transaction,
      wallet: state.connectedWallet?.address,
      timestamp: new Date().toISOString(),
    };
    
    const dataStr = JSON.stringify(certificateData, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `universal-stamp-certificate-${state.transaction.txid.slice(0, 8)}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  // Reset to upload
  const handleStartOver = () => {
    setState(prev => ({
      ...prev,
      currentStep: 'upload',
      selectedFile: null,
      artworkMetadata: null,
      transaction: null,
      error: null,
      modeRecommendation: null,
    }));
  };

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const getStepProgress = (): number => {
    const steps = ['connect', 'upload', 'mode', 'status'];
    const currentIndex = steps.indexOf(state.currentStep);
    return ((currentIndex + 1) / steps.length) * 100;
  };

  return (
    <div className="dashboard">
      {/* Header */}
      <header className="dashboard-header">
        <div className="header-content">
          <div className="logo-section">
            <h1 className="dashboard-title">Universal Stamps Protocol</h1>
            <p className="dashboard-subtitle">
              Permanent artwork protection on Bitcoin blockchain
            </p>
          </div>
          
          {state.connectedWallet && (
            <div className="wallet-info">
              <div className="wallet-status">
                <span className="status-indicator connected"></span>
                <div className="wallet-details">
                  <div className="wallet-address">
                    {formatAddress(state.connectedWallet.address)}
                  </div>
                  <div className="wallet-type">
                    {state.connectedWallet.walletType.charAt(0).toUpperCase() + 
                     state.connectedWallet.walletType.slice(1)} Wallet
                  </div>
                </div>
              </div>
              <button 
                onClick={handleWalletDisconnected}
                className="disconnect-button"
              >
                Disconnect
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="dashboard-main">
        {/* Error Display */}
        {state.error && (
          <div className="error-banner">
            <span className="error-icon">⚠️</span>
            <span className="error-message">{state.error}</span>
            <button 
              onClick={() => setState(prev => ({ ...prev, error: null }))}
              className="error-dismiss"
            >
              ✕
            </button>
          </div>
        )}

        {/* Progress Bar */}
        <div className="progress-section">
          <div className="progress-bar">
            <div 
              className="progress-fill"
              style={{ width: `${getStepProgress()}%` }}
            />
          </div>
          <div className="step-labels">
            <span className={state.currentStep === 'connect' ? 'active' : 'completed'}>
              Connect
            </span>
            <span className={state.currentStep === 'upload' ? 'active' : 
                           ['mode', 'processing', 'status'].includes(state.currentStep) ? 'completed' : ''}>
              Upload
            </span>
            <span className={state.currentStep === 'mode' ? 'active' : 
                           ['processing', 'status'].includes(state.currentStep) ? 'completed' : ''}>
              Configure
            </span>
            <span className={['processing', 'status'].includes(state.currentStep) ? 'active' : ''}>
              Process
            </span>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="content-area">
          <div className="main-panel">
            {state.currentStep === 'connect' && (
              <div className="step-content">
                <WalletConnect
                  onWalletConnected={handleWalletConnected}
                  onWalletDisconnected={handleWalletDisconnected}
                />
              </div>
            )}

            {state.currentStep === 'upload' && (
              <div className="step-content">
                <UploadComponent
                  onUpload={handleUpload}
                  walletConnected={!!state.connectedWallet}
                />
              </div>
            )}

            {state.currentStep === 'mode' && state.selectedFile && (
              <div className="step-content">
                <ModeSelector
                  selectedMode={state.selectedMode}
                  onModeSelect={handleModeSelect}
                  fileSize={state.selectedFile.size}
                  contentType={state.selectedFile.type}
                  recommendation={state.modeRecommendation}
                  isLoading={state.isLoadingRecommendation}
                  onGetRecommendation={handleGetRecommendation}
                />
                
                <div className="mode-actions">
                  <button 
                    onClick={() => setState(prev => ({ ...prev, currentStep: 'upload' }))}
                    className="back-button"
                  >
                    ← Back to Upload
                  </button>
                  <button 
                    onClick={handleCreateStamp}
                    className="create-button"
                    disabled={state.isProcessing}
                  >
                    {state.isProcessing ? 'Creating Stamp...' : 'Create Universal Stamp'}
                  </button>
                </div>
              </div>
            )}

            {(['processing', 'status'].includes(state.currentStep)) && state.transaction && (
              <div className="step-content">
                <TransactionStatus
                  transaction={state.transaction}
                  onRefresh={handleRefreshTransaction}
                  onDownloadCertificate={state.transaction.status === 'confirmed' ? handleDownloadCertificate : undefined}
                  isRefreshing={false}
                  autoRefresh={state.transaction.status === 'pending'}
                />
                
                {state.transaction.status === 'confirmed' && (
                  <div className="completion-actions">
                    <button 
                      onClick={handleStartOver}
                      className="start-over-button"
                    >
                      Create Another Stamp
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Side Panel */}
          {state.connectedWallet && (
            <aside className="side-panel">
              <div className="panel-section">
                <h3>Quick Stats</h3>
                <div className="stats-grid">
                  <div className="stat-item">
                    <span className="stat-value">{state.recentStamps.length}</span>
                    <span className="stat-label">Total Stamps</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-value">
                      {state.recentStamps.filter(s => s.status === 'confirmed').length}
                    </span>
                    <span className="stat-label">Confirmed</span>
                  </div>
                </div>
              </div>

              {state.recentStamps.length > 0 && (
                <div className="panel-section">
                  <h3>Recent Stamps</h3>
                  <div className="recent-stamps">
                    {state.recentStamps.map((stamp, index) => (
                      <div key={stamp.id || index} className="stamp-item">
                        <div className="stamp-info">
                          <div className="stamp-title">
                            {stamp.metadata?.title || 'Untitled'}
                          </div>
                          <div className="stamp-status">
                            <span className={`status-dot ${stamp.status}`}></span>
                            {stamp.status}
                          </div>
                        </div>
                        <div className="stamp-date">
                          {new Date(stamp.timestamp).toLocaleDateString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;