import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ModeSelector, { StampMode } from './ModeSelector';

describe('ModeSelector', () => {
  const mockOnModeSelect = jest.fn();
  const mockOnGetRecommendation = jest.fn();

  const defaultProps = {
    selectedMode: 'BALANCED' as StampMode,
    onModeSelect: mockOnModeSelect,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Basic Rendering', () => {
    test('renders mode selector with header', () => {
      render(<ModeSelector {...defaultProps} />);
      expect(screen.getByText('Select Processing Mode')).toBeInTheDocument();
      expect(screen.getByText(/Choose how your artwork should be processed/)).toBeInTheDocument();
    });

    test('renders all three mode options', () => {
      render(<ModeSelector {...defaultProps} />);
      expect(screen.getByText('Instant')).toBeInTheDocument();
      expect(screen.getByText('Balanced')).toBeInTheDocument();
      expect(screen.getByText('Efficient')).toBeInTheDocument();
    });

    test('displays mode descriptions correctly', () => {
      render(<ModeSelector {...defaultProps} />);
      expect(screen.getByText('Maximum speed for urgent protection needs')).toBeInTheDocument();
      expect(screen.getByText('Optimal balance of speed and cost')).toBeInTheDocument();
      expect(screen.getByText('Lowest cost for non-urgent stamps')).toBeInTheDocument();
    });

    test('shows mode icons', () => {
      render(<ModeSelector {...defaultProps} />);
      expect(screen.getByText('⚡')).toBeInTheDocument();
      expect(screen.getByText('⚖️')).toBeInTheDocument();
      expect(screen.getByText('💰')).toBeInTheDocument();
    });

    test('displays cost information', () => {
      render(<ModeSelector {...defaultProps} />);
      expect(screen.getByText('$25')).toBeInTheDocument();
      expect(screen.getByText('$12')).toBeInTheDocument();
      expect(screen.getByText('$6')).toBeInTheDocument();
    });

    test('displays time estimates', () => {
      render(<ModeSelector {...defaultProps} />);
      expect(screen.getByText('~10-30 minutes')).toBeInTheDocument();
      expect(screen.getByText('~30-90 minutes')).toBeInTheDocument();
      expect(screen.getByText('~1-6 hours')).toBeInTheDocument();
    });
  });

  describe('Mode Selection', () => {
    test('highlights selected mode', () => {
      const { container } = render(<ModeSelector {...defaultProps} />);
      const balancedOption = container.querySelector('.mode-option.selected');
      expect(balancedOption).toBeInTheDocument();
      expect(balancedOption).toHaveTextContent('Balanced');
    });

    test('calls onModeSelect when clicking a mode', () => {
      render(<ModeSelector {...defaultProps} />);
      const instantOption = screen.getByText('Instant').closest('.mode-option');
      fireEvent.click(instantOption!);
      expect(mockOnModeSelect).toHaveBeenCalledWith('INSTANT');
    });

    test('shows features for selected mode', () => {
      render(<ModeSelector {...defaultProps} />);
      expect(screen.getByText('Standard priority fee')).toBeInTheDocument();
      expect(screen.getByText('1-3 block confirmation')).toBeInTheDocument();
    });

    test('updates selection when prop changes', () => {
      const { rerender, container } = render(<ModeSelector {...defaultProps} />);
      expect(container.querySelector('.mode-option.selected')).toHaveTextContent('Balanced');
      
      rerender(<ModeSelector {...defaultProps} selectedMode="INSTANT" />);
      expect(container.querySelector('.mode-option.selected')).toHaveTextContent('Instant');
    });
  });

  describe('File Size Display', () => {
    test('displays file size when provided', () => {
      render(<ModeSelector {...defaultProps} fileSize={1024} />);
      expect(screen.getByText('File size: 1.0 KB')).toBeInTheDocument();
    });

    test('formats file size correctly for bytes', () => {
      render(<ModeSelector {...defaultProps} fileSize={500} />);
      expect(screen.getByText('File size: 500 B')).toBeInTheDocument();
    });

    test('formats file size correctly for MB', () => {
      render(<ModeSelector {...defaultProps} fileSize={2097152} />);
      expect(screen.getByText('File size: 2.0 MB')).toBeInTheDocument();
    });

    test('adjusts costs based on file size', () => {
      render(<ModeSelector {...defaultProps} fileSize={2097152} />); // 2MB
      // Cost should be higher for larger files
      const instantCost = screen.getByText('Instant').closest('.mode-option')?.querySelector('.cost-primary');
      expect(instantCost).toHaveTextContent('$28'); // Base $25 with size adjustment
    });

    test('calls onGetRecommendation when file size changes', () => {
      const { rerender } = render(
        <ModeSelector 
          {...defaultProps} 
          fileSize={1024}
          onGetRecommendation={mockOnGetRecommendation}
        />
      );
      expect(mockOnGetRecommendation).toHaveBeenCalledWith(1024, 'medium', 'medium');

      rerender(
        <ModeSelector 
          {...defaultProps} 
          fileSize={2048}
          onGetRecommendation={mockOnGetRecommendation}
        />
      );
      expect(mockOnGetRecommendation).toHaveBeenCalledWith(2048);
    });
  });

  describe('Smart Recommendation', () => {
    const mockRecommendation = {
      recommendedMode: 'EFFICIENT' as StampMode,
      confidence: 0.85,
      reasoning: 'Small file size suitable for efficient mode',
    };

    test('displays recommendation when provided', () => {
      render(<ModeSelector {...defaultProps} recommendation={mockRecommendation} />);
      expect(screen.getByText('Smart Recommendation')).toBeInTheDocument();
      expect(screen.getByText('Efficient Mode')).toBeInTheDocument();
      expect(screen.getByText('High confidence')).toBeInTheDocument();
    });

    test('shows recommendation reasoning', () => {
      render(<ModeSelector {...defaultProps} recommendation={mockRecommendation} />);
      expect(screen.getByText(mockRecommendation.reasoning)).toBeInTheDocument();
    });

    test('marks recommended mode with badge', () => {
      render(<ModeSelector {...defaultProps} recommendation={mockRecommendation} />);
      expect(screen.getByText('⭐ Recommended')).toBeInTheDocument();
    });

    test('shows loading state', () => {
      render(<ModeSelector {...defaultProps} isLoading={true} />);
      expect(screen.getByText('Getting smart recommendation...')).toBeInTheDocument();
    });

    test('hides recommendation when loading', () => {
      render(<ModeSelector {...defaultProps} recommendation={mockRecommendation} isLoading={true} />);
      expect(screen.queryByText('Smart Recommendation')).not.toBeInTheDocument();
    });

    test('shows different confidence levels correctly', () => {
      const lowConfidence = { ...mockRecommendation, confidence: 0.4 };
      const { rerender } = render(<ModeSelector {...defaultProps} recommendation={lowConfidence} />);
      expect(screen.getByText('Low confidence')).toBeInTheDocument();

      const mediumConfidence = { ...mockRecommendation, confidence: 0.65 };
      rerender(<ModeSelector {...defaultProps} recommendation={mediumConfidence} />);
      expect(screen.getByText('Medium confidence')).toBeInTheDocument();
    });
  });

  describe('Detailed Comparison', () => {
    test('toggles detailed comparison on button click', () => {
      render(<ModeSelector {...defaultProps} />);
      const toggleButton = screen.getByText(/Show Detailed Comparison/);
      
      expect(screen.queryByText('Priority')).not.toBeInTheDocument();
      
      fireEvent.click(toggleButton);
      expect(screen.getByText('Priority')).toBeInTheDocument();
      expect(toggleButton).toHaveTextContent('Hide Detailed Comparison');
    });

    test('displays comparison table with all modes', () => {
      render(<ModeSelector {...defaultProps} />);
      fireEvent.click(screen.getByText(/Show Detailed Comparison/));
      
      const comparisonTable = screen.getByText('Priority').closest('.comparison-table');
      expect(comparisonTable).toHaveTextContent('Instant');
      expect(comparisonTable).toHaveTextContent('Balanced');
      expect(comparisonTable).toHaveTextContent('Efficient');
    });

    test('highlights selected mode in comparison table', () => {
      render(<ModeSelector {...defaultProps} />);
      fireEvent.click(screen.getByText(/Show Detailed Comparison/));
      
      const selectedRow = document.querySelector('.comparison-row.selected');
      expect(selectedRow).toHaveTextContent('Balanced');
    });
  });

  describe('Mode Summary', () => {
    test('displays selected mode summary', () => {
      render(<ModeSelector {...defaultProps} />);
      const summary = screen.getByText(/Selected:/).closest('.summary-content');
      expect(summary).toHaveTextContent('Selected: Balanced');
      expect(summary).toHaveTextContent('Cost: $12');
      expect(summary).toHaveTextContent('Time: ~30-90 minutes');
    });

    test('updates summary when mode changes', () => {
      const { rerender } = render(<ModeSelector {...defaultProps} />);
      let summary = screen.getByText(/Selected:/).closest('.summary-content');
      expect(summary).toHaveTextContent('Selected: Balanced');
      
      rerender(<ModeSelector {...defaultProps} selectedMode="INSTANT" />);
      summary = screen.getByText(/Selected:/).closest('.summary-content');
      expect(summary).toHaveTextContent('Selected: Instant');
      expect(summary).toHaveTextContent('Cost: $25');
    });
  });

  describe('Disclaimer', () => {
    test('displays disclaimer text', () => {
      render(<ModeSelector {...defaultProps} />);
      expect(screen.getByText(/Actual confirmation times may vary/)).toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    test('handles null recommendation gracefully', () => {
      render(<ModeSelector {...defaultProps} recommendation={null} />);
      expect(screen.queryByText('Smart Recommendation')).not.toBeInTheDocument();
    });

    test('handles undefined fileSize', () => {
      render(<ModeSelector {...defaultProps} fileSize={undefined} />);
      expect(screen.queryByText(/File size:/)).not.toBeInTheDocument();
    });

    test('handles missing onGetRecommendation callback', () => {
      render(<ModeSelector {...defaultProps} fileSize={1024} onGetRecommendation={undefined} />);
      // Should not throw error
      expect(screen.getByText('Select Processing Mode')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    test('mode options are clickable', () => {
      render(<ModeSelector {...defaultProps} />);
      const instantOption = screen.getByText('Instant').closest('.mode-option');
      expect(instantOption).toHaveAttribute('onClick');
    });

    test('comparison toggle button is properly labeled', () => {
      render(<ModeSelector {...defaultProps} />);
      const button = screen.getByRole('button', { name: /Show Detailed Comparison/ });
      expect(button).toBeInTheDocument();
    });
  });
});