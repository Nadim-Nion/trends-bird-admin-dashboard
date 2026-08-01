export class UserResponseDto {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  gender?: string;
  role: {
    id: string;
    name: string;
  };
  status: string;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
