/**
 * Wallet Authentication Middleware
 * Middleware for validating wallet-based authentication
 */
import { Request, Response, NextFunction } from 'express';
import { WalletAuth, WalletAuthSession, User } from '../database/entities';
declare module 'express' {
    interface Request {
        walletAuth?: {
            session: WalletAuthSession;
            wallet: WalletAuth;
            user: User;
            address: string;
            provider: string;
        };
    }
}
export interface WalletAuthMiddlewareConfig {
    sessionHeaderName: string;
    signatureHeaderName: string;
    challengeHeaderName: string;
    requireWalletAuth: boolean;
    allowExpiredSessions: boolean;
}
/**
 * Extract wallet signature from request headers
 */
export declare const extractWalletHeaders: (req: Request) => {
    sessionId?: string;
    signature?: string;
    challenge?: string;
    address?: string;
    provider?: string;
};
/**
 * Wallet authentication middleware
 * Validates wallet signatures and attaches wallet info to request
 */
export declare const walletAuthenticate: (config?: Partial<WalletAuthMiddlewareConfig>) => (req: Request, res: Response, next: NextFunction) => Promise<void>;
/**
 * Require wallet authentication middleware
 * Ensures that the request has valid wallet authentication
 */
export declare const requireWallet: (req: Request, res: Response, next: NextFunction) => void;
/**
 * Require specific wallet provider
 */
export declare const requireWalletProvider: (providers: string | string[]) => (req: Request, res: Response, next: NextFunction) => void;
/**
 * Require verified wallet
 */
export declare const requireVerifiedWallet: (req: Request, res: Response, next: NextFunction) => void;
/**
 * Optional wallet authentication middleware
 * Attempts to authenticate wallet but doesn't require it
 */
export declare const optionalWalletAuth: (req: Request, res: Response, next: NextFunction) => Promise<void>;
/**
 * Wallet rate limiting middleware
 */
export declare const walletRateLimit: (maxRequests: number, windowMs: number) => (req: Request, res: Response, next: NextFunction) => void;
/**
 * Audit wallet authentication events
 */
export declare const auditWalletAuth: (req: Request, res: Response, next: NextFunction) => void;
//# sourceMappingURL=wallet-auth.middleware.d.ts.map