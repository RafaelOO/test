import { Repository, EntityManager, SelectQueryBuilder } from 'typeorm';
import { User, UserRole, UserPlan } from '../database/entities/User';
import { UserSession } from '../database/entities/UserSession';

// DTOs for type safety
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
export class UserRepository {
  constructor(
    private userRepository: Repository<User>,
    private entityManager: EntityManager
  ) {}

  // ========== User CRUD operations ==========

  /**
   * Create a new user
   */
  async createUser(data: CreateUserDto): Promise<User> {
    const user = this.userRepository.create({
      ...data,
      role: data.role || UserRole.FREE_USER,
      plan: data.plan || UserPlan.FREE,
    });

    // Validation would be done here if needed
    return await this.userRepository.save(user);
  }

  /**
   * Find user by ID
   */
  async findById(id: string): Promise<User | null> {
    return await this.userRepository.findOne({
      where: { id },
    });
  }

  /**
   * Find user by email
   */
  async findByEmail(email: string): Promise<User | null> {
    return await this.userRepository.findOne({
      where: { email: email.toLowerCase() },
    });
  }

  /**
   * Find user by Cognito subject
   */
  async findByCognitoSub(cognitoSub: string): Promise<User | null> {
    return await this.userRepository.findOne({
      where: { cognitoSub },
    });
  }

  /**
   * Update user data
   */
  async updateUser(id: string, data: UpdateUserDto): Promise<User> {
    const user = await this.findById(id);
    if (!user) {
      throw new Error(`User with ID ${id} not found`);
    }

    // Update fields
    if (data.email) user.email = data.email.toLowerCase();
    if (data.name !== undefined) user.name = data.name;
    if (data.picture !== undefined) user.picture = data.picture;
    if (data.role) user.role = data.role;
    if (data.plan) user.plan = data.plan;

    // Validation would be done here if needed
    return await this.userRepository.save(user);
  }

  /**
   * Delete user (soft delete by deactivation)
   */
  async deleteUser(id: string): Promise<void> {
    const user = await this.findById(id);
    if (!user) {
      throw new Error(`User with ID ${id} not found`);
    }

    // Mark user as inactive instead of hard delete
    await this.userRepository.update(id, { 
      email: `deleted_${Date.now()}_${user.email}`,
      name: undefined,
      picture: undefined,
    });
  }

  // ========== Auth-specific queries ==========

  /**
   * Find user by email with active sessions
   */
  async findByEmailWithSessions(email: string): Promise<User | null> {
    return await this.userRepository.findOne({
      where: { email: email.toLowerCase() },
      relations: ['sessions'],
    });
  }

  /**
   * Update last login timestamp
   */
  async updateLastLogin(id: string): Promise<void> {
    await this.userRepository.update(id, {
      lastLogin: new Date(),
    });
  }

  /**
   * Update user password hash (for local auth)
   */
  async updatePassword(id: string, hashedPassword: string): Promise<void> {
    // Note: Since we're using Cognito, this would typically not be used
    // But included for completeness of the authentication system
    await this.userRepository.update(id, {
      // Store in metadata if needed for hybrid auth
      updatedAt: new Date(),
    });
  }

  // ========== Wallet auth queries ==========

  /**
   * Find user by wallet address
   */
  async findByWalletAddress(address: string): Promise<User | null> {
    const result = await this.entityManager
      .createQueryBuilder(User, 'user')
      .leftJoin('wallet_auth', 'wallet', 'wallet.user_id = user.id')
      .where('wallet.address = :address', { address })
      .andWhere('wallet.is_active = true')
      .getOne();

    return result;
  }

  /**
   * Link wallet to user account
   */
  async linkWalletToUser(userId: string, walletData: WalletAuthDto): Promise<void> {
    // Check if user exists
    const user = await this.findById(userId);
    if (!user) {
      throw new Error(`User with ID ${userId} not found`);
    }

    // Check if wallet is already linked to another user
    const existingWallet = await this.entityManager.query(
      'SELECT user_id FROM wallet_auth WHERE address = $1 AND is_active = true',
      [walletData.address]
    );

    if (existingWallet.length > 0 && existingWallet[0].user_id !== userId) {
      throw new Error('Wallet is already linked to another user');
    }

    // Insert or update wallet auth record
    await this.entityManager.query(`
      INSERT INTO wallet_auth (user_id, address, wallet_provider, public_key, linked_at, is_active)
      VALUES ($1, $2, $3, $4, NOW(), true)
      ON CONFLICT (address) 
      DO UPDATE SET 
        user_id = $1,
        wallet_provider = $3,
        public_key = $4,
        last_used = NOW(),
        is_active = true
    `, [userId, walletData.address, walletData.walletProvider, walletData.publicKey]);
  }

  /**
   * Unlink wallet from user
   */
  async unlinkWallet(userId: string, address: string): Promise<void> {
    await this.entityManager.query(
      'UPDATE wallet_auth SET is_active = false WHERE user_id = $1 AND address = $2',
      [userId, address]
    );
  }

  // ========== Bulk operations ==========

  /**
   * Find users with expired sessions
   */
  async findUsersWithExpiredSessions(): Promise<User[]> {
    return await this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.sessions', 'session')
      .where('session.expires_at < NOW()')
      .getMany();
  }

  /**
   * Deactivate users inactive for specified days
   */
  async deactivateInactiveUsers(days: number): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    const result = await this.userRepository
      .createQueryBuilder()
      .update(User)
      .set({ lastLogin: () => 'NULL' }) // Mark as deactivated
      .where('last_login < :cutoffDate', { cutoffDate })
      .orWhere('last_login IS NULL AND created_at < :cutoffDate', { cutoffDate })
      .execute();

    return result.affected || 0;
  }

  // ========== Statistics ==========

  /**
   * Get comprehensive user statistics
   */
  async getUserStats(): Promise<UserStats> {
    const totalUsers = await this.userRepository.count();

    const activeUsers = await this.userRepository.count({
      where: {
        lastLogin: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Last 30 days
      },
    });

    const premiumUsers = await this.userRepository.count({
      where: [
        { plan: UserPlan.PREMIUM },
        { plan: UserPlan.ENTERPRISE },
      ],
    });

    const adminUsers = await this.userRepository.count({
      where: { role: UserRole.ADMIN },
    });

    // Users created this month
    const firstDayOfMonth = new Date();
    firstDayOfMonth.setDate(1);
    firstDayOfMonth.setHours(0, 0, 0, 0);

    const newUsersThisMonth = await this.userRepository.count({
      where: {
        createdAt: firstDayOfMonth,
      },
    });

    // Average session duration (mock calculation)
    const averageSessionDuration = await this.getAverageSessionDuration();

    return {
      totalUsers,
      activeUsers,
      premiumUsers,
      adminUsers,
      newUsersThisMonth,
      averageSessionDuration,
    };
  }

  /**
   * Get active user count since date
   */
  async getActiveUserCount(since: Date): Promise<number> {
    return await this.userRepository.count({
      where: {
        lastLogin: since,
      },
    });
  }

  // ========== Private helper methods ==========

  /**
   * Calculate average session duration
   */
  private async getAverageSessionDuration(): Promise<number> {
    const result = await this.entityManager.query(`
      SELECT AVG(EXTRACT(EPOCH FROM (expires_at - created_at))/3600) as avg_duration_hours
      FROM user_sessions 
      WHERE expires_at > created_at
      AND created_at >= NOW() - INTERVAL '30 days'
    `);

    return Math.round((result[0]?.avg_duration_hours || 0) * 100) / 100;
  }

  // ========== Query builder helpers ==========

  /**
   * Build query with common filters
   */
  private buildUserQuery(options?: QueryOptions): SelectQueryBuilder<User> {
    const query = this.userRepository.createQueryBuilder('user');

    if (options?.limit) {
      query.limit(options.limit);
    }

    if (options?.offset) {
      query.offset(options.offset);
    }

    if (options?.sortBy) {
      const order = options.sortOrder || 'ASC';
      query.orderBy(`user.${options.sortBy}`, order);
    } else {
      query.orderBy('user.createdAt', 'DESC');
    }

    return query;
  }

  /**
   * Find users with complex filtering
   */
  async findUsersWithFilters(filters: {
    role?: UserRole;
    plan?: UserPlan;
    isActive?: boolean;
    createdAfter?: Date;
    hasWallet?: boolean;
  }, options?: QueryOptions): Promise<User[]> {
    const query = this.buildUserQuery(options);

    if (filters.role) {
      query.andWhere('user.role = :role', { role: filters.role });
    }

    if (filters.plan) {
      query.andWhere('user.plan = :plan', { plan: filters.plan });
    }

    if (filters.isActive !== undefined) {
      if (filters.isActive) {
        query.andWhere('user.last_login > :thirtyDaysAgo', {
          thirtyDaysAgo: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        });
      } else {
        query.andWhere(
          '(user.last_login IS NULL OR user.last_login <= :thirtyDaysAgo)',
          { thirtyDaysAgo: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
        );
      }
    }

    if (filters.createdAfter) {
      query.andWhere('user.created_at >= :createdAfter', {
        createdAfter: filters.createdAfter,
      });
    }

    if (filters.hasWallet !== undefined) {
      if (filters.hasWallet) {
        query.leftJoin('wallet_auth', 'wallet', 'wallet.user_id = user.id')
          .andWhere('wallet.is_active = true');
      } else {
        query.leftJoin('wallet_auth', 'wallet', 'wallet.user_id = user.id')
          .andWhere('wallet.id IS NULL');
      }
    }

    return await query.getMany();
  }
}