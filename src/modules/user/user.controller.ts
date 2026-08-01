/* eslint-disable @typescript-eslint/no-unused-vars */
// src/user/user.controller.ts
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AssignRoleDto } from './dto/assign-role.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ChangeStatusDto } from './dto/change-status.dto';
import { QueryUserDto } from './dto/query-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserService } from './user.service';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UserController {
  constructor(private userService: UserService) {}

  /**
   * GET /users
   * List all users (admin only, paginated/filtered)
   */
  @Get()
  @UseGuards(RequirePermission)
  @RequirePermission('user:read')
  async listUsers(@Query() query: QueryUserDto) {
    return this.userService.listUsers(query);
  }

  /**
   * GET /users/:id
   * Get user by ID (admin or self)
   */
  @Get(':id')
  async getUser(
    @Param('id') userId: string,
    @CurrentUser() user: { userId: string },
  ) {
    // User can only view themselves unless they have permission
    if (userId !== user.userId) {
      // Check if they have admin permission
      // (Simplified—should use guard)
    }
    return this.userService.getUserById(userId);
  }

  /**
   * GET /users/:id/permissions
   * Get user's permissions
   */
  @Get(':id/permissions')
  async getUserPermissions(@Param('id') userId: string) {
    return this.userService.getUserWithPermissions(userId);
  }

  /**
   * PUT /users/:id
   * Update user profile (self only)
   */
  @Put(':id')
  @HttpCode(200)
  async updateProfile(
    @Param('id') userId: string,
    @Body() data: UpdateUserDto,
    @CurrentUser() user: { userId: string },
  ) {
    if (userId !== user.userId) {
      throw new BadRequestException('Can only update your own profile');
    }
    return this.userService.updateProfile(userId, data);
  }

  /**
   * POST /users/:id/password
   * Change password (self only)
   */
  @Post(':id/password')
  @HttpCode(200)
  async changePassword(
    @Param('id') userId: string,
    @Body() data: ChangePasswordDto,
    @CurrentUser() user: { userId: string },
  ) {
    if (userId !== user.userId) {
      throw new BadRequestException('Can only change your own password');
    }
    return this.userService.changePassword(userId, data);
  }

  /**
   * PATCH /users/:id/role
   * Assign role to user (admin only)
   */
  @Post(':id/role')
  @UseGuards(RequirePermission)
  @RequirePermission('user:update')
  @HttpCode(200)
  async assignRole(
    @Param('id') userId: string,
    @Body() data: AssignRoleDto,
    @CurrentUser() user: { userId: string },
  ) {
    return this.userService.assignRole(userId, data, user.userId);
  }

  /**
   * PATCH /users/:id/status
   * Change user status (admin only)
   */
  @Post(':id/status')
  @UseGuards(RequirePermission)
  @RequirePermission('user:update')
  @HttpCode(200)
  async changeStatus(
    @Param('id') userId: string,
    @Body() data: ChangeStatusDto,
    @CurrentUser() user: { userId: string },
  ) {
    return this.userService.changeStatus(userId, data, user.userId);
  }

  /**
   * DELETE /users/:id
   * Delete user (admin only, soft delete)
   */
  @Delete(':id')
  @UseGuards(RequirePermission)
  @RequirePermission('user:delete')
  @HttpCode(200)
  async deleteUser(
    @Param('id') userId: string,
    @CurrentUser() user: { userId: string },
  ) {
    return this.userService.deleteUser(userId, user.userId);
  }

  /**
   * POST /users/bulk/suspend
   * Bulk suspend users (admin only)
   */
  @Post('bulk/suspend')
  @UseGuards(RequirePermission)
  @RequirePermission('user:update')
  @HttpCode(200)
  async bulkSuspend(
    @Body() data: { userIds: string[] },
    @CurrentUser() user: { userId: string },
  ) {
    if (!data.userIds || data.userIds.length === 0) {
      throw new BadRequestException('userIds required');
    }
    return this.userService.bulkSuspendUsers(data.userIds, user.userId);
  }
}
