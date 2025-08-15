import { DataSource } from 'typeorm';
import { Stamp, StampStatus } from '../database/entities/Stamp';
import { StampMode } from '../database/entities/User';
export interface StampSearchFilters {
    userId?: string;
    status?: StampStatus;
    mode?: StampMode;
    artist?: string;
    title?: string;
    dateFrom?: Date;
    dateTo?: Date;
    hasTransaction?: boolean;
}
export interface StampStats {
    total: number;
    byStatus: Record<StampStatus, number>;
    byMode: Record<StampMode, number>;
    totalFeesSpent: string;
    averageProcessingTime: number;
}
export interface StampRepository {
    create(stampData: Partial<Stamp>): Promise<Stamp>;
    findById(id: string): Promise<Stamp | null>;
    findByArtworkHash(artworkHash: string): Promise<Stamp | null>;
    findByUserId(userId: string, filters?: StampSearchFilters): Promise<Stamp[]>;
    update(id: string, data: Partial<Stamp>): Promise<Stamp>;
    delete(id: string): Promise<boolean>;
    search(filters: StampSearchFilters): Promise<Stamp[]>;
    searchWithPagination(filters: StampSearchFilters, page: number, limit: number): Promise<{
        stamps: Stamp[];
        total: number;
        page: number;
        limit: number;
    }>;
    updateStatus(id: string, status: StampStatus, errorMessage?: string): Promise<Stamp>;
    findPendingStamps(limit?: number): Promise<Stamp[]>;
    findFailedStamps(limit?: number): Promise<Stamp[]>;
    getUserStats(userId: string): Promise<StampStats>;
    getGlobalStats(): Promise<StampStats>;
    getModeUsageStats(timeframe: 'day' | 'week' | 'month'): Promise<Record<StampMode, number>>;
    createBatch(stamps: Partial<Stamp>[]): Promise<Stamp[]>;
    updateBatch(ids: string[], data: Partial<Stamp>): Promise<number>;
    findWithTransactions(id: string): Promise<Stamp | null>;
    findStampsWithPendingTransactions(): Promise<Stamp[]>;
    validateStampData(stampData: Partial<Stamp>): Promise<string[]>;
    cleanupOldFailedStamps(olderThanDays: number): Promise<number>;
}
export declare class TypeORMStampRepository implements StampRepository {
    private dataSource;
    private repository;
    constructor(dataSource: DataSource);
    create(stampData: Partial<Stamp>): Promise<Stamp>;
    findById(id: string): Promise<Stamp | null>;
    findByArtworkHash(artworkHash: string): Promise<Stamp | null>;
    findByUserId(userId: string, filters?: StampSearchFilters): Promise<Stamp[]>;
    update(id: string, data: Partial<Stamp>): Promise<Stamp>;
    delete(id: string): Promise<boolean>;
    search(filters: StampSearchFilters): Promise<Stamp[]>;
    searchWithPagination(filters: StampSearchFilters, page?: number, limit?: number): Promise<{
        stamps: Stamp[];
        total: number;
        page: number;
        limit: number;
    }>;
    updateStatus(id: string, status: StampStatus, errorMessage?: string): Promise<Stamp>;
    findPendingStamps(limit?: number): Promise<Stamp[]>;
    findFailedStamps(limit?: number): Promise<Stamp[]>;
    getUserStats(userId: string): Promise<StampStats>;
    getGlobalStats(): Promise<StampStats>;
    getModeUsageStats(timeframe: 'day' | 'week' | 'month'): Promise<Record<StampMode, number>>;
    createBatch(stamps: Partial<Stamp>[]): Promise<Stamp[]>;
    updateBatch(ids: string[], data: Partial<Stamp>): Promise<number>;
    findWithTransactions(id: string): Promise<Stamp | null>;
    findStampsWithPendingTransactions(): Promise<Stamp[]>;
    validateStampData(stampData: Partial<Stamp>): Promise<string[]>;
    cleanupOldFailedStamps(olderThanDays: number): Promise<number>;
    private applyFilters;
}
//# sourceMappingURL=stamp.repository.d.ts.map