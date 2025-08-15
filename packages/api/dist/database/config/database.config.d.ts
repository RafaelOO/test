import { DataSource } from 'typeorm';
export declare const databaseConfig: {
    type: "postgres";
    host: string;
    port: number;
    username: string;
    password: string;
    database: string;
    entities: (typeof import("../entities").UserSession | typeof import("../entities").User | typeof import("../entities").AuditLog | typeof import("../entities").WalletAuth | typeof import("../entities").WalletAuthSession | typeof import("../entities").WalletAuthAudit | typeof import("../entities").Transaction | typeof import("../entities").Stamp | typeof import("../entities").ModeAnalytics)[];
    migrations: string[];
    synchronize: boolean;
    logging: boolean;
    ssl: boolean | {
        rejectUnauthorized: boolean;
    };
    extra: {
        max: number;
        min: number;
        acquire: number;
        idle: number;
    };
};
export declare const AppDataSource: DataSource;
export declare const initializeDatabase: () => Promise<DataSource>;
export declare const closeDatabase: () => Promise<void>;
export declare const getDataSource: () => Promise<DataSource>;
export declare const checkDatabaseHealth: () => Promise<boolean>;
//# sourceMappingURL=database.config.d.ts.map