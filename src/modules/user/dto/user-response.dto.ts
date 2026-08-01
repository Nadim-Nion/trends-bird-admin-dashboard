// src/user/dto/user-response.dto.ts

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RoleResponseDto } from './role-response.dto';

export class UserResponseDto {
  @ApiProperty({
    example: 'clx8k2m9v0000abcd1234',
    description: 'Unique identifier of the user',
  })
  id: string;

  @ApiProperty({
    example: 'John Doe',
    description: 'User full name',
  })
  name: string;

  @ApiProperty({
    example: 'john@example.com',
    description: 'User email address',
  })
  email: string;

  @ApiPropertyOptional({
    example: '+8801712345678',
    description: 'User phone number',
  })
  phone?: string;

  @ApiPropertyOptional({
    example: 'https://example.com/avatar.jpg',
    description: 'User avatar URL',
  })
  avatar?: string;

  @ApiPropertyOptional({
    example: 'MALE',
    description: 'User gender',
  })
  gender?: string;

  @ApiProperty({
    type: () => RoleResponseDto,
    description: 'User assigned role',
  })
  role: RoleResponseDto;

  @ApiProperty({
    example: 'ACTIVE',
    description: 'Current user account status',
  })
  status: string;

  @ApiProperty({
    example: true,
    description: 'Whether the user email is verified',
  })
  isEmailVerified: boolean;

  @ApiProperty({
    example: false,
    description: 'Whether the user phone number is verified',
  })
  isPhoneVerified: boolean;

  @ApiPropertyOptional({
    example: '2026-08-01T12:30:00.000Z',
    description: 'Last login timestamp',
  })
  lastLoginAt?: Date;

  @ApiProperty({
    example: '2026-01-01T10:00:00.000Z',
    description: 'User creation timestamp',
  })
  createdAt: Date;

  @ApiProperty({
    example: '2026-08-01T12:30:00.000Z',
    description: 'User last update timestamp',
  })
  updatedAt: Date;
}
