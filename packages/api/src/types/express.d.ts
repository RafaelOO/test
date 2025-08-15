import { SecurityContext, SecurityMetrics } from '../middleware/security';

declare global {
  namespace Express {
    interface Request {
      securityContext?: SecurityContext;
      securityMetrics?: SecurityMetrics;
      clientIp?: string;
      startTime?: number;
    }
  }
}

export {};