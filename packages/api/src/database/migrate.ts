#!/usr/bin/env node

import 'reflect-metadata';
import { AppDataSource } from './config/database.config';

/**
 * Database migration runner for Universal Stamps Protocol
 * Usage: npm run migrate:up | npm run migrate:down
 */

async function runMigrations() {
  try {
    console.log('🔄 Initializing database connection...');
    await AppDataSource.initialize();
    console.log('✅ Database connection established');

    const command = process.argv[2];
    
    switch (command) {
      case 'up':
        console.log('🔄 Running migrations...');
        await AppDataSource.runMigrations();
        console.log('✅ All migrations executed successfully');
        break;
        
      case 'down':
        console.log('🔄 Reverting last migration...');
        await AppDataSource.undoLastMigration();
        console.log('✅ Last migration reverted successfully');
        break;
        
      case 'show':
        console.log('📋 Showing migration status...');
        const executedMigrations = await AppDataSource.query(
          'SELECT * FROM migrations ORDER BY timestamp DESC'
        );
        console.log('Executed migrations:', executedMigrations);
        break;
        
      case 'pending':
        console.log('📋 Checking pending migrations...');
        const pendingMigrations = await AppDataSource.showMigrations();
        console.log('Pending migrations:', pendingMigrations);
        break;
        
      default:
        console.log(`
Usage: node migrate.js <command>

Commands:
  up      - Run all pending migrations
  down    - Revert the last migration
  show    - Show executed migrations
  pending - Show pending migrations

Examples:
  npm run migrate:up
  npm run migrate:down
  npm run migrate:show
  npm run migrate:pending
        `);
        process.exit(1);
    }
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
      console.log('🔐 Database connection closed');
    }
  }
}

// Handle process termination gracefully
process.on('SIGINT', async () => {
  console.log('\n🛑 Received SIGINT, closing database connection...');
  if (AppDataSource.isInitialized) {
    await AppDataSource.destroy();
  }
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Received SIGTERM, closing database connection...');
  if (AppDataSource.isInitialized) {
    await AppDataSource.destroy();
  }
  process.exit(0);
});

// Run migrations if this file is executed directly
if (require.main === module) {
  runMigrations();
}

export { runMigrations };