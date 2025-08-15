// Redis mock for testing - prevents real Redis connections
class MockRedis {
  private connected = false;
  private data = new Map<string, any>();
  
  // Make methods spies
  public on = jest.fn().mockReturnThis();
  public off = jest.fn().mockReturnThis();
  public emit = jest.fn().mockReturnThis();

  // Connection methods
  connect() {
    this.connected = true;
    return Promise.resolve();
  }

  disconnect() {
    this.connected = false;
    return Promise.resolve();
  }

  quit() {
    this.connected = false;
    return Promise.resolve('OK');
  }

  // Basic Redis commands
  get(key: string) {
    return Promise.resolve(this.data.get(key) || null);
  }

  set(key: string, value: any, ...args: any[]) {
    this.data.set(key, value);
    return Promise.resolve('OK');
  }

  del(key: string) {
    const deleted = this.data.has(key) ? 1 : 0;
    this.data.delete(key);
    return Promise.resolve(deleted);
  }

  exists(key: string) {
    return Promise.resolve(this.data.has(key) ? 1 : 0);
  }

  expire(key: string, seconds: number) {
    // Simple mock - just return success
    return Promise.resolve(1);
  }

  incr(key: string) {
    const current = Number(this.data.get(key)) || 0;
    const newValue = current + 1;
    this.data.set(key, newValue);
    return Promise.resolve(newValue);
  }

  // Redis advanced commands
  setex(key: string, seconds: number, value: any) {
    this.data.set(key, value);
    return Promise.resolve('OK');
  }

  // Pipeline operations (used in rate limiting)
  pipeline() {
    const commands: any[] = [];
    const mockPipeline = {
      setex: (key: string, seconds: number, value: any) => {
        commands.push(['setex', key, seconds, value]);
        return mockPipeline;
      },
      del: (key: string) => {
        commands.push(['del', key]);
        return mockPipeline;
      },
      exec: () => {
        // Execute commands and return results
        const results = commands.map(cmd => {
          const [operation, key, ...args] = cmd;
          switch (operation) {
            case 'setex':
              this.data.set(key, args[1]);
              return ['OK', null];
            case 'del':
              const deleted = this.data.has(key) ? 1 : 0;
              this.data.delete(key);
              return [deleted, null];
            default:
              return ['OK', null];
          }
        });
        return Promise.resolve(results);
      }
    };
    return mockPipeline;
  }

  // Ping method for health checks
  ping() {
    return Promise.resolve('PONG');
  }

  // Redis sorted set operations (used for rate limiting)
  zadd(key: string, ...args: any[]) {
    // Simple mock - just return number of added elements
    return Promise.resolve(1);
  }

  zremrangebyscore(key: string, min: any, max: any) {
    // Simple mock - return number of removed elements
    return Promise.resolve(0);
  }

  zcard(key: string) {
    // Simple mock - return size of set
    return Promise.resolve(0);
  }

  zcount(key: string, min: any, max: any) {
    // Simple mock - return count of elements in range
    return Promise.resolve(0);
  }

  // Hash operations
  hget(key: string, field: string) {
    return Promise.resolve(null);
  }

  hset(key: string, field: string, value: any) {
    return Promise.resolve(1);
  }

  hdel(key: string, ...fields: string[]) {
    return Promise.resolve(0);
  }

  hgetall(key: string) {
    return Promise.resolve({});
  }

  // Status check
  status = 'ready';

  // Mock cluster methods if needed
  nodes() {
    return [this];
  }
}

// Cluster class that extends MockRedis
class MockRedisCluster extends MockRedis {
  constructor(nodes: any[], options?: any) {
    super();
  }
}

// Create the main mock constructor that Jest can spy on
const MockRedisConstructor = jest.fn().mockImplementation((config?: any) => {
  const instance = new MockRedis();
  return instance;
});

// Add the Cluster as a static property
MockRedisConstructor.Cluster = jest.fn().mockImplementation((nodes: any[], options?: any) => {
  const instance = new MockRedisCluster(nodes, options);
  return instance;
});

// Export as default (ioredis default export)
export default MockRedisConstructor;

// Also export named for compatibility
export { MockRedisConstructor as Redis };
export const Cluster = MockRedisConstructor.Cluster;