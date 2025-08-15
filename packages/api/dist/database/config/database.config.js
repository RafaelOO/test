"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkDatabaseHealth = exports.getDataSource = exports.closeDatabase = exports.initializeDatabase = exports.AppDataSource = exports.databaseConfig = void 0;
const typeorm_1 = require("typeorm");
const entities_1 = require("../entities");
// Database configuration for Universal Stamps Protocol
exports.databaseConfig = {
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    database: process.env.DB_NAME || 'usp_auth',
    entities: entities_1.entities,
    migrations: [__dirname + '/../migrations/*.{ts,js}'],
    synchronize: false, // Always use migrations in production
    logging: process.env.NODE_ENV === 'development',
    ssl: process.env.NODE_ENV === 'production' ? {
        rejectUnauthorized: false
    } : false,
    // Connection pooling for performance
    extra: {
        max: 20,
        min: 5,
        acquire: 30000,
        idle: 10000,
    },
};
// Create and export the data source
exports.AppDataSource = new typeorm_1.DataSource(exports.databaseConfig);
// Initialize connection
const initializeDatabase = async () => {
    try {
        if (!exports.AppDataSource.isInitialized) {
            await exports.AppDataSource.initialize();
            console.log('Database connection established successfully');
        }
        return exports.AppDataSource;
    }
    catch (error) {
        console.error('Database connection failed:', error);
        throw error;
    }
};
exports.initializeDatabase = initializeDatabase;
// Close connection
const closeDatabase = async () => {
    try {
        if (exports.AppDataSource.isInitialized) {
            await exports.AppDataSource.destroy();
            console.log('Database connection closed successfully');
        }
    }
    catch (error) {
        console.error('Error closing database connection:', error);
        throw error;
    }
};
exports.closeDatabase = closeDatabase;
// Get data source (initialize if needed)
const getDataSource = async () => {
    if (!exports.AppDataSource.isInitialized) {
        await (0, exports.initializeDatabase)();
    }
    return exports.AppDataSource;
};
exports.getDataSource = getDataSource;
// Health check function
const checkDatabaseHealth = async () => {
    try {
        if (!exports.AppDataSource.isInitialized) {
            return false;
        }
        await exports.AppDataSource.query('SELECT 1');
        return true;
    }
    catch (error) {
        console.error('Database health check failed:', error);
        return false;
    }
};
exports.checkDatabaseHealth = checkDatabaseHealth;
//# sourceMappingURL=database.config.js.map