import { Request, Response, NextFunction } from 'express';
export declare const validateCreateStamp: (req: Request, res: Response, next: NextFunction) => void;
export declare const validateBatchStamps: (req: Request, res: Response, next: NextFunction) => void;
export declare const validateWalletConnection: (req: Request, res: Response, next: NextFunction) => void;
export declare const validateModeRecommendation: (req: Request, res: Response, next: NextFunction) => void;
export declare const validateTransactionId: (req: Request, res: Response, next: NextFunction) => void;
export declare const rateLimit: (maxRequests: number, windowMs: number) => (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const corsOptions: {
    origin: string[];
    methods: string[];
    allowedHeaders: string[];
    credentials: boolean;
};
export declare const sanitizeInput: (req: Request, res: Response, next: NextFunction) => void;
//# sourceMappingURL=validation.d.ts.map