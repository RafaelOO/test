declare class MockRedis {
    private connected;
    private data;
    connect(): Promise<void>;
    disconnect(): Promise<void>;
    quit(): Promise<void>;
    get(key: string): Promise<any>;
    set(key: string, value: any, ...args: any[]): Promise<string>;
    del(key: string): Promise<number>;
    exists(key: string): Promise<number>;
    expire(key: string, seconds: number): Promise<number>;
    incr(key: string): Promise<number>;
    on(event: string, callback: Function): this;
    off(event: string, callback: Function): this;
    emit(event: string, ...args: any[]): this;
    status: string;
    nodes(): this[];
}
export default MockRedis;
export { MockRedis as Redis };
export declare const Cluster: typeof MockRedis;
//# sourceMappingURL=redis.mock.d.ts.map