/*
Request and response types from the API contract. They are generated from
server/openapi.yaml into generated/openapi.ts by `npm run api` (root); never
edit that file. The api files give these types their client names.
*/

import type { components } from './generated/openapi';

/** A shape from the API contract, by its name in the spec (usually the server DTO name). */
export type Schema<Name extends keyof components['schemas']> = components['schemas'][Name];
