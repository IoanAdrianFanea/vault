import { Logger } from '@nestjs/common';
import { EventEmitter } from 'events';
import type { Request, Response } from 'express';
import { RequestLoggerMiddleware } from './request-logger.middleware';

describe('RequestLoggerMiddleware', () => {
  it('logs method, path, status and duration, without the query string', () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    const req = {
      method: 'GET',
      originalUrl: '/users/search?q=jane@example.com',
      headers: { authorization: 'Bearer secret-token' },
    } as unknown as Request;
    const res = Object.assign(new EventEmitter(), { statusCode: 200 });
    const next = vi.fn();

    new RequestLoggerMiddleware().use(req, res as unknown as Response, next);
    res.emit('finish');

    expect(next).toHaveBeenCalled();
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0]).toMatch(/^GET \/users\/search 200 \d+ms$/);
  });
});
