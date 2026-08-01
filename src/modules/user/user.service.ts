// src/user/user.service.ts
import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { UpdateUserDto } from './dto/update-user.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { AssignRoleDto } from './dto/assign-role.dto';
import { ChangeStatusDto } from './dto/change-status.dto';
import { QueryUserDto } from './dto/query-user.dto';
import { UserResponseDto } from './dto/user-response.dto';

@Injectable()
export class UserService {
  constructor(private prisma: PrismaService) {}

  /**
   * Format user for response (exclude sensitive fields)
   */
  private formatUserResponse(user: any): UserResponseDto {
    const { password, loginAttempts, lastPasswordChangeAt, ...safeUser } = user;
    return {
      ...safeUser,
      role: user.role ? { id: user.role.id, name: user.role.name } : null,
    };
  }

  /**
   * Get all users (paginated, filtered, sorted)
   */
  async listUsers(query: QueryUserDto): Promise<{
    data: UserResponseDto[];
    pagination: {
      total: number;
      page: number;
      limit: number;
      pages: number;
    };
  }> {
    const skip = (query.page - 1) * query.limit;

    // Build where clause
    const where: any = {};

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    if (query.roleId) {
      where.roleId = query.roleId;
    }

    if (query.status) {
      where.status = query.status;
    }

    // Exclude soft-deleted users by default
    if (!query.status || query.status !== 'DELETED') {
      where.status = { not: 'DELETED' };
    }

    // Get total count
    const total = await this.prisma.user.count({ where });

    // Get paginated results
    const users = await this.prisma.user.findMany({
      where,
      include: { role: { select: { id: true, name: true } } },
      skip,
      take: query.limit,
      orderBy: { [query.sortBy]: query.sortOrder },
    });

    return {
      data: users.map(u => this.formatUserResponse(u)),
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        pages: Math.ceil(total / query.limit),
      },
    };
  }

  /**
   * Get user by ID
   */
  async getUserById(userId: string): Promise<UserResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        role: {
          include: { permissions: { select: { key: true, name: true } } },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.formatUserResponse(user);
  }

  /**
   * Get user by email
   */
  async getUserByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: { role: true },
    });
  }

  /**
   * Update user profile (name, phone, avatar only)
   */
  async updateProfile(userId: string, data: UpdateUserDto): Promise<UserResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        name: data.name ?? user.name,
        phone: data.phone ?? user.phone,
        avatar: data.avatar ?? user.avatar,
      },
      include: { role: true },
    });

    // Log audit
    await this.logAudit({
      action: 'user_updated',
      entityType: 'User',
      entityId: userId,
      changedBy: userId,
      changes: JSON.stringify({ name: data.name, phone: data.phone }),
    });

    return this.formatUserResponse(updated);
  }

  /**
   * Change password (requires old password verification)
   */
  async changePassword(userId: string, data: ChangePasswordDto) {
    // Validate passwords match
    if (data.newPassword !== data.confirmPassword) {
      throw new BadRequestException('New passwords do not match');
    }

    // Validate not same as old
    if (data.oldPassword === data.newPassword) {
      throw new BadRequestException('New password must be different from old password');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Verify old password
    const passwordValid = await bcrypt.compare(data.oldPassword, user.password);
    if (!passwordValid) {
      throw new ForbiddenException('Current password is incorrect');
    }

    // Hash and update
    const hashedPassword = await bcrypt.hash(data.newPassword, 12);

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        password: hashedPassword,
        lastPasswordChangeAt: new Date(),
      },
    });

    // Log audit (don't log the actual password!)
    await this.logAudit({
      action: 'password_changed',
      entityType: 'User',
      entityId: userId,
      changedBy: userId,
    });

    return { message: 'Password changed successfully' };
  }

  /**
   * Admin: Assign role to user
   */
  async assignRole(userId: string, data: AssignRoleDto, adminId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const role = await this.prisma.role.findUnique({
      where: { id: data.roleId },
    });

    if (!role || role.status !== 'ACTIVE') {
      throw new BadRequestException('Role not found or inactive');
    }

    const oldRole = user.roleId;

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { roleId: data.roleId },
      include: { role: true },
    });

    // Log audit
    await this.logAudit({
      action: 'role_assigned',
      entityType: 'User',
      entityId: userId,
      changedBy: adminId,
      changes: JSON.stringify({ oldRoleId: oldRole, newRoleId: data.roleId }),
    });

    return this.formatUserResponse(updated);
  }

  /**
   * Admin: Change user status (ACTIVE, SUSPENDED, DELETED)
   */
  async changeStatus(userId: string, data: ChangeStatusDto, adminId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const oldStatus = user.status;

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { status: data.status },
      include: { role: true },
    });

    // Log audit
    await this.logAudit({
      action: 'status_changed',
      entityType: 'User',
      entityId: userId,
      changedBy: adminId,
      changes: JSON.stringify({ oldStatus, newStatus: data.status }),
    });

    // If deleting, revoke all refresh tokens
    if (data.status === 'DELETED') {
      await this.prisma.refreshToken.updateMany({
        where: { userId },
        data: { revokedAt: new Date() },
      });
    }

    return this.formatUserResponse(updated);
  }

  /**
   * Get user with all permissions
   */
  async getUserWithPermissions(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        role: {
          include: {
            permissions: {
              select: { key: true, name: true, group: { select: { name: true } } },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role.name,
      permissions: user.role.permissions.map(p => p.key),
    };
  }

  /**
   * Delete user (soft delete by changing status)
   */
  async deleteUser(userId: string, adminId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Soft delete
    await this.prisma.user.update({
      where: { id: userId },
      data: { status: 'DELETED' },
    });

    // Revoke all tokens
    await this.prisma.refreshToken.updateMany({
      where: { userId },
      data: { revokedAt: new Date() },
    });

    // Log audit
    await this.logAudit({
      action: 'user_deleted',
      entityType: 'User',
      entityId: userId,
      changedBy: adminId,
    });

    return { message: 'User deleted successfully' };
  }

  /**
   * Bulk suspend users (admin only)
   */
  async bulkSuspendUsers(userIds: string[], adminId: string) {
    const result = await this.prisma.user.updateMany({
      where: { id: { in: userIds } },
      data: { status: 'SUSPENDED' },
    });

    // Log audit
    for (const userId of userIds) {
      await this.logAudit({
        action: 'status_changed',
        entityType: 'User',
        entityId: userId,
        changedBy: adminId,
        changes: JSON.stringify({ newStatus: 'SUSPENDED' }),
      });
    }

    return { message: `${result.count} users suspended` };
  }

  /**
   * Audit logging helper
   */
  private async logAudit(data: {
    action: string;
    entityType: string;
    entityId: string;
    changedBy: string;
    changes?: string;
  }) {
    try {
      await this.prisma.auditLog.create({
        data: {
          action: data.action,
          entityType: data.entityType,
          entityId: data.entityId,
          changedBy: data.changedBy,
          changes: data.changes,
        },
      });
    } catch (error) {
      // Don't fail operation if audit fails, but log it
      console.error('Audit log failed:', error);
    }
  }
}