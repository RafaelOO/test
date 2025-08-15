import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import DateRangeSelector from '../DateRangeSelector';
import { subDays, startOfDay, endOfDay } from 'date-fns';

describe('DateRangeSelector', () => {
  const mockOnChange = jest.fn();
  const mockDateRange = {
    startDate: startOfDay(subDays(new Date(), 7)),
    endDate: endOfDay(new Date())
  };

  beforeEach(() => {
    mockOnChange.mockClear();
  });

  it('renders with date range label and preset buttons', () => {
    render(<DateRangeSelector dateRange={mockDateRange} onChange={mockOnChange} />);
    
    expect(screen.getByText('📅 Date Range')).toBeInTheDocument();
    expect(screen.getByText('Today')).toBeInTheDocument();
    expect(screen.getByText('Last 7 days')).toBeInTheDocument();
    expect(screen.getByText('Last 30 days')).toBeInTheDocument();
    expect(screen.getByText('Last 90 days')).toBeInTheDocument();
    expect(screen.getByText('Custom Range')).toBeInTheDocument();
  });

  it('displays current date range', () => {
    render(<DateRangeSelector dateRange={mockDateRange} onChange={mockOnChange} />);
    
    // Should display the formatted date range
    const rangeDisplay = screen.getByText(/\w{3} \d{1,2} - \w{3} \d{1,2}, \d{4}/);
    expect(rangeDisplay).toBeInTheDocument();
  });

  it('shows days selected info', () => {
    render(<DateRangeSelector dateRange={mockDateRange} onChange={mockOnChange} />);
    
    expect(screen.getByText(/\d+ days selected/)).toBeInTheDocument();
  });

  it('calls onChange when preset button is clicked', () => {
    render(<DateRangeSelector dateRange={mockDateRange} onChange={mockOnChange} />);
    
    const todayButton = screen.getByText('Today');
    fireEvent.click(todayButton);
    
    expect(mockOnChange).toHaveBeenCalledTimes(1);
    expect(mockOnChange).toHaveBeenCalledWith({
      startDate: expect.any(Date),
      endDate: expect.any(Date)
    });
  });

  it('highlights active preset button', () => {
    // Mock date range that matches "Last 7 days"
    const sevenDaysRange = {
      startDate: startOfDay(subDays(new Date(), 7)),
      endDate: endOfDay(new Date())
    };
    
    render(<DateRangeSelector dateRange={sevenDaysRange} onChange={mockOnChange} />);
    
    const sevenDaysButton = screen.getByText('Last 7 days');
    expect(sevenDaysButton).toHaveClass('active');
  });

  it('enters custom mode when Custom Range is clicked', () => {
    render(<DateRangeSelector dateRange={mockDateRange} onChange={mockOnChange} />);
    
    const customButton = screen.getByText('Custom Range');
    fireEvent.click(customButton);
    
    expect(screen.getByLabelText('From:')).toBeInTheDocument();
    expect(screen.getByLabelText('To:')).toBeInTheDocument();
    expect(screen.getByText('Apply')).toBeInTheDocument();
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('shows date inputs in custom mode', () => {
    render(<DateRangeSelector dateRange={mockDateRange} onChange={mockOnChange} />);
    
    fireEvent.click(screen.getByText('Custom Range'));
    
    const fromInput = screen.getByLabelText('From:') as HTMLInputElement;
    const toInput = screen.getByLabelText('To:') as HTMLInputElement;
    
    expect(fromInput.type).toBe('date');
    expect(toInput.type).toBe('date');
    expect(fromInput.value).toBeTruthy();
    expect(toInput.value).toBeTruthy();
  });

  it('applies custom date range when Apply is clicked', () => {
    render(<DateRangeSelector dateRange={mockDateRange} onChange={mockOnChange} />);
    
    // Enter custom mode
    fireEvent.click(screen.getByText('Custom Range'));
    
    // Set custom dates
    const fromInput = screen.getByLabelText('From:');
    const toInput = screen.getByLabelText('To:');
    
    fireEvent.change(fromInput, { target: { value: '2025-01-01' } });
    fireEvent.change(toInput, { target: { value: '2025-01-07' } });
    
    // Apply changes
    fireEvent.click(screen.getByText('Apply'));
    
    expect(mockOnChange).toHaveBeenCalledWith({
      startDate: expect.any(Date),
      endDate: expect.any(Date)
    });
  });

  it('cancels custom mode when Cancel is clicked', () => {
    render(<DateRangeSelector dateRange={mockDateRange} onChange={mockOnChange} />);
    
    // Enter custom mode
    fireEvent.click(screen.getByText('Custom Range'));
    expect(screen.getByLabelText('From:')).toBeInTheDocument();
    
    // Cancel
    fireEvent.click(screen.getByText('Cancel'));
    
    // Should return to preset mode
    expect(screen.queryByLabelText('From:')).not.toBeInTheDocument();
    expect(screen.getByText('Last 7 days')).toBeInTheDocument();
  });

  it('disables Apply button when dates are empty', () => {
    render(<DateRangeSelector dateRange={mockDateRange} onChange={mockOnChange} />);
    
    // Enter custom mode
    fireEvent.click(screen.getByText('Custom Range'));
    
    // Clear dates
    const fromInput = screen.getByLabelText('From:');
    fireEvent.change(fromInput, { target: { value: '' } });
    
    const applyButton = screen.getByText('Apply');
    expect(applyButton).toBeDisabled();
  });

  it('validates date range in custom mode', () => {
    render(<DateRangeSelector dateRange={mockDateRange} onChange={mockOnChange} />);
    
    // Enter custom mode
    fireEvent.click(screen.getByText('Custom Range'));
    
    const fromInput = screen.getByLabelText('From:') as HTMLInputElement;
    const toInput = screen.getByLabelText('To:') as HTMLInputElement;
    
    // Set invalid range (end before start)
    fireEvent.change(fromInput, { target: { value: '2025-01-07' } });
    fireEvent.change(toInput, { target: { value: '2025-01-01' } });
    
    // Apply should still work, but date validation should happen in the component
    fireEvent.click(screen.getByText('Apply'));
    
    // Component should handle validation internally
    expect(fromInput.max).toBeTruthy();
    expect(toInput.min).toBeTruthy();
  });

  it('has correct CSS classes', () => {
    const { container } = render(<DateRangeSelector dateRange={mockDateRange} onChange={mockOnChange} />);
    
    expect(container.querySelector('.date-range-selector')).toBeInTheDocument();
    expect(container.querySelector('.filter-label')).toBeInTheDocument();
    expect(container.querySelector('.preset-controls')).toBeInTheDocument();
    expect(container.querySelector('.preset-buttons')).toBeInTheDocument();
    expect(container.querySelector('.range-info')).toBeInTheDocument();
  });

  it('displays Custom when using custom date range', () => {
    // Use a date range that doesn't match any preset
    const customRange = {
      startDate: startOfDay(subDays(new Date(), 15)),
      endDate: endOfDay(subDays(new Date(), 5))
    };
    
    render(<DateRangeSelector dateRange={customRange} onChange={mockOnChange} />);
    
    // No preset button should be active, indicating "Custom" range
    const presetButtons = screen.getAllByRole('button');
    const activeButton = presetButtons.find(button => button.classList.contains('active'));
    expect(activeButton).toBeFalsy();
  });

  it('handles Today preset correctly', () => {
    render(<DateRangeSelector dateRange={mockDateRange} onChange={mockOnChange} />);
    
    const todayButton = screen.getByText('Today');
    fireEvent.click(todayButton);
    
    expect(mockOnChange).toHaveBeenCalledWith({
      startDate: expect.any(Date),
      endDate: expect.any(Date)
    });
    
    // Verify the dates are for today
    const call = mockOnChange.mock.calls[0][0];
    const startDate = call.startDate;
    const endDate = call.endDate;
    
    expect(startDate.toDateString()).toBe(new Date().toDateString());
    expect(endDate.toDateString()).toBe(new Date().toDateString());
  });

  it('calculates days selected correctly', () => {
    const threeDayRange = {
      startDate: startOfDay(subDays(new Date(), 3)),
      endDate: endOfDay(new Date())
    };
    
    render(<DateRangeSelector dateRange={threeDayRange} onChange={mockOnChange} />);
    
    expect(screen.getByText('4 days selected')).toBeInTheDocument(); // Inclusive count
  });
});