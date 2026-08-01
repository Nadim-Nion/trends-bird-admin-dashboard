import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  HttpCode,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  /**
   * POST /auth/register
   * Register a new user
   */
  @Post('register')
  async register(@Body() data: RegisterDto) {
    return this.authService.register(data);
  }

  /**
   * POST /auth/login
   * Login with email and password
   */
  @Post('login')
  @HttpCode(200) // Return 200 instead of 201 for consistency
  async login(@Body() credentials: LoginDto) {
    return this.authService.login(credentials);
  }

  /**
   * POST /auth/refresh
   * Refresh access token using refresh token
   */
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Body('refreshToken') refreshToken: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token required');
    }
    return this.authService.refreshAccessToken(refreshToken);
  }

  /**
   * POST /auth/logout
   * Logout: revoke all refresh tokens
   */
  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  async logout(@CurrentUser() user: { userId: string }) {
    return this.authService.logout(user.userId);
  }

  /**
   * GET /auth/session
   * Get current session data
   */
  @Get('session')
  @UseGuards(JwtAuthGuard)
  async getSession(@CurrentUser() user: { userId: string }) {
    return this.authService.getSession(user.userId);
  }
}