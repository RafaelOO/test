import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import AnalyticsDashboard from '../AnalyticsDashboard';

// Mock the chart components to avoid recharts rendering issues in tests
jest.mock('../components/charts/ModeUsageChart', () => {
  return function MockModeUsageChart({ data }: any) {
    return <div data-testid="mode-usage-chart">Mode Usage Chart - {data.length} items</div>;
  };
});

jest.mock('../components/charts/TransactionVolumeChart', () => {
  return function MockTransactionVolumeChart({ data }: any) {
    return <div data-testid="transaction-volume-chart">Transaction Volume Chart - {data.length} items</div>;
  };
});

jest.mock('../components/charts/SuccessRateChart', () => {
  return function MockSuccessRateChart({ data }: any) {
    return <div data-testid="success-rate-chart">Success Rate Chart - {data.length} items</div>;
  };
});

jest.mock('../components/charts/CostAnalysisChart', () => {
  return function MockCostAnalysisChart({ data }: any) {
    return <div data-testid="cost-analysis-chart">Cost Analysis Chart - {data.length} items</div>;
  };
});

jest.mock('../components/cards/TotalTransactions', () => {
  return function MockTotalTransactions({ value }: any) {
    return <div data-testid="total-transactions-card">Total: {value}</div>;
  };
});

jest.mock('../components/cards/AverageGasFee', () => {
  return function MockAverageGasFee({ value }: any) {
    return <div data-testid="average-gas-fee-card">Gas Fee: {value}</div>;
  };
});

jest.mock('../components/cards/SuccessRate', () => {
  return function MockSuccessRate({ value }: any) {
    return <div data-testid="success-rate-card">Success: {value}%</div>;
  };
});

jest.mock('../components/cards/ActiveUsers', () => {
  return function MockActiveUsers({ value }: any) {
    return <div data-testid="active-users-card">Users: {value}</div>;
  };
});

jest.mock('../components/filters/DateRangeSelector', () => {
  return function MockDateRangeSelector({ onChange }: any) {
    return (
      <div data-testid="date-range-selector">
        <button onClick={() => onChange({ startDate: new Date(), endDate: new Date() })}>
          Change Date
        </button>
      </div>
    );
  };
});

jest.mock('../components/filters/ModeFilter', () => {
  return function MockModeFilter({ onChange }: any) {
    return (
      <div data-testid="mode-filter">
        <button onClick={() => onChange(['instant'])}>
          Change Mode
        </button>
      </div>
    );
  };
});

jest.mock('../components/filters/ExportControls', () => {
  return function MockExportControls({ onExport }: any) {
    return (
      <div data-testid="export-controls">
        <button onClick={() => onExport('csv')}>
          Export CSV
        </button>
      </div>
    );
  };
});

describe('AnalyticsDashboard', () => {
  beforeEach(() => {
    // Clear any previous mocks
    jest.clearAllMocks();
  });

  it('renders the analytics dashboard with loading state initially', () => {
    render(<AnalyticsDashboard />);
    
    expect(screen.getByText('Loading analytics data...')).toBeInTheDocument();
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
  });

  it('renders the complete dashboard after loading', async () => {
    render(<AnalyticsDashboard />);
    
    // Wait for loading to complete
    await waitFor(() => {
      expect(screen.queryByText('Loading analytics data...')).not.toBeInTheDocument();
    });

    // Check main header
    expect(screen.getByText('Analytics Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Universal Stamps Protocol Analytics')).toBeInTheDocument();

    // Check filter components
    expect(screen.getByTestId('date-range-selector')).toBeInTheDocument();
    expect(screen.getByTestId('mode-filter')).toBeInTheDocument();
    expect(screen.getByTestId('export-controls')).toBeInTheDocument();

    // Check stat cards
    expect(screen.getByTestId('total-transactions-card')).toBeInTheDocument();
    expect(screen.getByTestId('average-gas-fee-card')).toBeInTheDocument();
    expect(screen.getByTestId('success-rate-card')).toBeInTheDocument();
    expect(screen.getByTestId('active-users-card')).toBeInTheDocument();

    // Check charts
    expect(screen.getByTestId('mode-usage-chart')).toBeInTheDocument();
    expect(screen.getByTestId('transaction-volume-chart')).toBeInTheDocument();
    expect(screen.getByTestId('success-rate-chart')).toBeInTheDocument();
    expect(screen.getByTestId('cost-analysis-chart')).toBeInTheDocument();
  });

  it('displays mock data correctly in stat cards', async () => {
    render(<AnalyticsDashboard />);
    
    await waitFor(() => {
      expect(screen.queryByText('Loading analytics data...')).not.toBeInTheDocument();
    });

    // Check that mock data is displayed
    expect(screen.getByText('Total: 1543')).toBeInTheDocument();
    expect(screen.getByText('Gas Fee: 0.00125')).toBeInTheDocument();
    expect(screen.getByText('Success: 94.5%')).toBeInTheDocument();
    expect(screen.getByText('Users: 234')).toBeInTheDocument();
  });

  it('displays chart titles correctly', async () => {
    render(<AnalyticsDashboard />);
    
    await waitFor(() => {
      expect(screen.queryByText('Loading analytics data...')).not.toBeInTheDocument();
    });

    expect(screen.getByText('Mode Usage Distribution')).toBeInTheDocument();
    expect(screen.getByText('Success Rate by Mode')).toBeInTheDocument();
    expect(screen.getByText('Transaction Volume Over Time')).toBeInTheDocument();
    expect(screen.getByText('Cost Analysis')).toBeInTheDocument();
  });

  it('handles date range filter changes', async () => {
    render(<AnalyticsDashboard />);
    
    await waitFor(() => {
      expect(screen.queryByText('Loading analytics data...')).not.toBeInTheDocument();
    });

    const changeDateButton = screen.getByText('Change Date');
    fireEvent.click(changeDateButton);
    
    // The component should re-render with new date range
    // Since we're using mock data, we just verify the component doesn't crash
    expect(screen.getByText('Analytics Dashboard')).toBeInTheDocument();
  });

  it('handles mode filter changes', async () => {
    render(<AnalyticsDashboard />);
    
    await waitFor(() => {
      expect(screen.queryByText('Loading analytics data...')).not.toBeInTheDocument();
    });

    const changeModeButton = screen.getByText('Change Mode');
    fireEvent.click(changeModeButton);
    
    // The component should handle mode filter changes
    expect(screen.getByText('Analytics Dashboard')).toBeInTheDocument();
  });

  it('handles export functionality', async () => {
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});
    
    render(<AnalyticsDashboard />);
    
    await waitFor(() => {
      expect(screen.queryByText('Loading analytics data...')).not.toBeInTheDocument();
    });

    const exportButton = screen.getByText('Export CSV');
    fireEvent.click(exportButton);
    
    expect(consoleSpy).toHaveBeenCalledWith('Exporting analytics data in csv format...');
    expect(alertSpy).toHaveBeenCalledWith('Export in CSV format will be implemented soon!');
    
    consoleSpy.mockRestore();
    alertSpy.mockRestore();
  });

  it('has correct CSS classes for styling', async () => {
    const { container } = render(<AnalyticsDashboard />);
    
    await waitFor(() => {
      expect(screen.queryByText('Loading analytics data...')).not.toBeInTheDocument();
    });

    // Check main container class
    expect(container.querySelector('.analytics-dashboard')).toBeInTheDocument();
    
    // Check section classes
    expect(container.querySelector('.analytics-header')).toBeInTheDocument();
    expect(container.querySelector('.analytics-filters')).toBeInTheDocument();
    expect(container.querySelector('.analytics-stats-cards')).toBeInTheDocument();
    expect(container.querySelector('.analytics-charts')).toBeInTheDocument();
  });

  it('displays chart containers with correct layout classes', async () => {
    const { container } = render(<AnalyticsDashboard />);
    
    await waitFor(() => {
      expect(screen.queryByText('Loading analytics data...')).not.toBeInTheDocument();
    });

    // Check chart row and container classes
    const chartRows = container.querySelectorAll('.chart-row');
    expect(chartRows).toHaveLength(3); // Two half-width charts, one full-width chart, one full-width chart

    const halfWidthContainers = container.querySelectorAll('.chart-container.half-width');
    expect(halfWidthContainers).toHaveLength(2); // Mode Usage and Success Rate

    const fullWidthContainers = container.querySelectorAll('.chart-container.full-width');
    expect(fullWidthContainers).toHaveLength(2); // Transaction Volume and Cost Analysis
  });

  it('renders with correct accessibility attributes', async () => {
    render(<AnalyticsDashboard />);
    
    await waitFor(() => {
      expect(screen.queryByText('Loading analytics data...')).not.toBeInTheDocument();
    });

    // Check that main heading is present
    const mainHeading = screen.getByRole('heading', { name: /analytics dashboard/i });
    expect(mainHeading).toBeInTheDocument();
    expect(mainHeading.tagName).toBe('H1');

    // Check that chart headings are present
    const chartHeadings = screen.getAllByRole('heading', { level: 3 });
    expect(chartHeadings).toHaveLength(4); // One for each chart
  });
});