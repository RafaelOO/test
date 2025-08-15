import React from 'react';
import './FilterComponents.css';

interface ModeFilterProps {
  selectedModes: string[];
  onChange: (selectedModes: string[]) => void;
}

const MODE_OPTIONS = [
  {
    id: 'instant',
    label: 'Instant',
    description: 'High priority, fast confirmation',
    color: '#ef4444',
    icon: '⚡'
  },
  {
    id: 'efficient',
    label: 'Efficient',
    description: 'Low cost, slower confirmation',
    color: '#22c55e',
    icon: '💰'
  },
  {
    id: 'balanced',
    label: 'Balanced',
    description: 'Balanced cost and speed',
    color: '#f59e0b',
    icon: '⚖️'
  }
];

const ModeFilter: React.FC<ModeFilterProps> = ({
  selectedModes,
  onChange
}) => {
  const handleModeToggle = (modeId: string) => {
    const isSelected = selectedModes.includes(modeId);
    
    if (isSelected) {
      // Don't allow deselecting if it's the last selected mode
      if (selectedModes.length === 1) return;
      onChange(selectedModes.filter(id => id !== modeId));
    } else {
      onChange([...selectedModes, modeId]);
    }
  };

  const handleSelectAll = () => {
    onChange(MODE_OPTIONS.map(mode => mode.id));
  };

  const handleSelectNone = () => {
    // Keep at least one mode selected
    if (selectedModes.length > 1) {
      onChange([selectedModes[0]]);
    }
  };

  const allSelected = selectedModes.length === MODE_OPTIONS.length;
  const someSelected = selectedModes.length > 0 && selectedModes.length < MODE_OPTIONS.length;

  return (
    <div className="mode-filter">
      <div className="filter-label">
        🎯 Transaction Modes
      </div>
      
      <div className="mode-controls">
        <div className="mode-options">
          {MODE_OPTIONS.map((mode) => {
            const isSelected = selectedModes.includes(mode.id);
            const isLastSelected = selectedModes.length === 1 && isSelected;
            
            return (
              <button
                key={mode.id}
                className={`mode-option ${isSelected ? 'selected' : ''} ${isLastSelected ? 'locked' : ''}`}
                onClick={() => handleModeToggle(mode.id)}
                disabled={isLastSelected}
                style={{
                  borderColor: isSelected ? mode.color : 'var(--border-color, #e5e7eb)',
                  backgroundColor: isSelected ? `${mode.color}15` : 'transparent'
                }}
              >
                <div className="mode-header">
                  <span className="mode-icon">{mode.icon}</span>
                  <span className="mode-name" style={{ color: isSelected ? mode.color : 'inherit' }}>
                    {mode.label}
                  </span>
                  {isSelected && (
                    <span className="selected-indicator">✓</span>
                  )}
                </div>
                <div className="mode-description">
                  {mode.description}
                </div>
              </button>
            );
          })}
        </div>
        
        <div className="selection-controls">
          <button
            className={`control-btn ${allSelected ? 'active' : ''}`}
            onClick={handleSelectAll}
            disabled={allSelected}
          >
            Select All
          </button>
          <button
            className="control-btn"
            onClick={handleSelectNone}
            disabled={selectedModes.length <= 1}
          >
            Clear
          </button>
        </div>
      </div>
      
      <div className="selection-info">
        <span className="info-text">
          {selectedModes.length} of {MODE_OPTIONS.length} modes selected
        </span>
        {selectedModes.length === 1 && (
          <span className="info-note">
            (At least one mode must be selected)
          </span>
        )}
      </div>
    </div>
  );
};

export default ModeFilter;