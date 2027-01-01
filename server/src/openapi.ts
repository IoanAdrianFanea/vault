/*
Builds the OpenAPI description of the API from the controllers and DTOs. The
Swagger CLI plugin (nest-cli.json) reads the DTO classes and controller return
types at build time. main.ts serves it outside production, and
scripts/generate-openapi.ts writes it to openapi.yaml.
*/

import { STATUS_CODES } from 'http';
import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

/** Name of the cookie that carries the refresh token (see AuthController). */
export const REFRESH_TOKEN_COOKIE = 'refreshToken';

export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Vault API')
    .setDescription(
      'In production every path is served under /api. Routes need a JWT access token unless marked otherwise. ' +
        'POST /auth/login returns the access token and sets the refresh token in an HttpOnly cookie, ' +
        'which POST /auth/refresh exchanges for a new access token.',
    )
    .setVersion('1.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
    .addCookieAuth(REFRESH_TOKEN_COOKIE, undefined, REFRESH_TOKEN_COOKIE)
    .addSecurityRequirements('bearer')
    .build();
  const document = SwaggerModule.createDocument(app, config);

  for (const path of Object.values(document.paths)) {
    for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
      const operation = path[method];
      if (!operation) continue;

      // @Public() adds an empty requirement, which marks a route as open. A public
      // route that also names a scheme (the refresh cookie) needs only that scheme.
      if (operation.security && operation.security.length > 1) {
        operation.security = operation.security.filter(
          (requirement) => Object.keys(requirement).length > 0,
        );
      }

      // Nest leaves the description of inferred responses empty. Use the
      // status text (OK, Created, No Content): the schema says what comes back.
      for (const [status, response] of Object.entries(operation.responses)) {
        if (response && 'description' in response && !response.description) {
          response.description = STATUS_CODES[status] ?? '';
        }
      }
    }
  }
  return document;
}
