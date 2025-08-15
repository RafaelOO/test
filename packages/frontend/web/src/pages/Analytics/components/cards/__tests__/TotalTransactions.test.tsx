import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import TotalTransactions from '../TotalTransactions';

describe('TotalTransactions', () => {
  it('renders with basic value', () => {
    render(<TotalTransactions value={1543} />);
    
    expect(screen.getByText('Total Transactions')).toBeInTheDocument();
    expect(screen.getByText('1,543')).toBeInTheDocument();
    expect(screen.getByText('📊')).toBeInTheDocument();
  });

  it('displays loading state correctly', () => {
    render(<TotalTransactions value={0} loading={true} />);
    
    expect(screen.getByText('Total Transactions')).toBeInTheDocument();
    expect(screen.getByText('---')).toBeInTheDocument();
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    
    // Check loading state class
    const card = screen.getByText('Total Transactions').closest('.stat-card');
    expect(card).toHaveClass('loading');
  });

  it('calculates and displays positive change correctly', () => {
    render(<TotalTransactions value={1543} previousValue={1400} />);
    
    expect(screen.getByText('1,543')).toBeInTheDocument();
    
    // Check for positive change indicator
    expect(screen.getByText('↗')).toBeInTheDocument();
    expect(screen.getByText('10.2%')).toBeInTheDocument();
    expect(screen.getByText('vs previous period')).toBeInTheDocument();
    
    // Check for positive change styling
    const changeElement = screen.getByText('10.2%').closest('.stat-change');
    expect(changeElement).toHaveClass('positive');
  });

  it('calculates and displays negative change correctly', () => {
    render(<TotalTransactions value={1200} previousValue={1400} />);
    
    expect(screen.getByText('1,200')).toBeInTheDocument();
    
    // Check for negative change indicator
    expect(screen.getByText('↘')).toBeInTheDocument();
    expect(screen.getByText('14.3%')).toBeInTheDocument();
    
    // Check for negative change styling
    const changeElement = screen.getByText('14.3%').closest('.stat-change');
    expect(changeElement).toHaveClass('negative');
  });

  it('shows description when no previous value is provided', () => {
    render(<TotalTransactions value={1543} />);
    
    expect(screen.getByText('Total number of transactions processed')).toBeInTheDocument();
    expect(screen.queryByText('vs previous period')).not.toBeInTheDocument();
  });

  it('calculates processing rate correctly', () => {
    render(<TotalTransactions value={1500} />);
    
    expect(screen.getByText('Processing Rate:')).toBeInTheDocument();
    expect(screen.getByText('50.0 per day')).toBeInTheDocument(); // 1500 / 30 = 50
  });

  it('handles zero value correctly', () => {
    render(<TotalTransactions value={0} previousValue={0} />);
    
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.getByText('0.0 per day')).toBeInTheDocument();
    expect(screen.queryByText('↗')).not.toBeInTheDocument();
    expect(screen.queryByText('↘')).not.toBeInTheDocument();
  });

  it('formats large numbers with commas', () => {
    render(<TotalTransactions value={1234567} />);
    
    expect(screen.getByText('1,234,567')).toBeInTheDocument();
    expect(screen.getByText('41,152.2 per day')).toBeInTheDocument(); // Large number formatting
  });

  it('has correct CSS classes for styling', () => {
    const { container } = render(<TotalTransactions value={1543} />);
    
    expect(container.querySelector('.stat-card.transactions')).toBeInTheDocument();
    expect(container.querySelector('.stat-header')).toBeInTheDocument();
    expect(container.querySelector('.stat-icon.transactions')).toBeInTheDocument();
    expect(container.querySelector('.stat-info')).toBeInTheDocument();
    expect(container.querySelector('.stat-label')).toBeInTheDocument();
    expect(container.querySelector('.stat-value')).toBeInTheDocument();
    expect(container.querySelector('.stat-footer')).toBeInTheDocument();
    expect(container.querySelector('.stat-trend')).toBeInTheDocument();
  });

  it('handles edge case of zero previous value', () => {
    render(<TotalTransactions value={1543} previousValue={0} />);
    
    // Should not show change when previous value is 0
    expect(screen.queryByText('↗')).not.toBeInTheDocument();
    expect(screen.queryByText('↘')).not.toBeInTheDocument();
    expect(screen.getByText('Total number of transactions processed')).toBeInTheDocument();
  });

  it('calculates percentage change accurately', () => {
    render(<TotalTransactions value={150} previousValue={100} />);
    
    // (150 - 100) / 100 * 100 = 50%
    expect(screen.getByText('50.0%')).toBeInTheDocument();
    expect(screen.getByText('↗')).toBeInTheDocument();
  });

  it('displays stat details section with correct content', () => {
    render(<TotalTransactions value={1543} previousValue={1400} />);
    
    const statsDetails = screen.getByText('↗').closest('.stat-details');
    expect(statsDetails).toBeInTheDocument();
    
    // Should contain change information
    expect(statsDetails).toHaveTextContent('↗');
    expect(statsDetails).toHaveTextContent('10.2%');
    expect(statsDetails).toHaveTextContent('vs previous period');
  });

  it('displays footer with processing rate', () => {
    render(<TotalTransactions value={900} />);
    
    const footer = screen.getByText('Processing Rate:').closest('.stat-footer');
    expect(footer).toBeInTheDocument();
    
    const trendSection = footer?.querySelector('.stat-trend');
    expect(trendSection).toBeInTheDocument();
    expect(trendSection).toHaveTextContent('Processing Rate:');
    expect(trendSection).toHaveTextContent('30.0 per day');
  });
});