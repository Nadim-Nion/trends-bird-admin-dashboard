import { ApiProperty } from '@nestjs/swagger';
// import { UserResponseDto } from './user-response.dto';

export class AuthResponseDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'JWT access token used for authentication',
  })
  accessToken: string;

  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'JWT refresh token used to generate new access tokens',
  })
  refreshToken: string;

  @ApiProperty({
    description: 'Authenticated user information',
  })
  user: any; // Replace 'any' with the actual UserResponseDto type when available
}
