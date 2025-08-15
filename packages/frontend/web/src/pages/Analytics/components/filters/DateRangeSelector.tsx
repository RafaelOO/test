import React, { useState } from 'react';
import { format, subDays, startOfDay, endOfDay } from 'date-fns';
import './FilterComponents.css';

export interface DateRange {
  startDate: Date;
  endDate: Date;
}

interface DateRangeSelectorProps {
  dateRange: DateRange;
  onChange: (dateRange: DateRange) => void;
}

const DATE_PRESETS = [
  { label: 'Today', days: 0 },
  { label: 'Last 7 days', days: 7 },
  { label: 'Last 30 days', days: 30 },
  { label: 'Last 90 days', days: 90 },
];

const DateRangeSelector: React.FC<DateRangeSelectorProps> = ({
  dateRange,
  onChange
}) => {
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [tempStartDate, setTempStartDate] = useState('');
  const [tempEndDate, setTempEndDate] = useState('');

  const handlePresetClick = (days: number) => {
    const endDate = endOfDay(new Date());
    const startDate = days === 0 ? startOfDay(new Date()) : startOfDay(subDays(new Date(), days));
    
    onChange({ startDate, endDate });
    setIsCustomMode(false);
  };

  const handleCustomToggle = () => {
    if (!isCustomMode) {
      setTempStartDate(format(dateRange.startDate, 'yyyy-MM-dd'));
      setTempEndDate(format(dateRange.endDate, 'yyyy-MM-dd'));
    }
    setIsCustomMode(!isCustomMode);
  };

  const handleCustomApply = () => {
    if (tempStartDate && tempEndDate) {
      const startDate = startOfDay(new Date(tempStartDate));
      const endDate = endOfDay(new Date(tempEndDate));
      
      if (startDate <= endDate) {
        onChange({ startDate, endDate });
        setIsCustomMode(false);
      }
    }
  };

  const handleCustomCancel = () => {
    setIsCustomMode(false);
    setTempStartDate('');
    setTempEndDate('');
  };

  const getCurrentPreset = () => {
    const today = startOfDay(new Date());
    const daysDiff = Math.ceil((today.getTime() - startOfDay(dateRange.startDate).getTime()) / (1000 * 60 * 60 * 24));
    
    const preset = DATE_PRESETS.find(p => p.days === daysDiff);
    return preset?.label || 'Custom';
  };

  return (
    <div className="date-range-selector">
      <div className="filter-label">
        📅 Date Range
      </div>
      
      {!isCustomMode ? (
        <div className="preset-controls">
          <div className="preset-buttons">
            {DATE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                className={`preset-btn ${getCurrentPreset() === preset.label ? 'active' : ''}`}
                onClick={() => handlePresetClick(preset.days)}
              >
                {preset.label}
              </button>
            ))}
          </div>
          
          <button 
            className="custom-toggle-btn"
            onClick={handleCustomToggle}
          >
            Custom Range
          </button>
          
          <div className="current-range">
            <span className="range-display">
              {format(dateRange.startDate, 'MMM dd')} - {format(dateRange.endDate, 'MMM dd, yyyy')}
            </span>
          </div>
        </div>
      ) : (
        <div className="custom-controls">
          <div className="date-inputs">
            <div className="input-group">
              <label htmlFor="start-date">From:</label>
              <input
                id="start-date"
                type="date"
                value={tempStartDate}
                onChange={(e) => setTempStartDate(e.target.value)}
                max={tempEndDate || format(new Date(), 'yyyy-MM-dd')}
              />
            </div>
            <div className="input-group">
              <label htmlFor="end-date">To:</label>
              <input
                id="end-date"
                type="date"
                value={tempEndDate}
                onChange={(e) => setTempEndDate(e.target.value)}
                min={tempStartDate}
                max={format(new Date(), 'yyyy-MM-dd')}
              />
            </div>
          </div>
          
          <div className="custom-actions">
            <button 
              className="apply-btn"
              onClick={handleCustomApply}
              disabled={!tempStartDate || !tempEndDate}
            >
              Apply
            </button>
            <button 
              className="cancel-btn"
              onClick={handleCustomCancel}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      
      <div className="range-info">
        <span className="info-text">
          {Math.ceil((dateRange.endDate.getTime() - dateRange.startDate.getTime()) / (1000 * 60 * 60 * 24))} days selected
        </span>
      </div>
    </div>
  );
};

export default DateRangeSelector;