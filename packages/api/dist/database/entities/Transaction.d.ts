import { Stamp } from './Stamp';
export declare enum TransactionStatus {
    PENDING = "PENDING",
    BROADCAST = "BROADCAST",
    MEMPOOL = "MEMPOOL",
    CONFIRMED = "CONFIRMED",
    FAILED = "FAILED"
}
export declare enum TransactionType {
    STAMP_CREATION = "STAMP_CREATION",
    STAMP_TRANSFER = "STAMP_TRANSFER",
    BATCH_STAMP = "BATCH_STAMP"
}
export declare class Transaction {
    id: string;
    stampId: string;
    stamp: Stamp;
    txHash: string;
    blockHeight?: number;
    blockHash?: string;
    transactionIndex?: number;
    transactionType: TransactionType;
    status: TransactionStatus;
    feePaidSats: string;
    feeRateSatsPerVbyte: string;
    virtualSize: number;
    rawSize: number;
    confirmations: number;
    confirmedAt?: Date;
    firstSeenAt?: Date;
    inputCount: number;
    outputCount: number;
    inputs: Record<string, any>[];
    outputs: Record<string, any>[];
    stampOutputIndex: number;
    stampDataSize: number;
    errorMessage?: string;
    retryCount: number;
    broadcastAttempts: number;
    lastBroadcastAt?: Date;
    network: string;
    metadata?: Record<string, any>;
    createdAt: Date;
    updatedAt: Date;
    validate(): void;
    isConfirmed(): boolean;
    isPending(): boolean;
    hasFailed(): boolean;
    getConfirmationTime(): number | null;
    getFeeEfficiency(): number;
    toJSON(): Record<string, any>;
}
//# sourceMappingURL=Transaction.d.ts.map