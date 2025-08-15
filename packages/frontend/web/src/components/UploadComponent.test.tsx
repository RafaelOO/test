import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import UploadComponent, { ArtworkMetadata } from './UploadComponent';

// Mock URL.createObjectURL and revokeObjectURL
global.URL.createObjectURL = jest.fn(() => 'blob:mock-url');
global.URL.revokeObjectURL = jest.fn();

// Mock Image constructor for dimension checking
global.Image = jest.fn(() => ({
  onload: null,
  onerror: null,
  src: '',
  width: 800,
  height: 600,
})) as any;

// Mock file creation helper
const createMockFile = (name: string, size: number, type: string) => {
  const file = new File(['a'.repeat(size)], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

describe('UploadComponent', () => {
  const mockOnUpload = jest.fn();

  const defaultProps = {
    onUpload: mockOnUpload,
    walletConnected: true,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    // Reset Image mock
    const ImageMock = global.Image as jest.MockedClass<typeof Image>;
    ImageMock.mockClear();
  });

  describe('Basic Rendering', () => {
    test('renders upload area with instructions', () => {
      render(<UploadComponent {...defaultProps} />);
      expect(screen.getByText(/Upload Your Artwork/)).toBeInTheDocument();
      expect(screen.getByText(/Drop your artwork here/)).toBeInTheDocument();
    });

    test('shows click to browse text', () => {
      render(<UploadComponent {...defaultProps} />);
      expect(screen.getByText(/or click to browse files/)).toBeInTheDocument();
    });

    test('displays accepted file formats', () => {
      render(<UploadComponent {...defaultProps} />);
      expect(screen.getByText(/Supported formats:/)).toBeInTheDocument();
      expect(screen.getByText(/JPEG, PNG, GIF, WebP, BMP, SVG/)).toBeInTheDocument();
    });

    test('shows maximum file size and dimensions', () => {
      render(<UploadComponent {...defaultProps} />);
      expect(screen.getByText(/Maximum size: 10MB/)).toBeInTheDocument();
      expect(screen.getByText(/Maximum dimensions: 4096x4096px/)).toBeInTheDocument();
    });

    test('shows wallet warning when not connected', () => {
      render(<UploadComponent {...defaultProps} walletConnected={false} />);
      expect(screen.getByText(/Please connect your wallet first/)).toBeInTheDocument();
    });
  });

  describe('File Selection via Click', () => {
    test('opens file dialog when drop zone is clicked', () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const clickSpy = jest.spyOn(fileInput, 'click');
      
      const dropZone = container.querySelector('.file-drop-zone');
      fireEvent.click(dropZone!);
      
      expect(clickSpy).toHaveBeenCalled();
    });

    test('accepts valid image file', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('test.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        // Simulate successful load
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        expect(screen.getByText('test.png')).toBeInTheDocument();
      });
    });

    test('displays selected file info after validation', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('artwork.jpg', 2500000, 'image/jpeg');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        expect(screen.getByText('artwork.jpg')).toBeInTheDocument();
        expect(screen.getByText(/2.4 MB/)).toBeInTheDocument();
      });
    });

    test('shows file preview for images', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('test.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        expect(screen.getByText('test.png')).toBeInTheDocument();
      });
      
      // Check if preview image exists by looking for img element with preview class or src
      const previewContainer = container.querySelector('.file-preview');
      expect(previewContainer).toBeInTheDocument();
    });
  });

  describe('Drag and Drop', () => {
    test('highlights drop zone on drag enter', () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const dropZone = container.querySelector('.file-drop-zone');
      
      fireEvent.dragEnter(dropZone!);
      expect(dropZone).toHaveClass('drag-active');
    });

    test('removes highlight on drag leave', () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const dropZone = container.querySelector('.file-drop-zone');
      
      fireEvent.dragEnter(dropZone!);
      expect(dropZone).toHaveClass('drag-active');
      
      fireEvent.dragLeave(dropZone!);
      expect(dropZone).not.toHaveClass('drag-active');
    });

    test('accepts dropped files', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const dropZone = container.querySelector('.file-drop-zone');
      const file = createMockFile('dropped.png', 1500000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.drop(dropZone!, {
        dataTransfer: {
          files: [file],
        },
      });
      
      await waitFor(() => {
        expect(screen.getByText('dropped.png')).toBeInTheDocument();
      });
    });

    test('prevents default drag behavior', () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const dropZone = container.querySelector('.file-drop-zone');
      
      const dragOverEvent = new Event('dragover', { bubbles: true });
      const preventDefaultSpy = jest.spyOn(dragOverEvent, 'preventDefault');
      
      dropZone!.dispatchEvent(dragOverEvent);
      
      expect(preventDefaultSpy).toHaveBeenCalled();
    });
  });

  describe('File Validation', () => {
    test('rejects files over size limit', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const largeFile = createMockFile('large.png', 11000000, 'image/png'); // 11MB
      
      fireEvent.change(fileInput, { target: { files: [largeFile] } });
      
      await waitFor(() => {
        expect(screen.getByText(/File too large. Maximum size is 10MB/)).toBeInTheDocument();
      });
    });

    test('rejects non-image files', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const textFile = createMockFile('document.txt', 1000, 'text/plain');
      
      fireEvent.change(fileInput, { target: { files: [textFile] } });
      
      await waitFor(() => {
        expect(screen.getByText(/Unsupported file type/)).toBeInTheDocument();
      });
    });

    test('accepts different image formats', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      
      const formats = [
        { name: 'test.png', type: 'image/png' },
        { name: 'test.jpg', type: 'image/jpeg' },
        { name: 'test.gif', type: 'image/gif' },
        { name: 'test.webp', type: 'image/webp' },
      ];
      
      // Mock successful image load for all formats
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      for (const format of formats) {
        const file = createMockFile(format.name, 1000000, format.type);
        fireEvent.change(fileInput, { target: { files: [file] } });
        await waitFor(() => {
          expect(screen.getByText(format.name)).toBeInTheDocument();
        });
        
        // Clear the form for next test
        const removeButton = screen.getByRole('button', { name: /remove/i });
        fireEvent.click(removeButton);
      }
    });

    test('rejects images with excessive dimensions', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('huge.png', 5000000, 'image/png');
      
      // Mock image with excessive dimensions
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 5000,
          height: 5000,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        expect(screen.getByText(/Image too large. Maximum dimensions are 4096x4096px/)).toBeInTheDocument();
      });
    });
  });

  describe('Metadata Form', () => {
    test('shows metadata form after valid file selection', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('art.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        expect(screen.getByLabelText(/Title/)).toBeInTheDocument();
        expect(screen.getByLabelText(/Creator/)).toBeInTheDocument();
        expect(screen.getByLabelText(/Description/)).toBeInTheDocument();
        expect(screen.getByLabelText(/Tags/)).toBeInTheDocument();
      });
    });

    test('auto-fills title from filename', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('my-artwork.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        const titleInput = screen.getByLabelText(/Title/) as HTMLInputElement;
        expect(titleInput.value).toBe('my-artwork');
      });
    });

    test('updates metadata fields', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('art.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        fireEvent.change(screen.getByLabelText(/Title/), { target: { value: 'Art Title' } });
        fireEvent.change(screen.getByLabelText(/Creator/), { target: { value: 'Artist Name' } });
        fireEvent.change(screen.getByLabelText(/Description/), { target: { value: 'Art Description' } });
        
        expect((screen.getByLabelText(/Title/) as HTMLInputElement).value).toBe('Art Title');
        expect((screen.getByLabelText(/Creator/) as HTMLInputElement).value).toBe('Artist Name');
        expect((screen.getByLabelText(/Description/) as HTMLTextAreaElement).value).toBe('Art Description');
      });
    });

    test('validates required fields', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('art.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        const titleInput = screen.getByLabelText(/Title/) as HTMLInputElement;
        expect(titleInput).toHaveAttribute('required');
        
        const creatorInput = screen.getByLabelText(/Creator/) as HTMLInputElement;
        expect(creatorInput).toHaveAttribute('required');
      });
    });
  });

  describe('File Removal', () => {
    test('shows remove button for selected file', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('test.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /remove/i })).toBeInTheDocument();
      });
    });

    test('removes file when remove button is clicked', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('test.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        const removeButton = screen.getByRole('button', { name: /remove/i });
        fireEvent.click(removeButton);
      });
      
      await waitFor(() => {
        expect(screen.getByText(/Drop your artwork here/)).toBeInTheDocument();
        expect(screen.queryByText('test.png')).not.toBeInTheDocument();
      });
    });

    test('clears form when clear button is clicked', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('test.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        // Add some metadata
        fireEvent.change(screen.getByLabelText(/Title/), { target: { value: 'Test' } });
        fireEvent.change(screen.getByLabelText(/Creator/), { target: { value: 'Artist' } });
      });
      
      // Clear form
      const clearButton = screen.getByRole('button', { name: /clear/i });
      fireEvent.click(clearButton);
      
      await waitFor(() => {
        expect(screen.getByText(/Drop your artwork here/)).toBeInTheDocument();
        expect(screen.queryByText('test.png')).not.toBeInTheDocument();
      });
    });
  });

  describe('Loading State', () => {
    test('shows loading indicator when uploading with valid form', async () => {
      // Start with uploading state from the beginning
      const { container } = render(<UploadComponent {...defaultProps} isUploading={true} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('test.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        fireEvent.change(screen.getByLabelText(/Title/), { target: { value: 'Test' } });
        fireEvent.change(screen.getByLabelText(/Creator/), { target: { value: 'Artist' } });
        // When uploading is true and form is valid, the button should show "Creating Stamp"
        expect(screen.getByText(/Creating Stamp/)).toBeInTheDocument();
      });
    });

    test('disables interactions during upload', async () => {
      const { container, rerender } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('test.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        fireEvent.change(screen.getByLabelText(/Title/), { target: { value: 'Test' } });
        fireEvent.change(screen.getByLabelText(/Creator/), { target: { value: 'Artist' } });
      });
      
      // Re-render with uploading state
      rerender(<UploadComponent {...defaultProps} isUploading={true} walletConnected={true} />);
      
      // Need to set up the file and form again after re-render
      const fileInputAfterRerender = container.querySelector('input[type="file"]') as HTMLInputElement;
      fireEvent.change(fileInputAfterRerender, { target: { files: [file] } });
      
      await waitFor(() => {
        const disabledFileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
        expect(disabledFileInput).toBeDisabled();
      });
    });

    test('shows loading spinner in upload button', async () => {
      const { container, rerender } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('test.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        fireEvent.change(screen.getByLabelText(/Title/), { target: { value: 'Test' } });
        fireEvent.change(screen.getByLabelText(/Creator/), { target: { value: 'Artist' } });
      });
      
      // Re-render with uploading state
      rerender(<UploadComponent {...defaultProps} isUploading={true} walletConnected={true} />);
      
      // Need to set up the file and form again after re-render
      const fileInputAfterRerender = container.querySelector('input[type="file"]') as HTMLInputElement;
      fireEvent.change(fileInputAfterRerender, { target: { files: [file] } });
      
      await waitFor(() => {
        fireEvent.change(screen.getByLabelText(/Title/), { target: { value: 'Test' } });
        fireEvent.change(screen.getByLabelText(/Creator/), { target: { value: 'Artist' } });
        expect(screen.getByText(/Creating Stamp/)).toBeInTheDocument();
        expect(container.querySelector('.loading-spinner')).toBeInTheDocument();
      });
    });
  });

  describe('Error Handling', () => {
    test('displays validation error messages', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const largeFile = createMockFile('large.png', 11000000, 'image/png');
      
      fireEvent.change(fileInput, { target: { files: [largeFile] } });
      
      await waitFor(() => {
        expect(screen.getByText(/File too large/)).toBeInTheDocument();
      });
    });

    test('handles image load errors', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('corrupt.png', 1000000, 'image/png');
      
      // Mock image load error
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 0,
          height: 0,
        };
        setTimeout(() => img.onerror && img.onerror(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        expect(screen.getByText(/Invalid image file/)).toBeInTheDocument();
      });
    });
  });

  describe('Accessibility', () => {
    test('file input accepts image types', () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]');
      
      expect(fileInput).toHaveAttribute('accept', 'image/*');
    });

    test('form fields have proper labels', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('test.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        expect(screen.getByLabelText(/Title/)).toBeInTheDocument();
        expect(screen.getByLabelText(/Creator/)).toBeInTheDocument();
        expect(screen.getByLabelText(/Description/)).toBeInTheDocument();
        expect(screen.getByLabelText(/Tags/)).toBeInTheDocument();
      });
    });

    test('error messages are properly displayed', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const invalidFile = createMockFile('test.txt', 1000, 'text/plain');
      
      fireEvent.change(fileInput, { target: { files: [invalidFile] } });
      
      await waitFor(() => {
        const errorElement = screen.getByText(/Unsupported file type/);
        expect(errorElement.closest('.error-message')).toBeInTheDocument();
      });
    });

    test('tag removal buttons have proper aria labels', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('test.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        const tagInput = screen.getByLabelText(/Tags/);
        fireEvent.change(tagInput, { target: { value: 'art' } });
        fireEvent.keyDown(tagInput, { key: 'Enter' });
      });
      
      await waitFor(() => {
        const removeTagButton = screen.getByLabelText(/Remove art tag/);
        expect(removeTagButton).toBeInTheDocument();
      });
    });
  });

  describe('Edge Cases', () => {
    test('handles empty file list', () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      
      fireEvent.change(fileInput, { target: { files: [] } });
      
      // Should remain in initial state
      expect(screen.getByText(/Drop your artwork here/)).toBeInTheDocument();
    });

    test('handles null file input', () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      
      fireEvent.change(fileInput, { target: { files: null } });
      
      // Should remain in initial state
      expect(screen.getByText(/Drop your artwork here/)).toBeInTheDocument();
    });

    test('form submission with valid data calls onUpload', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('test.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        fireEvent.change(screen.getByLabelText(/Title/), { target: { value: 'Test Art' } });
        fireEvent.change(screen.getByLabelText(/Creator/), { target: { value: 'Artist' } });
      });
      
      const form = container.querySelector('form');
      fireEvent.submit(form!);
      
      expect(mockOnUpload).toHaveBeenCalledWith(
        file,
        expect.objectContaining({
          title: 'Test Art',
          creator: 'Artist',
        })
      );
    });

    test('form submission blocked when wallet not connected', async () => {
      const { container } = render(<UploadComponent {...defaultProps} walletConnected={false} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('test.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        fireEvent.change(screen.getByLabelText(/Title/), { target: { value: 'Test Art' } });
        fireEvent.change(screen.getByLabelText(/Creator/), { target: { value: 'Artist' } });
      });
      
      await waitFor(() => {
        const uploadButton = screen.getByRole('button', { name: /Create Universal Stamp/i });
        expect(uploadButton).toBeDisabled();
      });
    });

    test('handles tag management', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('test.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        const tagInput = screen.getByLabelText(/Tags/);
        
        // Add a tag
        fireEvent.change(tagInput, { target: { value: 'abstract' } });
        fireEvent.keyDown(tagInput, { key: 'Enter' });
        
        expect(screen.getByText('abstract')).toBeInTheDocument();
        
        // Remove the tag
        const removeButton = screen.getByLabelText(/Remove abstract tag/);
        fireEvent.click(removeButton);
        
        expect(screen.queryByText('abstract')).not.toBeInTheDocument();
      });
    });
  });

  describe('Upload Form Submission', () => {
    test('calls onUpload with file and metadata on form submission', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('artwork.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      // Upload file
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        // Fill metadata
        fireEvent.change(screen.getByLabelText(/Title/), { target: { value: 'My Digital Art' } });
        fireEvent.change(screen.getByLabelText(/Creator/), { target: { value: 'Digital Artist' } });
        fireEvent.change(screen.getByLabelText(/Description/), { target: { value: 'A beautiful digital artwork' } });
        
        // Add tags
        const tagInput = screen.getByLabelText(/Tags/);
        fireEvent.change(tagInput, { target: { value: 'digital' } });
        fireEvent.keyDown(tagInput, { key: 'Enter' });
        fireEvent.change(tagInput, { target: { value: 'art' } });
        fireEvent.keyDown(tagInput, { key: 'Enter' });
      });
      
      // Submit form
      const uploadButton = screen.getByRole('button', { name: /Create Universal Stamp/i });
      fireEvent.click(uploadButton);
      
      expect(mockOnUpload).toHaveBeenCalledWith(
        file,
        expect.objectContaining({
          title: 'My Digital Art',
          creator: 'Digital Artist',
          description: 'A beautiful digital artwork',
          tags: ['digital', 'art'],
        })
      );
    });

    test('disables submit button when form is invalid', async () => {
      const { container } = render(<UploadComponent {...defaultProps} />);
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      const file = createMockFile('artwork.png', 1000000, 'image/png');
      
      // Mock successful image load
      const ImageMock = global.Image as jest.MockedClass<typeof Image>;
      ImageMock.mockImplementation(() => {
        const img = {
          onload: null as any,
          onerror: null as any,
          src: '',
          width: 800,
          height: 600,
        };
        setTimeout(() => img.onload && img.onload(), 0);
        return img as any;
      });
      
      // Upload file
      fireEvent.change(fileInput, { target: { files: [file] } });
      
      await waitFor(() => {
        // Fill only title, leave creator empty
        fireEvent.change(screen.getByLabelText(/Title/), { target: { value: 'My Digital Art' } });
        
        const uploadButton = screen.getByRole('button', { name: /Create Universal Stamp/i });
        expect(uploadButton).toBeDisabled();
      });
    });
  });
});