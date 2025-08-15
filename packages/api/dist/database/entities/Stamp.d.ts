import { User, StampMode } from './User';
import { Transaction } from './Transaction';
export declare enum StampStatus {
    PENDING = "PENDING",
    PROCESSING = "PROCESSING",
    CONFIRMED = "CONFIRMED",
    FAILED = "FAILED"
}
export declare class Stamp {
    id: string;
    artworkHash: string;
    title: string;
    artist: string;
    year?: number;
    dimensions?: string;
    contentType: string;
    fileSize: string;
    fileHash: string;
    bitcoinTxId?: string;
    utxoReference?: string;
    blockHeight?: number;
    modeUsed: StampMode;
    status: StampStatus;
    processingTimeMs?: number;
    feePaidSats?: string;
    userId: string;
    user: User;
    transactions: Transaction[];
    metadata?: Record<string, any>;
    errorMessage?: string;
    retryCount: number;
    createdAt: Date;
    updatedAt: Date;
    validate(): void;
    isConfirmed(): boolean;
    isPending(): boolean;
    hasFailed(): boolean;
    getEstimatedSize(): number;
    toJSON(): Record<string, any>;
}
//# sourceMappingURL=Stamp.d.ts.map