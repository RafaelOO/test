"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const jest_setup_1 = require("./jest.setup");
// Test the business logic of User entities without TypeORM decorators
describe('User Entity Business Logic', () => {
    let user;
    beforeEach(() => {
        user = new jest_setup_1.MockUser();
    });
    describe('Role Management', () => {
        it('should correctly identify user roles', () => {
            user.role = 'free_user';
            expect(user.hasRole('free_user')).toBe(true);
            expect(user.hasRole('admin')).toBe(false);
            expect(user.isAdmin()).toBe(false);
            user.role = 'admin';
            expect(user.isAdmin()).toBe(true);
        });
        it('should correctly identify premium features', () => {
            user.plan = 'free';
            expect(user.hasPremiumFeatures()).toBe(false);
            user.plan = 'premium';
            expect(user.hasPremiumFeatures()).toBe(true);
            user.plan = 'enterprise';
            expect(user.hasPremiumFeatures()).toBe(true);
        });
    });
    describe('Stamp Limits', () => {
        it('should return correct monthly stamp limits', () => {
            user.plan = 'free';
            expect(user.getMonthlyStampLimit()).toBe(10);
            user.plan = 'premium';
            expect(user.getMonthlyStampLimit()).toBeNull();
            user.plan = 'enterprise';
            expect(user.getMonthlyStampLimit()).toBeNull();
        });
    });
    describe('Login Tracking', () => {
        it('should update last login timestamp', () => {
            const beforeUpdate = new Date();
            user.updateLastLogin();
            const afterUpdate = new Date();
            expect(user.lastLogin).toBeDefined();
            expect(user.lastLogin.getTime()).toBeGreaterThanOrEqual(beforeUpdate.getTime());
            expect(user.lastLogin.getTime()).toBeLessThanOrEqual(afterUpdate.getTime());
        });
    });
    describe('Data Serialization', () => {
        it('should return sanitized public data', () => {
            const publicData = user.toPublicJSON();
            expect(publicData).toHaveProperty('id');
            expect(publicData).toHaveProperty('email');
            expect(publicData).toHaveProperty('name');
            expect(publicData).toHaveProperty('role');
            expect(publicData).toHaveProperty('plan');
            // Should not include sensitive data
            expect(publicData).not.toHaveProperty('cognitoSub');
            expect(publicData).not.toHaveProperty('sessions');
            expect(publicData).not.toHaveProperty('auditLogs');
        });
    });
});
//# sourceMappingURL=User.simple.test.js.map