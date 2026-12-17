<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

---

# Project Guidelines & Guardrails (`kpi`)

Follow these rules strictly on every task so architecture, styling, database access, and conventions stay consistent.

## 1. Tech Stack & Package Manager

- **Package manager:** Always use **Bun** (`bun add`, `bunx --bun`, `bun run ...`). Never use `npm`, `yarn`, or `pnpm`.
- **Core stack:**
  - Next.js `16.5.x` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`)
  - React `19.x` + TypeScript `5.x` (`strict: true`)
  - Tailwind CSS `v4` (`@tailwindcss/turbopack`, CSS-first config in `app/globals.css`)
  - shadcn/ui (`base-nova` preset on `@base-ui/react`)
  - Icons: `lucide-react`
  - Database: PostgreSQL (`>= 15`) + **Prisma ORM 8** (`@prisma/orm-postgres`, `pg`)

## 2. Folder Structure & Dependency Boundaries

- All source folders live at the **project root** (NO `src/` folder, NO legacy `pages/` router). Path alias `@/*` resolves to `./*`.
- Keep imports strictly **one-way**:
  - UI/App: `app/ -> components/ -> lib/ -> prisma/` (and `agents/ -> lib/`)
  - REST API (Per-Feature Repository Pattern): `app/api/[[...route]]/route.ts -> app/api/routes.ts -> app/api/<feature>/routes/ -> app/api/<feature>/controller/ -> app/api/<feature>/service/ -> app/api/<feature>/repository/ -> lib/db/prisma.ts` (all feature layers may import DTOs/schemas from `app/api/<feature>/payload/` and shared HTTP helpers from `app/api/_http/`)
- Never import from `app/` or `components/` inside `lib/`.
- Placement rules:
  - `app/`: Routing files only (`page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`, `route.ts`). Keep route files thin — do not put raw DB queries or heavy business logic in `page.tsx`. Use route groups `(auth)`, `(dashboard)` and private `_components/` for single-route colocation.
  - `components/ui/`: Managed exclusively by shadcn/ui CLI (`bunx --bun shadcn@latest add <name>`).
  - `components/features/<domain>/`: Domain/feature components grouped by feature.
  - `components/layouts/`: Shared layout components (e.g., `AppSidebar.tsx`).
  - `lib/actions/<domain>.ts`: Server Actions (`"use server"`). Use shared response/validation helpers from `lib/actions/helpers.ts` (`ActionResult`, `actionSuccess`, `actionError`, `validateActionInput`) — keep `helpers.ts` without `"use server"`.
  - `lib/db/prisma.ts`: Singleton Prisma 8 client (`db`).
  - `lib/db/queries/<domain>.ts`: Reusable Data Access Layer queries (`React.cache()`).
  - `lib/auth/`: JWT auth (`jose` HS256 in `jwt.ts`), password hashing (`bcryptjs` in `password.ts`), dynamic RBAC constants (`PERMISSIONS`, `DEFAULT_ROLES`, `SUPERADMIN_ROLE_CODE` in `permissions.ts`), live RBAC resolver/predicates (`getUserAccess`, `getCurrentUserAccess`, `hasPermission` in `rbac.ts`), and cookie/session helpers (`session.ts`).
  - `lib/validations/`: Input validation schemas using **Zod v4** (`z.email()`, `z.url()`, `z.flattenError()`).
  - `lib/env.ts`: Validated server/JWT/public environment variables (`getServerEnv()`, `getJwtEnv()`, `publicEnv`).
  - `lib/utils.ts`: Shared `cn` and pure utilities (do NOT create a `lib/utils/` folder).
  - `hooks/` & `stores/`: Strictly client-side (`stores/` is for client UI state only — never store database/server state in Zustand/Jotai).
  - `app/api/`: Per-feature REST API backend using the **Repository Pattern** with a single centralized route registry (do NOT create a separate root `server/` folder):
    - `app/api/[[...route]]/route.ts`: Single catch-all Route Handler forwarding `GET`/`POST`/`PUT`/`PATCH`/`DELETE` to `app/api/_http/router.ts`.
    - `app/api/routes.ts`: **Single central route file** that imports and spreads each feature's routes (`...userRoutes`, `...kpiRoutes`, etc.).
    - `app/api/_http/`: Shared HTTP core (`auth.ts` with `requireApiAuth`, `requireApiPermission`, `requireApiAnyPermission`, `requireApiAllPermissions`, `errors.ts`, `response.ts`, `router.ts`).
    - `app/api/<feature>/`: One folder per API feature (e.g., `app/api/users/`, `app/api/kpi/`), containing layer subfolders (and **NO** `route.ts` inside feature folders):
      - `routes/<feature>.routes.ts`: Feature route definitions (`ApiRoute[]`) mapping `{ method, path, handler }` to its controller.
      - `payload/<feature>.payload.ts`: Zod v4 request schemas + response DTOs (`to*Dto`).
      - `repository/<feature>.repository.ts`: Prisma 8 DB access ONLY (`db.orm.public.<Model>...`).
      - `service/<feature>.service.ts`: Business logic, authorization/ownership checks, domain errors (`AppError` subclasses from `app/api/_http/errors.ts`).
      - `controller/<feature>.controller.ts`: HTTP parsing (`parseJsonBody`, `parsePositiveIntParam`) -> call service -> formatted JSON response (`ok`, `created`, `noContent` from `app/api/_http/response.ts`).
  - `prisma/`: `contract.prisma` (editable schema), `contract.json` & `contract.d.ts` (generated).
  - `agents/`: AI/LLM prompts, tools, and workflows (do not scatter LLM calls across route handlers).
  - `proxy.ts`: Next.js 16 request proxy (NEVER create `middleware.ts`).

## 3. UI, Typography, Icons & Toast Conventions

- **shadcn/ui (`base-nova` / Base UI):**
  - Always add primitives via `bunx --bun shadcn@latest add <component>` instead of hand-rolling duplicates.
  - Base UI uses the `render` prop for composition (e.g., `render={<Link href="/dashboard" />}`) — **NEVER** use Radix's `asChild` prop.
- **Sidebar:** Dashboard routes under `app/(dashboard)/` use shadcn `Sidebar` via `components/layouts/AppSidebar.tsx` and `app/(dashboard)/layout.tsx` (with `<TooltipProvider>` in `app/layout.tsx`).
- **Dark Mode:** Managed with `next-themes` via `components/layouts/ThemeProvider.tsx` (`attribute="class"`, `defaultTheme="system"`, `enableSystem`, `suppressHydrationWarning` on `<html>`) and `components/layouts/ModeToggle.tsx` in the dashboard header. Use semantic shadcn color tokens (`bg-background`, `text-foreground`, `bg-card`, `text-muted-foreground`, etc.) instead of hardcoded light/dark colors.
- **Font:** Primary app font is **Poppins** (`--font-poppins` mapped to `--font-sans` and `--font-heading`, applied on `html` in `app/globals.css`), paired with **Geist Mono** (`--font-geist-mono` mapped to `--font-mono` for KPI numbers, codes, badges, and tables). Both are self-hosted `.woff2` files in `public/fonts/` loaded via `next/font/local` in `app/layout.tsx`. Do not switch back to `next/font/google`.
- **Icons:** Use **`lucide-react`** exclusively. Do not install or import other icon libraries.
- **Toast / Notifications:** Use the installed shadcn Base UI toast from `@/components/ui/toast` (`toast.add({ title, description, type })` or `toast.promise(...)`), mounted globally via `<Toaster>` in `app/layout.tsx`. Do not install `sonner` or other toast libraries unless explicitly requested.
- **Tailwind CSS v4:** Configure theme tokens in `app/globals.css` (`@theme inline`). Do not create `tailwind.config.ts` or `tailwind.config.js`.

## 4. Next.js 16 & React 19 Rules

- Every component is a **Server Component by default**. Push `"use client"` down to the smallest interactive leaf component.
- Always `await` dynamic request APIs: `await params`, `await searchParams`, `await cookies()`, `await headers()`.
- `cacheComponents: true` is enabled in `next.config.ts`:
  - Caching is opt-in via `"use cache"`.
  - **NEVER** use removed route segment configs (`export const dynamic`, `export const revalidate`, `export const fetchCache`).
- `error.tsx` uses `{ error: unknown; retry: () => void }` (not `reset`).
- Respect React 19 ESLint rules (no synchronous `setState` inside `useEffect`; use `useSyncExternalStore` for external browser subscriptions).
- Use **Server Actions** (`lib/actions/`) for internal mutations; use **Route Handlers** (`app/api/`) only for webhooks, OAuth callbacks, streaming, file downloads, healthchecks, or external API consumers.
- Keep `proxy.ts` lightweight (redirects, headers, optimistic cookie checks only — never DB queries or full session validation).

## 5. Prisma ORM 8 (PostgreSQL) Rules

- This project uses **Prisma ORM 8** (`@prisma/orm-postgres` + `pg`) — **NOT** Prisma 6/7 (`@prisma/client`).
- Edit models in `prisma/contract.prisma` (configured in `prisma.config.ts`).
- After every schema change, run `bun run contract:emit` to regenerate `prisma/contract.json` and `prisma/contract.d.ts` (commit both; never edit generated files manually).
- **NEVER** run `prisma generate` (removed in Prisma 8). Use `bun run contract:emit` and `bun prisma db init`.
- Always import the singleton `db` from `@/lib/db/prisma` and query via `db.orm.public.<Model>...` inside `lib/db/queries/` or `lib/actions/`. Never instantiate `postgres(...)` inside route files.

## 6. Security & Verification

- Never prefix secrets (`DATABASE_URL`, API keys, auth secrets) with `NEXT_PUBLIC_`. Document new env var keys in `.env.example` (never commit `.env`).
- Always check **both authentication and authorization (ownership/role)** inside every Server Action and Route Handler, validate client input on the server, and return minimal DTOs (never raw sensitive DB rows).
- Before finishing any code change, run and ensure all pass with 0 errors:
  1. `bun run lint`
  2. `bunx tsc --noEmit`
  3. `bun run build` (and `bun run contract:emit` if `prisma/contract.prisma` changed)

## 7. Living Product Specification (`PRD.md` & Notion)

- Read [PRD.md](./PRD.md) at the start of feature or architecture tasks to get the full product spec (17 units, 28 scoring schemes, 120 KPIs, exact Excel Y2 formulas, 7 RBAC roles, People Coaching BOLEN workflow, multi-year periods 2025–2028, and UI conventions) without re-scanning the entire codebase.
- **Notion Project Home (Single Source of Truth for Tasks, Decisions & Meeting Notes):** https://app.notion.com/p/439b89b80ab781aa8debffdaaa1a672a?pvs=204 (PRD in Notion: https://app.notion.com/p/439b89b80ab781a0bacbebb6e0592a25?pvs=204).
- Whenever product requirements, roles, formulas, or major modules change, keep `PRD.md` (and the Notion PRD/Tasks when relevant) updated alongside the code.
