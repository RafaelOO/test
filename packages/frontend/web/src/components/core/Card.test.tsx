import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Card, CardProps } from './Card';

describe('Card Component', () => {
  const defaultProps: CardProps = {
    children: 'Card content',
  };

  it('renders card with content', () => {
    render(<Card {...defaultProps} />);
    expect(screen.getByText('Card content')).toBeInTheDocument();
  });

  it('renders title when provided', () => {
    render(<Card {...defaultProps} title="Card Title" />);
    expect(screen.getByText('Card Title')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3 })).toBeInTheDocument();
  });

  it('renders subtitle when provided', () => {
    render(<Card {...defaultProps} subtitle="Card Subtitle" />);
    expect(screen.getByText('Card Subtitle')).toBeInTheDocument();
  });

  it('renders actions when provided', () => {
    const actions = <button>Action Button</button>;
    render(<Card {...defaultProps} actions={actions} />);
    expect(screen.getByText('Action Button')).toBeInTheDocument();
  });

  it('renders title, subtitle, and actions together', () => {
    const actions = <button>Action</button>;
    render(
      <Card
        {...defaultProps}
        title="Title"
        subtitle="Subtitle"
        actions={actions}
      />
    );
    
    expect(screen.getByText('Title')).toBeInTheDocument();
    expect(screen.getByText('Subtitle')).toBeInTheDocument();
    expect(screen.getByText('Action')).toBeInTheDocument();
  });

  it('applies hoverable class when hoverable prop is true', () => {
    const { container } = render(<Card {...defaultProps} hoverable />);
    expect(container.firstChild).toHaveClass('card--hoverable');
  });

  it('does not apply hoverable class when hoverable prop is false', () => {
    const { container } = render(<Card {...defaultProps} hoverable={false} />);
    expect(container.firstChild).not.toHaveClass('card--hoverable');
  });

  it('applies custom className', () => {
    const { container } = render(<Card {...defaultProps} className="custom-card" />);
    expect(container.firstChild).toHaveClass('custom-card');
  });

  it('handles click events when onClick is provided', () => {
    const handleClick = jest.fn();
    render(<Card {...defaultProps} onClick={handleClick} />);
    
    fireEvent.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('applies clickable class when onClick is provided', () => {
    const handleClick = jest.fn();
    const { container } = render(<Card {...defaultProps} onClick={handleClick} />);
    expect(container.firstChild).toHaveClass('card--clickable');
  });

  it('has proper accessibility attributes when clickable', () => {
    const handleClick = jest.fn();
    render(<Card {...defaultProps} onClick={handleClick} />);
    
    const card = screen.getByRole('button');
    expect(card).toHaveAttribute('tabIndex', '0');
    expect(card).toHaveAttribute('aria-pressed', 'false');
  });

  it('handles keyboard events when clickable', () => {
    const handleClick = jest.fn();
    render(<Card {...defaultProps} onClick={handleClick} />);
    
    const card = screen.getByRole('button');
    
    // Test Enter key
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(handleClick).toHaveBeenCalledTimes(1);
    
    // Test Space key
    fireEvent.keyDown(card, { key: ' ' });
    expect(handleClick).toHaveBeenCalledTimes(2);
    
    // Test other key (should not trigger)
    fireEvent.keyDown(card, { key: 'Escape' });
    expect(handleClick).toHaveBeenCalledTimes(2);
  });

  it('does not have button role when not clickable', () => {
    render(<Card {...defaultProps} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('applies custom test id', () => {
    render(<Card {...defaultProps} data-testid="custom-card" />);
    expect(screen.getByTestId('custom-card')).toBeInTheDocument();
  });

  it('applies test ids to sub-elements when provided', () => {
    render(
      <Card
        {...defaultProps}
        title="Title"
        subtitle="Subtitle"
        actions={<button>Action</button>}
        data-testid="test-card"
      />
    );
    
    expect(screen.getByTestId('test-card-title')).toBeInTheDocument();
    expect(screen.getByTestId('test-card-subtitle')).toBeInTheDocument();
    expect(screen.getByTestId('test-card-actions')).toBeInTheDocument();
    expect(screen.getByTestId('test-card-content')).toBeInTheDocument();
  });

  it('renders complex children correctly', () => {
    render(
      <Card {...defaultProps}>
        <div>
          <p>Paragraph content</p>
          <button>Child button</button>
        </div>
      </Card>
    );
    
    expect(screen.getByText('Paragraph content')).toBeInTheDocument();
    expect(screen.getByText('Child button')).toBeInTheDocument();
  });

  it('does not render header when no title, subtitle, or actions', () => {
    const { container } = render(<Card {...defaultProps} />);
    expect(container.querySelector('.card__header')).not.toBeInTheDocument();
  });

  it('renders header when any of title, subtitle, or actions is provided', () => {
    const { rerender, container } = render(<Card {...defaultProps} title="Title" />);
    expect(container.querySelector('.card__header')).toBeInTheDocument();

    rerender(<Card {...defaultProps} subtitle="Subtitle" />);
    expect(container.querySelector('.card__header')).toBeInTheDocument();

    rerender(<Card {...defaultProps} actions={<button>Action</button>} />);
    expect(container.querySelector('.card__header')).toBeInTheDocument();
  });
});