import React, { useState } from 'react';
import './FilterComponents.css';

interface ExportControlsProps {
  onExport: (format: 'csv' | 'pdf' | 'json') => void;
  loading?: boolean;
}

const EXPORT_OPTIONS = [
  {
    format: 'csv' as const,
    label: 'CSV',
    description: 'Spreadsheet format',
    icon: '📊',
    fileSize: '~2KB'
  },
  {
    format: 'pdf' as const,
    label: 'PDF',
    description: 'Formatted report',
    icon: '📄',
    fileSize: '~50KB'
  },
  {
    format: 'json' as const,
    label: 'JSON',
    description: 'Raw data format',
    icon: '🔧',
    fileSize: '~1KB'
  }
];

const ExportControls: React.FC<ExportControlsProps> = ({
  onExport,
  loading = false
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedFormat, setSelectedFormat] = useState<'csv' | 'pdf' | 'json'>('csv');
  const [isExporting, setIsExporting] = useState(false);

  const handleQuickExport = async (format: 'csv' | 'pdf' | 'json') => {
    setIsExporting(true);
    try {
      await onExport(format);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExpandedExport = async () => {
    setIsExporting(true);
    try {
      await onExport(selectedFormat);
      setIsExpanded(false);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="export-controls">
      <div className="filter-label">
        💾 Export Data
      </div>
      
      {!isExpanded ? (
        <div className="quick-export">
          <div className="quick-buttons">
            {EXPORT_OPTIONS.map((option) => (
              <button
                key={option.format}
                className="export-btn quick"
                onClick={() => handleQuickExport(option.format)}
                disabled={loading || isExporting}
                title={`Export as ${option.label} - ${option.description}`}
              >
                <span className="export-icon">{option.icon}</span>
                <span className="export-label">{option.label}</span>
                {isExporting && (
                  <div className="export-spinner"></div>
                )}
              </button>
            ))}
          </div>
          
          <button
            className="expand-btn"
            onClick={() => setIsExpanded(true)}
            disabled={loading}
          >
            More Options
          </button>
        </div>
      ) : (
        <div className="expanded-export">
          <div className="format-selection">
            <div className="format-options">
              {EXPORT_OPTIONS.map((option) => (
                <label
                  key={option.format}
                  className={`format-option ${selectedFormat === option.format ? 'selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="export-format"
                    value={option.format}
                    checked={selectedFormat === option.format}
                    onChange={(e) => setSelectedFormat(e.target.value as 'csv' | 'pdf' | 'json')}
                  />
                  <div className="option-content">
                    <div className="option-header">
                      <span className="option-icon">{option.icon}</span>
                      <span className="option-label">{option.label}</span>
                      <span className="option-size">{option.fileSize}</span>
                    </div>
                    <div className="option-description">
                      {option.description}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>
          
          <div className="export-settings">
            <div className="setting-group">
              <label className="setting-label">
                <input type="checkbox" defaultChecked />
                Include summary statistics
              </label>
              <label className="setting-label">
                <input type="checkbox" defaultChecked />
                Include chart data
              </label>
              <label className="setting-label">
                <input type="checkbox" />
                Include raw transaction data
              </label>
            </div>
          </div>
          
          <div className="export-actions">
            <button
              className="export-btn primary"
              onClick={handleExpandedExport}
              disabled={loading || isExporting}
            >
              {isExporting ? (
                <>
                  <div className="export-spinner"></div>
                  Exporting...
                </>
              ) : (
                <>
                  <span className="export-icon">
                    {EXPORT_OPTIONS.find(opt => opt.format === selectedFormat)?.icon}
                  </span>
                  Export {selectedFormat.toUpperCase()}
                </>
              )}
            </button>
            <button
              className="cancel-btn"
              onClick={() => setIsExpanded(false)}
              disabled={isExporting}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      
      <div className="export-info">
        <span className="info-text">
          Export filtered analytics data
        </span>
      </div>
    </div>
  );
};

export default ExportControls;