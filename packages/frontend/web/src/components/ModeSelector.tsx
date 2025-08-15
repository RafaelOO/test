import React, { useState, useEffect } from 'react';
import './ModeSelector.css';

export type StampMode = 'INSTANT' | 'EFFICIENT' | 'BALANCED';

interface ModeOption {
  id: StampMode;
  name: string;
  icon: string;
  description: string;
  features: string[];
  cost: {
    btc: number;
    usd: number;
  };
  estimatedTime: string;
  priority: 'speed' | 'cost' | 'balance';
}

interface ModeRecommendation {
  recommendedMode: StampMode;
  confidence: number;
  reasoning: string;
}

interface ModeSelectorProps {
  selectedMode: StampMode;
  onModeSelect: (mode: StampMode) => void;
  fileSize?: number;
  contentType?: string;
  recommendation?: ModeRecommendation | null;
  isLoading?: boolean;
  onGetRecommendation?: (fileSize: number, urgency: 'low' | 'medium' | 'high', budget: 'low' | 'medium' | 'high') => void;
}

// Mode configurations
const MODE_OPTIONS: ModeOption[] = [
  {
    id: 'INSTANT',
    name: 'Instant',
    icon: '⚡',
    description: 'Maximum speed for urgent protection needs',
    features: [
      'High priority fee',
      'Next block confirmation',
      'Premium network routing',
      'Immediate blockchain entry'
    ],
    cost: { btc: 0.0005, usd: 25 },
    estimatedTime: '10-30 minutes',
    priority: 'speed',
  },
  {
    id: 'BALANCED',
    name: 'Balanced',
    icon: '⚖️',
    description: 'Optimal balance of speed and cost',
    features: [
      'Standard priority fee',
      '1-3 block confirmation',
      'Reliable processing',
      'Best overall value'
    ],
    cost: { btc: 0.0002, usd: 12 },
    estimatedTime: '30-90 minutes',
    priority: 'balance',
  },
  {
    id: 'EFFICIENT',
    name: 'Efficient',
    icon: '💰',
    description: 'Lowest cost for non-urgent stamps',
    features: [
      'Economy fee rate',
      '3-6 block confirmation',
      'Cost optimization',
      'Perfect for batch uploads'
    ],
    cost: { btc: 0.0001, usd: 6 },
    estimatedTime: '1-6 hours',
    priority: 'cost',
  },
];

const ModeSelector: React.FC<ModeSelectorProps> = ({
  selectedMode,
  onModeSelect,
  fileSize,
  contentType,
  recommendation,
  isLoading = false,
  onGetRecommendation,
}) => {
  const [showDetails, setShowDetails] = useState(false);
  const [userUrgency, setUserUrgency] = useState<'low' | 'medium' | 'high'>('medium');
  const [userBudget, setUserBudget] = useState<'low' | 'medium' | 'high'>('medium');

  // Auto-request recommendation when file size or user preferences change
  useEffect(() => {
    if (fileSize && onGetRecommendation) {
      onGetRecommendation(fileSize, userUrgency, userBudget);
    }
  }, [fileSize, userUrgency, userBudget, onGetRecommendation]);

  // Function to manually refresh recommendations
  const handleRefreshRecommendation = () => {
    if (fileSize && onGetRecommendation) {
      onGetRecommendation(fileSize, userUrgency, userBudget);
    }
  };

  // Get mode option by id
  const getModeOption = (modeId: StampMode): ModeOption => {
    return MODE_OPTIONS.find(option => option.id === modeId) || MODE_OPTIONS[1];
  };

  // Format file size for display
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // Calculate adjusted costs based on file size
  const getAdjustedCost = (baseMode: ModeOption): { btc: number; usd: number } => {
    if (!fileSize) return baseMode.cost;
    
    // Larger files may incur slightly higher costs
    const sizeMultiplier = Math.max(1, fileSize / (1024 * 1024)); // 1MB base
    const sizeFactor = 1 + (sizeMultiplier - 1) * 0.1; // 10% increase per MB
    
    return {
      btc: baseMode.cost.btc * sizeFactor,
      usd: baseMode.cost.usd * sizeFactor,
    };
  };

  // Get recommendation styling
  const getRecommendationClass = (modeId: StampMode): string => {
    if (!recommendation) return '';
    return recommendation.recommendedMode === modeId ? 'recommended' : '';
  };

  // Get confidence level text
  const getConfidenceText = (confidence: number): string => {
    if (confidence >= 0.8) return 'High confidence';
    if (confidence >= 0.6) return 'Medium confidence';
    return 'Low confidence';
  };

  return (
    <div className="mode-selector">
      <div className="mode-header">
        <h3>Select Processing Mode</h3>
        <p className="mode-description">
          Choose how your artwork should be processed and stored on the blockchain
        </p>
        
        {fileSize && (
          <div className="file-info">
            <span>File size: {formatFileSize(fileSize)}</span>
          </div>
        )}
      </div>

      {/* User Preferences for Smart Recommendations */}
      {fileSize && (
        <div className="preferences-section">
          <h4>Smart Recommendation Preferences</h4>
          <div className="preferences-controls">
            <div className="preference-group">
              <label>Urgency Level:</label>
              <div className="preference-options">
                <button 
                  type="button"
                  className={userUrgency === 'low' ? 'active' : ''}
                  onClick={() => setUserUrgency('low')}
                >
                  🐌 Low
                </button>
                <button 
                  type="button"
                  className={userUrgency === 'medium' ? 'active' : ''}
                  onClick={() => setUserUrgency('medium')}
                >
                  ⚖️ Medium
                </button>
                <button 
                  type="button"
                  className={userUrgency === 'high' ? 'active' : ''}
                  onClick={() => setUserUrgency('high')}
                >
                  🚀 High
                </button>
              </div>
            </div>
            
            <div className="preference-group">
              <label>Budget Level:</label>
              <div className="preference-options">
                <button 
                  type="button"
                  className={userBudget === 'low' ? 'active' : ''}
                  onClick={() => setUserBudget('low')}
                >
                  💰 Low
                </button>
                <button 
                  type="button"
                  className={userBudget === 'medium' ? 'active' : ''}
                  onClick={() => setUserBudget('medium')}
                >
                  💵 Medium
                </button>
                <button 
                  type="button"
                  className={userBudget === 'high' ? 'active' : ''}
                  onClick={() => setUserBudget('high')}
                >
                  💎 High
                </button>
              </div>
            </div>

            <button 
              type="button" 
              className="refresh-recommendation-btn"
              onClick={handleRefreshRecommendation}
              disabled={isLoading}
            >
              {isLoading ? 'Getting Recommendation...' : '🔄 Refresh Recommendation'}
            </button>
          </div>
        </div>
      )}

      {/* Smart Recommendation */}
      {recommendation && !isLoading && (
        <div className="recommendation-card">
          <div className="recommendation-header">
            <span className="recommendation-icon">🎯</span>
            <div className="recommendation-content">
              <h4>Smart Recommendation</h4>
              <div className="recommendation-details">
                <span className="recommended-mode">
                  {getModeOption(recommendation.recommendedMode).name} Mode
                </span>
                <span className={`confidence ${recommendation.confidence >= 0.7 ? 'high' : 'medium'}`}>
                  {getConfidenceText(recommendation.confidence)}
                </span>
              </div>
            </div>
          </div>
          <p className="recommendation-reasoning">
            {recommendation.reasoning}
          </p>
        </div>
      )}

      {isLoading && (
        <div className="recommendation-loading">
          <div className="loading-spinner" />
          <span>Getting smart recommendation...</span>
        </div>
      )}

      {/* Mode Options */}
      <div className="mode-options">
        {MODE_OPTIONS.map((option) => {
          const adjustedCost = getAdjustedCost(option);
          const isSelected = selectedMode === option.id;
          const isRecommended = recommendation?.recommendedMode === option.id;

          return (
            <div
              key={option.id}
              className={`mode-option ${isSelected ? 'selected' : ''} ${getRecommendationClass(option.id)}`}
              onClick={() => onModeSelect(option.id)}
            >
              {isRecommended && (
                <div className="recommendation-badge">
                  ⭐ Recommended
                </div>
              )}
              
              <div className="mode-option-header">
                <div className="mode-icon">{option.icon}</div>
                <div className="mode-info">
                  <h4 className="mode-name">{option.name}</h4>
                  <p className="mode-desc">{option.description}</p>
                </div>
                <div className="mode-cost">
                  <div className="cost-primary">${adjustedCost.usd.toFixed(0)}</div>
                  <div className="cost-secondary">{adjustedCost.btc.toFixed(6)} BTC</div>
                </div>
              </div>

              <div className="mode-time">
                <span className="time-icon">⏱️</span>
                <span>~{option.estimatedTime}</span>
              </div>

              {isSelected && (
                <div className="mode-features">
                  <div className="features-title">Features:</div>
                  <ul className="features-list">
                    {option.features.map((feature, index) => (
                      <li key={index}>{feature}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Mode Comparison */}
      <div className="mode-comparison">
        <button
          type="button"
          className="comparison-toggle"
          onClick={() => setShowDetails(!showDetails)}
        >
          {showDetails ? 'Hide' : 'Show'} Detailed Comparison
          <span className={`toggle-arrow ${showDetails ? 'open' : ''}`}>▼</span>
        </button>

        {showDetails && (
          <div className="comparison-table">
            <div className="comparison-header">
              <div>Mode</div>
              <div>Cost</div>
              <div>Time</div>
              <div>Priority</div>
            </div>
            
            {MODE_OPTIONS.map((option) => {
              const adjustedCost = getAdjustedCost(option);
              return (
                <div 
                  key={option.id}
                  className={`comparison-row ${selectedMode === option.id ? 'selected' : ''}`}
                >
                  <div className="comparison-mode">
                    <span className="mode-icon">{option.icon}</span>
                    <span>{option.name}</span>
                  </div>
                  <div className="comparison-cost">
                    ${adjustedCost.usd.toFixed(0)}
                  </div>
                  <div className="comparison-time">
                    {option.estimatedTime}
                  </div>
                  <div className={`comparison-priority priority-${option.priority}`}>
                    {option.priority.charAt(0).toUpperCase() + option.priority.slice(1)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Mode Selection Summary */}
      <div className="mode-summary">
        <div className="summary-content">
          <span className="summary-text">
            Selected: <strong>{getModeOption(selectedMode).name}</strong>
          </span>
          <span className="summary-cost">
            Cost: <strong>${getAdjustedCost(getModeOption(selectedMode)).usd.toFixed(0)}</strong>
          </span>
          <span className="summary-time">
            Time: <strong>~{getModeOption(selectedMode).estimatedTime}</strong>
          </span>
        </div>
      </div>

      <div className="mode-disclaimer">
        <p>
          <strong>Note:</strong> Actual confirmation times may vary based on network congestion. 
          Costs are estimates and may fluctuate with Bitcoin network fees.
        </p>
      </div>
    </div>
  );
};

export default ModeSelector;