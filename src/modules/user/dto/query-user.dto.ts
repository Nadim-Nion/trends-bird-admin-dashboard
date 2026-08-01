import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class QueryUserDto {
  @IsOptional()
  @IsString()
  search?: string; // Search by name or email

  @IsOptional()
  @IsString()
  roleId?: string; // Filter by role

  @IsOptional()
  @IsString()
  status?: string; // Filter by status

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  limit: number = 20;

  @IsOptional()
  @IsString()
  sortBy: string = 'createdAt'; // Field to sort by

  @IsOptional()
  @IsString()
  sortOrder: 'asc' | 'desc' = 'desc';
}
