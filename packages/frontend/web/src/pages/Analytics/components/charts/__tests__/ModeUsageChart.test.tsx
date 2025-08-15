import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import ModeUsageChart from '../ModeUsageChart';

// Mock recharts components
jest.mock('recharts', () => ({
  PieChart: ({ children }: any) => <div data-testid="pie-chart">{children}</div>,
  Pie: ({ data }: any) => <div data-testid="pie">{data?.length} data points</div>,
  Cell: () => <div data-testid="cell" />,
  ResponsiveContainer: ({ children }: any) => <div data-testid="responsive-container">{children}</div>,
  Legend: ({ content }: any) => {
    if (typeof content === 'function') {
      return content({ payload: [] });
    }
    return <div data-testid="legend" />;
  },
  Tooltip: ({ content }: any) => {
    if (typeof content === 'function') {
      return content({ active: false, payload: [] });
    }
    return <div data-testid="tooltip" />;
  }
}));

const mockData = [
  { name: 'Instant', value: 45, percentage: 45 },
  { name: 'Efficient', value: 35, percentage: 35 },
  { name: 'Balanced', value: 20, percentage: 20 }
];

describe('ModeUsageChart', () => {
  it('renders the chart with provided data', () => {
    render(<ModeUsageChart data={mockData} />);
    
    expect(screen.getByTestId('responsive-container')).toBeInTheDocument();
    expect(screen.getByTestId('pie-chart')).toBeInTheDocument();
    expect(screen.getByText('3 data points')).toBeInTheDocument();
  });

  it('displays total transactions summary', () => {
    render(<ModeUsageChart data={mockData} />);
    
    expect(screen.getByText('Total Transactions')).toBeInTheDocument();
    expect(screen.getByText('100')).toBeInTheDocument(); // Sum of all values
  });

  it('displays mode breakdown with correct values', () => {
    render(<ModeUsageChart data={mockData} />);
    
    // Check that all modes are displayed
    expect(screen.getByText('Instant')).toBeInTheDocument();
    expect(screen.getByText('Efficient')).toBeInTheDocument();
    expect(screen.getByText('Balanced')).toBeInTheDocument();
    
    // Check values and percentages
    expect(screen.getByText('45 (45%)')).toBeInTheDocument();
    expect(screen.getByText('35 (35%)')).toBeInTheDocument();
    expect(screen.getByText('20 (20%)')).toBeInTheDocument();
  });

  it('has correct CSS classes for styling', () => {
    const { container } = render(<ModeUsageChart data={mockData} />);
    
    expect(container.querySelector('.mode-usage-chart')).toBeInTheDocument();
    expect(container.querySelector('.chart-summary')).toBeInTheDocument();
    expect(container.querySelector('.total-transactions')).toBeInTheDocument();
    expect(container.querySelector('.mode-breakdown')).toBeInTheDocument();
  });

  it('renders with custom height when provided', () => {
    render(<ModeUsageChart data={mockData} height={500} />);
    
    // The ResponsiveContainer should receive the height prop
    expect(screen.getByTestId('responsive-container')).toBeInTheDocument();
  });

  it('handles empty data gracefully', () => {
    render(<ModeUsageChart data={[]} />);
    
    expect(screen.getByText('Total Transactions')).toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.getByText('0 data points')).toBeInTheDocument();
  });

  it('calculates total transactions correctly', () => {
    const customData = [
      { name: 'Instant', value: 100, percentage: 50 },
      { name: 'Efficient', value: 75, percentage: 37.5 },
      { name: 'Balanced', value: 25, percentage: 12.5 }
    ];
    
    render(<ModeUsageChart data={customData} />);
    
    expect(screen.getByText('200')).toBeInTheDocument(); // 100 + 75 + 25
  });

  it('displays mode breakdown items with correct structure', () => {
    const { container } = render(<ModeUsageChart data={mockData} />);
    
    const modeItems = container.querySelectorAll('.mode-item');
    expect(modeItems).toHaveLength(3);
    
    // Check that each mode item has the required elements
    modeItems.forEach(item => {
      expect(item.querySelector('.mode-indicator')).toBeInTheDocument();
      expect(item.querySelector('.mode-details')).toBeInTheDocument();
      expect(item.querySelector('.mode-name')).toBeInTheDocument();
      expect(item.querySelector('.mode-stats')).toBeInTheDocument();
    });
  });

  it('formats large numbers correctly', () => {
    const largeData = [
      { name: 'Instant', value: 1500, percentage: 60 },
      { name: 'Efficient', value: 1000, percentage: 40 }
    ];
    
    render(<ModeUsageChart data={largeData} />);
    
    expect(screen.getByText('2,500')).toBeInTheDocument(); // Total with comma formatting
    expect(screen.getByText('1,500 (60%)')).toBeInTheDocument();
    expect(screen.getByText('1,000 (40%)')).toBeInTheDocument();
  });

  it('has accessible structure', () => {
    render(<ModeUsageChart data={mockData} />);
    
    // Chart should be contained within the component
    expect(screen.getByTestId('responsive-container')).toBeInTheDocument();
    
    // Summary information should be accessible
    expect(screen.getByText('Total Transactions')).toBeInTheDocument();
    
    // Mode breakdown should list all modes
    mockData.forEach(mode => {
      expect(screen.getByText(mode.name)).toBeInTheDocument();
    });
  });
});