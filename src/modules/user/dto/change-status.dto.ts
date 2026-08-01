import { IsEnum } from 'class-validator';

export enum UserStatusEnum {
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  DELETED = 'DELETED',
}

export class ChangeStatusDto {
  @IsEnum(UserStatusEnum)
  status: UserStatusEnum;
}
