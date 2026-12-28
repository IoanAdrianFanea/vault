# Project Instructions

## Stack

- **Backend**: NestJS 11, Prisma 7 with SQLite (better-sqlite3 adapter), JWT access + refresh tokens (refresh in HttpOnly cookie), Argon2, `pdf-parse`, `tesseract.js`, `archiver`, `nodemailer`, `helmet`, `@nestjs/throttler`, `@nestjs/schedule`
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, React Router v7
- **Hosting**: Render (single service). Nest serves the built client in production. Database and uploaded files live on a persistent disk at `/data`.
- **Dev machine**: Windows / PowerShell

## Branches and Deployment

- `main` is production. Every merge to `main` deploys to Render. Never push or merge to `main`: the owner does that when deploying.
- `testing` is where finished branches are merged and checked before they go to `main`.
- Work on a separate branch, and merge it into `testing` only when asked.

## Backend Rules

- This is NestJS, not Spring. Do NOT create a GlobalExceptionHandler, @RestControllerAdvice, ResponseEntity, ErrorResponse DTO, custom BusinessException hierarchy or Repository layer.
- Throw NestJS built-in exceptions (`BadRequestException`, `ForbiddenException`, `NotFoundException`, `ConflictException`) with clear user-facing messages.
- Services call `PrismaService` directly.
- Role and project-membership checks belong in the service layer, not only in controllers.
- Validate request bodies with DTOs using class-validator. The global `ValidationPipe` uses `whitelist` and `forbidNonWhitelisted`, so every accepted field must be declared on the DTO.
- Non-admin users only see documents from projects they belong to. Reuse the existing accessible-project helpers rather than writing new visibility logic.
- Documents are soft-deleted via `deletedAt`. Every read path must exclude soft-deleted rows.
- File access always goes through the `BlobStore` interface (`BLOB_STORE` token). Never use `fs` directly in services. The only exceptions, each marked with a `// Direct fs usage allowed:` note, are the `LocalBlobStore` provider, the database backup and restore code, and the storage migration script.
- The `/api` global prefix is applied in production only. Do not hard-code `/api` into backend routes.
- New environment variables are declared and validated in `server/src/config/env.validation.ts`, and added to `server/.env.example` and the tables in `README.md` and `docs/deploy.md`.
- Schema changes: edit `server/prisma/schema.prisma`, then `npx prisma migrate dev --name <descriptive_name>`. Never edit an existing migration.
- New columns on existing tables must be nullable or have a default, because production already has data.

## Frontend Rules

- API calls live in `client/src/api/`, one file per resource, and always go through `apiFetch` in `client/src/api/http.ts`. That file is the only place that stores, reads, clears or attaches the access token (kept in `sessionStorage`), refreshes it on a 401, or calls `fetch`. Other code uses its exported helpers and never touches the token directly. `sessionStorage` elsewhere is for UI preferences only.
- Pages in `client/src/pages/`, shared UI primitives in `client/src/components/ui/`, feature components in `client/src/components/<feature>/`, admin pages under `pages/admin/`.
- Admin-only routes use `AdminGuard` (in `App.tsx`). Use `useIsAdmin` from `components/layout/currentUser` for admin-only UI, which must be absent from the DOM for non-admins, not just hidden.
- Tailwind only, using the role-based tokens and shared components described in UI Rules. No new UI libraries.
- The client build runs `tsc` with `noUnusedLocals` and `noUnusedParameters`. Do not leave unused variables or imports.

## UI Rules

The frontend follows one spreadsheet-style design system. These rules apply to all new and restyled UI.

### Theme and type

- Light theme only. Never add `dark:` classes. There is no `darkMode` setting, so Tailwind's default (`media`) would apply them from the OS setting.
- Inter is the only font (`font-sans`). Use `tabular-nums` for every number, date, size and count.
- Type scale: `text-page-title` (24/32 semibold), `text-section` (18/24 semibold), `text-panel` (15/20 semibold), `text-body` (13/18), `text-small` (12/16), `text-label` (11/14 semibold, tracking 0.04em; add `uppercase` for column headers and form labels), `text-badge` (11/14 medium).

### Colour tokens

Use only these role-based tokens in new or restyled UI:

| Token | Value | Use |
|-------|-------|-----|
| `accent` / `accent-hover` | `#0f766e` / `#115e59` | Primary actions, active states, focus rings |
| `link` | `#005c55` | Text links |
| `action` / `action-hover` | `#213145` / `#0b1c30` | Dark action buttons (Upload, Apply, bulk bar) |
| `ink` / `ink-body` / `ink-muted` | `#0f172a` / `#334155` / `#64748b` | High-emphasis, body and secondary text (column headers) |
| `canvas` | `#ffffff` | Page and panel background |
| `subtle` | `#f8fafc` | Sidebar, table header, sub-surfaces, row hover |
| `line` / `line-strong` | `#e2e8f0` / `#cbd5e1` | 1px gridlines / stronger borders, popovers, modals |
| `selected` | `#f0fdfa` | Selected rows and active navigation |
| `status-{teal,amber,red,slate}-{bg,text,border}`, `status-{amber,red}-dot` | see `tailwind.config.js` | Badges, alerts and status dots |

- Status labels, badge tones and dot colours come from `components/ui/statusTones.ts`. Don't redefine them.
- Before adding a token, grep for its class names. A class already written in the code for a token that was never defined would switch on and restyle existing UI.
- Never copy classes or Tailwind config from exported design-tool HTML (for example Stitch exports). Their token names clash with ours and mean different things.
- No hard-coded hex values in components when a token exists.

### Shape, size and elevation

- Radius: buttons and inputs `rounded` (4px); badges `rounded-badge` (3px); popovers and modals `rounded-md` (6px); table cells square; edge-docked drawers have no radius.
- Sizes: header `h-16`; sidebar `w-48`; buttons `h-7` (toolbar) or `h-8` (global); inputs `h-7` to `h-[30px]`; table header row `h-7`.
- Flat surfaces with 1px borders. Popovers and modals use `border border-line-strong shadow-overlay`; the modal backdrop is `bg-ink/40`.
- Layering uses only the named z-index scale: `z-sticky` (10, sticky table header), `z-header` (20, app header), `z-bulkbar` (30, floating bulk bar), `z-dropdown` / `z-popover` (40), `z-modal` (50, overlay and modal), `z-confirm` (60, confirm dialog over a modal), `z-toast` (70, toasts above everything).

### Components

- Available in `components/ui/`: Avatar, Badge, BulkBar, Button and ButtonLink, Checkbox, Chip, ConfirmDialog, Drawer, Dropdown, EmptyState, FormField, IconButton, InlineAlert, Input, Menu, Modal, PageHeader, PasswordChecklist, PasswordInput, Popover, SegmentedControl, Select, Spinner, StatusBadge, SummaryBar, the table primitives (DataTable, TableHeaderCell, TableRow, TableCell, TableSkeletonRows), Tabs, TextAction and Toast (with `ToastProvider` and `useToast`).
- Build screens from `client/src/components/ui/` and import from its barrel (`components/ui`). No one-off copies of button, input, badge, dropdown, table, modal or alert styles.
- Page titles use `PageHeader`. Signed-out pages use `components/layout/AuthLayout`. Admin pages render inside `components/admin/AdminLayout` (title, routed tabs, pending count) and wrap their content in `AdminSection`; they never render their own title or tabs.
- `Tabs` has a routed mode (links) and an in-page mode (tablist). `SegmentedControl` is the segmented look of the in-page mode, for 'Label (N)' switches.
- `Drawer` is a non-modal 360px panel docked beside the page content, pushing it aside. Render it as a sibling of the page's `main`.
- Floating bulk actions use `BulkBar`. Selectable tables use `hooks/useRangeSelection` (Shift-click ranges, cleared when the view changes).
- Every password field uses `PasswordInput`. Self-chosen passwords show `PasswordChecklist`, and the rules live only in `utils/passwordRules.ts`.
- A shared component is built in the change that first needs it, inside `components/ui/`, and exported from `index.ts`. Inside `components/ui/`, import siblings directly, not through `index.ts`.
- Keep helpers and constants in `.ts` files (for example `buttonStyles.ts`, `statusTones.ts`) so `.tsx` files export only components.
- Modals and confirm dialogs render through `createPortal` to `document.body`. Dropdowns and popovers stay anchored to their trigger, and get a portal only if they are clipped.
- Escape closes the innermost overlay only (stop propagation). Modals focus the first focusable element (or the panel) on open, trap Tab and Shift+Tab, and return focus to the trigger on close. Dropdowns also close on an outside click.
- `Dropdown` picks one value (listbox). `Menu` lists actions (menu). `Popover` is the anchored panel for anything else, for example a filter form. All three close on Escape and on an outside click, and Popover also closes when focus leaves it.
- Tables use `DataTable`, `TableHeaderCell`, `TableRow`, `TableCell` and `TableSkeletonRows`: a sticky 28px header, rows at least 32px, horizontal gridlines only, and `bg-selected` for selected rows.
- Text actions use `TextAction` (uppercase 11px; accent, muted or danger). Router links styled as text actions use `textActionClassName`. Removable filters use `Chip`, empty states use `EmptyState`, table totals use `SummaryBar`, labelled fields use `FormField`, and native selects use `Select`.
- Short, non-blocking feedback uses `useToast().showToast(message)` (from `components/ui`, provided by `ToastProvider` in `App.tsx`). Toasts sit bottom-right, close after 4 seconds, and show at most 3 at once. Use `InlineAlert` for anything the user must read or act on.
- Destructive confirmations use `ConfirmDialog`. It has no close button, so Cancel is the first focusable element and takes focus.
- Icons are Material Symbols in a `span` with `aria-hidden="true"`. Icon-only buttons use `IconButton`, whose required `label` becomes the `aria-label`.
- Row actions are always visible (no hover-only `opacity-0`).

### Behaviour and copy

- Never use `window.confirm` or `window.alert`. Use `ConfirmDialog`, `InlineAlert` or a field error.
- Features with no backend yet: render the control and route it to a named handler whose body is only `// TODO(backend): <what's needed>`. No "coming soon" text, toast or banner. Jobs is unavailable until Phase 6: its sidebar link and `/jobs` routes show a toast instead, and the sample-data page is kept unrouted.
- UK English, sentence case. Dates `12 Oct 2026`, date-times `12 Oct 2026 14:22` (en-GB).
- Format dates, times, sizes and counts with `client/src/utils/format.ts`. Don't format dates with `toLocaleDateString` or `toLocaleString`, because en-GB output gives 'Sept' and a comma before the time.
- Layouts must work at 1280px and 1440px on desktop. Phones and tablets follow the Responsive rules below.

### Responsive rules

- Breakpoints are Tailwind's defaults:
  - **Phone, under 768px** (`max-md:`): only taking and uploading photos, viewing documents, opening or downloading one, sorting, filtering and searching. No selection, bulk actions, export, retry, admin pages or Jobs.
  - **Tablet portrait, 768–1023px** (`md:max-lg:`): the full app. The sidebar moves into the slide-in menu (☰ in the header), and tables drop low-priority columns or scroll sideways inside their box.
  - **1024px and up**: the desktop layout.
- Touch sizing follows the type of screen, not its width. The `touch:` variant (`@media (pointer: coarse)`, registered as a plugin variant in `tailwind.config.js` because a `raw` screen would turn off `max-*` variants) makes every control at least 44px tall or wide. The shared components already do this; use `touch:` for any new control. With a mouse the dense 28px design stays at every width.
- Structural switches (a different component, or a feature phones don't get) use `useIsPhone`, `useIsTabletPortrait` or `useMediaQuery` from `client/src/hooks/useMediaQuery.ts`, so the feature is removed from the DOM. CSS variants only hide things visually.
- Text fields on phones use 16px text (`max-md:text-base`, built into `Input` and `Select`). Smaller text makes iPhones zoom in on tap.
- Modals fill the screen on phones (`phoneCloseStyle="back"` swaps the cross for a back arrow); `ConfirmDialog` stays a small centred dialog. Phone filter panels use `Modal variant="sheet"`. Fixed bottom action bars leave bottom padding on the content they sit over.
- Desktop must never change: for a mouse user at 1024px and up, never remove or alter an existing class. Only add classes behind `max-md:`, `md:max-lg:` (or `max-lg:`) or `touch:`.

## Before Saying a Change Is Done

- Run `npm run build:full` from `server/`. It builds the client and then the API, and is the build step Render runs, so it must pass.
- When a change affects routes, environment variables, scripts or behaviour described in `README.md`, `docs/` or `server/.env.example`, update them in the same change. The code is the source of truth.
- If storage paths or keys change, existing files on the production disk must be migrated. Say so explicitly.