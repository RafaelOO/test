import { MigrationInterface, QueryRunner } from 'typeorm';
/**
 * Initial schema migration for Universal Stamps Protocol Authentication
 * Creates tables: users, user_sessions, audit_log
 * Based on Requirements 4.2.3 Database Schema
 */
export declare class InitialSchema1692000000001 implements MigrationInterface {
    name: string;
    up(queryRunner: QueryRunner): Promise<void>;
    down(queryRunner: QueryRunner): Promise<void>;
}
//# sourceMappingURL=001-initial-schema.d.ts.map