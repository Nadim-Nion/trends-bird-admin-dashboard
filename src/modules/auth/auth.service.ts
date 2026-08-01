/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Register a new user
   */
  async register(data: RegisterDto) {
    // Check if user already exists
    const existingUser = await this.prisma.user.findUnique({
      where: { email: data.email.toLowerCase() },
    });

    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(data.password, 12);

    // Get default USER role
    const userRole = await this.prisma.role.findUnique({
      where: { name: 'USER' },
    });

    if (!userRole) {
      throw new BadRequestException('Default USER role not found. Run seeds.');
    }

    // Create user
    const user = await this.prisma.user.create({
      data: {
        name: data.name,
        email: data.email.toLowerCase(),
        password: hashedPassword,
        phone: data.phone,
        roleId: userRole.id,
      },
      include: { role: true },
    });

    // Issue tokens
    const { accessToken, refreshToken } = await this.issueTokens(user.id);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role.name,
      },
    };
  }

  /**
   * Login: validate credentials and issue tokens
   */
  async login(credentials: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: credentials.email.toLowerCase() },
      include: { role: true },
    });

    // User doesn't exist or account inactive
    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Check brute force
    const maxAttempts = this.configService.get<number>(
      'auth.security.maxLoginAttempts',
    );
    if (user.loginAttempts >= maxAttempts) {
      throw new UnauthorizedException(
        'Too many login attempts. Account temporarily locked.',
      );
    }

    // Validate password
    const passwordValid = await bcrypt.compare(
      credentials.password,
      user.password,
    );
    if (!passwordValid) {
      // Increment login attempts
      await this.prisma.user.update({
        where: { id: user.id },
        data: { loginAttempts: { increment: 1 } },
      });

      throw new UnauthorizedException('Invalid credentials');
    }

    // Check email verification (optional: remove if not required)
    // if (!user.isEmailVerified) {
    //   throw new UnauthorizedException('Please verify your email');
    // }

    // Successful login: reset attempts, update lastLoginAt
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        loginAttempts: 0,
        lastLoginAt: new Date(),
      },
    });

    // Issue tokens
    const { accessToken, refreshToken } = await this.issueTokens(user.id);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role.name,
      },
    };
  }

  /**
   * Issue access and refresh tokens
   */
  private async issueTokens(userId: string) {
    const accessTokenSecret = this.configService.get<string>('auth.jwt.secret');
    const accessTokenExpiry =
      this.configService.get<string>('auth.jwt.expiresIn');
    const refreshTokenSecret = this.configService.get<string>(
      'auth.refresh.secret',
    );
    const refreshTokenExpiry = this.configService.get<string>(
      'auth.refresh.expiresIn',
    );

    // Generate tokens
    const accessToken = this.jwtService.sign(
      { sub: userId },
      {
        secret: accessTokenSecret,
        expiresIn: accessTokenExpiry,
      },
    );

    const refreshToken = this.jwtService.sign(
      { sub: userId },
      {
        secret: refreshTokenSecret,
        expiresIn: refreshTokenExpiry,
      },
    );

    // Hash and store refresh token (for revocation)
    const hashedToken = await bcrypt.hash(refreshToken, 10);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await this.prisma.refreshToken.create({
      data: {
        token: hashedToken,
        userId,
        expiresAt,
      },
    });

    return { accessToken, refreshToken };
  }

  /**
   * Refresh: validate refresh token and issue new access token
   */
  async refreshAccessToken(refreshToken: string) {
    let decoded;
    const refreshTokenSecret = this.configService.get<string>(
      'auth.refresh.secret',
    );

    // Verify refresh token signature
    try {
      decoded = this.jwtService.verify(refreshToken, {
        secret: refreshTokenSecret,
      });
    } catch (error) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const userId = decoded.sub;

    // Check if token exists in database and not revoked
    const storedToken = await this.prisma.refreshToken.findFirst({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    if (!storedToken) {
      throw new UnauthorizedException('Refresh token revoked or expired');
    }

    // Verify token hash matches
    const tokenValid = await bcrypt.compare(refreshToken, storedToken.token);
    if (!tokenValid) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Get updated user data
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { role: true },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('User account inactive');
    }

    // Issue new tokens
    const { accessToken, refreshToken: newRefreshToken } =
      await this.issueTokens(userId);

    // Revoke old refresh token
    await this.prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { revokedAt: new Date() },
    });

    return {
      accessToken,
      refreshToken: newRefreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role.name,
      },
    };
  }

  /**
   * Logout: revoke all refresh tokens for user
   */
  async logout(userId: string) {
    await this.prisma.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });

    return { message: 'Logged out successfully' };
  }

  /**
   * Get current session (used by GET /session)
   */
  async getSession(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { role: { include: { permissions: true } } },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('User session invalid');
    }

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        role: {
          name: user.role.name,
          permissions: user.role.permissions.map((p) => p.key),
        },
      },
    };
  }

  /**
   * Cleanup: remove expired refresh tokens (run periodically)
   */
  async cleanupExpiredTokens() {
    const result = await this.prisma.refreshToken.deleteMany({
      where: {
        expiresAt: { lt: new Date() },
      },
    });
    return { deletedCount: result.count };
  }
}
