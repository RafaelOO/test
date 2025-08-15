import React, { useState, useRef, useCallback } from 'react';
import './UploadComponent.css';

interface ArtworkMetadata {
  title: string;
  description?: string;
  creator: string;
  tags?: string[];
}

interface UploadComponentProps {
  onUpload: (file: File, metadata: ArtworkMetadata) => void;
  isUploading?: boolean;
  walletConnected?: boolean;
  onBack?: () => void;
}

interface FileValidation {
  isValid: boolean;
  error?: string;
  size?: number;
  dimensions?: { width: number; height: number };
}

// Supported file types
const SUPPORTED_TYPES = [
  'image/jpeg',
  'image/jpg', 
  'image/png',
  'image/gif',
  'image/webp',
  'image/bmp',
  'image/svg+xml'
];

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_DIMENSION = 4096; // 4K max width/height

const UploadComponent: React.FC<UploadComponentProps> = ({
  onUpload,
  isUploading = false,
  walletConnected = false,
  onBack,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [fileValidation, setFileValidation] = useState<FileValidation | null>(null);
  const [metadata, setMetadata] = useState<ArtworkMetadata>({
    title: '',
    description: '',
    creator: '',
    tags: [],
  });
  const [dragActive, setDragActive] = useState(false);
  const [tagInput, setTagInput] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);

  // Validate uploaded file
  const validateFile = useCallback((file: File): Promise<FileValidation> => {
    return new Promise((resolve) => {
      // Check file type
      if (!SUPPORTED_TYPES.includes(file.type)) {
        resolve({
          isValid: false,
          error: 'Unsupported file type. Please use JPEG, PNG, GIF, WebP, BMP, or SVG.',
        });
        return;
      }

      // Check file size
      if (file.size > MAX_FILE_SIZE) {
        resolve({
          isValid: false,
          error: `File too large. Maximum size is ${MAX_FILE_SIZE / 1024 / 1024}MB.`,
        });
        return;
      }

      // Check image dimensions
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);

      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        
        if (img.width > MAX_DIMENSION || img.height > MAX_DIMENSION) {
          resolve({
            isValid: false,
            error: `Image too large. Maximum dimensions are ${MAX_DIMENSION}x${MAX_DIMENSION}px.`,
          });
          return;
        }

        resolve({
          isValid: true,
          size: file.size,
          dimensions: { width: img.width, height: img.height },
        });
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve({
          isValid: false,
          error: 'Invalid image file.',
        });
      };

      img.src = objectUrl;
    });
  }, []);

  // Handle file selection
  const handleFileSelect = useCallback(async (file: File) => {
    const validation = await validateFile(file);
    setFileValidation(validation);

    if (validation.isValid) {
      setSelectedFile(file);
      
      // Create preview
      const previewUrl = URL.createObjectURL(file);
      setFilePreview(previewUrl);
      
      // Auto-fill title if empty
      if (!metadata.title) {
        const nameWithoutExtension = file.name.replace(/\.[^/.]+$/, '');
        setMetadata(prev => ({ ...prev, title: nameWithoutExtension }));
      }
    } else {
      setSelectedFile(null);
      setFilePreview(null);
    }
  }, [metadata.title, validateFile]);

  // Handle drag events
  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  // Handle drop
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  }, [handleFileSelect]);

  // Handle file input change
  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  // Handle metadata changes
  const handleMetadataChange = (field: keyof ArtworkMetadata, value: string) => {
    setMetadata(prev => ({ ...prev, [field]: value }));
  };

  // Handle tag input
  const handleTagInput = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag();
    }
  };

  // Add tag
  const addTag = () => {
    const tag = tagInput.trim().toLowerCase();
    if (tag && !metadata.tags?.includes(tag)) {
      setMetadata(prev => ({
        ...prev,
        tags: [...(prev.tags || []), tag],
      }));
      setTagInput('');
    }
  };

  // Remove tag
  const removeTag = (tagToRemove: string) => {
    setMetadata(prev => ({
      ...prev,
      tags: prev.tags?.filter(tag => tag !== tagToRemove) || [],
    }));
  };

  // Submit form
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedFile || !fileValidation?.isValid) {
      return;
    }

    if (!metadata.title || !metadata.creator) {
      return;
    }

    onUpload(selectedFile, metadata);
  };

  // Clear form
  const clearForm = () => {
    setSelectedFile(null);
    setFilePreview(null);
    setFileValidation(null);
    setMetadata({
      title: '',
      description: '',
      creator: '',
      tags: [],
    });
    setTagInput('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Format file size
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const isFormValid = selectedFile && 
                     fileValidation?.isValid && 
                     metadata.title.trim() && 
                     metadata.creator.trim() &&
                     walletConnected;

  return (
    <div className="upload-component">
      <div className="upload-header">
        {onBack && (
          <button 
            type="button" 
            onClick={onBack}
            className="back-button"
            disabled={isUploading}
            aria-label="Go back to wallet selection"
          >
            ← Back to Wallet
          </button>
        )}
        <div className="upload-title-section">
          <h2>Upload Your Artwork</h2>
          <p className="upload-description">
            Create a permanent, tamper-proof record of your artwork on the Bitcoin blockchain
          </p>
        </div>
      </div>

      {!walletConnected && (
        <div className="wallet-warning">
          <span className="warning-icon">⚠️</span>
          Please connect your wallet first to upload artwork
        </div>
      )}

      <form onSubmit={handleSubmit} className="upload-form">
        {/* File Upload Area */}
        <div 
          ref={dropZoneRef}
          className={`file-drop-zone ${dragActive ? 'drag-active' : ''} ${selectedFile ? 'has-file' : ''}`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileInputChange}
            className="file-input"
            disabled={isUploading}
          />

          {!selectedFile ? (
            <div className="drop-zone-content">
              <div className="upload-icon">📁</div>
              <h3>Drop your artwork here</h3>
              <p>or click to browse files</p>
              <div className="file-requirements">
                <p>Supported formats: JPEG, PNG, GIF, WebP, BMP, SVG</p>
                <p>Maximum size: 10MB • Maximum dimensions: 4096x4096px</p>
              </div>
            </div>
          ) : (
            <div className="file-preview">
              {filePreview && (
                <img 
                  src={filePreview} 
                  alt="Artwork preview" 
                  className="preview-image"
                />
              )}
              <div className="file-info">
                <div className="file-name">{selectedFile.name}</div>
                {fileValidation && (
                  <div className="file-details">
                    <span>Size: {formatFileSize(selectedFile.size)}</span>
                    {fileValidation.dimensions && (
                      <span>
                        Dimensions: {fileValidation.dimensions.width}x{fileValidation.dimensions.height}px
                      </span>
                    )}
                  </div>
                )}
                <button 
                  type="button" 
                  className="remove-file"
                  onClick={(e) => {
                    e.stopPropagation();
                    clearForm();
                  }}
                >
                  Remove
                </button>
              </div>
            </div>
          )}
        </div>

        {/* File Validation Error */}
        {fileValidation && !fileValidation.isValid && (
          <div className="error-message">
            <span className="error-icon">❌</span>
            {fileValidation.error}
          </div>
        )}

        {/* Metadata Form */}
        {selectedFile && fileValidation?.isValid && (
          <div className="metadata-form">
            <h3>Artwork Details</h3>
            
            <div className="form-group">
              <label htmlFor="title">Title *</label>
              <input
                id="title"
                type="text"
                value={metadata.title}
                onChange={(e) => handleMetadataChange('title', e.target.value)}
                placeholder="Enter artwork title"
                required
                maxLength={100}
                disabled={isUploading}
              />
            </div>

            <div className="form-group">
              <label htmlFor="creator">Creator *</label>
              <input
                id="creator"
                type="text"
                value={metadata.creator}
                onChange={(e) => handleMetadataChange('creator', e.target.value)}
                placeholder="Artist name or pseudonym"
                required
                maxLength={50}
                disabled={isUploading}
              />
            </div>

            <div className="form-group">
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                value={metadata.description}
                onChange={(e) => handleMetadataChange('description', e.target.value)}
                placeholder="Describe your artwork (optional)"
                rows={3}
                maxLength={500}
                disabled={isUploading}
              />
              <div className="character-count">
                {metadata.description?.length || 0}/500
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="tags">Tags</label>
              <div className="tags-input-container">
                <input
                  id="tags"
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={handleTagInput}
                  onBlur={addTag}
                  placeholder="Add tags (press Enter to add)"
                  disabled={isUploading}
                />
                <button 
                  type="button" 
                  onClick={addTag}
                  className="add-tag-button"
                  disabled={isUploading}
                >
                  Add
                </button>
              </div>
              
              {metadata.tags && metadata.tags.length > 0 && (
                <div className="tags-list">
                  {metadata.tags.map((tag, index) => (
                    <span key={index} className="tag">
                      {tag}
                      <button
                        type="button"
                        onClick={() => removeTag(tag)}
                        className="remove-tag"
                        disabled={isUploading}
                        aria-label={`Remove ${tag} tag`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="form-actions">
              <button
                type="button"
                onClick={clearForm}
                className="clear-button"
                disabled={isUploading}
              >
                Clear
              </button>
              <button
                type="submit"
                className="upload-button"
                disabled={!isFormValid || isUploading}
              >
                {isUploading ? (
                  <>
                    <div className="loading-spinner" />
                    Creating Stamp...
                  </>
                ) : (
                  'Create Universal Stamp'
                )}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};

export default UploadComponent;
export type { ArtworkMetadata };