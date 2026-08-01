// src/auth/dto/assign-role.dto.ts

import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class AssignRoleDto {
  @ApiProperty({
    example: 'clx8k2m9v0001abcd5678',
    description: 'Unique identifier of the role to assign to the user',
  })
  @IsString()
  roleId: string;
}