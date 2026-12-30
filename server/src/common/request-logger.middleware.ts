/*
Logs one line per request once its response is sent: method, path, status and
duration. The query string is dropped and nothing else is read from the
request (no headers, cookies or body), so emails, passwords and tokens never
reach the log.
*/

import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction) {
    const start = Date.now();
    res.on('finish', () => {
      const path = req.originalUrl.split('?')[0];
      this.logger.log(
        `${req.method} ${path} ${res.statusCode} ${Date.now() - start}ms`,
      );
    });
    next();
  }
}
