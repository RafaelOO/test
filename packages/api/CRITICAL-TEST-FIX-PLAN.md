# CRITICAL TEST FIX EXECUTION PLAN
**Status**: BLOCKING - Must fix before ANY other work
**Requirement**: Every test suite MUST have ≥97% pass rate
**Date**: 2025-08-15

## 🚨 CRITICAL FAILURES IDENTIFIED

### Severity Level 1 (0% Pass Rate - IMMEDIATE)
1. **auth-cache.service.test.ts**: 0% (0/7 passing) 
2. **bitcoin-routes.test.ts**: 0% (0/9 passing)

### Severity Level 2 (<50% Pass Rate - URGENT)  
3. **oauth.routes.test.ts**: 20% (1/5 passing)
4. **redis.test.ts**: 28% (2/7 passing)
5. **security-middleware.test.ts**: 43% (7/16 passing)

### Severity Level 3 (50-75% Pass Rate - HIGH)
6. **stamps-routes.test.ts**: 50% (5/10 passing)
7. **auth.middleware.test.ts**: 50% (3/6 passing)
8. **oauth.service.test.ts**: 50% (2/4 passing)

### Severity Level 4 (75-96% Pass Rate - MODERATE)
9. **redis-rate-limit.test.ts**: 75% (6/8 passing)
10. **rate-limiting.test.ts**: 77% (7/9 passing)

## 🎯 PARALLEL EXECUTION STRATEGY

### Phase 1: Critical Infrastructure (4 Agents in Parallel)

#### Agent 1: api-backend-developer
**Branch**: fix/auth-cache-tests
**Worktree**: /home/rafael/Documents/PoC/michael-1/Solution-3-auth-cache
**Target Files**:
- src/__tests__/services/auth-cache.service.test.ts (0% → 100%)
- src/services/cache/auth-cache.service.ts (implementation fixes)

**Key Issues to Fix**:
- Redis connection mocking not working correctly
- Cache operations returning undefined instead of expected values
- Constructor initialization tests failing

#### Agent 2: bitcoin-protocol-expert  
**Branch**: fix/bitcoin-routes-tests
**Worktree**: /home/rafael/Documents/PoC/michael-1/Solution-3-bitcoin
**Target Files**:
- src/__tests__/bitcoin-routes.test.ts (0% → 100%)
- src/routes/bitcoin.ts (implementation fixes)

**Key Issues to Fix**:
- Routes returning 404 instead of 200
- Authentication middleware blocking test requests
- Transaction broadcast endpoint not implemented correctly

#### Agent 3: wallet-integration-specialist
**Branch**: fix/oauth-routes-tests
**Worktree**: /home/rafael/Documents/PoC/michael-1/Solution-3-oauth
**Target Files**:
- src/routes/__tests__/oauth.routes.test.ts (20% → 100%)
- src/routes/oauth.routes.ts (implementation fixes)

**Key Issues to Fix**:
- OAuth redirects returning 302 instead of expected status codes
- Error handling not returning 500 for errors
- Callback validation not working correctly

#### Agent 4: blockchain-infrastructure
**Branch**: fix/redis-config-tests
**Worktree**: /home/rafael/Documents/PoC/michael-1/Solution-3-redis
**Target Files**:
- src/config/__tests__/redis.test.ts (28% → 100%)
- src/config/redis.ts (implementation fixes)

**Key Issues to Fix**:
- Environment variable handling incorrect
- Redis client creation not matching expectations
- ElastiCache configuration not working

### Phase 2: Security & Middleware (3 Agents in Parallel)

#### Agent 5: security-auditor
**Branch**: fix/security-middleware-tests
**Worktree**: /home/rafael/Documents/PoC/michael-1/Solution-3-security
**Target Files**:
- src/__tests__/security-middleware.test.ts (43% → 100%)
- src/middleware/security.ts (implementation fixes)

**Key Issues to Fix**:
- Security headers not being added correctly
- CORS configuration issues
- Rate limiting integration problems

#### Agent 6: frontend-ux-specialist
**Branch**: fix/stamps-routes-tests
**Worktree**: /home/rafael/Documents/PoC/michael-1/Solution-3-stamps
**Target Files**:
- src/__tests__/stamps-routes.test.ts (50% → 100%)
- src/routes/stamps.ts (implementation fixes)

**Key Issues to Fix**:
- Authentication middleware blocking batch operations
- Validation errors not returning correct status codes
- Missing wallet address handling

#### Agent 7: smart-contract-developer
**Branch**: fix/auth-middleware-tests
**Worktree**: /home/rafael/Documents/PoC/michael-1/Solution-3-auth-mid
**Target Files**:
- src/middleware/__tests__/auth.middleware.test.ts (50% → 100%)
- src/middleware/auth.middleware.ts (implementation fixes)

**Key Issues to Fix**:
- requireAuth/requireAdmin/requirePremium functions not working
- Mock expectations not being met
- Role checking logic incorrect

### Phase 3: Final Fixes (2 Agents in Parallel)

#### Agent 8: aws-devops-engineer
**Branch**: fix/rate-limiting-tests
**Worktree**: /home/rafael/Documents/PoC/michael-1/Solution-3-rate-limit
**Target Files**:
- src/__tests__/rate-limiting.test.ts (77% → 100%)
- src/middleware/__tests__/redis-rate-limit.test.ts (75% → 100%)

**Key Issues to Fix**:
- Health check missing rate limit status
- Fallback mode not working correctly
- LRU eviction logic issues

#### Agent 9: testing-automation-engineer
**Branch**: fix/oauth-service-tests
**Worktree**: /home/rafael/Documents/PoC/michael-1/Solution-3-oauth-svc
**Target Files**:
- src/services/auth/__tests__/oauth.service.test.ts (50% → 100%)
- src/services/auth/oauth.service.ts (implementation fixes)

**Key Issues to Fix**:
- Cognito integration not mocked correctly
- User creation expectations not met
- Error handling tests failing

## 📋 EXECUTION INSTRUCTIONS

### For Each Agent:
1. Create worktree: `git worktree add <worktree-path> -b <branch-name>`
2. Navigate to worktree: `cd <worktree-path>/packages/api`
3. Install dependencies: `npm install`
4. Run specific test: `npx jest <test-file> --no-coverage --testTimeout=3000`
5. Fix IMPLEMENTATION (not tests) until pass rate ≥97%
6. Commit fixes: `git add -A && git commit -m "fix: <description>"`
7. Report completion with test results

### Test Verification Command:
```bash
npx jest <test-file> --no-coverage --testTimeout=3000 2>&1 | grep "Tests:"
```

### Success Criteria per File:
- Must show "Tests: X passed" with ≥97% pass rate
- No timeouts allowed
- Implementation must be correct (not just test modifications)

## ⏱️ TIMELINE

- **Phase 1**: 30 minutes (4 agents parallel)
- **Phase 2**: 30 minutes (3 agents parallel) 
- **Phase 3**: 20 minutes (2 agents parallel)
- **Verification**: 10 minutes

**Total Time**: ~90 minutes with parallel execution

## 🔒 NO PROGRESSION RULE

**MANDATORY**: No other work on the project can proceed until ALL test suites show ≥97% pass rate. This is a hard blocker.

---

**Coordinator Note**: Launch all Phase 1 agents immediately. Monitor progress and adjust assignments if needed. Use `testing-automation-engineer` for verification after each phase.