import { ServiceUnavailableException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('returns 503 when the database does not answer', async () => {
    const prisma = {
      $queryRaw: () =>
        Promise.reject(new Error('unable to open database file')),
    } as unknown as PrismaService;

    await expect(new HealthController(prisma).check()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
