# Project Instructions

Rules for the whole repo. Backend rules are in `server/CLAUDE.md` and frontend rules in `client/CLAUDE.md`; Claude Code loads each one when you work in that folder.

## Stack

- **Backend**: NestJS 11, Prisma 7 with SQLite (better-sqlite3 adapter), JWT access + refresh tokens (refresh in HttpOnly cookie), Argon2, `pdf-parse`, `tesseract.js`, `archiver`, `nodemailer`, `helmet`, `@nestjs/throttler`, `@nestjs/schedule`
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, React Router v7
- **Hosting**: Render (single service). Nest serves the built client in production. Database and uploaded files live on a persistent disk at `/data`.
- **Dev machine**: Windows / PowerShell

## Branches and Deployment

- `main` is production. Every merge to `main` deploys to Render. Never push or merge to `main`: the owner does that when deploying.
- `testing` is where finished branches are merged and checked before they go to `main`.
- Workflow: work on a separate branch. When asked, push it and give the owner the link to open a pull request into `testing` (`gh` is not installed): `https://github.com/IoanAdrianFanea/vault/compare/testing...<branch>?expand=1`. CI runs on the pull request, and the owner merges it on GitHub once CI passes.
- Never merge locally into `testing` or `main`. Every change reaches them through a pull request, so CI checks it first.

## Working Rules

- One batch per branch: the set of tasks the owner gives together. Each task is its own commit. If a batch is large, stop after each task with the changes uncommitted, and commit and continue only after review.
- Never mix a bug fix and cleanup in the same commit.
- A bug fix needs a test that fails before the fix and passes after it. The client has no test setup yet, so for a client bug give the steps to reproduce it instead; once a client test setup exists, client fixes need a failing test too.
- Cleanup must not change tests. The one exception: an admin check moving from 400 to 403.
- Don't show buttons, links or menu items for features that don't work yet. Leave them out until the backend exists.
- No repository layer, no Redux, no microservices.
- These rules are defaults, not traps. If one blocks the task or a clearly better change, stop and say which rule and what exception you propose. Don't break it silently or work around it.

## Before Saying a Change Is Done

- Build and test the side you changed. Server: `npx nest build`, `npm test` and `npm run test:e2e` in `server/`. Client: `npm run lint` and `npm run build` in `client/`. CI runs both sides on every pull request.
- When a change affects routes, environment variables, scripts or behaviour described in `README.md`, `docs/` or `server/.env.example`, update them in the same change. The code is the source of truth.
- If storage paths or keys change, existing files on the production disk must be migrated. Say so explicitly.
