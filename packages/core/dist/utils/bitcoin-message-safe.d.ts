export declare function signMessage(message: string, privateKey: Buffer, compressed?: boolean): Buffer;
export declare function verifyMessage(message: string, signature: Buffer, publicKey: Buffer): boolean;
export declare function magicHash(message: string, prefix?: string): Buffer;
//# sourceMappingURL=bitcoin-message-safe.d.ts.map