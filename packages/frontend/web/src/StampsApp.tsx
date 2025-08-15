import React, { useState, useCallback } from 'react';
import './App.css';
import WalletConnect, { ConnectedWallet } from './components/WalletConnect';
import UploadComponent, { ArtworkMetadata as UploadArtworkMetadata } from './components/UploadComponent';
import ModeSelector, { StampMode } from './components/ModeSelector';
import TransactionStatus, { TransactionStatusData } from './components/TransactionStatus';
import UniversalStampsAPI, { ModeRecommendation } from './services/api';

interface ArtworkMetadata {
  title: string;
  artist: string;
  description: string;
  yearCreated: string;
}

interface AppState {
  currentStep: 'connect' | 'upload' | 'mode' | 'processing' | 'status';
  connectedWallet: ConnectedWallet | null;
  selectedFile: File | null;
  artworkMetadata: ArtworkMetadata | null;
  selectedMode: StampMode;
  transaction: TransactionStatusData | null;
  isProcessing: boolean;
  error: string | null;
  modeRecommendation: ModeRecommendation | null;
  isLoadingRecommendation: boolean;
}

function StampsApp() {
  const [state, setState] = useState<AppState>({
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
  });

  // Handle wallet connection
  const handleWalletConnected = useCallback((wallet: ConnectedWallet) => {
    setState(prev => ({
      ...prev,
      connectedWallet: wallet,
      // Stay on connect step to show continue button
      currentStep: 'connect',
      error: null,
    }));
  }, []);

  // Handle wallet disconnection
  const handleWalletDisconnected = useCallback(() => {
    setState(prev => ({
      ...prev,
      connectedWallet: null,
      currentStep: 'connect',
      selectedFile: null,
      artworkMetadata: null,
      transaction: null,
      error: null,
    }));
  }, []);

  // Handle navigation back to wallet selection
  const handleBackToWallet = useCallback(() => {
    setState(prev => ({
      ...prev,
      currentStep: 'connect',
      selectedFile: null,
      artworkMetadata: null,
      error: null,
      modeRecommendation: null,
    }));
  }, []);

  // Handle continue to upload (after wallet connection)
  const handleContinueToUpload = useCallback(() => {
    setState(prev => ({
      ...prev,
      currentStep: 'upload',
    }));
  }, []);

  // Handle file upload
  const handleUpload = useCallback(async (file: File, uploadMetadata: UploadArtworkMetadata) => {
    // Convert UploadComponent metadata to App metadata format
    const appMetadata: ArtworkMetadata = {
      title: uploadMetadata.title,
      artist: uploadMetadata.creator,
      description: uploadMetadata.description || '',
      yearCreated: new Date().getFullYear().toString(),
    };

    setState(prev => ({
      ...prev,
      selectedFile: file,
      artworkMetadata: appMetadata,
      currentStep: 'mode',
      error: null,
    }));
  }, []);

  // Get mode recommendation
  const handleGetRecommendation = useCallback(async (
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
  }, [state.selectedFile]);

  // Handle mode selection
  const handleModeSelect = useCallback((mode: StampMode) => {
    setState(prev => ({ ...prev, selectedMode: mode }));
  }, []);

  // Create stamp
  const handleCreateStamp = useCallback(async () => {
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
      // Convert app metadata to API format with all required fields
      const apiMetadata = {
        title: state.artworkMetadata.title,
        description: state.artworkMetadata.description,
        artist: state.artworkMetadata.artist, // Use 'artist' instead of 'creator'
        year: parseInt(state.artworkMetadata.yearCreated) || new Date().getFullYear(), // Required field
        contentType: state.selectedFile.type, // Required field
        fileSize: state.selectedFile.size, // Required field
        tags: [],
      };

      const response = await UniversalStampsAPI.createStamp({
        imageFile: state.selectedFile,
        metadata: apiMetadata,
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
  }, [state.selectedFile, state.artworkMetadata, state.connectedWallet, state.selectedMode]);

  // Refresh transaction status
  const handleRefreshTransaction = useCallback(async () => {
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
  }, [state.transaction]);

  // Download certificate
  const handleDownloadCertificate = useCallback(() => {
    if (!state.transaction || !state.artworkMetadata) return;
    
    // Create a simple certificate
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
  }, [state.transaction, state.artworkMetadata, state.connectedWallet]);

  // Reset to upload
  const handleStartOver = useCallback(() => {
    setState(prev => ({
      ...prev,
      currentStep: 'upload',
      selectedFile: null,
      artworkMetadata: null,
      transaction: null,
      error: null,
      modeRecommendation: null,
    }));
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <h1 className="app-title">Universal Stamps Protocol</h1>
          <p className="app-subtitle">
            Permanent artwork protection on Bitcoin blockchain
          </p>
          {state.connectedWallet && (
            <div className="connected-wallet-info">
              Connected: {state.connectedWallet.address.slice(0, 8)}...
              <button 
                onClick={handleWalletDisconnected}
                className="disconnect-link"
              >
                Disconnect
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="app-main">
        {/* Error Display */}
        {state.error && (
          <div className="error-banner">
            <span className="error-icon">⚠️</span>
            {state.error}
            <button 
              onClick={() => setState(prev => ({ ...prev, error: null }))}
              className="error-close"
            >
              ✕
            </button>
          </div>
        )}

        {/* Step Indicator */}
        <div className="step-indicator">
          <div className={`step ${state.currentStep === 'connect' || state.currentStep === 'upload' || state.currentStep === 'mode' || state.currentStep === 'processing' || state.currentStep === 'status' ? 'active' : ''}`}>
            1. Connect Wallet
          </div>
          <div className={`step ${state.currentStep === 'upload' || state.currentStep === 'mode' || state.currentStep === 'processing' || state.currentStep === 'status' ? 'active' : ''}`}>
            2. Upload Artwork
          </div>
          <div className={`step ${state.currentStep === 'mode' || state.currentStep === 'processing' || state.currentStep === 'status' ? 'active' : ''}`}>
            3. Select Mode
          </div>
          <div className={`step ${state.currentStep === 'status' ? 'active' : ''}`}>
            4. Blockchain Status
          </div>
        </div>

        {/* Main Content */}
        {state.currentStep === 'connect' && (
          <WalletConnect
            onWalletConnected={handleWalletConnected}
            onWalletDisconnected={handleWalletDisconnected}
            onContinueToUpload={handleContinueToUpload}
            showContinueButton={!!state.connectedWallet}
          />
        )}

        {state.currentStep === 'upload' && (
          <UploadComponent
            onUpload={handleUpload}
            walletConnected={!!state.connectedWallet}
            onBack={handleBackToWallet}
          />
        )}

        {state.currentStep === 'mode' && state.selectedFile && (
          <div className="mode-selection-container">
            <ModeSelector
              selectedMode={state.selectedMode}
              onModeSelect={handleModeSelect}
              fileSize={state.selectedFile.size}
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
                className="create-stamp-button"
                disabled={state.isProcessing}
              >
                {state.isProcessing ? 'Creating Stamp...' : 'Create Universal Stamp'}
              </button>
            </div>
          </div>
        )}

        {(state.currentStep === 'processing' || state.currentStep === 'status') && state.transaction && (
          <div className="transaction-container">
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
      </main>

      <footer className="app-footer">
        <p>
          Powered by Bitcoin blockchain • Open source on GitHub
        </p>
      </footer>
    </div>
  );
}

export default StampsApp;
