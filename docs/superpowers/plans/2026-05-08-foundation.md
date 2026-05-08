# GrowLog — Phase 1: Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bootstrap the GrowLog Next.js + Supabase project with a hardened database foundation (schema, audit trigger, RLS, storage), working email/password auth, the mobile app shell with bottom nav, and a smoke-tested register → login → dashboard → logout flow.

**Architecture:** Next.js 14 App Router on the frontend with route groups for auth and app shells. Supabase as the full backend (Postgres + Auth + Storage), wired through `@supabase/ssr` so the same client code works in Server Components, Route Handlers, and the browser. All persistence rules — ownership, audit history, storage isolation — enforced in the database via RLS and triggers, never in app code. Schema is forward-compatible with later phases (growth phases, offline conflict resolution baked into columns now so later migrations don't reshape tables).

**Tech Stack:** Next.js 14, TypeScript, Tailwind CSS, shadcn/ui, Zod, React Hook Form, Zustand, Supabase JS v2 (`@supabase/ssr` + `@supabase/supabase-js`), Vitest + React Testing Library, Playwright.

**Review fixes folded in (vs. design.md):**
- Audit trigger fires on INSERT/UPDATE/DELETE, uses `jsonb` (not `json`), and pins `search_path` on the `SECURITY DEFINER` function.
- All RLS policies split into per-action policies with `WITH CHECK` on INSERT/UPDATE.
- `plants.updated_at`, `plants.growth_phase`, `plants.phase_started_at` added.
- `daily_logs.client_updated_at` added to support last-write-wins offline conflict resolution in later phases.
- `log_history` has its own RLS (SELECT only; trigger bypasses via SECURITY DEFINER).
- Storage policy uses `WITH CHECK` and is path-scoped to `{user_id}/...`.

**Out of scope (deferred to later phases):** Plant CRUD UI, daily log forms, image uploads, history timeline, PWA service worker, offline queue. The schema and storage bucket exist now; the UI lands in subsequent phases.

---

## File Structure

```
D:/@ffontana/growlog/
├── .env.local                          (gitignored)
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json
├── next.config.mjs
├── tailwind.config.ts
├── postcss.config.mjs
├── components.json                     (shadcn config)
├── vitest.config.ts
├── playwright.config.ts
├── README.md                           (minimal — created by create-next-app)
├── design.md                           (existing — left as-is)
├── docs/superpowers/plans/2026-05-08-foundation.md  (this file)
├── supabase/
│   ├── config.toml
│   └── migrations/
│       ├── 20260508000001_create_tables.sql
│       ├── 20260508000002_audit_trigger.sql
│       ├── 20260508000003_rls_policies.sql
│       └── 20260508000004_storage_bucket.sql
├── src/
│   ├── middleware.ts                   (Next.js auth refresh)
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.tsx                  (root: html/body, theme provider)
│   │   ├── page.tsx                    (redirects to /dashboard or /login)
│   │   ├── (auth)/
│   │   │   ├── layout.tsx
│   │   │   ├── login/page.tsx
│   │   │   └── register/page.tsx
│   │   ├── (app)/
│   │   │   ├── layout.tsx              (mobile shell with bottom nav)
│   │   │   └── dashboard/page.tsx      (placeholder — replaced in Phase 2)
│   │   └── auth/
│   │       └── signout/route.ts        (POST → sign out → redirect)
│   ├── components/
│   │   ├── ui/                         (shadcn-generated: button, input, label)
│   │   └── layout/
│   │       ├── app-header.tsx
│   │       └── bottom-nav.tsx
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts               (browser client)
│   │   │   ├── server.ts               (RSC + Route Handler client)
│   │   │   ├── middleware.ts           (cookie-refresh helper)
│   │   │   └── types.ts                (generated)
│   │   ├── schemas/
│   │   │   └── auth.schema.ts
│   │   └── constants/
│   │       ├── phases.ts
│   │       ├── symptoms.ts
│   │       └── water-types.ts
│   └── hooks/                          (empty in Phase 1)
└── tests/
    ├── integration/
    │   └── rls.test.ts                 (RLS isolation against local Supabase)
    └── e2e/
        └── auth.spec.ts                (Playwright smoke)
```

**File responsibilities:**
- `src/lib/supabase/*` — only place that constructs Supabase clients. UI never calls `createClient` directly outside this folder.
- `src/middleware.ts` — refreshes auth cookies on every request; contains no business logic.
- Route group `(auth)` — public pages, no bottom nav.
- Route group `(app)` — protected by middleware; provides the bottom-nav shell.
- `supabase/migrations/*` — single source of truth for schema. No schema edits in app code.
- `tests/integration/rls.test.ts` — proves user isolation at the database level. Runs against local Supabase.

---

## Conventions

- **Commit after every task** (each task ends with a commit step).
- **Test first** for application code (TDD). Infrastructure setup (config files) is exempt — there's nothing to assert on `next.config.mjs` itself.
- Run all `npx`/`npm` commands from `D:/@ffontana/growlog/`. Working directory is set globally; do not `cd`.
- PowerShell is the default shell. The Bash tool is also available. Commands shown work in both unless noted.
- Supabase local dev requires Docker Desktop running. If unavailable, halt and ask the user before continuing past Task 6.

---

## Task 1: Initialize Next.js Project

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.mjs`, `tailwind.config.ts`, `postcss.config.mjs`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`, `.gitignore`, `README.md`, `next-env.d.ts`, `eslint.config.mjs`

- [ ] **Step 1: Run create-next-app**

Run from `D:/@ffontana/growlog/`:

```powershell
npx create-next-app@14 . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --no-turbopack
```

When prompted "directory not empty" (because of `design.md` and `docs/`), confirm with `y`.

Expected: `package.json`, `src/app/`, `tailwind.config.ts`, etc. appear. `design.md` and `docs/` remain untouched.

- [ ] **Step 2: Verify project boots**

```powershell
npm run build
```

Expected: build succeeds with the default Next.js starter. If it fails, stop and resolve before continuing.

- [ ] **Step 3: Initialize git and first commit**

```powershell
git init
git add .
git commit -m "chore: scaffold Next.js 14 project with TS, Tailwind, App Router"
```

---

## Task 2: Install Runtime Dependencies

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install Supabase, forms, state, icons**

```powershell
npm install @supabase/supabase-js @supabase/ssr zod react-hook-form @hookform/resolvers zustand lucide-react clsx tailwind-merge class-variance-authority
```

- [ ] **Step 2: Install image compression (used in later phases — added now to lock the version)**

```powershell
npm install browser-image-compression
```

- [ ] **Step 3: Commit**

```powershell
git add package.json package-lock.json
git commit -m "chore: add runtime deps (supabase, zod, rhf, zustand, lucide)"
```

---

## Task 3: Install and Configure Vitest

**Files:**
- Create: `vitest.config.ts`, `tests/setup.ts`
- Modify: `package.json` (scripts), `tsconfig.json` (types)

- [ ] **Step 1: Install dev dependencies**

```powershell
npm install -D vitest @vitejs/plugin-react @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom dotenv
```

- [ ] **Step 2: Create `vitest.config.ts`**

```typescript
import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"
import path from "node:path"

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    globals: true,
    include: ["tests/**/*.{test,spec}.ts", "tests/**/*.{test,spec}.tsx", "src/**/*.{test,spec}.ts", "src/**/*.{test,spec}.tsx"],
    exclude: ["tests/e2e/**", "node_modules/**"],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
})
```

- [ ] **Step 3: Create `tests/setup.ts`**

```typescript
import "@testing-library/jest-dom/vitest"
import { config } from "dotenv"
config({ path: ".env.local" })
```

- [ ] **Step 4: Add scripts to `package.json`**

In the `"scripts"` block, add:

```json
"test": "vitest run",
"test:watch": "vitest",
"test:e2e": "playwright test"
```

- [ ] **Step 5: Add Vitest globals to `tsconfig.json`**

In `compilerOptions.types` (create the array if missing), add `"vitest/globals"` and `"@testing-library/jest-dom/vitest"`:

```json
"types": ["vitest/globals", "@testing-library/jest-dom/vitest"]
```

- [ ] **Step 6: Smoke test the runner**

Create `tests/setup.test.ts`:

```typescript
import { describe, it, expect } from "vitest"

describe("vitest smoke test", () => {
  it("runs", () => {
    expect(1 + 1).toBe(2)
  })
})
```

Run:

```powershell
npm test
```

Expected: 1 test passed.

- [ ] **Step 7: Delete the smoke test and commit**

Delete `tests/setup.test.ts`.

```powershell
git add .
git commit -m "chore: configure Vitest with React Testing Library"
```

---

## Task 4: Install and Configure Playwright

**Files:**
- Create: `playwright.config.ts`
- Modify: `package.json`, `.gitignore`

- [ ] **Step 1: Install Playwright**

```powershell
npm install -D @playwright/test
npx playwright install --with-deps chromium
```

- [ ] **Step 2: Create `playwright.config.ts`**

```typescript
import { defineConfig, devices } from "@playwright/test"

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium-mobile",
      use: { ...devices["iPhone 13"] },
    },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
```

- [ ] **Step 3: Append Playwright artifacts to `.gitignore`**

Add these lines at the end of `.gitignore`:

```
# Playwright
/test-results/
/playwright-report/
/playwright/.cache/
```

- [ ] **Step 4: Commit**

```powershell
git add .
git commit -m "chore: configure Playwright for mobile e2e"
```

---

## Task 5: Initialize Supabase Locally

**Files:**
- Create: `supabase/config.toml` (auto-generated), `supabase/migrations/` (empty)
- Modify: `package.json`, `.gitignore`

**Prerequisite:** Docker Desktop must be running. Verify with `docker info` before starting.

- [ ] **Step 1: Install Supabase CLI as dev dependency**

```powershell
npm install -D supabase
```

- [ ] **Step 2: Initialize Supabase project**

```powershell
npx supabase init
```

When asked about VS Code/Deno settings, decline (`N`).

Expected: `supabase/config.toml` and `supabase/.gitignore` created.

- [ ] **Step 3: Add db scripts to `package.json`**

```json
"db:start": "supabase start",
"db:stop": "supabase stop",
"db:reset": "supabase db reset",
"db:types": "supabase gen types typescript --local > src/lib/supabase/types.ts"
```

- [ ] **Step 4: Start local Supabase**

```powershell
npm run db:start
```

Expected output ends with `API URL`, `DB URL`, `anon key`, `service_role key`. Copy these — used in Task 6.

If startup fails because Docker is not running, stop and ask the user.

- [ ] **Step 5: Commit**

```powershell
git add .
git commit -m "chore: init Supabase local dev"
```

---

## Task 6: Environment Configuration

**Files:**
- Create: `.env.local`, `.env.example`

- [ ] **Step 1: Create `.env.example`**

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

- [ ] **Step 2: Create `.env.local`**

Paste the keys printed by `supabase start` (Task 5, Step 4):

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key from supabase start output>
SUPABASE_SERVICE_ROLE_KEY=<service_role key from supabase start output>
```

- [ ] **Step 3: Verify `.env.local` is gitignored**

`create-next-app` already excludes `.env*.local` in `.gitignore`. Confirm by running:

```powershell
git status
```

Expected: `.env.local` does not appear. `.env.example` does.

- [ ] **Step 4: Commit**

```powershell
git add .env.example
git commit -m "chore: add .env.example for Supabase keys"
```

---

## Task 7: Schema Migration — Tables

**Files:**
- Create: `supabase/migrations/20260508000001_create_tables.sql`

- [ ] **Step 1: Write the migration**

```sql
-- supabase/migrations/20260508000001_create_tables.sql

-- ========== plants ==========
CREATE TABLE public.plants (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name              TEXT NOT NULL,
  genetic           TEXT NOT NULL,
  pot_size          TEXT NOT NULL,
  description       TEXT,
  supplier          TEXT,
  origin            TEXT NOT NULL CHECK (origin IN ('seed', 'clone')),
  growth_phase      TEXT NOT NULL DEFAULT 'seedling'
                      CHECK (growth_phase IN ('seedling', 'vegetative', 'flowering', 'curing', 'harvested')),
  phase_started_at  DATE NOT NULL DEFAULT CURRENT_DATE,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX plants_user_id_idx ON public.plants(user_id);
CREATE INDEX plants_user_active_idx ON public.plants(user_id) WHERE is_active = TRUE;

-- ========== daily_logs ==========
CREATE TABLE public.daily_logs (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plant_id          UUID NOT NULL REFERENCES public.plants(id) ON DELETE CASCADE,
  user_id           UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  log_date          DATE NOT NULL DEFAULT CURRENT_DATE,

  watered           BOOLEAN NOT NULL DEFAULT FALSE,
  water_ml          INTEGER,
  water_type        TEXT CHECK (water_type IN ('sweet', 'distilled', 'osmosis', 'tap')),

  stress_symptoms   TEXT[] NOT NULL DEFAULT '{}',
  excesses          TEXT[] NOT NULL DEFAULT '{}',
  deficiencies      TEXT[] NOT NULL DEFAULT '{}',
  overall_status    TEXT CHECK (overall_status IN ('excellent', 'good', 'warning', 'critical')),

  notes             TEXT,
  client_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (plant_id, log_date)
);

CREATE INDEX daily_logs_plant_date_idx ON public.daily_logs(plant_id, log_date DESC);
CREATE INDEX daily_logs_user_idx ON public.daily_logs(user_id);

-- ========== log_images ==========
CREATE TABLE public.log_images (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  log_id        UUID NOT NULL REFERENCES public.daily_logs(id) ON DELETE CASCADE,
  plant_id      UUID NOT NULL REFERENCES public.plants(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path  TEXT NOT NULL,
  caption       TEXT,
  taken_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX log_images_log_idx ON public.log_images(log_id);
CREATE INDEX log_images_user_idx ON public.log_images(user_id);

-- ========== log_history ==========
CREATE TABLE public.log_history (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  log_id      UUID NOT NULL,
  plant_id    UUID NOT NULL,
  changed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  changed_by  UUID REFERENCES auth.users(id),
  op          TEXT NOT NULL CHECK (op IN ('INSERT', 'UPDATE', 'DELETE')),
  old_data    JSONB,
  new_data    JSONB
);

CREATE INDEX log_history_log_idx ON public.log_history(log_id, changed_at DESC);

-- ========== updated_at trigger (reusable) ==========
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER plants_set_updated_at
  BEFORE UPDATE ON public.plants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER daily_logs_set_updated_at
  BEFORE UPDATE ON public.daily_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
```

- [ ] **Step 2: Apply migration**

```powershell
npm run db:reset
```

Expected: migration applies cleanly. No errors.

- [ ] **Step 3: Verify tables exist**

```powershell
npx supabase db dump --local --schema public
```

Expected output mentions `plants`, `daily_logs`, `log_images`, `log_history`.

- [ ] **Step 4: Commit**

```powershell
git add supabase/migrations/20260508000001_create_tables.sql
git commit -m "feat(db): create plants, daily_logs, log_images, log_history tables"
```

---

## Task 8: Schema Migration — Audit Trigger

**Files:**
- Create: `supabase/migrations/20260508000002_audit_trigger.sql`

- [ ] **Step 1: Write the migration**

```sql
-- supabase/migrations/20260508000002_audit_trigger.sql

CREATE OR REPLACE FUNCTION public.log_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.log_history (log_id, plant_id, op, old_data, new_data, changed_by)
    VALUES (NEW.id, NEW.plant_id, 'INSERT', NULL, to_jsonb(NEW), auth.uid());
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO public.log_history (log_id, plant_id, op, old_data, new_data, changed_by)
    VALUES (NEW.id, NEW.plant_id, 'UPDATE', to_jsonb(OLD), to_jsonb(NEW), auth.uid());
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.log_history (log_id, plant_id, op, old_data, new_data, changed_by)
    VALUES (OLD.id, OLD.plant_id, 'DELETE', to_jsonb(OLD), NULL, auth.uid());
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER daily_logs_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.daily_logs
  FOR EACH ROW EXECUTE FUNCTION public.log_changes();
```

- [ ] **Step 2: Apply migration**

```powershell
npm run db:reset
```

Expected: clean apply.

- [ ] **Step 3: Commit**

```powershell
git add supabase/migrations/20260508000002_audit_trigger.sql
git commit -m "feat(db): audit trigger captures INSERT/UPDATE/DELETE on daily_logs"
```

---

## Task 9: Schema Migration — RLS Policies

**Files:**
- Create: `supabase/migrations/20260508000003_rls_policies.sql`

- [ ] **Step 1: Write the migration**

```sql
-- supabase/migrations/20260508000003_rls_policies.sql

ALTER TABLE public.plants      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_logs  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_images  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_history ENABLE ROW LEVEL SECURITY;

-- ========== plants ==========
CREATE POLICY "plants_select_own" ON public.plants
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "plants_insert_own" ON public.plants
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "plants_update_own" ON public.plants
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "plants_delete_own" ON public.plants
  FOR DELETE USING (user_id = auth.uid());

-- ========== daily_logs ==========
CREATE POLICY "daily_logs_select_own" ON public.daily_logs
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "daily_logs_insert_own" ON public.daily_logs
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "daily_logs_update_own" ON public.daily_logs
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "daily_logs_delete_own" ON public.daily_logs
  FOR DELETE USING (user_id = auth.uid());

-- ========== log_images ==========
CREATE POLICY "log_images_select_own" ON public.log_images
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "log_images_insert_own" ON public.log_images
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "log_images_update_own" ON public.log_images
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "log_images_delete_own" ON public.log_images
  FOR DELETE USING (user_id = auth.uid());

-- ========== log_history ==========
-- Read-only from app layer. Inserts come exclusively from the SECURITY DEFINER trigger.
CREATE POLICY "log_history_select_own" ON public.log_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.daily_logs d
      WHERE d.id = log_history.log_id AND d.user_id = auth.uid()
    )
  );
```

- [ ] **Step 2: Apply migration**

```powershell
npm run db:reset
```

Expected: clean apply.

- [ ] **Step 3: Commit**

```powershell
git add supabase/migrations/20260508000003_rls_policies.sql
git commit -m "feat(db): RLS policies with WITH CHECK on all user-scoped tables"
```

---

## Task 10: Integration Test — RLS Isolation

**Files:**
- Create: `tests/integration/rls.test.ts`
- Modify: `package.json` (add `test:integration` script)

This test proves user A cannot read, insert-as, update, or delete user B's plants.

- [ ] **Step 1: Add the test script to `package.json`**

```json
"test:integration": "vitest run tests/integration"
```

- [ ] **Step 2: Write the failing test**

Create `tests/integration/rls.test.ts`:

```typescript
import { describe, it, expect, beforeAll, afterAll } from "vitest"
import { createClient, SupabaseClient } from "@supabase/supabase-js"

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

async function makeUser(email: string): Promise<{ userId: string; client: SupabaseClient }> {
  const password = "test-password-123!"
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (createErr) throw createErr

  const client = createClient(SUPABASE_URL, ANON_KEY)
  const { error: signInErr } = await client.auth.signInWithPassword({ email, password })
  if (signInErr) throw signInErr

  return { userId: created.user.id, client }
}

describe("RLS isolation", () => {
  let userA: { userId: string; client: SupabaseClient }
  let userB: { userId: string; client: SupabaseClient }
  let plantA_id: string

  beforeAll(async () => {
    const stamp = Date.now()
    userA = await makeUser(`a-${stamp}@example.test`)
    userB = await makeUser(`b-${stamp}@example.test`)

    const { data, error } = await userA.client
      .from("plants")
      .insert({
        user_id: userA.userId,
        name: "A's Plant",
        genetic: "OG Kush",
        pot_size: "7L",
        origin: "seed",
      })
      .select()
      .single()
    if (error) throw error
    plantA_id = data.id
  })

  afterAll(async () => {
    await admin.auth.admin.deleteUser(userA.userId)
    await admin.auth.admin.deleteUser(userB.userId)
  })

  it("user B cannot SELECT user A's plant", async () => {
    const { data } = await userB.client.from("plants").select("*").eq("id", plantA_id)
    expect(data).toEqual([])
  })

  it("user B cannot INSERT a plant claiming user A's user_id", async () => {
    const { error } = await userB.client.from("plants").insert({
      user_id: userA.userId,
      name: "Spoofed",
      genetic: "X",
      pot_size: "7L",
      origin: "seed",
    })
    expect(error).not.toBeNull()
    expect(error?.message).toMatch(/row-level security|policy/i)
  })

  it("user B cannot UPDATE user A's plant", async () => {
    const { data, error } = await userB.client
      .from("plants")
      .update({ name: "Hacked" })
      .eq("id", plantA_id)
      .select()
    expect(error).toBeNull()
    expect(data).toEqual([])
  })

  it("user B cannot DELETE user A's plant", async () => {
    const { data } = await userB.client.from("plants").delete().eq("id", plantA_id).select()
    expect(data).toEqual([])

    const { data: stillThere } = await admin.from("plants").select("id").eq("id", plantA_id)
    expect(stillThere).toHaveLength(1)
  })
})
```

- [ ] **Step 3: Run the test**

```powershell
npm run test:integration
```

Expected: 4 tests pass. If any fail, the RLS policies have a gap — fix the migration in Task 9 and re-run `npm run db:reset` before continuing.

- [ ] **Step 4: Commit**

```powershell
git add tests/integration/rls.test.ts package.json
git commit -m "test(db): integration test verifying RLS isolation between users"
```

---

## Task 11: Schema Migration — Storage Bucket

**Files:**
- Create: `supabase/migrations/20260508000004_storage_bucket.sql`

- [ ] **Step 1: Write the migration**

```sql
-- supabase/migrations/20260508000004_storage_bucket.sql

INSERT INTO storage.buckets (id, name, public)
VALUES ('grow-images', 'grow-images', false)
ON CONFLICT (id) DO NOTHING;

-- Path layout: {user_id}/{plant_id}/{log_date}/{timestamp}.webp
-- First folder segment must equal the authenticated user's id.

CREATE POLICY "grow_images_select_own" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'grow-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "grow_images_insert_own" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'grow-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "grow_images_update_own" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'grow-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  ) WITH CHECK (
    bucket_id = 'grow-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "grow_images_delete_own" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'grow-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
```

- [ ] **Step 2: Apply migration**

```powershell
npm run db:reset
```

Expected: clean apply.

- [ ] **Step 3: Re-run RLS test**

```powershell
npm run test:integration
```

Expected: still 4 passing — no regressions.

- [ ] **Step 4: Commit**

```powershell
git add supabase/migrations/20260508000004_storage_bucket.sql
git commit -m "feat(db): private grow-images bucket with per-user path RLS"
```

---

## Task 12: Generate TypeScript Types

**Files:**
- Create: `src/lib/supabase/types.ts` (generated)

- [ ] **Step 1: Generate types**

```powershell
npm run db:types
```

Expected: `src/lib/supabase/types.ts` is created and contains a `Database` type with `plants`, `daily_logs`, `log_images`, `log_history` definitions.

- [ ] **Step 2: Verify TS compiles**

```powershell
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```powershell
git add src/lib/supabase/types.ts
git commit -m "chore: generate Supabase TypeScript types"
```

---

## Task 13: Supabase Browser Client

**Files:**
- Create: `src/lib/supabase/client.ts`, `src/lib/supabase/client.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/supabase/client.test.ts`:

```typescript
import { describe, it, expect, beforeEach } from "vitest"
import { createClient } from "./client"

describe("browser supabase client", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321"
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key"
  })

  it("returns a configured supabase client", () => {
    const client = createClient()
    expect(client).toBeDefined()
    expect(client.auth).toBeDefined()
    expect(typeof client.from).toBe("function")
  })
})
```

- [ ] **Step 2: Run the test, expect it to fail**

```powershell
npm test -- src/lib/supabase/client.test.ts
```

Expected: FAIL — `Cannot find module './client'`.

- [ ] **Step 3: Write the implementation**

Create `src/lib/supabase/client.ts`:

```typescript
import { createBrowserClient } from "@supabase/ssr"
import type { Database } from "./types"

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  )
}
```

- [ ] **Step 4: Run the test, expect it to pass**

```powershell
npm test -- src/lib/supabase/client.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/supabase/client.ts src/lib/supabase/client.test.ts
git commit -m "feat(supabase): browser client factory"
```

---

## Task 14: Supabase Server Client and Middleware Helper

**Files:**
- Create: `src/lib/supabase/server.ts`, `src/lib/supabase/middleware.ts`

There's no meaningful unit test surface for these — they wrap `cookies()` from Next.js, which is hard to mock and adds no value over the integration coverage we get later from the E2E auth flow (Task 24).

- [ ] **Step 1: Create `src/lib/supabase/server.ts`**

```typescript
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import type { Database } from "./types"

export function createClient() {
  const cookieStore = cookies()

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            )
          } catch {
            // Called from a Server Component — middleware will refresh on the next request.
          }
        },
      },
    },
  )
}
```

- [ ] **Step 2: Create `src/lib/supabase/middleware.ts`**

```typescript
import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import type { Database } from "./types"

const PUBLIC_PATHS = ["/login", "/register", "/auth"]

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          )
        },
      },
    },
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const path = request.nextUrl.pathname
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`))

  if (!user && !isPublic) {
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    return NextResponse.redirect(url)
  }

  if (user && (path === "/login" || path === "/register")) {
    const url = request.nextUrl.clone()
    url.pathname = "/dashboard"
    return NextResponse.redirect(url)
  }

  return response
}
```

- [ ] **Step 3: Verify TS compiles**

```powershell
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```powershell
git add src/lib/supabase/server.ts src/lib/supabase/middleware.ts
git commit -m "feat(supabase): server client and middleware session helper"
```

---

## Task 15: Next.js Root Middleware

**Files:**
- Create: `src/middleware.ts`

- [ ] **Step 1: Create `src/middleware.ts`**

```typescript
import type { NextRequest } from "next/server"
import { updateSession } from "@/lib/supabase/middleware"

export async function middleware(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
}
```

- [ ] **Step 2: Commit**

```powershell
git add src/middleware.ts
git commit -m "feat(auth): root middleware enforcing auth on app routes"
```

---

## Task 16: Initialize shadcn/ui with Dark Theme

**Files:**
- Create: `components.json`, `src/components/ui/button.tsx`, `src/components/ui/input.tsx`, `src/components/ui/label.tsx`, `src/lib/utils.ts`
- Modify: `src/app/globals.css`, `tailwind.config.ts`

- [ ] **Step 1: Run shadcn init**

```powershell
npx shadcn@latest init -d
```

This non-interactive flag uses defaults: New York style, neutral base, CSS vars. It writes `components.json`, `src/lib/utils.ts`, and updates `globals.css` and `tailwind.config.ts`.

- [ ] **Step 2: Add starter components**

```powershell
npx shadcn@latest add button input label
```

Expected: `src/components/ui/button.tsx`, `input.tsx`, `label.tsx` created.

- [ ] **Step 3: Force dark mode by default**

Open `src/app/layout.tsx` and add `className="dark"` to the `<html>` tag:

```tsx
<html lang="en" className="dark">
```

- [ ] **Step 4: Override theme tokens for the GrowLog palette**

In `src/app/globals.css`, replace the `.dark { ... }` block with:

```css
.dark {
  --background: 215 28% 7%;          /* #0d1117 */
  --foreground: 210 20% 98%;
  --card: 215 28% 9%;
  --card-foreground: 210 20% 98%;
  --popover: 215 28% 9%;
  --popover-foreground: 210 20% 98%;
  --primary: 142 71% 45%;            /* #16a34a */
  --primary-foreground: 210 20% 98%;
  --secondary: 215 14% 14%;
  --secondary-foreground: 210 20% 98%;
  --muted: 215 14% 14%;
  --muted-foreground: 215 14% 65%;
  --accent: 142 76% 65%;             /* #4ade80 */
  --accent-foreground: 215 28% 7%;
  --destructive: 0 72% 51%;
  --destructive-foreground: 210 20% 98%;
  --border: 215 14% 18%;
  --input: 215 14% 18%;
  --ring: 142 71% 45%;
  --radius: 1rem;
}
```

- [ ] **Step 5: Verify build**

```powershell
npm run build
```

Expected: build succeeds.

- [ ] **Step 6: Commit**

```powershell
git add .
git commit -m "feat(ui): shadcn/ui with dark GrowLog palette"
```

---

## Task 17: Constants

**Files:**
- Create: `src/lib/constants/symptoms.ts`, `src/lib/constants/water-types.ts`, `src/lib/constants/phases.ts`

- [ ] **Step 1: Create `src/lib/constants/symptoms.ts`**

```typescript
export const STRESS_SYMPTOMS = [
  "Wind burn",
  "Light stress",
  "Heat stress",
  "Overwatering",
  "Underwatering",
  "Root bound",
  "pH fluctuation",
  "Transplant shock",
] as const
export type StressSymptom = (typeof STRESS_SYMPTOMS)[number]

export const EXCESSES = [
  "Nitrogen (N)",
  "Phosphorus (P)",
  "Potassium (K)",
  "Calcium (Ca)",
  "Magnesium (Mg)",
  "Iron (Fe)",
  "Boron (B)",
  "Zinc (Zn)",
] as const
export type Excess = (typeof EXCESSES)[number]

export const DEFICIENCIES = [
  "Nitrogen (N)",
  "Phosphorus (P)",
  "Potassium (K)",
  "Calcium (Ca)",
  "Magnesium (Mg)",
  "Sulfur (S)",
  "Iron (Fe)",
  "Manganese (Mn)",
  "Boron (B)",
  "Zinc (Zn)",
  "Copper (Cu)",
] as const
export type Deficiency = (typeof DEFICIENCIES)[number]
```

- [ ] **Step 2: Create `src/lib/constants/water-types.ts`**

```typescript
export const WATER_TYPES = [
  { value: "sweet", label: "Dulce (corriente)" },
  { value: "distilled", label: "Destilada" },
  { value: "osmosis", label: "Ósmosis inversa" },
  { value: "tap", label: "Sin filtrar" },
] as const

export type WaterType = (typeof WATER_TYPES)[number]["value"]
```

- [ ] **Step 3: Create `src/lib/constants/phases.ts`**

```typescript
export const GROWTH_PHASES = [
  { value: "seedling", label: "Plántula" },
  { value: "vegetative", label: "Vegetativa" },
  { value: "flowering", label: "Floración" },
  { value: "curing", label: "Curado" },
  { value: "harvested", label: "Cosechada" },
] as const

export type GrowthPhase = (typeof GROWTH_PHASES)[number]["value"]
```

- [ ] **Step 4: Commit**

```powershell
git add src/lib/constants/
git commit -m "feat: domain catalogs (symptoms, water types, growth phases)"
```

---

## Task 18: Auth Schemas

**Files:**
- Create: `src/lib/schemas/auth.schema.ts`, `src/lib/schemas/auth.schema.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/schemas/auth.schema.test.ts`:

```typescript
import { describe, it, expect } from "vitest"
import { loginSchema, registerSchema } from "./auth.schema"

describe("loginSchema", () => {
  it("accepts a valid email and 8+ char password", () => {
    const result = loginSchema.safeParse({ email: "user@example.com", password: "12345678" })
    expect(result.success).toBe(true)
  })

  it("rejects an invalid email", () => {
    const result = loginSchema.safeParse({ email: "not-an-email", password: "12345678" })
    expect(result.success).toBe(false)
  })

  it("rejects passwords shorter than 8 chars", () => {
    const result = loginSchema.safeParse({ email: "user@example.com", password: "short" })
    expect(result.success).toBe(false)
  })
})

describe("registerSchema", () => {
  it("requires password and confirmPassword to match", () => {
    const result = registerSchema.safeParse({
      email: "user@example.com",
      password: "12345678",
      confirmPassword: "12345678",
    })
    expect(result.success).toBe(true)
  })

  it("rejects mismatched passwords", () => {
    const result = registerSchema.safeParse({
      email: "user@example.com",
      password: "12345678",
      confirmPassword: "different",
    })
    expect(result.success).toBe(false)
  })
})
```

- [ ] **Step 2: Run, expect failure**

```powershell
npm test -- src/lib/schemas/auth.schema.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Write the schema**

Create `src/lib/schemas/auth.schema.ts`:

```typescript
import { z } from "zod"

export const loginSchema = z.object({
  email: z.string().email("Email inválido"),
  password: z.string().min(8, "Mínimo 8 caracteres"),
})
export type LoginInput = z.infer<typeof loginSchema>

export const registerSchema = z
  .object({
    email: z.string().email("Email inválido"),
    password: z.string().min(8, "Mínimo 8 caracteres"),
    confirmPassword: z.string().min(8),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Las contraseñas no coinciden",
    path: ["confirmPassword"],
  })
export type RegisterInput = z.infer<typeof registerSchema>
```

- [ ] **Step 4: Run, expect pass**

```powershell
npm test -- src/lib/schemas/auth.schema.test.ts
```

Expected: 5 tests pass.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/schemas/
git commit -m "feat(auth): zod schemas for login and register"
```

---

## Task 19: Bottom Nav and App Shell Layout

**Files:**
- Create: `src/components/layout/bottom-nav.tsx`, `src/components/layout/app-header.tsx`, `src/components/layout/bottom-nav.test.tsx`, `src/app/(app)/layout.tsx`

- [ ] **Step 1: Write the failing test for bottom-nav**

Create `src/components/layout/bottom-nav.test.tsx`:

```tsx
import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { BottomNav } from "./bottom-nav"

describe("BottomNav", () => {
  it("renders Inicio and Historial links", () => {
    render(<BottomNav />)
    expect(screen.getByRole("link", { name: /inicio/i })).toHaveAttribute("href", "/dashboard")
    expect(screen.getByRole("link", { name: /historial/i })).toHaveAttribute("href", "/history")
  })
})
```

- [ ] **Step 2: Run, expect failure**

```powershell
npm test -- src/components/layout/bottom-nav.test.tsx
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement `BottomNav`**

Create `src/components/layout/bottom-nav.tsx`:

```tsx
import Link from "next/link"
import { Home, ClipboardList } from "lucide-react"

export function BottomNav() {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-background/95 backdrop-blur">
      <ul className="grid grid-cols-2 h-16 max-w-md mx-auto">
        <li>
          <Link
            href="/dashboard"
            className="flex flex-col items-center justify-center gap-1 h-full text-xs text-muted-foreground hover:text-foreground"
          >
            <Home className="h-5 w-5" aria-hidden />
            Inicio
          </Link>
        </li>
        <li>
          <Link
            href="/history"
            className="flex flex-col items-center justify-center gap-1 h-full text-xs text-muted-foreground hover:text-foreground"
          >
            <ClipboardList className="h-5 w-5" aria-hidden />
            Historial
          </Link>
        </li>
      </ul>
    </nav>
  )
}
```

- [ ] **Step 4: Run, expect pass**

```powershell
npm test -- src/components/layout/bottom-nav.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Implement `AppHeader`**

Create `src/components/layout/app-header.tsx`:

```tsx
import Link from "next/link"
import { Plus } from "lucide-react"

export function AppHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
      <div className="max-w-md mx-auto h-14 flex items-center justify-between px-4">
        <Link href="/dashboard" className="font-bold text-lg">
          🌿 GrowLog
        </Link>
        <Link
          href="/plants/new"
          aria-label="Nueva planta"
          className="inline-flex items-center justify-center h-9 w-9 rounded-full bg-primary text-primary-foreground"
        >
          <Plus className="h-5 w-5" aria-hidden />
        </Link>
      </div>
    </header>
  )
}
```

- [ ] **Step 6: Implement the (app) layout**

Create `src/app/(app)/layout.tsx`:

```tsx
import { AppHeader } from "@/components/layout/app-header"
import { BottomNav } from "@/components/layout/bottom-nav"

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh flex flex-col">
      <AppHeader />
      <main className="flex-1 max-w-md w-full mx-auto px-4 pt-4 pb-24">{children}</main>
      <BottomNav />
    </div>
  )
}
```

- [ ] **Step 7: Commit**

```powershell
git add src/components/layout/ src/app/\(app\)/layout.tsx
git commit -m "feat(ui): mobile app shell with header and bottom nav"
```

> Note: on PowerShell the parentheses in `(app)` need quoting — use `git add 'src/app/(app)/layout.tsx'` if the unquoted form fails.

---

## Task 20: Login Page

**Files:**
- Create: `src/app/(auth)/layout.tsx`, `src/app/(auth)/login/page.tsx`

- [ ] **Step 1: Create the (auth) layout**

Create `src/app/(auth)/layout.tsx`:

```tsx
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <h1 className="text-3xl font-bold text-center">🌿 GrowLog</h1>
        {children}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Create the login page**

Create `src/app/(auth)/login/page.tsx`:

```tsx
"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { loginSchema, type LoginInput } from "@/lib/schemas/auth.schema"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function LoginPage() {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) })

  async function onSubmit(values: LoginInput) {
    setServerError(null)
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword(values)
    if (error) {
      setServerError(error.message)
      return
    }
    router.push("/dashboard")
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" {...register("email")} />
        {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Contraseña</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          {...register("password")}
        />
        {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
      </div>
      {serverError && <p className="text-sm text-destructive">{serverError}</p>}
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "Entrando..." : "Entrar"}
      </Button>
      <p className="text-sm text-center text-muted-foreground">
        ¿No tenés cuenta?{" "}
        <Link href="/register" className="text-primary underline">
          Registrate
        </Link>
      </p>
    </form>
  )
}
```

- [ ] **Step 3: Verify build**

```powershell
npm run build
```

Expected: build succeeds.

- [ ] **Step 4: Commit**

```powershell
git add 'src/app/(auth)'
git commit -m "feat(auth): login page with rhf + zod"
```

---

## Task 21: Register Page

**Files:**
- Create: `src/app/(auth)/register/page.tsx`

- [ ] **Step 1: Create the register page**

```tsx
"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { registerSchema, type RegisterInput } from "@/lib/schemas/auth.schema"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function RegisterPage() {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) })

  async function onSubmit(values: RegisterInput) {
    setServerError(null)
    const supabase = createClient()
    const { error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
    })
    if (error) {
      setServerError(error.message)
      return
    }
    router.push("/dashboard")
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" {...register("email")} />
        {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Contraseña</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          {...register("password")}
        />
        {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirmPassword">Confirmar contraseña</Label>
        <Input
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          {...register("confirmPassword")}
        />
        {errors.confirmPassword && (
          <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>
        )}
      </div>
      {serverError && <p className="text-sm text-destructive">{serverError}</p>}
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "Creando cuenta..." : "Crear cuenta"}
      </Button>
      <p className="text-sm text-center text-muted-foreground">
        ¿Ya tenés cuenta?{" "}
        <Link href="/login" className="text-primary underline">
          Entrá
        </Link>
      </p>
    </form>
  )
}
```

- [ ] **Step 2: Disable email confirmation in local Supabase**

For local dev, edit `supabase/config.toml` and set:

```toml
[auth.email]
enable_confirmations = false
```

Restart local stack:

```powershell
npm run db:stop
npm run db:start
```

- [ ] **Step 3: Commit**

```powershell
git add 'src/app/(auth)/register' supabase/config.toml
git commit -m "feat(auth): register page; disable email confirm for local dev"
```

---

## Task 22: Sign-Out Route

**Files:**
- Create: `src/app/auth/signout/route.ts`

- [ ] **Step 1: Create the route handler**

```typescript
import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: Request) {
  const supabase = createClient()
  await supabase.auth.signOut()
  const url = new URL("/login", request.url)
  return NextResponse.redirect(url, { status: 303 })
}
```

- [ ] **Step 2: Commit**

```powershell
git add src/app/auth
git commit -m "feat(auth): POST /auth/signout route"
```

---

## Task 23: Dashboard Placeholder and Root Redirect

**Files:**
- Create: `src/app/(app)/dashboard/page.tsx`
- Modify: `src/app/page.tsx`

The dashboard is a placeholder in Phase 1 — just enough to verify auth works end-to-end. Phase 2 replaces it with PlantCards.

- [ ] **Step 1: Create the dashboard placeholder**

Create `src/app/(app)/dashboard/page.tsx`:

```tsx
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"

export default async function DashboardPage() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  return (
    <div className="space-y-6">
      <section>
        <h2 className="text-2xl font-bold">Tus plantas</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Aún no agregaste plantas. (UI completa: Phase 2)
        </p>
      </section>
      <section className="space-y-2 text-sm">
        <p className="text-muted-foreground">Sesión: {user?.email}</p>
        <form action="/auth/signout" method="post">
          <Button type="submit" variant="secondary">
            Cerrar sesión
          </Button>
        </form>
      </section>
    </div>
  )
}
```

- [ ] **Step 2: Replace `src/app/page.tsx` with a redirect**

Overwrite the create-next-app starter:

```tsx
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

export default async function RootPage() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  redirect(user ? "/dashboard" : "/login")
}
```

- [ ] **Step 3: Verify build**

```powershell
npm run build
```

Expected: builds cleanly. No more starter Next.js page.

- [ ] **Step 4: Commit**

```powershell
git add 'src/app/(app)/dashboard' src/app/page.tsx
git commit -m "feat(app): dashboard placeholder and root auth-aware redirect"
```

---

## Task 24: E2E Smoke Test — Auth Flow

**Files:**
- Create: `tests/e2e/auth.spec.ts`

This test exercises register → land on dashboard → sign out → land on login.

- [ ] **Step 1: Write the failing test**

```typescript
import { test, expect } from "@playwright/test"

test("user can register, see dashboard, and sign out", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.test`
  const password = "test-password-123!"

  await page.goto("/register")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Contraseña", { exact: true }).fill(password)
  await page.getByLabel("Confirmar contraseña").fill(password)
  await page.getByRole("button", { name: /crear cuenta/i }).click()

  await page.waitForURL("**/dashboard")
  await expect(page.getByText("Tus plantas")).toBeVisible()
  await expect(page.getByText(email)).toBeVisible()

  await page.getByRole("button", { name: /cerrar sesión/i }).click()
  await page.waitForURL("**/login")
  await expect(page.getByRole("button", { name: /entrar/i })).toBeVisible()
})

test("redirects unauthenticated users from /dashboard to /login", async ({ page }) => {
  await page.goto("/dashboard")
  await page.waitForURL("**/login")
})
```

- [ ] **Step 2: Run the test**

Make sure local Supabase is running (`npm run db:start`), then:

```powershell
npm run test:e2e
```

Expected: 2 tests pass. Playwright will start `npm run dev` automatically.

- [ ] **Step 3: Commit**

```powershell
git add tests/e2e/auth.spec.ts
git commit -m "test(e2e): auth smoke flow (register, dashboard, signout, redirect)"
```

---

## Definition of Done

Phase 1 is complete when **all** of the following hold:

- [ ] `npm run build` succeeds with zero warnings or errors.
- [ ] `npx tsc --noEmit` has no errors.
- [ ] `npm test` (unit) passes.
- [ ] `npm run test:integration` (RLS) passes — 4 tests.
- [ ] `npm run test:e2e` (Playwright) passes — 2 tests.
- [ ] Manually: open `http://localhost:3000`, register a new user, see the dashboard, sign out, return to login. Then try to visit `/dashboard` while logged out → redirected to `/login`.
- [ ] All migrations apply cleanly via `npm run db:reset` from a fresh state.
- [ ] Git log shows one commit per task (24 commits beyond the initial scaffold).

If any item fails, fix the failing task before declaring Phase 1 done. Do not paper over with skipped tests.

---

## Hand-off Notes for Phase 2

Phase 2 will build Plants CRUD. The foundation it inherits:

- `plants` table with `growth_phase` and `phase_started_at` ready to use.
- `(app)` layout already has the `+` button in the header pointing to `/plants/new` — Phase 2 implements that route.
- Dashboard placeholder is the natural mount point for the PlantCard list.
- Browser and server Supabase clients are stable; Phase 2 should use them, never construct new ones.
- RLS is proven by integration test — Phase 2 should add similar tests when introducing new tables/policies (none expected in Phase 2).
