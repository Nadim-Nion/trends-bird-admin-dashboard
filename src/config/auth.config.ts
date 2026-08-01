// src/config/auth.config.ts
import { registerAs } from '@nestjs/config';

// eslint-disable-next-line @typescript-eslint/no-unsafe-call
export default registerAs('auth', () => ({
  jwt: {
    secret: process.env.JWT_SECRET as string,
    expiresIn: process.env.JWT_EXPIRY || '15m',
  },
  refresh: {
    secret: process.env.JWT_REFRESH_SECRET as string,
    expiresIn: process.env.JWT_REFRESH_EXPIRY || '7d',
  },
  security: {
    maxLoginAttempts: parseInt(process.env.MAX_LOGIN_ATTEMPTS as string) || 5,
    loginAttemptResetMinutes:
      parseInt(process.env.LOGIN_ATTEMPT_RESET_MINUTES as string) || 15,
  },
}));
