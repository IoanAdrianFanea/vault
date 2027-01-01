/*
HTTP endpoints for registration, email verification, login, token refresh,
logout and the signed-in user's own profile and password. The refresh token
travels only in an HttpOnly cookie; the access token is returned in the body.
*/

import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Query,
  Res,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import type { Response, Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { ApiCookieAuth } from '@nestjs/swagger';
import { AuthService, toProfile } from './auth.service';
import { parseDurationMs } from './duration.util';
import { FIFTEEN_MINUTES_MS } from '../common/throttle';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ProfileDto } from './dto/profile.dto';
import {
  AccessTokenDto,
  LoginResponseDto,
  UserProfileDto,
} from './dto/auth-response.dto';
import { MessageDto } from '../common/dto/message.dto';
import { CurrentUser } from './current-user';
import { Public } from './public';
import { AllowWithTemporaryPassword } from './temporary-password';
import { REFRESH_TOKEN_COOKIE } from '../openapi';
import type { User } from '@prisma/client';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  /** Create an account. It waits for email verification and admin approval, so no tokens are returned. */
  @Public()
  @Throttle({ default: { limit: 10, ttl: FIFTEEN_MINUTES_MS } })
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() dto: RegisterDto): Promise<MessageDto> {
    return this.authService.register(dto);
  }

  /** Verify an email address with the token from the verification email. */
  @Public()
  @Throttle({ default: { limit: 10, ttl: FIFTEEN_MINUTES_MS } })
  @Get('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Query('token') token: string): Promise<MessageDto> {
    return this.authService.verifyEmail(token);
  }

  /** Sign in. Returns the access token and sets the refresh token cookie. */
  @Public()
  @Throttle({ default: { limit: 10, ttl: FIFTEEN_MINUTES_MS } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResponseDto> {
    const { accessToken, refreshToken, mustChangePassword } =
      await this.authService.login(dto);

    // Set refresh token in HttpOnly cookie
    this.setRefreshTokenCookie(res, refreshToken);

    // Return access token in response body (+ flag for forced password change)
    return { accessToken, mustChangePassword };
  }

  /** Exchange the refresh token cookie for a new access token, and replace the cookie. */
  @Public()
  @ApiCookieAuth(REFRESH_TOKEN_COOKIE)
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AccessTokenDto> {
    const refreshToken = req.cookies['refreshToken'] as string | undefined;

    const { accessToken, refreshToken: newRefreshToken } =
      await this.authService.refresh(refreshToken);

    // Set new refresh token in HttpOnly cookie (token rotation)
    this.setRefreshTokenCookie(res, newRefreshToken);

    // Return new access token in response body
    return { accessToken };
  }

  /** Sign out: revoke the user's refresh tokens and clear the cookie. */
  @Post('logout')
  @AllowWithTemporaryPassword()
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @CurrentUser('id') userId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.authService.logout(userId);

    // Clear refresh token cookie
    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
    });

    return;
  }

  /** Get the signed-in user's profile. */
  @Get('me')
  @AllowWithTemporaryPassword()
  getMe(@CurrentUser() user: User): UserProfileDto {
    return toProfile(user);
  }

  /** Update the signed-in user's profile. */
  @Patch('me')
  async updateMe(
    @CurrentUser('id') userId: string,
    @Body() dto: ProfileDto,
  ): Promise<UserProfileDto> {
    return this.authService.updateMe(userId, dto);
  }

  /** Change the signed-in user's password. Needs the current password and sets a new refresh token cookie. */
  @Patch('me/password')
  @AllowWithTemporaryPassword()
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(
    @CurrentUser('id') userId: string,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const { refreshToken } = await this.authService.changePassword(userId, dto);
    this.setRefreshTokenCookie(res, refreshToken);
  }

  // Set refresh token in HttpOnly cookie (secure, not accessible via JavaScript)
  private setRefreshTokenCookie(res: Response, refreshToken: string): void {
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: parseDurationMs(
        this.config.get<string>('JWT_REFRESH_TOKEN_EXPIRATION') ?? '7d',
      ),
      path: '/',
    });
  }
}
