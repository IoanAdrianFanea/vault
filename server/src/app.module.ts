/*
Root Nest module: loads and validates config, sets up scheduling and the
global rate limit, logs every request, and imports every feature module.
*/


import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './config/env.validation';
import { AppThrottlerGuard } from './common/app-throttler.guard';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { RolesGuard } from './auth/guards/roles.guard';
import { ONE_MINUTE_MS, TOO_MANY_ATTEMPTS_MESSAGE } from './common/throttle';
import { RequestLoggerMiddleware } from './common/request-logger.middleware';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { DocumentsModule } from './documents/documents.module';
import { ExportsModule } from './exports/exports.module';
import { ProjectsModule } from './projects/projects.module';
import { EmailModule } from './email/email.module';
import { RecycleBinModule } from './recycle-bin/recycle-bin.module';
import { FiltersModule } from './filters/filters.module';
import { ArchiveModule } from './archive/archive.module';
import { BackupModule } from './backup/backup.module';
import { HealthModule } from './health/health.module';
import path from 'path';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: path.resolve(process.cwd(), '.env'),
      validate: validateEnv,
    }),
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: ONE_MINUTE_MS, limit: 300 }],
      errorMessage: TOO_MANY_ATTEMPTS_MESSAGE,
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule,
    UsersModule,
    DocumentsModule,
    ExportsModule,
    ProjectsModule,
    EmailModule,
    RecycleBinModule,
    FiltersModule,
    ArchiveModule,
    BackupModule,
    HealthModule,
  ],
  controllers: [],
  providers: [
    {
      provide: APP_GUARD,
      useClass: AppThrottlerGuard,
    },
    // Runs after the rate limit: every route needs sign-in unless @Public().
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    // Runs after sign-in, so it can read the user's role: checks @Roles(...).
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLoggerMiddleware).forRoutes('{*path}');
  }
}
