import { MigrationInterface, QueryRunner } from 'typeorm';
/**
 * Migration to add performance indexes for authentication system
 * and create wallet_auth table for wallet-based authentication
 */
export declare class AddAuthIndexes1692000000002 implements MigrationInterface {
    name: string;
    up(queryRunner: QueryRunner): Promise<void>;
    down(queryRunner: QueryRunner): Promise<void>;
}
//# sourceMappingURL=002-auth-indexes.d.ts.map