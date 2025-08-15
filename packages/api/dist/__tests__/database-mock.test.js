"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const database_config_1 = require("../database/config/database.config");
describe('Database Mock Configuration', () => {
    it('should have mocked AppDataSource', () => {
        expect(database_config_1.AppDataSource).toBeDefined();
        expect(database_config_1.AppDataSource.initialize).toBeDefined();
        expect(database_config_1.AppDataSource.destroy).toBeDefined();
        expect(database_config_1.AppDataSource.getRepository).toBeDefined();
    });
    it('should successfully call mocked methods', async () => {
        await expect(database_config_1.AppDataSource.initialize()).resolves.toBeUndefined();
        await expect(database_config_1.AppDataSource.destroy()).resolves.toBeUndefined();
        expect(typeof database_config_1.AppDataSource.getRepository).toBe('function');
    });
});
//# sourceMappingURL=database-mock.test.js.map