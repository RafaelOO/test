"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.USPStampsSchema1692000000003 = void 0;
const typeorm_1 = require("typeorm");
class USPStampsSchema1692000000003 {
    constructor() {
        this.name = 'USPStampsSchema1692000000003';
    }
    async up(queryRunner) {
        console.log('🚀 Starting USP Stamps schema migration...');
        // Add USP-specific columns to existing users table
        await queryRunner.query(`
      ALTER TABLE users 
      ADD COLUMN preferred_mode VARCHAR(10) DEFAULT 'BALANCED',
      ADD COLUMN total_stamps_created INTEGER DEFAULT 0,
      ADD COLUMN total_fees_paid_sats BIGINT DEFAULT 0,
      ADD COLUMN avg_processing_time_ms INTEGER,
      ADD COLUMN cost_sensitivity_score DECIMAL(3,2),
      ADD COLUMN speed_preference_score DECIMAL(3,2),
      ADD COLUMN primary_wallet_address VARCHAR(100),
      ADD COLUMN notification_preferences JSONB,
      ADD COLUMN api_usage_stats JSONB
    `);
        // Create index for primary wallet address
        await queryRunner.createIndex('users', new typeorm_1.TableIndex({ name: 'idx_primary_wallet_address', columnNames: ['primary_wallet_address'] }));
        // Create stamps table
        await queryRunner.createTable(new typeorm_1.Table({
            name: 'stamps',
            columns: [
                {
                    name: 'id',
                    type: 'uuid',
                    isPrimary: true,
                    generationStrategy: 'uuid',
                    default: 'gen_random_uuid()',
                },
                {
                    name: 'artwork_hash',
                    type: 'varchar',
                    length: '64',
                    isUnique: true,
                },
                {
                    name: 'title',
                    type: 'varchar',
                    length: '255',
                },
                {
                    name: 'artist',
                    type: 'varchar',
                    length: '255',
                },
                {
                    name: 'year',
                    type: 'integer',
                    isNullable: true,
                },
                {
                    name: 'dimensions',
                    type: 'varchar',
                    length: '100',
                    isNullable: true,
                },
                {
                    name: 'content_type',
                    type: 'varchar',
                    length: '50',
                },
                {
                    name: 'file_size',
                    type: 'bigint',
                },
                {
                    name: 'file_hash',
                    type: 'varchar',
                    length: '64',
                },
                {
                    name: 'bitcoin_tx_id',
                    type: 'varchar',
                    length: '64',
                    isNullable: true,
                },
                {
                    name: 'utxo_reference',
                    type: 'varchar',
                    length: '100',
                    isNullable: true,
                },
                {
                    name: 'block_height',
                    type: 'integer',
                    isNullable: true,
                },
                {
                    name: 'mode_used',
                    type: 'enum',
                    enum: ['INSTANT', 'EFFICIENT', 'BALANCED'],
                    default: "'BALANCED'",
                },
                {
                    name: 'status',
                    type: 'enum',
                    enum: ['PENDING', 'PROCESSING', 'CONFIRMED', 'FAILED'],
                    default: "'PENDING'",
                },
                {
                    name: 'processing_time_ms',
                    type: 'integer',
                    isNullable: true,
                },
                {
                    name: 'fee_paid_sats',
                    type: 'bigint',
                    isNullable: true,
                },
                {
                    name: 'user_id',
                    type: 'uuid',
                },
                {
                    name: 'metadata',
                    type: 'jsonb',
                    isNullable: true,
                },
                {
                    name: 'error_message',
                    type: 'text',
                    isNullable: true,
                },
                {
                    name: 'retry_count',
                    type: 'integer',
                    default: 0,
                },
                {
                    name: 'created_at',
                    type: 'timestamp',
                    default: 'CURRENT_TIMESTAMP',
                },
                {
                    name: 'updated_at',
                    type: 'timestamp',
                    default: 'CURRENT_TIMESTAMP',
                    onUpdate: 'CURRENT_TIMESTAMP',
                },
            ],
        }));
        // Create stamps indexes
        await queryRunner.createIndex('stamps', new typeorm_1.TableIndex({ name: 'idx_stamps_artwork_hash', columnNames: ['artwork_hash'] }));
        await queryRunner.createIndex('stamps', new typeorm_1.TableIndex({ name: 'idx_stamps_user_id', columnNames: ['user_id'] }));
        await queryRunner.createIndex('stamps', new typeorm_1.TableIndex({ name: 'idx_stamps_status', columnNames: ['status'] }));
        await queryRunner.createIndex('stamps', new typeorm_1.TableIndex({ name: 'idx_stamps_created_at', columnNames: ['created_at'] }));
        await queryRunner.createIndex('stamps', new typeorm_1.TableIndex({ name: 'idx_stamps_bitcoin_tx_id', columnNames: ['bitcoin_tx_id'] }));
        await queryRunner.createIndex('stamps', new typeorm_1.TableIndex({ name: 'idx_unique_artwork_hash', columnNames: ['artwork_hash'], isUnique: true }));
        // Create stamps foreign key to users
        await queryRunner.createForeignKey('stamps', new typeorm_1.TableForeignKey({
            columnNames: ['user_id'],
            referencedTableName: 'users',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
        }));
        // Create transactions table
        await queryRunner.createTable(new typeorm_1.Table({
            name: 'transactions',
            columns: [
                {
                    name: 'id',
                    type: 'uuid',
                    isPrimary: true,
                    generationStrategy: 'uuid',
                    default: 'gen_random_uuid()',
                },
                {
                    name: 'stamp_id',
                    type: 'uuid',
                },
                {
                    name: 'tx_hash',
                    type: 'varchar',
                    length: '64',
                    isUnique: true,
                },
                {
                    name: 'block_height',
                    type: 'integer',
                    isNullable: true,
                },
                {
                    name: 'block_hash',
                    type: 'varchar',
                    length: '64',
                    isNullable: true,
                },
                {
                    name: 'transaction_index',
                    type: 'integer',
                    isNullable: true,
                },
                {
                    name: 'transaction_type',
                    type: 'enum',
                    enum: ['STAMP_CREATION', 'STAMP_TRANSFER', 'BATCH_STAMP'],
                    default: "'STAMP_CREATION'",
                },
                {
                    name: 'status',
                    type: 'enum',
                    enum: ['PENDING', 'BROADCAST', 'MEMPOOL', 'CONFIRMED', 'FAILED'],
                    default: "'PENDING'",
                },
                {
                    name: 'fee_paid_sats',
                    type: 'bigint',
                },
                {
                    name: 'fee_rate_sats_per_vbyte',
                    type: 'decimal',
                    precision: 10,
                    scale: 2,
                },
                {
                    name: 'virtual_size',
                    type: 'integer',
                },
                {
                    name: 'raw_size',
                    type: 'integer',
                },
                {
                    name: 'confirmations',
                    type: 'integer',
                    default: 0,
                },
                {
                    name: 'confirmed_at',
                    type: 'timestamp',
                    isNullable: true,
                },
                {
                    name: 'first_seen_at',
                    type: 'timestamp',
                    isNullable: true,
                },
                {
                    name: 'input_count',
                    type: 'integer',
                },
                {
                    name: 'output_count',
                    type: 'integer',
                },
                {
                    name: 'inputs',
                    type: 'jsonb',
                },
                {
                    name: 'outputs',
                    type: 'jsonb',
                },
                {
                    name: 'stamp_output_index',
                    type: 'integer',
                },
                {
                    name: 'stamp_data_size',
                    type: 'integer',
                },
                {
                    name: 'error_message',
                    type: 'text',
                    isNullable: true,
                },
                {
                    name: 'retry_count',
                    type: 'integer',
                    default: 0,
                },
                {
                    name: 'broadcast_attempts',
                    type: 'integer',
                    default: 0,
                },
                {
                    name: 'last_broadcast_at',
                    type: 'timestamp',
                    isNullable: true,
                },
                {
                    name: 'network',
                    type: 'varchar',
                    length: '10',
                    default: "'bitcoin'",
                },
                {
                    name: 'metadata',
                    type: 'jsonb',
                    isNullable: true,
                },
                {
                    name: 'created_at',
                    type: 'timestamp',
                    default: 'CURRENT_TIMESTAMP',
                },
                {
                    name: 'updated_at',
                    type: 'timestamp',
                    default: 'CURRENT_TIMESTAMP',
                    onUpdate: 'CURRENT_TIMESTAMP',
                },
            ],
        }));
        // Create transactions indexes
        await queryRunner.createIndex('transactions', new typeorm_1.TableIndex({ name: 'idx_transactions_tx_hash', columnNames: ['tx_hash'] }));
        await queryRunner.createIndex('transactions', new typeorm_1.TableIndex({ name: 'idx_transactions_stamp_id', columnNames: ['stamp_id'] }));
        await queryRunner.createIndex('transactions', new typeorm_1.TableIndex({ name: 'idx_transactions_status', columnNames: ['status'] }));
        await queryRunner.createIndex('transactions', new typeorm_1.TableIndex({ name: 'idx_transactions_block_height', columnNames: ['block_height'] }));
        await queryRunner.createIndex('transactions', new typeorm_1.TableIndex({ name: 'idx_transactions_created_at', columnNames: ['created_at'] }));
        await queryRunner.createIndex('transactions', new typeorm_1.TableIndex({ name: 'idx_unique_tx_hash', columnNames: ['tx_hash'], isUnique: true }));
        // Create transactions foreign key to stamps
        await queryRunner.createForeignKey('transactions', new typeorm_1.TableForeignKey({
            columnNames: ['stamp_id'],
            referencedTableName: 'stamps',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
        }));
        // Create mode_analytics table
        await queryRunner.createTable(new typeorm_1.Table({
            name: 'mode_analytics',
            columns: [
                {
                    name: 'id',
                    type: 'uuid',
                    isPrimary: true,
                    generationStrategy: 'uuid',
                    default: 'gen_random_uuid()',
                },
                {
                    name: 'mode_type',
                    type: 'enum',
                    enum: ['INSTANT', 'EFFICIENT', 'BALANCED'],
                },
                {
                    name: 'metric',
                    type: 'enum',
                    enum: ['EXECUTION_TIME', 'SUCCESS_RATE', 'COST_EFFICIENCY', 'THROUGHPUT', 'ERROR_RATE'],
                },
                {
                    name: 'timeframe',
                    type: 'enum',
                    enum: ['HOURLY', 'DAILY', 'WEEKLY', 'MONTHLY'],
                },
                {
                    name: 'value',
                    type: 'decimal',
                    precision: 15,
                    scale: 4,
                },
                {
                    name: 'sample_count',
                    type: 'integer',
                },
                {
                    name: 'min_value',
                    type: 'decimal',
                    precision: 15,
                    scale: 4,
                    isNullable: true,
                },
                {
                    name: 'max_value',
                    type: 'decimal',
                    precision: 15,
                    scale: 4,
                    isNullable: true,
                },
                {
                    name: 'std_deviation',
                    type: 'decimal',
                    precision: 15,
                    scale: 4,
                    isNullable: true,
                },
                {
                    name: 'execution_time_ms',
                    type: 'integer',
                    isNullable: true,
                },
                {
                    name: 'success_count',
                    type: 'integer',
                    default: 0,
                },
                {
                    name: 'failure_count',
                    type: 'integer',
                    default: 0,
                },
                {
                    name: 'total_attempts',
                    type: 'integer',
                    default: 0,
                },
                {
                    name: 'total_cost_sats',
                    type: 'bigint',
                    isNullable: true,
                },
                {
                    name: 'average_cost_sats',
                    type: 'decimal',
                    precision: 15,
                    scale: 2,
                    isNullable: true,
                },
                {
                    name: 'cost_per_kb',
                    type: 'decimal',
                    precision: 15,
                    scale: 2,
                    isNullable: true,
                },
                {
                    name: 'stamps_processed',
                    type: 'integer',
                    default: 0,
                },
                {
                    name: 'data_volume_bytes',
                    type: 'bigint',
                    isNullable: true,
                },
                {
                    name: 'processing_rate',
                    type: 'decimal',
                    precision: 10,
                    scale: 4,
                    isNullable: true,
                },
                {
                    name: 'network_fee_rate',
                    type: 'decimal',
                    precision: 10,
                    scale: 2,
                    isNullable: true,
                },
                {
                    name: 'mempool_size',
                    type: 'integer',
                    isNullable: true,
                },
                {
                    name: 'confirmation_time_avg',
                    type: 'integer',
                    isNullable: true,
                },
                {
                    name: 'reliability_score',
                    type: 'decimal',
                    precision: 5,
                    scale: 4,
                    isNullable: true,
                },
                {
                    name: 'user_satisfaction',
                    type: 'decimal',
                    precision: 3,
                    scale: 2,
                    isNullable: true,
                },
                {
                    name: 'network',
                    type: 'varchar',
                    length: '10',
                    default: "'bitcoin'",
                },
                {
                    name: 'context_metadata',
                    type: 'jsonb',
                    isNullable: true,
                },
                {
                    name: 'timestamp',
                    type: 'timestamp',
                },
                {
                    name: 'period_start',
                    type: 'timestamp',
                },
                {
                    name: 'period_end',
                    type: 'timestamp',
                },
                {
                    name: 'created_at',
                    type: 'timestamp',
                    default: 'CURRENT_TIMESTAMP',
                },
            ],
        }));
        // Create mode_analytics indexes
        await queryRunner.createIndex('mode_analytics', new typeorm_1.TableIndex({ name: 'idx_mode_analytics_mode_timeframe', columnNames: ['mode_type', 'timeframe', 'timestamp'] }));
        await queryRunner.createIndex('mode_analytics', new typeorm_1.TableIndex({ name: 'idx_mode_analytics_timestamp', columnNames: ['timestamp'] }));
        await queryRunner.createIndex('mode_analytics', new typeorm_1.TableIndex({ name: 'idx_mode_analytics_metric', columnNames: ['metric'] }));
        await queryRunner.createIndex('mode_analytics', new typeorm_1.TableIndex({ name: 'idx_timestamp_desc', columnNames: ['timestamp'] }));
        console.log('✅ USP Stamps schema migration completed successfully');
    }
    async down(queryRunner) {
        console.log('🔄 Rolling back USP Stamps schema migration...');
        // Drop tables in reverse order (respecting foreign key dependencies)
        await queryRunner.dropTable('mode_analytics');
        await queryRunner.dropTable('transactions');
        await queryRunner.dropTable('stamps');
        // Remove USP-specific columns from users table
        await queryRunner.query(`
      ALTER TABLE users 
      DROP COLUMN IF EXISTS preferred_mode,
      DROP COLUMN IF EXISTS total_stamps_created,
      DROP COLUMN IF EXISTS total_fees_paid_sats,
      DROP COLUMN IF EXISTS avg_processing_time_ms,
      DROP COLUMN IF EXISTS cost_sensitivity_score,
      DROP COLUMN IF EXISTS speed_preference_score,
      DROP COLUMN IF EXISTS primary_wallet_address,
      DROP COLUMN IF EXISTS notification_preferences,
      DROP COLUMN IF EXISTS api_usage_stats
    `);
        console.log('✅ USP Stamps schema migration rolled back successfully');
    }
}
exports.USPStampsSchema1692000000003 = USPStampsSchema1692000000003;
//# sourceMappingURL=003-usp-stamps-schema.js.map