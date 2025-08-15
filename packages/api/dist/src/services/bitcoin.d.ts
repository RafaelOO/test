import { StampDetails, FeeEstimate, TransactionStatus, ArtworkMetadata } from '../types';
export declare class BitcoinService {
    private pendingTransactions;
    private transactionStatuses;
    constructor();
    private initializeMockData;
    createStamp(metadata: ArtworkMetadata, content: Buffer | string, mode: "INSTANT" | "EFFICIENT" | "BALANCED" | undefined, walletAddress: string): Promise<StampDetails>;
    createBatchStamps(stamps: Array<{
        metadata: ArtworkMetadata;
        content: Buffer | string;
        mode?: 'INSTANT' | 'EFFICIENT' | 'BALANCED';
    }>, walletAddress: string): Promise<StampDetails[]>;
    getStampDetails(id: string): Promise<StampDetails | null>;
    getStampByTxid(txid: string): Promise<StampDetails | null>;
    getUserStamps(walletAddress: string): Promise<StampDetails[]>;
    getTransactionStatus(txid: string): Promise<TransactionStatus | null>;
    getFeeEstimates(): Promise<FeeEstimate>;
    private generateMockTxid;
    private generateStampId;
    private calculateFee;
    private confirmTransaction;
    getNetworkConditions(): {
        congestion: number;
        avgFee: number;
        memPoolSize: number;
        nextBlockEstimate: number;
    };
    isHealthy(): Promise<boolean>;
}
export declare const bitcoinService: BitcoinService;
//# sourceMappingURL=bitcoin.d.ts.map