import { Stamp, StampStatus } from '../../database/entities/Stamp';
import { StampMode } from '../../database/entities/User';

// Mock implementation for testing
class MockStamp extends Stamp {
  artworkHash!: string;
  title!: string;
  artist!: string;
  year?: number;
  dimensions?: string;
  contentType!: string;
  fileSize!: string;
  fileHash!: string;
  bitcoinTxId?: string;
  utxoReference?: string;
  blockHeight?: number;
  modeUsed!: StampMode;
  status!: StampStatus;
  processingTimeMs?: number;
  feePaidSats?: string;
  userId!: string;
  metadata?: Record<string, any>;
  errorMessage?: string;
  retryCount!: number;
  createdAt!: Date;
  updatedAt!: Date;
  id!: string;
}

describe('Stamp Entity', () => {
  let stamp: MockStamp;

  beforeEach(() => {
    stamp = new MockStamp();
    stamp.artworkHash = '1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';
    stamp.title = 'Test Artwork';
    stamp.artist = 'Test Artist';
    stamp.contentType = 'image/png';
    stamp.fileSize = '1024';
    stamp.fileHash = 'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890';
    stamp.userId = '550e8400-e29b-41d4-a716-446655440000';
    stamp.modeUsed = StampMode.BALANCED;
    stamp.status = StampStatus.PENDING;
    stamp.retryCount = 0;
    stamp.createdAt = new Date();
    stamp.updatedAt = new Date();
  });

  describe('validation', () => {
    it('should pass validation with valid data', () => {
      expect(() => stamp.validate()).not.toThrow();
    });

    it('should fail validation with invalid artwork hash', () => {
      stamp.artworkHash = 'invalid-hash';
      expect(() => stamp.validate()).toThrow('Invalid artwork hash: must be 64-character hex string');
    });

    it('should fail validation with empty title', () => {
      stamp.title = '';
      expect(() => stamp.validate()).toThrow('Title is required');
    });

    it('should fail validation with empty artist', () => {
      stamp.artist = '';
      expect(() => stamp.validate()).toThrow('Artist is required');
    });

    it('should fail validation with invalid file hash', () => {
      stamp.fileHash = 'short';
      expect(() => stamp.validate()).toThrow('Invalid file hash: must be 64-character hex string');
    });

    it('should fail validation with invalid year', () => {
      stamp.year = 999;
      expect(() => stamp.validate()).toThrow('Year must be between 1000 and current year');

      stamp.year = new Date().getFullYear() + 1;
      expect(() => stamp.validate()).toThrow('Year must be between 1000 and current year');
    });

    it('should fail validation with zero or negative file size', () => {
      stamp.fileSize = '0';
      expect(() => stamp.validate()).toThrow('File size must be positive');

      stamp.fileSize = '-100';
      expect(() => stamp.validate()).toThrow('File size must be positive');
    });
  });

  describe('helper methods', () => {
    describe('isConfirmed', () => {
      it('should return true for confirmed status', () => {
        stamp.status = StampStatus.CONFIRMED;
        expect(stamp.isConfirmed()).toBe(true);
      });

      it('should return false for non-confirmed status', () => {
        stamp.status = StampStatus.PENDING;
        expect(stamp.isConfirmed()).toBe(false);

        stamp.status = StampStatus.PROCESSING;
        expect(stamp.isConfirmed()).toBe(false);

        stamp.status = StampStatus.FAILED;
        expect(stamp.isConfirmed()).toBe(false);
      });
    });

    describe('isPending', () => {
      it('should return true for pending or processing status', () => {
        stamp.status = StampStatus.PENDING;
        expect(stamp.isPending()).toBe(true);

        stamp.status = StampStatus.PROCESSING;
        expect(stamp.isPending()).toBe(true);
      });

      it('should return false for non-pending status', () => {
        stamp.status = StampStatus.CONFIRMED;
        expect(stamp.isPending()).toBe(false);

        stamp.status = StampStatus.FAILED;
        expect(stamp.isPending()).toBe(false);
      });
    });

    describe('hasFailed', () => {
      it('should return true for failed status', () => {
        stamp.status = StampStatus.FAILED;
        expect(stamp.hasFailed()).toBe(true);
      });

      it('should return false for non-failed status', () => {
        stamp.status = StampStatus.PENDING;
        expect(stamp.hasFailed()).toBe(false);

        stamp.status = StampStatus.CONFIRMED;
        expect(stamp.hasFailed()).toBe(false);
      });
    });

    describe('getEstimatedSize', () => {
      it('should return file size as number', () => {
        stamp.fileSize = '2048';
        expect(stamp.getEstimatedSize()).toBe(2048);
      });
    });
  });

  describe('toJSON', () => {
    it('should return all stamp properties', () => {
      stamp.id = 'test-id';
      stamp.year = 2023;
      stamp.dimensions = '100x200';
      stamp.bitcoinTxId = 'tx123';
      stamp.utxoReference = 'tx123:0';
      stamp.blockHeight = 800000;
      stamp.processingTimeMs = 5000;
      stamp.feePaidSats = '1000';
      stamp.metadata = { test: 'data' };
      stamp.errorMessage = null;

      const json = stamp.toJSON();

      expect(json).toEqual({
        id: 'test-id',
        artworkHash: stamp.artworkHash,
        title: stamp.title,
        artist: stamp.artist,
        year: 2023,
        dimensions: '100x200',
        contentType: stamp.contentType,
        fileSize: stamp.fileSize,
        fileHash: stamp.fileHash,
        bitcoinTxId: 'tx123',
        utxoReference: 'tx123:0',
        blockHeight: 800000,
        modeUsed: StampMode.BALANCED,
        status: StampStatus.PENDING,
        processingTimeMs: 5000,
        feePaidSats: '1000',
        userId: stamp.userId,
        metadata: { test: 'data' },
        errorMessage: null,
        retryCount: 0,
        createdAt: stamp.createdAt,
        updatedAt: stamp.updatedAt,
      });
    });
  });

  describe('enums', () => {
    it('should have correct StampMode values', () => {
      expect(StampMode.INSTANT).toBe('INSTANT');
      expect(StampMode.EFFICIENT).toBe('EFFICIENT');
      expect(StampMode.BALANCED).toBe('BALANCED');
    });

    it('should have correct StampStatus values', () => {
      expect(StampStatus.PENDING).toBe('PENDING');
      expect(StampStatus.PROCESSING).toBe('PROCESSING');
      expect(StampStatus.CONFIRMED).toBe('CONFIRMED');
      expect(StampStatus.FAILED).toBe('FAILED');
    });
  });
});