"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Simple test to verify our implementations compile
const user_repository_1 = require("../repositories/user.repository");
const session_repository_1 = require("../repositories/session.repository");
const audit_repository_1 = require("../repositories/audit.repository");
const auth_cache_service_1 = require("../services/cache/auth-cache.service");
const query_optimizer_1 = require("../services/database/query-optimizer");
const health_check_1 = require("../services/database/health-check");
const transaction_manager_1 = require("../services/database/transaction-manager");
describe('Implementation Compilation Test', () => {
    it('should compile all repositories and services without errors', () => {
        // Test that all our classes can be imported without compilation errors
        expect(user_repository_1.UserRepository).toBeDefined();
        expect(session_repository_1.SessionRepository).toBeDefined();
        expect(audit_repository_1.AuditRepository).toBeDefined();
        expect(auth_cache_service_1.AuthCacheService).toBeDefined();
        expect(query_optimizer_1.QueryOptimizer).toBeDefined();
        expect(health_check_1.DatabaseHealthCheck).toBeDefined();
        expect(transaction_manager_1.TransactionManager).toBeDefined();
    });
    it('should have correct method signatures', () => {
        // Test that our classes have the expected methods
        expect(typeof user_repository_1.UserRepository.prototype.createUser).toBe('function');
        expect(typeof user_repository_1.UserRepository.prototype.findById).toBe('function');
        expect(typeof user_repository_1.UserRepository.prototype.findByEmail).toBe('function');
        expect(typeof session_repository_1.SessionRepository.prototype.createSession).toBe('function');
        expect(typeof session_repository_1.SessionRepository.prototype.findById).toBe('function');
        expect(typeof session_repository_1.SessionRepository.prototype.invalidateUserSessions).toBe('function');
        expect(typeof audit_repository_1.AuditRepository.prototype.logAuthEvent).toBe('function');
        expect(typeof audit_repository_1.AuditRepository.prototype.logSecurityEvent).toBe('function');
        expect(typeof audit_repository_1.AuditRepository.prototype.findByUser).toBe('function');
        expect(typeof auth_cache_service_1.AuthCacheService.prototype.cacheUser).toBe('function');
        expect(typeof auth_cache_service_1.AuthCacheService.prototype.getCachedUser).toBe('function');
        expect(typeof auth_cache_service_1.AuthCacheService.prototype.invalidateUser).toBe('function');
    });
});
//# sourceMappingURL=simple.test.js.map