/*
Server entry point: creates the Nest app and applies security headers, CORS,
cookie parsing and global DTO validation, and closes cleanly when the host
stops it. In production it also adds the /api prefix and serves the built
React client; outside production it serves the API docs at /docs.
*/

import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { join } from 'path';
import { AppModule } from './app.module';
import { buildHelmetOptions } from './common/security-headers';
import { buildOpenApiDocument } from './openapi';

const DEV_ORIGIN_PATTERNS = [
  /^http:\/\/localhost:\d+$/,
  /^http:\/\/127\.0\.0\.1:\d+$/,
  /^http:\/\/.+\.local:\d+$/,
];

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // On SIGTERM (Render restarting or redeploying) close the app before exiting:
  // stop taking requests, stop scheduled jobs and disconnect the database.
  app.enableShutdownHooks();

  const config = app.get(ConfigService);
  const isProduction = config.get('NODE_ENV') === 'production';
  const frontendUrl = config.get<string>('FRONTEND_URL');

  // In production, trust the reverse proxy (Render) and prefix API routes
  if (isProduction) {
    app.set('trust proxy', 1);
    app.setGlobalPrefix('api');
  }

  app.use(helmet(buildHelmetOptions(frontendUrl)));

  // Enable CORS for frontend (allows cookies to be sent)
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (frontendUrl && origin === frontendUrl) return callback(null, true);
      if (!isProduction && DEV_ORIGIN_PATTERNS.some((p) => p.test(origin)))
        return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  });

  // Parse cookies from requests (needed for refresh token)
  app.use(cookieParser());

  // Automatically validate all incoming requests using DTOs
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // API docs page at /docs and the raw spec at /docs-yaml and /docs-json, outside production only
  if (!isProduction) {
    SwaggerModule.setup('docs', app, buildOpenApiDocument(app));
  }

  // In production, serve the React build and handle client-side routing
  if (isProduction) {
    const clientDist = join(__dirname, '..', '..', '..', 'client', 'dist');
    app.useStaticAssets(clientDist);

    // Only serve index.html for non-API routes
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api')) {
        return next();
      }
      res.sendFile(join(clientDist, 'index.html'));
    });
  }

  await app.listen(config.get('PORT') ?? 3000);
}
void bootstrap();
