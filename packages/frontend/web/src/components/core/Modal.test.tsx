import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Modal, ModalProps } from './Modal';

// Mock createPortal to render in the same container for testing
jest.mock('react-dom', () => ({
  ...jest.requireActual('react-dom'),
  createPortal: (child: React.ReactNode) => child,
}));

describe('Modal Component', () => {
  const defaultProps: ModalProps = {
    isOpen: true,
    onClose: jest.fn(),
    title: 'Test Modal',
    children: 'Modal content',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    // Reset body overflow style
    document.body.style.overflow = '';
  });

  afterEach(() => {
    // Clean up any side effects
    document.body.style.overflow = '';
  });

  it('renders modal when isOpen is true', () => {
    render(<Modal {...defaultProps} />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Test Modal')).toBeInTheDocument();
    expect(screen.getByText('Modal content')).toBeInTheDocument();
  });

  it('does not render modal when isOpen is false', () => {
    render(<Modal {...defaultProps} isOpen={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('applies correct size classes', () => {
    const { rerender } = render(<Modal {...defaultProps} size="sm" />);
    expect(screen.getByRole('dialog')).toHaveClass('modal--sm');

    rerender(<Modal {...defaultProps} size="md" />);
    expect(screen.getByRole('dialog')).toHaveClass('modal--md');

    rerender(<Modal {...defaultProps} size="lg" />);
    expect(screen.getByRole('dialog')).toHaveClass('modal--lg');

    rerender(<Modal {...defaultProps} size="xl" />);
    expect(screen.getByRole('dialog')).toHaveClass('modal--xl');
  });

  it('calls onClose when close button is clicked', () => {
    const handleClose = jest.fn();
    render(<Modal {...defaultProps} onClose={handleClose} />);
    
    fireEvent.click(screen.getByLabelText('Close modal'));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when overlay is clicked and closeOnOverlayClick is true', () => {
    const handleClose = jest.fn();
    render(<Modal {...defaultProps} onClose={handleClose} closeOnOverlayClick data-testid="test-modal" />);
    
    fireEvent.click(screen.getByTestId('test-modal-overlay'));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('does not call onClose when overlay is clicked and closeOnOverlayClick is false', () => {
    const handleClose = jest.fn();
    render(<Modal {...defaultProps} onClose={handleClose} closeOnOverlayClick={false} data-testid="test-modal" />);
    
    fireEvent.click(screen.getByTestId('test-modal-overlay'));
    expect(handleClose).not.toHaveBeenCalled();
  });

  it('does not call onClose when modal content is clicked', () => {
    const handleClose = jest.fn();
    render(<Modal {...defaultProps} onClose={handleClose} />);
    
    fireEvent.click(screen.getByRole('dialog'));
    expect(handleClose).not.toHaveBeenCalled();
  });

  it('calls onClose when Escape key is pressed and closeOnEsc is true', () => {
    const handleClose = jest.fn();
    render(<Modal {...defaultProps} onClose={handleClose} closeOnEsc />);
    
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('does not call onClose when Escape key is pressed and closeOnEsc is false', () => {
    const handleClose = jest.fn();
    render(<Modal {...defaultProps} onClose={handleClose} closeOnEsc={false} />);
    
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(handleClose).not.toHaveBeenCalled();
  });

  it('hides close button when showCloseButton is false', () => {
    render(<Modal {...defaultProps} showCloseButton={false} />);
    expect(screen.queryByLabelText('Close modal')).not.toBeInTheDocument();
  });

  it('shows close button by default', () => {
    render(<Modal {...defaultProps} />);
    expect(screen.getByLabelText('Close modal')).toBeInTheDocument();
  });

  it('applies custom className', () => {
    render(<Modal {...defaultProps} className="custom-modal" />);
    expect(screen.getByRole('dialog')).toHaveClass('custom-modal');
  });

  it('applies custom test id and creates sub-element test ids', () => {
    render(<Modal {...defaultProps} data-testid="custom-modal" />);
    
    expect(screen.getByTestId('custom-modal')).toBeInTheDocument();
    expect(screen.getByTestId('custom-modal-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('custom-modal-title')).toBeInTheDocument();
    expect(screen.getByTestId('custom-modal-content')).toBeInTheDocument();
    expect(screen.getByTestId('custom-modal-close')).toBeInTheDocument();
  });

  it('has proper accessibility attributes', () => {
    render(<Modal {...defaultProps} data-testid="accessible-modal" />);
    
    const modal = screen.getByRole('dialog');
    expect(modal).toHaveAttribute('aria-modal', 'true');
    expect(modal).toHaveAttribute('aria-labelledby', 'accessible-modal-title');
  });

  it('prevents body scroll when modal is open', () => {
    render(<Modal {...defaultProps} />);
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('restores body scroll when modal is closed', () => {
    const { rerender } = render(<Modal {...defaultProps} />);
    expect(document.body.style.overflow).toBe('hidden');
    
    rerender(<Modal {...defaultProps} isOpen={false} />);
    expect(document.body.style.overflow).toBe('');
  });

  it('handles tab key for focus trapping', () => {
    render(
      <Modal {...defaultProps} data-testid="focus-modal">
        <button>First Button</button>
        <button>Second Button</button>
      </Modal>
    );
    
    const modal = screen.getByRole('dialog');
    const firstButton = screen.getByText('First Button');
    const secondButton = screen.getByText('Second Button');
    
    // Focus the first button
    firstButton.focus();
    
    // Tab to second button
    fireEvent.keyDown(modal, { key: 'Tab' });
    
    // Shift+Tab from first button should focus last element
    fireEvent.keyDown(modal, { key: 'Tab', shiftKey: true });
  });

  it('renders complex children correctly', () => {
    render(
      <Modal {...defaultProps}>
        <div>
          <p>Paragraph content</p>
          <button>Modal button</button>
          <input placeholder="Modal input" />
        </div>
      </Modal>
    );
    
    expect(screen.getByText('Paragraph content')).toBeInTheDocument();
    expect(screen.getByText('Modal button')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Modal input')).toBeInTheDocument();
  });

  it('focuses modal on open', async () => {
    render(<Modal {...defaultProps} />);
    const modal = screen.getByRole('dialog');
    
    await waitFor(() => {
      expect(modal).toHaveFocus();
    });
  });

  it('handles other keyboard keys without triggering close', () => {
    const handleClose = jest.fn();
    render(<Modal {...defaultProps} onClose={handleClose} />);
    
    fireEvent.keyDown(document, { key: 'Enter' });
    fireEvent.keyDown(document, { key: 'Space' });
    fireEvent.keyDown(document, { key: 'ArrowDown' });
    
    expect(handleClose).not.toHaveBeenCalled();
  });

  it('cleans up event listeners on unmount', () => {
    const { unmount } = render(<Modal {...defaultProps} />);
    
    const removeEventListenerSpy = jest.spyOn(document, 'removeEventListener');
    unmount();
    
    expect(removeEventListenerSpy).toHaveBeenCalledWith('keydown', expect.any(Function));
    removeEventListenerSpy.mockRestore();
  });
});