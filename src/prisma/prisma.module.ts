import { Global, Module } from '@nestjs/common';
import { PrismaClientService } from './prisma.client';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [PrismaService, PrismaClientService],
  exports: [PrismaService, PrismaClientService],
})
export class PrismaModule {}
