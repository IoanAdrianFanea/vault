/*
HTTP endpoints for user management: admins list, search, create, edit,
approve or reject, re-role and delete users. Non-admins can only fetch their
own profile.
*/

import { CreateUserDto } from './dto/create-user.dto';
import { SetUserDto } from './dto/set-user.dto';
import { UpdateAccountStatusDto } from './dto/update-account-status.dto';
import { AdminEditUserDto } from './dto/admin-edit-user.dto';
import { UserDto } from './dto/user-response.dto';
import {
  Controller,
  Get,
  Post,
  Delete,
  Patch,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import type { User } from '@prisma/client';
import { CurrentUser } from '../auth/current-user';
import { Roles } from '../auth/roles';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /** List all users. */
  @Get()
  @Roles('ADMIN')
  async getUsers(): Promise<UserDto[]> {
    return this.usersService.findAll();
  }

  /** Change a user's role. */
  @Post(':id/role')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  async setUserRole(
    @Param('id') id: string,
    @Body() setUserDto: SetUserDto,
    @CurrentUser('id') actorId: string,
  ): Promise<UserDto> {
    return this.usersService.setUserRole(actorId, id, setUserDto);
  }

  /** Edit a user's name, email or password. A new password is temporary: the user must change it at next sign-in. */
  @Patch(':id')
  @Roles('ADMIN')
  async adminEditUser(
    @Param('id') id: string,
    @Body() dto: AdminEditUserDto,
  ): Promise<UserDto> {
    return this.usersService.adminEditUser(id, dto);
  }

  /** Create an active user with a temporary password. */
  @Post()
  @Roles('ADMIN')
  async createUser(@Body() createUserDto: CreateUserDto): Promise<UserDto> {
    return this.usersService.createUser(createUserDto);
  }

  /** Search users by name or email. */
  @Get('search')
  @Roles('ADMIN')
  async searchUsers(@Query('q') q: string): Promise<UserDto[]> {
    return this.usersService.searchUsers(q ?? '');
  }

  /** List users waiting for approval. */
  @Get('pending')
  @Roles('ADMIN')
  async getPendingUsers(): Promise<UserDto[]> {
    return this.usersService.findByAccountStatus('PENDING');
  }

  /** List rejected users. */
  @Get('rejected')
  @Roles('ADMIN')
  async getRejectedUsers(): Promise<UserDto[]> {
    return this.usersService.findByAccountStatus('REJECTED');
  }

  /** Approve or reject a user. */
  @Patch(':id/status')
  @Roles('ADMIN')
  async updateAccountStatus(
    @Param('id') id: string,
    @Body() dto: UpdateAccountStatusDto,
    @CurrentUser('id') actorId: string,
  ): Promise<UserDto> {
    return this.usersService.updateAccountStatus(actorId, id, dto.status);
  }

  /** Delete a user. */
  @Delete(':id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteUser(
    @Param('id') id: string,
    @CurrentUser('id') actorId: string,
  ): Promise<void> {
    await this.usersService.deleteUser(actorId, id);
  }

  /** Get a user. Non-admins can only get themselves. */
  @Get(':id')
  async getUserById(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<UserDto> {
    return this.usersService.findByIdSafe(user, id);
  }
}
