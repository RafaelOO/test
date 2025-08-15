"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const Stamp_1 = require("../../database/entities/Stamp");
const User_1 = require("../../database/entities/User");
// Mock implementation for testing
class MockStamp extends Stamp_1.Stamp {
}
describe('Stamp Entity', () => {
    let stamp;
    beforeEach(() => {
        stamp = new MockStamp();
        stamp.artworkHash = '1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';
        stamp.title = 'Test Artwork';
        stamp.artist = 'Test Artist';
        stamp.contentType = 'image/png';
        stamp.fileSize = '1024';
        stamp.fileHash = 'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890';
        stamp.userId = '550e8400-e29b-41d4-a716-446655440000';
        stamp.modeUsed = User_1.StampMode.BALANCED;
        stamp.status = Stamp_1.StampStatus.PENDING;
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
                stamp.status = Stamp_1.StampStatus.CONFIRMED;
                expect(stamp.isConfirmed()).toBe(true);
            });
            it('should return false for non-confirmed status', () => {
                stamp.status = Stamp_1.StampStatus.PENDING;
                expect(stamp.isConfirmed()).toBe(false);
                stamp.status = Stamp_1.StampStatus.PROCESSING;
                expect(stamp.isConfirmed()).toBe(false);
                stamp.status = Stamp_1.StampStatus.FAILED;
                expect(stamp.isConfirmed()).toBe(false);
            });
        });
        describe('isPending', () => {
            it('should return true for pending or processing status', () => {
                stamp.status = Stamp_1.StampStatus.PENDING;
                expect(stamp.isPending()).toBe(true);
                stamp.status = Stamp_1.StampStatus.PROCESSING;
                expect(stamp.isPending()).toBe(true);
            });
            it('should return false for non-pending status', () => {
                stamp.status = Stamp_1.StampStatus.CONFIRMED;
                expect(stamp.isPending()).toBe(false);
                stamp.status = Stamp_1.StampStatus.FAILED;
                expect(stamp.isPending()).toBe(false);
            });
        });
        describe('hasFailed', () => {
            it('should return true for failed status', () => {
                stamp.status = Stamp_1.StampStatus.FAILED;
                expect(stamp.hasFailed()).toBe(true);
            });
            it('should return false for non-failed status', () => {
                stamp.status = Stamp_1.StampStatus.PENDING;
                expect(stamp.hasFailed()).toBe(false);
                stamp.status = Stamp_1.StampStatus.CONFIRMED;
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
                modeUsed: User_1.StampMode.BALANCED,
                status: Stamp_1.StampStatus.PENDING,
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
            expect(User_1.StampMode.INSTANT).toBe('INSTANT');
            expect(User_1.StampMode.EFFICIENT).toBe('EFFICIENT');
            expect(User_1.StampMode.BALANCED).toBe('BALANCED');
        });
        it('should have correct StampStatus values', () => {
            expect(Stamp_1.StampStatus.PENDING).toBe('PENDING');
            expect(Stamp_1.StampStatus.PROCESSING).toBe('PROCESSING');
            expect(Stamp_1.StampStatus.CONFIRMED).toBe('CONFIRMED');
            expect(Stamp_1.StampStatus.FAILED).toBe('FAILED');
        });
    });
});
//# sourceMappingURL=stamp.entity.test.js.map