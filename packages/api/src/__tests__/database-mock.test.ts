import { AppDataSource } from '../database/config/database.config';

describe('Database Mock Configuration', () => {
  it('should have mocked AppDataSource', () => {
    expect(AppDataSource).toBeDefined();
    expect(AppDataSource.initialize).toBeDefined();
    expect(AppDataSource.destroy).toBeDefined();
    expect(AppDataSource.getRepository).toBeDefined();
  });

  it('should successfully call mocked methods', async () => {
    await expect(AppDataSource.initialize()).resolves.toBeUndefined();
    await expect(AppDataSource.destroy()).resolves.toBeUndefined();
    expect(typeof AppDataSource.getRepository).toBe('function');
  });
});