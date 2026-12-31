# Backend Rules

The repo-wide rules are in `../CLAUDE.md`.

## Structure

- This is NestJS, not Spring. Do NOT create a GlobalExceptionHandler, @RestControllerAdvice, ResponseEntity, ErrorResponse DTO, custom BusinessException hierarchy or Repository layer. Services call `PrismaService` directly.
- Controllers stay thin: one service call each. Setting cookies and streaming files may stay in the controller.
- Every request body has a DTO validated with class-validator. The global `ValidationPipe` uses `whitelist` and `forbidNonWhitelisted`, so every accepted field must be declared on the DTO.
- Throw NestJS built-in exceptions with clear user-facing messages.
- Return users through an explicit field list (`userSelect` in `UsersService`, `toProfile` in `AuthService`), never a whole `User` record: it holds the password hash and the email verification token.

## Access and Status Codes

- Every route needs sign-in: `JwtAuthGuard` runs on all of them as a global guard (`APP_GUARD` in `AppModule`). Mark the few open routes with `@Public()` from `auth/public.ts`. Don't add `@UseGuards(JwtAuthGuard)` to controllers.
- Admin-only endpoints use `@Roles('ADMIN')` from `auth/roles.ts`, on the method or on the whole controller. `RolesGuard` runs after `JwtAuthGuard` and answers other users with 403. Don't check `req.user.role` in controllers.
- Controllers get the signed-in user with `@CurrentUser()` (the whole `User`) or `@CurrentUser('id')` (one field) from `auth/current-user.ts`, never from `req.user`.
- Users with a temporary password (`mustChangePassword`) are blocked by `JwtAuthGuard` with 403 `PASSWORD_CHANGE_REQUIRED` on every route except those marked `@AllowWithTemporaryPassword()` (from `auth/temporary-password.ts`). New routes are blocked for them by default; only add the marker to a route they need before changing their password.
- Project membership checks stay in services. Admins see every project; other users only projects they are members of (`ProjectAccessService` in `projects/project-access.service.ts` holds these checks; use it rather than querying memberships again). Reuse `LIVE_PROJECT_WHERE` and `WRITABLE_PROJECT_WHERE` from `projects/project-visibility.ts` rather than writing new visibility logic.
- Status codes:
  - 401: not signed in.
  - 403: signed in but not allowed, for example a non-admin on an admin endpoint or uploading to a project you're not a member of.
  - 404: the record doesn't exist, or it's a document outside the user's projects. Never reveal that it exists.
  - 409: duplicate, for example an email or filter name that's already taken.

## Naming

- One folder per feature in `src/`, plural and kebab-case (`documents`, `recycle-bin`), holding `<feature>.module.ts`, `<feature>.controller.ts` and `<feature>.service.ts`. Unit tests sit next to the code as `*.spec.ts`.
- File names are kebab-case. DTOs live in `<feature>/dto/` as `<action>-<thing>.dto.ts` with a class named `<Action><Thing>Dto` (`create-export.dto.ts`, `CreateExportDto`). Some older DTO files are PascalCase; don't rename them outside a cleanup branch.
- Routes are plural and kebab-case (`/recycle-bin`, `/documents/status-counts`). An action on one record is `POST /<resource>/:id/<action>` (`/recycle-bin/:id/restore`).
- Prisma: models are singular PascalCase, fields camelCase, enums and their values UPPER_CASE, ids `cuid()`. Timestamps are named `<event>At` (`deletedAt`, `archivedAt`). Who did something is `<event>ById` plus a copied `<event>ByEmail`.

## Soft Delete and Archive

- Documents and projects are soft-deleted by setting `deletedAt`. Projects also record `deletedById` and `deletedByEmail`. Normal endpoints never hard-delete them.
- Deleting a document keeps the row, writes a `DeletionLog` row in the same transaction, and moves the file into the `deleted/` storage area (see `storage/storage-keys.ts`) instead of removing it.
- Every read path excludes soft-deleted rows: documents filter on `deletedAt: null` and `project: LIVE_PROJECT_WHERE`. Writes use `WRITABLE_PROJECT_WHERE`, which also blocks projects in the middle of an archive operation.
- Archiving sets `archivedAt` and hides the project from normal views. The lifecycle states are documented on the `Project` model in `schema.prisma`.
- Soft-deleted items stay restorable for `DELETION_RETENTION_DAYS` (30, in `common/deletion.constants.ts`). After that, the nightly `PurgeTask` deletes them permanently. Permanent deletion happens only there and through the admin recycle bin.
- Users are hard-deleted. Their memberships and refresh tokens cascade. Other links to them are set to null, and a copied email (and name) keeps history readable (`uploadedByEmail`, `deletedByEmail`, `actorEmail`).

## Files, Config and Schema

- File access always goes through the `BlobStore` interface (`BLOB_STORE` token). Never use `fs` directly in services. The only exceptions, each marked with a `// Direct fs usage allowed:` note, are the `LocalBlobStore` provider, the database backup and restore code, and the storage migration script.
- The `/api` global prefix is applied in production only. Do not hard-code `/api` into backend routes.
- New environment variables are declared and validated in `src/config/env.validation.ts`, and added to `.env.example` and the tables in `README.md` and `docs/deploy.md`.
- Schema changes: edit `prisma/schema.prisma`, then `npx prisma migrate dev --name <descriptive_name>`. Never edit an existing migration.
- New columns on existing tables must be nullable or have a default, because production already has data.

## Tests

- Unit tests sit next to the code as `*.spec.ts` (`npm test`). End-to-end tests live in `test/` as `*.e2e-spec.ts` (`npm run test:e2e`) and start the real app with `createTestApp()` from `test/e2e-app.ts`: a temporary SQLite database built from the migrations, temporary file storage and stubbed email. Don't mock Prisma in e2e tests.
- A few smoke tests (`test/built-app.e2e-spec.ts`) start the compiled server as a separate Node process with `startBuiltApp()` from `test/built-app.ts`, for bugs that only show outside the test runner. Run `npx nest build` before `npm run test:e2e`.
- Keep test files independent so Vitest can run them in parallel. Each e2e file starts its own app and database with `createTestApp()` and never relies on another file's data or on files running in a particular order. Within one file, tests may share setup and run in order.
