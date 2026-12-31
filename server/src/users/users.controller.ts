/*
HTTP endpoints for user management: admins list, search, create, edit,
approve or reject, re-role and delete users. Non-admins can only fetch their
own profile.
*/


import { CreateUserDto } from './dto/CreateUser.dto';
import { SetUserDto } from './dto/SetUser.dto';
import { UpdateAccountStatusDto } from './dto/UpdateAccountStatus.dto';
import { AdminEditUserDto } from './dto/AdminEditUser.dto';
import {
  Controller,
  Get,
  Post,
  Delete,
  Patch,
  Param,
  Body,
  Query,
  ForbiddenException,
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

  // retrieve all users - ADMIN ONLY
  @Get()
  @Roles('ADMIN')
  async getUsers() {
    return this.usersService.findAll();
  }

  // update user role - ADMIN ONLY
  @Post(':id/role')
  @Roles('ADMIN')
  async setUserRole(
    @Param('id') id: string,
    @Body() setUserDto: SetUserDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.usersService.setUserRole(actorId, id, setUserDto);
  }

  // edit user profile (name, email, password) - ADMIN ONLY
  @Patch(':id')
  @Roles('ADMIN')
  async adminEditUser(@Param('id') id: string, @Body() dto: AdminEditUserDto) {
    return this.usersService.adminEditUser(id, dto);
  }

  // create new user - ADMIN ONLY
  @Post()
  @Roles('ADMIN')
  async createUser(@Body() createUserDto: CreateUserDto) {
    return this.usersService.createUser(createUserDto);
  }

  // search users by name or email - ADMIN ONLY
  @Get('search')
  @Roles('ADMIN')
  async searchUsers(@Query('q') q: string) {
    return this.usersService.searchUsers(q ?? '');
  }

  // retrieve all pending users - ADMIN ONLY
  @Get('pending')
  @Roles('ADMIN')
  async getPendingUsers() {
    return this.usersService.findByAccountStatus('PENDING');
  }

  // retrieve all rejected users - ADMIN ONLY
  @Get('rejected')
  @Roles('ADMIN')
  async getRejectedUsers() {
    return this.usersService.findByAccountStatus('REJECTED');
  }

  // update account status (approve/reject) - ADMIN ONLY
  @Patch(':id/status')
  @Roles('ADMIN')
  async updateAccountStatus(
    @Param('id') id: string,
    @Body() dto: UpdateAccountStatusDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.usersService.updateAccountStatus(actorId, id, dto.status);
  }

  // delete user by ID - ADMIN ONLY
  @Delete(':id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteUser(
    @Param('id') id: string,
    @CurrentUser('id') actorId: string,
  ) {
    await this.usersService.deleteUser(actorId, id);
  }

  // retrieve user by ID - ALL
  @Get(':id')
  async getUserById(@Param('id') id: string, @CurrentUser() user: User) {
    if (user.role !== 'ADMIN' && user.id !== id) {
      throw new ForbiddenException('You can only access your own profile');
    }

    return this.usersService.findByIdSafe(id);
  }
}
