import { DataSource } from 'typeorm';
import { User } from '../entities/User';
import { UserSession } from '../entities/UserSession';
import { AuditLog } from '../entities/AuditLog';
export declare const databaseConfig: {
    type: "postgres";
    host: string;
    port: number;
    username: string;
    password: string;
    database: string;
    entities: (typeof UserSession | typeof User | typeof AuditLog)[];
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
export declare const checkDatabaseHealth: () => Promise<boolean>;
//# sourceMappingURL=database.config.d.ts.map