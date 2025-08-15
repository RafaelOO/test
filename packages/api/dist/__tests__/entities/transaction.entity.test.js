"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const Transaction_1 = require("../../database/entities/Transaction");
describe('Transaction Entity', () => {
    let transaction;
    beforeEach(() => {
        transaction = new Transaction_1.Transaction();
        transaction.stampId = '550e8400-e29b-41d4-a716-446655440000';
        transaction.txHash = '1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';
        transaction.transactionType = Transaction_1.TransactionType.STAMP_CREATION;
        transaction.status = Transaction_1.TransactionStatus.PENDING;
        transaction.feePaidSats = '1000';
        transaction.feeRateSatsPerVbyte = '10.5';
        transaction.virtualSize = 250;
        transaction.rawSize = 300;
        transaction.confirmations = 0;
        transaction.inputCount = 1;
        transaction.outputCount = 2;
        transaction.inputs = [{ txid: 'input1', vout: 0, value: 5000 }];
        transaction.outputs = [{ value: 4000, scriptPubKey: 'script1' }, { value: 1000, scriptPubKey: 'script2' }];
        transaction.stampOutputIndex = 1;
        transaction.stampDataSize = 1024;
        transaction.retryCount = 0;
        transaction.broadcastAttempts = 0;
        transaction.network = 'bitcoin';
        transaction.createdAt = new Date();
        transaction.updatedAt = new Date();
    });
    describe('validation', () => {
        it('should pass validation with valid data', () => {
            expect(() => transaction.validate()).not.toThrow();
        });
        it('should fail validation with invalid transaction hash', () => {
            transaction.txHash = 'invalid-hash';
            expect(() => transaction.validate()).toThrow('Invalid transaction hash: must be 64-character hex string');
        });
        it('should fail validation with missing stamp ID', () => {
            transaction.stampId = '';
            expect(() => transaction.validate()).toThrow('Stamp ID is required');
        });
        it('should fail validation with zero fee', () => {
            transaction.feePaidSats = '0';
            expect(() => transaction.validate()).toThrow('Fee paid must be positive');
        });
        it('should fail validation with zero fee rate', () => {
            transaction.feeRateSatsPerVbyte = '0';
            expect(() => transaction.validate()).toThrow('Fee rate must be positive');
        });
        it('should fail validation with zero virtual size', () => {
            transaction.virtualSize = 0;
            expect(() => transaction.validate()).toThrow('Virtual size must be positive');
        });
        it('should fail validation with zero input count', () => {
            transaction.inputCount = 0;
            expect(() => transaction.validate()).toThrow('Input count must be positive');
        });
        it('should fail validation with mismatched inputs array', () => {
            transaction.inputCount = 2;
            transaction.inputs = [{ txid: 'input1', vout: 0 }]; // Only 1 input but count is 2
            expect(() => transaction.validate()).toThrow('Inputs array length must match input count');
        });
        it('should fail validation with mismatched outputs array', () => {
            transaction.outputCount = 3;
            transaction.outputs = [{ value: 4000 }, { value: 1000 }]; // Only 2 outputs but count is 3
            expect(() => transaction.validate()).toThrow('Outputs array length must match output count');
        });
    });
    describe('helper methods', () => {
        describe('isConfirmed', () => {
            it('should return true for confirmed status with confirmations', () => {
                transaction.status = Transaction_1.TransactionStatus.CONFIRMED;
                transaction.confirmations = 6;
                expect(transaction.isConfirmed()).toBe(true);
            });
            it('should return false for confirmed status with zero confirmations', () => {
                transaction.status = Transaction_1.TransactionStatus.CONFIRMED;
                transaction.confirmations = 0;
                expect(transaction.isConfirmed()).toBe(false);
            });
            it('should return false for non-confirmed status', () => {
                transaction.status = Transaction_1.TransactionStatus.PENDING;
                transaction.confirmations = 6;
                expect(transaction.isConfirmed()).toBe(false);
            });
        });
        describe('isPending', () => {
            it('should return true for pending statuses', () => {
                transaction.status = Transaction_1.TransactionStatus.PENDING;
                expect(transaction.isPending()).toBe(true);
                transaction.status = Transaction_1.TransactionStatus.BROADCAST;
                expect(transaction.isPending()).toBe(true);
                transaction.status = Transaction_1.TransactionStatus.MEMPOOL;
                expect(transaction.isPending()).toBe(true);
            });
            it('should return false for non-pending statuses', () => {
                transaction.status = Transaction_1.TransactionStatus.CONFIRMED;
                expect(transaction.isPending()).toBe(false);
                transaction.status = Transaction_1.TransactionStatus.FAILED;
                expect(transaction.isPending()).toBe(false);
            });
        });
        describe('hasFailed', () => {
            it('should return true for failed status', () => {
                transaction.status = Transaction_1.TransactionStatus.FAILED;
                expect(transaction.hasFailed()).toBe(true);
            });
            it('should return false for non-failed status', () => {
                transaction.status = Transaction_1.TransactionStatus.CONFIRMED;
                expect(transaction.hasFailed()).toBe(false);
            });
        });
        describe('getConfirmationTime', () => {
            it('should return confirmation time in milliseconds', () => {
                const firstSeen = new Date('2023-01-01T10:00:00Z');
                const confirmed = new Date('2023-01-01T10:15:00Z');
                transaction.firstSeenAt = firstSeen;
                transaction.confirmedAt = confirmed;
                expect(transaction.getConfirmationTime()).toBe(15 * 60 * 1000); // 15 minutes
            });
            it('should return null if missing timestamps', () => {
                transaction.firstSeenAt = null;
                transaction.confirmedAt = null;
                expect(transaction.getConfirmationTime()).toBeNull();
                transaction.firstSeenAt = new Date();
                transaction.confirmedAt = null;
                expect(transaction.getConfirmationTime()).toBeNull();
            });
        });
        describe('getFeeEfficiency', () => {
            it('should return fee per virtual byte', () => {
                transaction.feePaidSats = '1000';
                transaction.virtualSize = 250;
                expect(transaction.getFeeEfficiency()).toBe(4); // 1000/250 = 4 sats/vB
            });
        });
    });
    describe('toJSON', () => {
        it('should return all transaction properties', () => {
            transaction.id = 'test-id';
            transaction.blockHeight = 800000;
            transaction.blockHash = 'block-hash';
            transaction.transactionIndex = 5;
            transaction.confirmedAt = new Date('2023-01-01T10:15:00Z');
            transaction.firstSeenAt = new Date('2023-01-01T10:00:00Z');
            transaction.errorMessage = null;
            transaction.lastBroadcastAt = null;
            transaction.metadata = { test: 'data' };
            const json = transaction.toJSON();
            expect(json).toEqual({
                id: 'test-id',
                stampId: transaction.stampId,
                txHash: transaction.txHash,
                blockHeight: 800000,
                blockHash: 'block-hash',
                transactionIndex: 5,
                transactionType: Transaction_1.TransactionType.STAMP_CREATION,
                status: Transaction_1.TransactionStatus.PENDING,
                feePaidSats: '1000',
                feeRateSatsPerVbyte: '10.5',
                virtualSize: 250,
                rawSize: 300,
                confirmations: 0,
                confirmedAt: transaction.confirmedAt,
                firstSeenAt: transaction.firstSeenAt,
                inputCount: 1,
                outputCount: 2,
                inputs: transaction.inputs,
                outputs: transaction.outputs,
                stampOutputIndex: 1,
                stampDataSize: 1024,
                errorMessage: null,
                retryCount: 0,
                broadcastAttempts: 0,
                lastBroadcastAt: null,
                network: 'bitcoin',
                metadata: { test: 'data' },
                createdAt: transaction.createdAt,
                updatedAt: transaction.updatedAt,
            });
        });
    });
    describe('enums', () => {
        it('should have correct TransactionStatus values', () => {
            expect(Transaction_1.TransactionStatus.PENDING).toBe('PENDING');
            expect(Transaction_1.TransactionStatus.BROADCAST).toBe('BROADCAST');
            expect(Transaction_1.TransactionStatus.MEMPOOL).toBe('MEMPOOL');
            expect(Transaction_1.TransactionStatus.CONFIRMED).toBe('CONFIRMED');
            expect(Transaction_1.TransactionStatus.FAILED).toBe('FAILED');
        });
        it('should have correct TransactionType values', () => {
            expect(Transaction_1.TransactionType.STAMP_CREATION).toBe('STAMP_CREATION');
            expect(Transaction_1.TransactionType.STAMP_TRANSFER).toBe('STAMP_TRANSFER');
            expect(Transaction_1.TransactionType.BATCH_STAMP).toBe('BATCH_STAMP');
        });
    });
});
//# sourceMappingURL=transaction.entity.test.js.map