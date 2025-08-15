import { Repository, EntityManager } from 'typeorm';
import { User, UserRole, UserPlan } from '../database/entities/User';
export interface CreateUserDto {
    cognitoSub: string;
    email: string;
    name?: string;
    picture?: string;
    role?: UserRole;
    plan?: UserPlan;
}
export interface UpdateUserDto {
    email?: string;
    name?: string;
    picture?: string;
    role?: UserRole;
    plan?: UserPlan;
}
export interface WalletAuthDto {
    address: string;
    walletProvider: string;
    publicKey?: string;
}
export interface UserStats {
    totalUsers: number;
    activeUsers: number;
    premiumUsers: number;
    adminUsers: number;
    newUsersThisMonth: number;
    averageSessionDuration: number;
}
export interface QueryOptions {
    limit?: number;
    offset?: number;
    sortBy?: string;
    sortOrder?: 'ASC' | 'DESC';
}
/**
 * User Repository for authentication system
 * Handles all database operations related to users
 */
export declare class UserRepository {
    private userRepository;
    private entityManager;
    constructor(userRepository: Repository<User>, entityManager: EntityManager);
    /**
     * Create a new user
     */
    createUser(data: CreateUserDto): Promise<User>;
    /**
     * Find user by ID
     */
    findById(id: string): Promise<User | null>;
    /**
     * Find user by email
     */
    findByEmail(email: string): Promise<User | null>;
    /**
     * Find user by Cognito subject
     */
    findByCognitoSub(cognitoSub: string): Promise<User | null>;
    /**
     * Update user data
     */
    updateUser(id: string, data: UpdateUserDto): Promise<User>;
    /**
     * Delete user (soft delete by deactivation)
     */
    deleteUser(id: string): Promise<void>;
    /**
     * Find user by email with active sessions
     */
    findByEmailWithSessions(email: string): Promise<User | null>;
    /**
     * Update last login timestamp
     */
    updateLastLogin(id: string): Promise<void>;
    /**
     * Update user password hash (for local auth)
     */
    updatePassword(id: string, hashedPassword: string): Promise<void>;
    /**
     * Find user by wallet address
     */
    findByWalletAddress(address: string): Promise<User | null>;
    /**
     * Link wallet to user account
     */
    linkWalletToUser(userId: string, walletData: WalletAuthDto): Promise<void>;
    /**
     * Unlink wallet from user
     */
    unlinkWallet(userId: string, address: string): Promise<void>;
    /**
     * Find users with expired sessions
     */
    findUsersWithExpiredSessions(): Promise<User[]>;
    /**
     * Deactivate users inactive for specified days
     */
    deactivateInactiveUsers(days: number): Promise<number>;
    /**
     * Get comprehensive user statistics
     */
    getUserStats(): Promise<UserStats>;
    /**
     * Get active user count since date
     */
    getActiveUserCount(since: Date): Promise<number>;
    /**
     * Calculate average session duration
     */
    private getAverageSessionDuration;
    /**
     * Build query with common filters
     */
    private buildUserQuery;
    /**
     * Find users with complex filtering
     */
    findUsersWithFilters(filters: {
        role?: UserRole;
        plan?: UserPlan;
        isActive?: boolean;
        createdAfter?: Date;
        hasWallet?: boolean;
    }, options?: QueryOptions): Promise<User[]>;
}
//# sourceMappingURL=user.repository.d.ts.map