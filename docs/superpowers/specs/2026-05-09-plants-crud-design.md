# GrowLog — Phase 2: Plants CRUD Design

**Status:** Draft for review.
**Predecessor:** `docs/superpowers/plans/2026-05-08-foundation.md` (Phase 1: Foundation, complete).
**Successor:** Phase 3 — Daily Log form (out of scope here).

---

## 1. Goal

Let an authenticated user manage their plants: create a new plant, see all their plants on the dashboard, view a single plant's details, edit a plant's static fields, and advance a plant's growth phase one step at a time.

## 2. Scope

### In scope

- Create plant (`/plants/new`).
- List plants on the dashboard, replacing the Phase 1 placeholder.
- Plant detail page (`/plants/[id]`).
- Edit plant fields (`/plants/[id]/edit`) — name, genetic, pot_size, description, supplier, origin.
- Advance growth phase one step (forward-only) from the detail page.

### Out of scope

- Delete or archive (`is_active`). Plants are always created with `is_active = true`. The column stays in the schema; the UI for it lands later.
- Plant cover photo. The storage bucket exists from Phase 1 but is not used in Phase 2.
- Daily-log UI of any kind, including stubs or empty states on the detail page.
- Phase history (`plant_phase_history` table). Phase advance overwrites `growth_phase` and `phase_started_at` in place.
- Backwards phase movement (e.g., flowering → vegetative). The action only moves to the next phase in the canonical order.

## 3. Decisions and rationale

| Decision | Choice | Why |
|---|---|---|
| Operations | Create + Read + Update | Delete is rare and risky (cascades to logs/images). Defer until users are actually creating data worth deleting. |
| Phase changes | Dedicated "Advance phase" action, not part of the edit form | Phase changes are events, not data corrections. Separating them keeps the edit form pure metadata and prevents accidental phase resets when the user just wanted to fix a typo. |
| Phase direction | Forward-only, one step at a time | Removes accidental misclicks. Mistake recovery is "click forward to where you actually are" — acceptable given how infrequent the action is. |
| Phase history | Not tracked | Adds a table + RLS for a feature that has no consumer in Phase 2 or 3. Can be added later without migrating existing data (the *current* phase is always known). |
| Plant cover photo | None in Phase 2 | Image upload is its own phase. Avoid bringing `browser-image-compression` and signed-URL generation into a CRUD-only milestone. |
| Detail page extras | None | No fake "Daily logs coming soon" sections. Ship a clean, finished Phase 2 page; Phase 3 will mount its UI on the existing plant detail. |
| Mutation pattern | Server Actions | Server-side Zod validation, single source of truth for business rules (e.g., `phase_started_at` on phase advance), `revalidatePath` for precise cache invalidation, progressive enhancement. |

## 4. Architecture

### 4.1 Layering

- **Server Components** for read paths: dashboard list, plant detail, edit-page initial load. They use `lib/supabase/server.ts` and run on the server with the user's session.
- **Client Components** only for forms and confirmations: `PlantForm` (used by both new and edit), `AdvancePhaseButton`. Rendered as small leaves inside their parent Server Component page.
- **Server Actions** for all writes, in `src/app/(app)/plants/_actions.ts`. Leading underscore prevents Next from routing the folder. Each action is a `"use server"` async function: validates input with Zod, calls Supabase via the server client, revalidates affected paths, and either returns a typed error state (for in-place form errors) or redirects.
- **Zod schemas** in `src/lib/schemas/plant.schema.ts`. Both the client form (`react-hook-form` + `zodResolver`) and the server action validate against the same schema. The client check is UX; the server check is the security boundary.

### 4.2 Why this layering

- The dashboard, list, and detail pages need no client interactivity beyond navigation links — making them Server Components avoids unnecessary client bundles and lets us read with the authenticated server Supabase client (RLS does the filtering for free).
- Forms need React Hook Form for field-level validation feedback; that requires a Client Component. But form *submission* goes to a Server Action, so the actual write — and the source of truth for validation — is on the server.
- Mutations don't construct Supabase clients in components. They go through Server Actions, which use `lib/supabase/server.ts`. UI never imports `supabase-js` directly outside that folder. (Same rule from Phase 1.)

### 4.3 Data flow — example: create plant

1. User opens `/plants/new` (Server Component renders the page shell + `<PlantForm mode="create">`).
2. User fills the form. RHF validates against `plantCreateSchema` on blur/submit.
3. On submit, RHF calls the server action `createPlant(formData)` via `useFormState`.
4. The action re-validates with `plantCreateSchema` (defense in depth), inserts via the server Supabase client (RLS enforces `user_id = auth.uid()`), then `revalidatePath('/dashboard')` and `redirect('/plants/[id]')`.
5. If validation fails server-side, the action returns `{ error: { fieldErrors, formError } }` and the form renders messages inline.

### 4.4 Data flow — example: advance phase

1. Detail page renders an `<AdvancePhaseButton currentPhase={...} plantId={...} />`.
2. Button is hidden when `growth_phase === 'harvested'` (terminal state).
3. Click triggers a `useFormState`-bound server action `advancePlantPhase(plantId)`.
4. Server action: re-fetches the plant (via RLS-scoped server client) to get the current phase fresh — guards against a stale UI; computes the next phase from the canonical order; `UPDATE plants SET growth_phase = ?, phase_started_at = CURRENT_DATE WHERE id = ?`. The `set_updated_at` trigger from Phase 1 bumps `updated_at` automatically.
5. `revalidatePath('/dashboard')` and `revalidatePath('/plants/[id]')`.

## 5. Files

### New

```
src/
├── app/(app)/plants/
│   ├── _actions.ts                       (server actions)
│   ├── new/page.tsx                      (Server Component shell)
│   └── [id]/
│       ├── page.tsx                      (detail, Server Component)
│       └── edit/page.tsx                 (Server Component shell)
├── components/plants/
│   ├── plant-form.tsx                    (Client Component, RHF + zodResolver)
│   ├── plant-form.test.tsx
│   ├── plant-card.tsx                    (Server Component)
│   ├── plant-status-badge.tsx            (Server Component)
│   ├── advance-phase-button.tsx          (Client Component)
│   └── advance-phase-button.test.tsx
└── lib/
    ├── schemas/
    │   ├── plant.schema.ts
    │   └── plant.schema.test.ts
    └── plants/
        ├── phases.ts                     (canonical order + nextPhase helper)
        └── phases.test.ts
```

### Modified

- `src/app/(app)/dashboard/page.tsx` — replace the Phase 1 placeholder text with a list of `PlantCard` (or an empty-state CTA when none).
- `src/app/(app)/layout.tsx` — no change. The `+` button in the header already points to `/plants/new`.
- `tests/integration/rls.test.ts` — extended with two cases: user B cannot UPDATE user A's plant (already covered) plus user B cannot advance user A's plant phase (the action runs server-side but uses the user's RLS-scoped client). If the existing UPDATE test already covers this transitively, we add a one-liner assertion specific to phase advance.

### Not touched

- No new migrations. Schema, RLS, triggers, and bucket policies are all reused.
- `lib/supabase/*` — already final.
- Auth pages, middleware, app shell — unchanged.

## 6. Components

### 6.1 `PlantForm` (Client)

```
mode: "create" | "edit"
defaultValues?: PlantFormValues   (required when mode === "edit")
action: ServerAction
```

- One component, two modes. `mode="create"` posts to `createPlant`; `mode="edit"` posts to `updatePlant.bind(null, plantId)`.
- Fields: name (required), genetic (required), pot_size (required, free text — "7L", "20L"), origin (required, radio: seed / clone), description (optional textarea), supplier (optional).
- On create, `growth_phase` is omitted from both the form and the insert payload — the database `DEFAULT 'seedling'` from the Phase 1 migration applies. Reasoning: the advance-phase action is the only way to change phase; allowing it in the form would contradict the "phase changes are events" decision.
- Submission via `useFormState` so both server-returned errors and pending state are accessible without bespoke fetch handling.

### 6.2 `PlantCard` (Server)

```
plant: Pick<Plant, "id" | "name" | "genetic" | "pot_size" | "growth_phase" | "phase_started_at" | "updated_at">
```

- Wrapped in a Next `<Link href={'/plants/${plant.id}'}>`.
- Shows: emoji + name (top), `genetic · pot_size`, `<PlantStatusBadge phase={...} />`, "En esta fase: N días" (computed from `phase_started_at`).
- Tailwind classes follow existing conventions (rounded-2xl card, dark theme tokens from Phase 1).

### 6.3 `PlantStatusBadge` (Server)

```
phase: GrowthPhase
```

Translates the phase to a Spanish label + color token (uses the GrowLog palette already in `globals.css`):

| phase | label | color token |
|---|---|---|
| seedling | Plántula | `--accent` (verde claro) |
| vegetative | Vegetativa | `--primary` |
| flowering | Floración | `--accent` (warm variant via opacity) |
| curing | Curado | `--muted-foreground` |
| harvested | Cosechada | `--muted` |

Phase-to-label mapping reuses `GROWTH_PHASES` from `src/lib/constants/phases.ts` (already exists). The color mapping lives inside the badge component — small and local.

### 6.4 `AdvancePhaseButton` (Client)

```
plantId: string
currentPhase: GrowthPhase
```

- Computes `nextPhase` from `currentPhase` via `lib/plants/phases.ts`.
- Renders nothing if `currentPhase === 'harvested'` (terminal state — no harvested → ? transition).
- Otherwise renders a `<Button>` labeled `Pasar a {label(nextPhase)}` that submits a `<form action={advancePlantPhase.bind(null, plantId)}>`.
- A `window.confirm` dialog prompts "¿Pasar la planta a fase {label}?" before submission. We use the native confirm in Phase 2 — a custom shadcn `<AlertDialog>` is nicer but adds a component install just for one dialog. Acceptable trade-off.

## 7. Validation

### 7.1 `src/lib/schemas/plant.schema.ts`

```ts
import { z } from "zod"

const POT_SIZE_RX = /^\s*\d+(\.\d+)?\s*(L|ml)\s*$/i  // "7L", "20L", "1.5L", "500ml"

export const plantCreateSchema = z.object({
  name:        z.string().trim().min(1, "Nombre requerido").max(60),
  genetic:     z.string().trim().min(1, "Genética requerida").max(60),
  pot_size:    z.string().trim().regex(POT_SIZE_RX, 'Formato: "7L", "20L", "500ml"').max(20),
  origin:      z.enum(["seed", "clone"], { message: "Origen requerido" }),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  supplier:    z.string().trim().max(60).optional().or(z.literal("")),
})

export const plantUpdateSchema = plantCreateSchema   // same shape; phase is updated via a separate action
export type PlantInput = z.infer<typeof plantCreateSchema>
```

### 7.2 Server-side enforcement

- Both server actions parse the incoming `FormData` via `Object.fromEntries` then `plantCreateSchema.safeParse(...)`. On `success: false`, the action returns `{ error: { fieldErrors: result.error.flatten().fieldErrors } }`.
- `growth_phase` and `phase_started_at` are server-side defaults on create — not accepted from the form. `updatePlant` ignores them entirely (the schema doesn't include them).

## 8. Phase progression

### 8.1 `src/lib/plants/phases.ts`

```ts
import type { GrowthPhase } from "@/lib/constants/phases"

export const PHASE_ORDER: GrowthPhase[] = [
  "seedling", "vegetative", "flowering", "curing", "harvested",
]

export function nextPhase(current: GrowthPhase): GrowthPhase | null {
  const idx = PHASE_ORDER.indexOf(current)
  if (idx < 0 || idx === PHASE_ORDER.length - 1) return null
  return PHASE_ORDER[idx + 1]
}
```

### 8.2 `advancePlantPhase` action

Pseudo:

```ts
"use server"
export async function advancePlantPhase(plantId: string) {
  const supabase = createClient()
  const { data: plant, error: readErr } = await supabase
    .from("plants").select("growth_phase").eq("id", plantId).single()
  if (readErr || !plant) return { error: "Planta no encontrada" }

  const next = nextPhase(plant.growth_phase)
  if (!next) return { error: "La planta ya está en la fase final" }

  const { error: updErr } = await supabase
    .from("plants")
    .update({ growth_phase: next, phase_started_at: new Date().toISOString().slice(0, 10) })
    .eq("id", plantId)
  if (updErr) return { error: updErr.message }

  revalidatePath("/dashboard")
  revalidatePath(`/plants/${plantId}`)
  return { ok: true }
}
```

RLS makes the `.eq("id", plantId)` safe — even if a malicious caller passes another user's id, the row simply won't match. We don't add an explicit `user_id` check in app code.

## 9. Error handling

| Surface | Strategy |
|---|---|
| Field-level validation | Returned in `error.fieldErrors`, rendered inline by `PlantForm`. |
| Form-level errors (e.g., DB write failed) | Returned as `error.formError`, rendered as a `<p role="alert">` above the submit button — same pattern as the Phase 1 auth pages. |
| Plant not found on detail/edit | The Server Component calls `notFound()` from `next/navigation`. Renders the framework's not-found UI. RLS makes "not yours" indistinguishable from "doesn't exist", which is the desired posture. |
| Network/Supabase outage | Bubbles up as `formError`. We don't add retries in Phase 2. |
| Stale phase advance (user opens detail, leaves it open, plant changes elsewhere) | The action re-reads the current phase before computing next, so a stale client doesn't double-advance. |

## 10. Testing strategy

### 10.1 Unit (Vitest + RTL)

- `lib/schemas/plant.schema.test.ts` — accepts valid input, rejects each required field missing, rejects bad pot_size, accepts optional fields empty.
- `lib/plants/phases.test.ts` — `nextPhase` returns the expected next for each non-terminal phase, returns `null` for `harvested`, returns `null` for an unknown value.
- `components/plants/plant-form.test.tsx` — renders all fields; in `mode="edit"` the inputs reflect `defaultValues`; submitting an empty form shows the schema errors; the submit button is disabled while `pending`.
- `components/plants/advance-phase-button.test.tsx` — renders nothing when `currentPhase="harvested"`; renders `Pasar a Vegetativa` when `currentPhase="seedling"`.

Server actions themselves are not unit-tested in isolation. Their security-relevant behavior (RLS) is covered by the integration test below; their happy path is covered by the E2E test.

### 10.2 Integration (Vitest, runs against local Supabase)

Extend `tests/integration/rls.test.ts` by adding one assertion to the existing "user B cannot UPDATE user A's plant" test: after the rejected update, also verify that user A's plant still has its original `growth_phase`. This proves that the phase-advance code path — same shape as a regular UPDATE — is also covered by RLS without writing a duplicate test that would only exercise the same policy.

### 10.3 E2E (Playwright)

New file `tests/e2e/plants.spec.ts`:

1. **Create + see on dashboard:** register, click `+`, fill the form, submit, land on detail page, navigate back to `/dashboard`, see the new plant card.
2. **Edit:** open detail, click edit, change `name`, save, verify the new name on detail and on dashboard.
3. **Advance phase:** create a plant (defaults to seedling), open detail, click "Pasar a Vegetativa", accept confirm, verify badge now reads "Vegetativa".

Keeps the existing two auth tests — they don't need to change.

## 11. Definition of done

- `npm run build` passes with zero warnings.
- `npx tsc --noEmit` passes.
- `npm test` passes (existing + new unit tests).
- `npm run test:integration` passes (existing 4 + any added phase-advance assertion).
- `npm run test:e2e` passes (existing 2 + 3 new plant tests = 5 total).
- Manually: register, create three plants with different origins, edit one, advance one through every phase to harvested, verify the advance button disappears.
- Git log shows one commit per task per the (later) implementation plan's task list.

## 12. Hand-off to Phase 3

Phase 3 (Daily Log form) inherits:

- `/plants/[id]/page.tsx` — Phase 3 mounts the daily-log timeline and "Add log today" CTA on this page.
- `PlantStatusBadge` and `PlantCard` — usable as-is to surface log status (e.g., "logged today" indicator can be a sibling of the badge).
- `_actions.ts` pattern — Phase 3 follows the same Server Action layout for log mutations.
- `lib/plants/phases.ts` — daily logs may want to reference the current phase but won't change it.

What Phase 3 will need to add: `daily_logs` form, image uploader, log timeline, and corresponding RLS test cases.
