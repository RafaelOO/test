// Export all database entities for the Universal Stamps Protocol
export { User, UserRole, UserPlan, StampMode } from './User';
export { UserSession } from './UserSession';
export { AuditLog, AuditAction } from './AuditLog';
export { WalletAuth, WalletAuthSession, WalletAuthAudit, type WalletProvider } from './WalletAuth';

// USP core entities
export { Stamp, StampStatus } from './Stamp';
export { Transaction, TransactionStatus, TransactionType } from './Transaction';
export { ModeAnalytics, AnalyticsTimeframe, AnalyticsMetric } from './ModeAnalytics';

// Import entities for the array
import { User } from './User';
import { UserSession } from './UserSession';
import { AuditLog } from './AuditLog';
import { WalletAuth, WalletAuthSession, WalletAuthAudit } from './WalletAuth';
import { Stamp } from './Stamp';
import { Transaction } from './Transaction';
import { ModeAnalytics } from './ModeAnalytics';

// Entity array for TypeORM configuration
export const entities = [
  User,
  UserSession,
  AuditLog,
  WalletAuth,
  WalletAuthSession,
  WalletAuthAudit,
  Stamp,
  Transaction,
  ModeAnalytics,
];

// Type exports for convenience
export type { User as UserEntity } from './User';
export type { UserSession as UserSessionEntity } from './UserSession';
export type { AuditLog as AuditLogEntity } from './AuditLog';
export type { WalletAuth as WalletAuthEntity } from './WalletAuth';
export type { WalletAuthSession as WalletAuthSessionEntity } from './WalletAuth';
export type { WalletAuthAudit as WalletAuthAuditEntity } from './WalletAuth';
export type { Stamp as StampEntity } from './Stamp';
export type { Transaction as TransactionEntity } from './Transaction';
export type { ModeAnalytics as ModeAnalyticsEntity } from './ModeAnalytics';