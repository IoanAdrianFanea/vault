# Project Instructions

Rules for the whole repo. Backend rules are in `server/CLAUDE.md` and frontend rules in `client/CLAUDE.md`; Claude Code loads each one when you work in that folder.

## Stack

- **Backend**: NestJS 12, Prisma 7 with SQLite (better-sqlite3 adapter), JWT access + refresh tokens (refresh in HttpOnly cookie), Argon2, `unpdf`, `tesseract.js`, `archiver`, `nodemailer`, `helmet`, `@nestjs/throttler`, `@nestjs/schedule`
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, React Router v7
- **Hosting**: Render (single service). Nest serves the built client in production. Database and uploaded files live on a persistent disk at `/data`.
- **Dev machine**: Windows / PowerShell

## Branches and Deployment

- `main` is production. Every merge to `main` deploys to Render. Never push or merge to `main`: the owner does that when deploying.
- `testing` is where finished branches are merged and checked before they go to `main`.
- Workflow: work on a separate branch. When the batch is finished and approved, push it and open a pull request into `testing` without waiting to be asked. CI runs on the pull request. Only the owner merges or closes a pull request; never do either unless asked.
- Pull request descriptions are brief and written in ASD-STE100 Simplified Technical English: short sentences (20 words or fewer), active voice, one idea per sentence and simple, common words. Say what changed, why, and how it was tested. Leave out long background.
- Never merge locally into `testing` or `main`. Every change reaches them through a pull request, so CI checks it first.
- Delete a branch once its pull request is merged: when the owner says it is merged, and again before starting new work from `testing`. Check on GitHub that the pull request is merged first, then delete the local branch with `git branch -d` (not `-D`). GitHub deletes the remote branch itself. Never delete `main`, `testing` or a branch whose pull request is still open.

## Working Rules

- One batch per branch: the set of tasks the owner gives together. Each task is its own commit. If a batch is large, stop after each task with the changes uncommitted, and commit and continue only after review.
- Never mix a bug fix and cleanup in the same commit.
- A bug fix needs a test that fails before the fix and passes after it, on the server and on the client.
- A change may update an existing test when the test checks the old behaviour that the change deliberately fixes. Change only what the fix changes, in the same commit, and say which test and why.
- Keep tests few and focused. Test each fixed behaviour once. Repeat a check with other inputs only when they take a different code path. Don't add tests for behaviour that already works and is covered elsewhere.
- Cleanup must not change what tests check. Updating test setup for new wiring, such as a new constructor argument, is fine. The one exception: an admin check moving from 400 to 403.
- Don't show buttons, links or menu items for features that don't work yet. Leave them out until the backend exists.
- No repository layer, no Redux, no microservices.
- Keep code simple. Add a helper (a function, constant or file) only when it earns its place: it is used in more than one place, or it makes the code clearly easier to read. One-line wrappers and helpers used once usually are not worth it. Reuse existing helpers when they fit, but not when using one makes the code harder to follow. Don't add code for cases that can't realistically happen.
- These rules are defaults, not traps. If one blocks the task or a clearly better change, stop and say which rule and what exception you propose. Don't break it silently or work around it.

## Before Saying a Change Is Done

- Build and test the side you changed. Server: `npx nest build`, `npm run lint`, `npm test` and `npm run test:e2e` in `server/`. Client: `npm run lint`, `npm test` and `npm run build` in `client/`. CI runs both sides on every pull request.
- When a change affects routes, environment variables, scripts or behaviour described in `README.md`, `docs/` or `server/.env.example`, update them in the same change. The code is the source of truth.
- If storage paths or keys change, existing files on the production disk must be migrated. Say so explicitly.
