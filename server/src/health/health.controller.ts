/*
Health check for the hosting platform. It needs no sign-in, returns 200 when
the database answers and 503 when it doesn't, and gives no other details.
*/

import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { Public } from '../auth/public';
import { PrismaService } from '../prisma/prisma.service';
import { HealthDto } from './dto/health-response.dto';

@Public()
@Controller('health')
export class HealthController {
  constructor(private prisma: PrismaService) {}

  /** Check that the server and its database answer. */
  @Get()
  async check(): Promise<HealthDto> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException();
    }
    return { status: 'ok' };
  }
}
