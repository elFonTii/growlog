# GrowLog — Phase 2: Plants CRUD Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let an authenticated user create plants, see them on the dashboard, view a plant's details, edit a plant's static fields, and advance a plant's growth phase one step at a time.

**Architecture:** Server Components handle all reads (dashboard list, plant detail, edit page initial data) using `lib/supabase/server.ts`. Client Components are limited to forms and the advance-phase button. All writes go through Server Actions in `src/app/(app)/plants/_actions.ts` — they validate with the same Zod schema the client form uses, write through the user's RLS-scoped server Supabase client, and call `revalidatePath` to invalidate caches. No new migrations or RLS policies; Phase 1's schema covers everything.

**Tech Stack:** Next.js 14 (App Router, Server Actions), TypeScript, Tailwind, shadcn/ui, Zod, React Hook Form (`useFormState` for action submissions), Supabase JS via `@supabase/ssr`, Vitest + React Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-05-09-plants-crud-design.md`

**Out of scope (deferred):** Delete/archive UI, plant cover photos, daily-log UI, phase history table, backwards phase movement.

---

## File Structure

```
D:/@ffontana/growlog/
├── src/
│   ├── app/(app)/
│   │   ├── dashboard/page.tsx                    (modified — replace placeholder with PlantCard list)
│   │   └── plants/
│   │       ├── _actions.ts                       (new — server actions)
│   │       ├── new/page.tsx                      (new — Server Component shell)
│   │       └── [id]/
│   │           ├── page.tsx                      (new — detail, Server Component)
│   │           └── edit/page.tsx                 (new — Server Component shell)
│   ├── components/plants/
│   │   ├── plant-form.tsx                        (new — Client Component)
│   │   ├── plant-form.test.tsx                   (new)
│   │   ├── plant-card.tsx                        (new — Server Component)
│   │   ├── plant-status-badge.tsx                (new — Server Component)
│   │   ├── advance-phase-button.tsx              (new — Client Component)
│   │   └── advance-phase-button.test.tsx         (new)
│   └── lib/
│       ├── schemas/
│       │   ├── plant.schema.ts                   (new)
│       │   └── plant.schema.test.ts              (new)
│       └── plants/
│           ├── phases.ts                         (new — nextPhase helper)
│           └── phases.test.ts                    (new)
└── tests/
    ├── integration/
    │   └── rls.test.ts                           (modified — extend the UPDATE test with growth_phase assertion)
    └── e2e/
        └── plants.spec.ts                        (new)
```

**File responsibilities:**
- `lib/plants/phases.ts` — pure helper. Knows only the canonical phase order. No DB, no React.
- `lib/schemas/plant.schema.ts` — single Zod source of truth, imported by `plant-form.tsx` and `_actions.ts`.
- `app/(app)/plants/_actions.ts` — every write to `plants`. Underscore prefix prevents Next from routing the folder.
- `components/plants/plant-form.tsx` — one component, two modes (`create` | `edit`). Uses `useFormState` to wire form submission to a server action.
- `components/plants/advance-phase-button.tsx` — Client Component because it needs `window.confirm` and `useFormState` for the action call.
- Page files in `app/(app)/plants/**` — Server Components that read data and mount the client leaves.

---

## Conventions

- **TDD for application code.** Pure helpers, schemas, and components get a failing test before implementation. Server-side pages (Server Components that just compose other components) and Server Actions don't get unit tests — their behavior is exercised by the E2E test in Task 14 and RLS coverage in Task 13.
- **Commit after every task.** Each task ends with a commit step.
- Run all `npx`/`npm` commands from `D:/@ffontana/growlog/`. Working directory is set globally; do not `cd`.
- PowerShell is the default shell. When a path contains parentheses (`(app)`, `(auth)`), quote it: `git add 'src/app/(app)/plants'`.
- Local Supabase must be running for the integration test (Task 13) and the E2E test (Task 14): `npm run db:start`.

---

## Task 1: Phase Progression Helper

**Files:**
- Create: `src/lib/plants/phases.ts`
- Test: `src/lib/plants/phases.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/plants/phases.test.ts`:

```typescript
import { describe, it, expect } from "vitest"
import { PHASE_ORDER, nextPhase } from "./phases"

describe("PHASE_ORDER", () => {
  it("is the canonical seedling → harvested order", () => {
    expect(PHASE_ORDER).toEqual([
      "seedling",
      "vegetative",
      "flowering",
      "curing",
      "harvested",
    ])
  })
})

describe("nextPhase", () => {
  it("advances seedling to vegetative", () => {
    expect(nextPhase("seedling")).toBe("vegetative")
  })

  it("advances vegetative to flowering", () => {
    expect(nextPhase("vegetative")).toBe("flowering")
  })

  it("advances flowering to curing", () => {
    expect(nextPhase("flowering")).toBe("curing")
  })

  it("advances curing to harvested", () => {
    expect(nextPhase("curing")).toBe("harvested")
  })

  it("returns null when already harvested (terminal state)", () => {
    expect(nextPhase("harvested")).toBeNull()
  })
})
```

- [ ] **Step 2: Run, expect failure**

```powershell
npm test -- src/lib/plants/phases.test.ts
```

Expected: FAIL — `Cannot find module './phases'`.

- [ ] **Step 3: Write the implementation**

Create `src/lib/plants/phases.ts`:

```typescript
import type { GrowthPhase } from "@/lib/constants/phases"

export const PHASE_ORDER: GrowthPhase[] = [
  "seedling",
  "vegetative",
  "flowering",
  "curing",
  "harvested",
]

export function nextPhase(current: GrowthPhase): GrowthPhase | null {
  const idx = PHASE_ORDER.indexOf(current)
  if (idx < 0 || idx === PHASE_ORDER.length - 1) return null
  return PHASE_ORDER[idx + 1]
}
```

- [ ] **Step 4: Run, expect pass**

```powershell
npm test -- src/lib/plants/phases.test.ts
```

Expected: 6 tests pass.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/plants/phases.ts src/lib/plants/phases.test.ts
git commit -m "feat(plants): nextPhase helper with canonical phase order"
```

---

## Task 2: Plant Zod Schema

**Files:**
- Create: `src/lib/schemas/plant.schema.ts`
- Test: `src/lib/schemas/plant.schema.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/schemas/plant.schema.test.ts`:

```typescript
import { describe, it, expect } from "vitest"
import { plantCreateSchema } from "./plant.schema"

describe("plantCreateSchema", () => {
  const valid = {
    name: "Planta 1",
    genetic: "OG Kush",
    pot_size: "7L",
    origin: "seed" as const,
    description: "",
    supplier: "",
  }

  it("accepts a valid input", () => {
    const result = plantCreateSchema.safeParse(valid)
    expect(result.success).toBe(true)
  })

  it("rejects an empty name", () => {
    const result = plantCreateSchema.safeParse({ ...valid, name: "" })
    expect(result.success).toBe(false)
  })

  it("rejects an empty genetic", () => {
    const result = plantCreateSchema.safeParse({ ...valid, genetic: "" })
    expect(result.success).toBe(false)
  })

  it("accepts pot_size '20L'", () => {
    const result = plantCreateSchema.safeParse({ ...valid, pot_size: "20L" })
    expect(result.success).toBe(true)
  })

  it("accepts pot_size '1.5L'", () => {
    const result = plantCreateSchema.safeParse({ ...valid, pot_size: "1.5L" })
    expect(result.success).toBe(true)
  })

  it("accepts pot_size '500ml'", () => {
    const result = plantCreateSchema.safeParse({ ...valid, pot_size: "500ml" })
    expect(result.success).toBe(true)
  })

  it("rejects pot_size 'big'", () => {
    const result = plantCreateSchema.safeParse({ ...valid, pot_size: "big" })
    expect(result.success).toBe(false)
  })

  it("rejects origin 'other'", () => {
    const result = plantCreateSchema.safeParse({ ...valid, origin: "other" })
    expect(result.success).toBe(false)
  })

  it("accepts origin 'clone'", () => {
    const result = plantCreateSchema.safeParse({ ...valid, origin: "clone" })
    expect(result.success).toBe(true)
  })

  it("treats empty optional fields as valid", () => {
    const result = plantCreateSchema.safeParse({
      ...valid,
      description: "",
      supplier: "",
    })
    expect(result.success).toBe(true)
  })

  it("trims whitespace from name", () => {
    const result = plantCreateSchema.safeParse({ ...valid, name: "  Planta 1  " })
    if (!result.success) throw new Error("expected success")
    expect(result.data.name).toBe("Planta 1")
  })
})
```

- [ ] **Step 2: Run, expect failure**

```powershell
npm test -- src/lib/schemas/plant.schema.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Write the implementation**

Create `src/lib/schemas/plant.schema.ts`:

```typescript
import { z } from "zod"

const POT_SIZE_RX = /^\s*\d+(\.\d+)?\s*(L|ml)\s*$/i

export const plantCreateSchema = z.object({
  name:        z.string().trim().min(1, "Nombre requerido").max(60),
  genetic:     z.string().trim().min(1, "Genética requerida").max(60),
  pot_size:    z.string().trim().regex(POT_SIZE_RX, 'Formato: "7L", "20L", "500ml"').max(20),
  origin:      z.enum(["seed", "clone"], { message: "Origen requerido" }),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  supplier:    z.string().trim().max(60).optional().or(z.literal("")),
})

export const plantUpdateSchema = plantCreateSchema
export type PlantInput = z.infer<typeof plantCreateSchema>
```

- [ ] **Step 4: Run, expect pass**

```powershell
npm test -- src/lib/schemas/plant.schema.test.ts
```

Expected: 11 tests pass.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/schemas/plant.schema.ts src/lib/schemas/plant.schema.test.ts
git commit -m "feat(plants): zod schema for create/update"
```

---

## Task 3: Plant Status Badge

**Files:**
- Create: `src/components/plants/plant-status-badge.tsx`

This is a tiny pure mapping component. It would be over-tested as a unit since the only logic is a static lookup table — coverage comes from the dashboard rendering tests (Task 12) and the E2E test (Task 14).

- [ ] **Step 1: Create `src/components/plants/plant-status-badge.tsx`**

```tsx
import type { GrowthPhase } from "@/lib/constants/phases"
import { GROWTH_PHASES } from "@/lib/constants/phases"

const PHASE_CLASSES: Record<GrowthPhase, string> = {
  seedling:   "bg-accent/20 text-accent",
  vegetative: "bg-primary/20 text-primary",
  flowering:  "bg-accent/30 text-accent",
  curing:     "bg-muted text-muted-foreground",
  harvested:  "bg-muted text-muted-foreground",
}

const LABELS: Record<GrowthPhase, string> = Object.fromEntries(
  GROWTH_PHASES.map((p) => [p.value, p.label]),
) as Record<GrowthPhase, string>

export function PlantStatusBadge({ phase }: { phase: GrowthPhase }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${PHASE_CLASSES[phase]}`}
    >
      {LABELS[phase]}
    </span>
  )
}
```

- [ ] **Step 2: Verify TS compiles**

```powershell
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```powershell
git add src/components/plants/plant-status-badge.tsx
git commit -m "feat(plants): status badge mapping growth phase to label and color"
```

---

## Task 4: Plant Card

**Files:**
- Create: `src/components/plants/plant-card.tsx`

Server Component. Renders a single plant tile linking to its detail page. No state — coverage by E2E.

- [ ] **Step 1: Create `src/components/plants/plant-card.tsx`**

```tsx
import Link from "next/link"
import type { GrowthPhase } from "@/lib/constants/phases"
import { PlantStatusBadge } from "./plant-status-badge"

type PlantCardProps = {
  plant: {
    id: string
    name: string
    genetic: string
    pot_size: string
    growth_phase: GrowthPhase
    phase_started_at: string
  }
}

function daysSince(isoDate: string): number {
  const then = new Date(`${isoDate}T00:00:00Z`).getTime()
  const now = Date.now()
  return Math.max(0, Math.floor((now - then) / 86_400_000))
}

export function PlantCard({ plant }: PlantCardProps) {
  const days = daysSince(plant.phase_started_at)
  return (
    <Link
      href={`/plants/${plant.id}`}
      className="block rounded-2xl border border-border bg-card p-4 hover:bg-card/80 transition"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold truncate">🌱 {plant.name}</h3>
          <p className="text-sm text-muted-foreground truncate">
            {plant.genetic} · {plant.pot_size}
          </p>
        </div>
        <PlantStatusBadge phase={plant.growth_phase} />
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        En esta fase: {days} día{days === 1 ? "" : "s"}
      </p>
    </Link>
  )
}
```

- [ ] **Step 2: Verify TS compiles**

```powershell
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```powershell
git add src/components/plants/plant-card.tsx
git commit -m "feat(plants): PlantCard server component"
```

---

## Task 5: Server Actions — create / update / advance

**Files:**
- Create: `src/app/(app)/plants/_actions.ts`

All three server actions land in one task — they share the same Supabase client setup, the same `FormState` type, and revalidate the same paths. Splitting them across three commits would force the engineer to keep half-built actions in the codebase between tasks.

- [ ] **Step 1: Create `src/app/(app)/plants/_actions.ts`**

```typescript
"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { plantCreateSchema, plantUpdateSchema } from "@/lib/schemas/plant.schema"
import { nextPhase } from "@/lib/plants/phases"
import type { GrowthPhase } from "@/lib/constants/phases"

export type FormState = {
  fieldErrors?: Record<string, string[] | undefined>
  formError?: string
} | null

function parseForm(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    genetic: String(formData.get("genetic") ?? ""),
    pot_size: String(formData.get("pot_size") ?? ""),
    origin: String(formData.get("origin") ?? ""),
    description: String(formData.get("description") ?? ""),
    supplier: String(formData.get("supplier") ?? ""),
  }
}

export async function createPlant(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = plantCreateSchema.safeParse(parseForm(formData))
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors }
  }

  const supabase = createClient()
  const { data: userResult } = await supabase.auth.getUser()
  if (!userResult.user) return { formError: "Sesión inválida" }

  const { data, error } = await supabase
    .from("plants")
    .insert({
      user_id: userResult.user.id,
      name: parsed.data.name,
      genetic: parsed.data.genetic,
      pot_size: parsed.data.pot_size,
      origin: parsed.data.origin,
      description: parsed.data.description || null,
      supplier: parsed.data.supplier || null,
    })
    .select("id")
    .single()

  if (error || !data) return { formError: error?.message ?? "Error al crear la planta" }

  revalidatePath("/dashboard")
  redirect(`/plants/${data.id}`)
}

export async function updatePlant(
  plantId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = plantUpdateSchema.safeParse(parseForm(formData))
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors }
  }

  const supabase = createClient()
  const { error } = await supabase
    .from("plants")
    .update({
      name: parsed.data.name,
      genetic: parsed.data.genetic,
      pot_size: parsed.data.pot_size,
      origin: parsed.data.origin,
      description: parsed.data.description || null,
      supplier: parsed.data.supplier || null,
    })
    .eq("id", plantId)

  if (error) return { formError: error.message }

  revalidatePath("/dashboard")
  revalidatePath(`/plants/${plantId}`)
  redirect(`/plants/${plantId}`)
}

export async function advancePlantPhase(plantId: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = createClient()

  const { data: plant, error: readErr } = await supabase
    .from("plants")
    .select("growth_phase")
    .eq("id", plantId)
    .single()
  if (readErr || !plant) return { ok: false, error: "Planta no encontrada" }

  const next = nextPhase(plant.growth_phase as GrowthPhase)
  if (!next) return { ok: false, error: "La planta ya está en la fase final" }

  const today = new Date().toISOString().slice(0, 10)
  const { error: updErr } = await supabase
    .from("plants")
    .update({ growth_phase: next, phase_started_at: today })
    .eq("id", plantId)
  if (updErr) return { ok: false, error: updErr.message }

  revalidatePath("/dashboard")
  revalidatePath(`/plants/${plantId}`)
  return { ok: true }
}
```

- [ ] **Step 2: Verify TS compiles**

```powershell
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```powershell
git add 'src/app/(app)/plants/_actions.ts'
git commit -m "feat(plants): server actions for create, update, and phase advance"
```

---

## Task 6: PlantForm — Client Component

**Files:**
- Create: `src/components/plants/plant-form.tsx`
- Test: `src/components/plants/plant-form.test.tsx`

Reusable across `/plants/new` and `/plants/[id]/edit`. Submission is wired via `useFormState`.

- [ ] **Step 1: Write the failing test**

Create `src/components/plants/plant-form.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { PlantForm } from "./plant-form"

const noopAction = vi.fn(async () => null)

describe("PlantForm", () => {
  it("renders all fields in create mode with empty values", () => {
    render(<PlantForm mode="create" action={noopAction} />)
    expect(screen.getByLabelText(/nombre/i)).toHaveValue("")
    expect(screen.getByLabelText(/genética/i)).toHaveValue("")
    expect(screen.getByLabelText(/tamaño de maceta/i)).toHaveValue("")
    expect(screen.getByLabelText(/descripción/i)).toHaveValue("")
    expect(screen.getByLabelText(/proveedor/i)).toHaveValue("")
    expect(screen.getByRole("radio", { name: /semilla/i })).not.toBeChecked()
    expect(screen.getByRole("radio", { name: /clon/i })).not.toBeChecked()
    expect(screen.getByRole("button", { name: /crear planta/i })).toBeInTheDocument()
  })

  it("renders the edit submit label in edit mode and pre-fills defaults", () => {
    render(
      <PlantForm
        mode="edit"
        action={noopAction}
        defaultValues={{
          name: "Planta 1",
          genetic: "OG Kush",
          pot_size: "7L",
          origin: "seed",
          description: "Bonita",
          supplier: "Local",
        }}
      />,
    )
    expect(screen.getByLabelText(/nombre/i)).toHaveValue("Planta 1")
    expect(screen.getByLabelText(/genética/i)).toHaveValue("OG Kush")
    expect(screen.getByLabelText(/tamaño de maceta/i)).toHaveValue("7L")
    expect(screen.getByLabelText(/descripción/i)).toHaveValue("Bonita")
    expect(screen.getByLabelText(/proveedor/i)).toHaveValue("Local")
    expect(screen.getByRole("radio", { name: /semilla/i })).toBeChecked()
    expect(screen.getByRole("button", { name: /guardar cambios/i })).toBeInTheDocument()
  })

  it("renders inline error messages from server state", () => {
    const errAction = vi.fn(async () => ({
      fieldErrors: { name: ["Nombre requerido"], pot_size: ['Formato: "7L", "20L", "500ml"'] },
    }))
    render(<PlantForm mode="create" action={errAction} initialState={{ fieldErrors: { name: ["Nombre requerido"] } }} />)
    expect(screen.getByText("Nombre requerido")).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run, expect failure**

```powershell
npm test -- src/components/plants/plant-form.test.tsx
```

Expected: FAIL — module not found.

- [ ] **Step 3: Write the implementation**

Create `src/components/plants/plant-form.tsx`:

```tsx
"use client"

import { useFormState, useFormStatus } from "react-dom"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { FormState } from "@/app/(app)/plants/_actions"

export type PlantFormDefaults = {
  name: string
  genetic: string
  pot_size: string
  origin: "seed" | "clone"
  description: string
  supplier: string
}

const EMPTY_DEFAULTS: PlantFormDefaults = {
  name: "",
  genetic: "",
  pot_size: "",
  origin: "seed",
  description: "",
  supplier: "",
}

type Props = {
  mode: "create" | "edit"
  action: (prev: FormState, formData: FormData) => Promise<FormState>
  defaultValues?: PlantFormDefaults
  initialState?: FormState
}

function SubmitButton({ mode }: { mode: "create" | "edit" }) {
  const { pending } = useFormStatus()
  const label =
    mode === "create"
      ? pending ? "Creando..." : "Crear planta"
      : pending ? "Guardando..." : "Guardar cambios"
  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {label}
    </Button>
  )
}

export function PlantForm({ mode, action, defaultValues, initialState = null }: Props) {
  const dv = defaultValues ?? EMPTY_DEFAULTS
  const [state, formAction] = useFormState<FormState, FormData>(action, initialState)

  const fieldError = (key: keyof PlantFormDefaults): string | undefined =>
    state?.fieldErrors?.[key]?.[0]

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">Nombre</Label>
        <Input id="name" name="name" defaultValue={dv.name} autoComplete="off" />
        {fieldError("name") && <p className="text-sm text-destructive" role="alert">{fieldError("name")}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="genetic">Genética</Label>
        <Input id="genetic" name="genetic" defaultValue={dv.genetic} autoComplete="off" />
        {fieldError("genetic") && <p className="text-sm text-destructive" role="alert">{fieldError("genetic")}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="pot_size">Tamaño de maceta</Label>
        <Input id="pot_size" name="pot_size" defaultValue={dv.pot_size} placeholder='"7L", "20L", "500ml"' autoComplete="off" />
        {fieldError("pot_size") && <p className="text-sm text-destructive" role="alert">{fieldError("pot_size")}</p>}
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Origen</legend>
        <div className="flex gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="origin"
              value="seed"
              defaultChecked={dv.origin === "seed"}
              aria-label="Semilla"
            />
            Semilla
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="origin"
              value="clone"
              defaultChecked={dv.origin === "clone"}
              aria-label="Clon"
            />
            Clon
          </label>
        </div>
        {fieldError("origin") && <p className="text-sm text-destructive" role="alert">{fieldError("origin")}</p>}
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor="description">Descripción</Label>
        <textarea
          id="description"
          name="description"
          defaultValue={dv.description}
          rows={3}
          className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        {fieldError("description") && <p className="text-sm text-destructive" role="alert">{fieldError("description")}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="supplier">Proveedor</Label>
        <Input id="supplier" name="supplier" defaultValue={dv.supplier} autoComplete="off" />
        {fieldError("supplier") && <p className="text-sm text-destructive" role="alert">{fieldError("supplier")}</p>}
      </div>

      {state?.formError && (
        <p className="text-sm text-destructive" role="alert">{state.formError}</p>
      )}

      <SubmitButton mode={mode} />
    </form>
  )
}
```

- [ ] **Step 4: Run, expect pass**

```powershell
npm test -- src/components/plants/plant-form.test.tsx
```

Expected: 3 tests pass.

- [ ] **Step 5: Commit**

```powershell
git add src/components/plants/plant-form.tsx src/components/plants/plant-form.test.tsx
git commit -m "feat(plants): PlantForm client component with create/edit modes"
```

---

## Task 7: AdvancePhaseButton — Client Component

**Files:**
- Create: `src/components/plants/advance-phase-button.tsx`
- Test: `src/components/plants/advance-phase-button.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `src/components/plants/advance-phase-button.test.tsx`:

```tsx
import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { AdvancePhaseButton } from "./advance-phase-button"

describe("AdvancePhaseButton", () => {
  it("renders nothing when current phase is harvested", () => {
    const { container } = render(
      <AdvancePhaseButton plantId="p1" currentPhase="harvested" />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it("shows the next phase label when on seedling", () => {
    render(<AdvancePhaseButton plantId="p1" currentPhase="seedling" />)
    expect(screen.getByRole("button", { name: /pasar a vegetativa/i })).toBeInTheDocument()
  })

  it("shows the next phase label when on flowering", () => {
    render(<AdvancePhaseButton plantId="p1" currentPhase="flowering" />)
    expect(screen.getByRole("button", { name: /pasar a curado/i })).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run, expect failure**

```powershell
npm test -- src/components/plants/advance-phase-button.test.tsx
```

Expected: FAIL — module not found.

- [ ] **Step 3: Write the implementation**

Create `src/components/plants/advance-phase-button.tsx`:

```tsx
"use client"

import { useTransition } from "react"
import { Button } from "@/components/ui/button"
import { GROWTH_PHASES, type GrowthPhase } from "@/lib/constants/phases"
import { nextPhase } from "@/lib/plants/phases"
import { advancePlantPhase } from "@/app/(app)/plants/_actions"

const LABELS = Object.fromEntries(GROWTH_PHASES.map((p) => [p.value, p.label])) as Record<
  GrowthPhase,
  string
>

type Props = {
  plantId: string
  currentPhase: GrowthPhase
}

export function AdvancePhaseButton({ plantId, currentPhase }: Props) {
  const next = nextPhase(currentPhase)
  const [pending, startTransition] = useTransition()

  if (!next) return null

  const handleClick = () => {
    if (!window.confirm(`¿Pasar la planta a fase ${LABELS[next]}?`)) return
    startTransition(async () => {
      await advancePlantPhase(plantId)
    })
  }

  return (
    <Button type="button" variant="secondary" onClick={handleClick} disabled={pending}>
      {pending ? "Avanzando..." : `Pasar a ${LABELS[next]}`}
    </Button>
  )
}
```

- [ ] **Step 4: Run, expect pass**

```powershell
npm test -- src/components/plants/advance-phase-button.test.tsx
```

Expected: 3 tests pass.

- [ ] **Step 5: Commit**

```powershell
git add src/components/plants/advance-phase-button.tsx src/components/plants/advance-phase-button.test.tsx
git commit -m "feat(plants): advance-phase button with confirm dialog"
```

---

## Task 8: New-Plant Page

**Files:**
- Create: `src/app/(app)/plants/new/page.tsx`

- [ ] **Step 1: Create `src/app/(app)/plants/new/page.tsx`**

```tsx
import { PlantForm } from "@/components/plants/plant-form"
import { createPlant } from "@/app/(app)/plants/_actions"

export default function NewPlantPage() {
  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-bold">Nueva planta</h2>
        <p className="text-sm text-muted-foreground">Registrá una planta nueva en tu cultivo.</p>
      </header>
      <PlantForm mode="create" action={createPlant} />
    </div>
  )
}
```

- [ ] **Step 2: Verify build**

```powershell
npm run build
```

Expected: build succeeds.

- [ ] **Step 3: Commit**

```powershell
git add 'src/app/(app)/plants/new'
git commit -m "feat(plants): /plants/new page mounting PlantForm in create mode"
```

---

## Task 9: Plant Detail Page

**Files:**
- Create: `src/app/(app)/plants/[id]/page.tsx`

- [ ] **Step 1: Create `src/app/(app)/plants/[id]/page.tsx`**

```tsx
import Link from "next/link"
import { notFound } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { PlantStatusBadge } from "@/components/plants/plant-status-badge"
import { AdvancePhaseButton } from "@/components/plants/advance-phase-button"
import { GROWTH_PHASES, type GrowthPhase } from "@/lib/constants/phases"

const PHASE_LABELS = Object.fromEntries(
  GROWTH_PHASES.map((p) => [p.value, p.label]),
) as Record<GrowthPhase, string>

const ORIGIN_LABELS: Record<"seed" | "clone", string> = {
  seed: "Semilla",
  clone: "Clon",
}

function daysSince(isoDate: string): number {
  const then = new Date(`${isoDate}T00:00:00Z`).getTime()
  const now = Date.now()
  return Math.max(0, Math.floor((now - then) / 86_400_000))
}

export default async function PlantDetailPage({ params }: { params: { id: string } }) {
  const supabase = createClient()
  const { data: plant, error } = await supabase
    .from("plants")
    .select("id, name, genetic, pot_size, description, supplier, origin, growth_phase, phase_started_at, created_at")
    .eq("id", params.id)
    .single()

  if (error || !plant) notFound()

  const phase = plant.growth_phase as GrowthPhase
  const origin = plant.origin as "seed" | "clone"
  const days = daysSince(plant.phase_started_at)

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h2 className="text-2xl font-bold">🌱 {plant.name}</h2>
        <div className="flex items-center gap-2">
          <PlantStatusBadge phase={phase} />
          <span className="text-xs text-muted-foreground">
            En {PHASE_LABELS[phase]}: {days} día{days === 1 ? "" : "s"}
          </span>
        </div>
      </header>

      <dl className="space-y-3 text-sm">
        <div>
          <dt className="text-muted-foreground">Genética</dt>
          <dd>{plant.genetic}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Maceta</dt>
          <dd>{plant.pot_size}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Origen</dt>
          <dd>{ORIGIN_LABELS[origin]}</dd>
        </div>
        {plant.supplier && (
          <div>
            <dt className="text-muted-foreground">Proveedor</dt>
            <dd>{plant.supplier}</dd>
          </div>
        )}
        {plant.description && (
          <div>
            <dt className="text-muted-foreground">Descripción</dt>
            <dd className="whitespace-pre-wrap">{plant.description}</dd>
          </div>
        )}
      </dl>

      <div className="flex flex-col gap-2">
        <AdvancePhaseButton plantId={plant.id} currentPhase={phase} />
        <Button asChild variant="ghost">
          <Link href={`/plants/${plant.id}/edit`}>Editar</Link>
        </Button>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Verify build**

```powershell
npm run build
```

Expected: build succeeds.

- [ ] **Step 3: Commit**

```powershell
git add 'src/app/(app)/plants/[id]/page.tsx'
git commit -m "feat(plants): plant detail page with advance-phase and edit links"
```

---

## Task 10: Edit-Plant Page

**Files:**
- Create: `src/app/(app)/plants/[id]/edit/page.tsx`

- [ ] **Step 1: Create `src/app/(app)/plants/[id]/edit/page.tsx`**

```tsx
import { notFound } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { PlantForm, type PlantFormDefaults } from "@/components/plants/plant-form"
import { updatePlant } from "@/app/(app)/plants/_actions"

export default async function EditPlantPage({ params }: { params: { id: string } }) {
  const supabase = createClient()
  const { data: plant, error } = await supabase
    .from("plants")
    .select("id, name, genetic, pot_size, description, supplier, origin")
    .eq("id", params.id)
    .single()

  if (error || !plant) notFound()

  const defaults: PlantFormDefaults = {
    name: plant.name,
    genetic: plant.genetic,
    pot_size: plant.pot_size,
    origin: plant.origin as "seed" | "clone",
    description: plant.description ?? "",
    supplier: plant.supplier ?? "",
  }

  const boundUpdate = updatePlant.bind(null, plant.id)

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-bold">Editar planta</h2>
        <p className="text-sm text-muted-foreground">Modificá los datos básicos de {plant.name}.</p>
      </header>
      <PlantForm mode="edit" action={boundUpdate} defaultValues={defaults} />
    </div>
  )
}
```

- [ ] **Step 2: Verify build**

```powershell
npm run build
```

Expected: build succeeds.

- [ ] **Step 3: Commit**

```powershell
git add 'src/app/(app)/plants/[id]/edit'
git commit -m "feat(plants): /plants/[id]/edit page mounting PlantForm in edit mode"
```

---

## Task 11: Dashboard — Plant List

**Files:**
- Modify: `src/app/(app)/dashboard/page.tsx`

Replace the Phase 1 placeholder with a real list of `PlantCard`.

- [ ] **Step 1: Overwrite `src/app/(app)/dashboard/page.tsx`**

```tsx
import Link from "next/link"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { PlantCard } from "@/components/plants/plant-card"
import type { GrowthPhase } from "@/lib/constants/phases"

export default async function DashboardPage() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: plants } = await supabase
    .from("plants")
    .select("id, name, genetic, pot_size, growth_phase, phase_started_at")
    .eq("is_active", true)
    .order("created_at", { ascending: false })

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-2xl font-bold">Tus plantas</h2>
        {!plants || plants.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-6 text-center space-y-3">
            <p className="text-sm text-muted-foreground">Aún no agregaste plantas.</p>
            <Button asChild>
              <Link href="/plants/new">Agregar la primera</Link>
            </Button>
          </div>
        ) : (
          <ul className="space-y-3">
            {plants.map((plant) => (
              <li key={plant.id}>
                <PlantCard
                  plant={{
                    id: plant.id,
                    name: plant.name,
                    genetic: plant.genetic,
                    pot_size: plant.pot_size,
                    growth_phase: plant.growth_phase as GrowthPhase,
                    phase_started_at: plant.phase_started_at,
                  }}
                />
              </li>
            ))}
          </ul>
        )}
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

- [ ] **Step 2: Verify build**

```powershell
npm run build
```

Expected: build succeeds.

- [ ] **Step 3: Commit**

```powershell
git add 'src/app/(app)/dashboard/page.tsx'
git commit -m "feat(app): dashboard lists user's plants with empty state"
```

---

## Task 12: Run All Unit Tests

**Files:**
- None (verification only)

Sanity-check the unit suite before adding integration and E2E coverage.

- [ ] **Step 1: Run all unit tests**

```powershell
npm test
```

Expected: every test added in Tasks 1, 2, 6, and 7 passes alongside the Phase 1 tests. If any fail, stop and fix the failing test before continuing.

- [ ] **Step 2: TypeScript check**

```powershell
npx tsc --noEmit
```

Expected: no errors.

(No commit — nothing changed.)

---

## Task 13: Extend RLS Integration Test

**Files:**
- Modify: `tests/integration/rls.test.ts`

The existing UPDATE test proves user B can't change user A's plant. Extend it with an explicit `growth_phase` assertion so the phase-advance code path is also covered (it's the same UPDATE shape).

- [ ] **Step 1: Read the current test**

Open `tests/integration/rls.test.ts` and locate the test titled `"user B cannot UPDATE user A's plant"`. The current body asserts `error` is null and `data` is `[]`.

- [ ] **Step 2: Replace that test's body**

Find:

```typescript
  it("user B cannot UPDATE user A's plant", async () => {
    const { data, error } = await userB.client
      .from("plants")
      .update({ name: "Hacked" })
      .eq("id", plantA_id)
      .select()
    expect(error).toBeNull()
    expect(data).toEqual([])
  })
```

Replace with:

```typescript
  it("user B cannot UPDATE user A's plant (incl. growth_phase)", async () => {
    const { data: nameAttempt } = await userB.client
      .from("plants")
      .update({ name: "Hacked" })
      .eq("id", plantA_id)
      .select()
    expect(nameAttempt).toEqual([])

    const { data: phaseAttempt } = await userB.client
      .from("plants")
      .update({ growth_phase: "flowering" })
      .eq("id", plantA_id)
      .select()
    expect(phaseAttempt).toEqual([])

    const { data: stillSeedling } = await admin
      .from("plants")
      .select("name, growth_phase")
      .eq("id", plantA_id)
      .single()
    expect(stillSeedling?.name).toBe("A's Plant")
    expect(stillSeedling?.growth_phase).toBe("seedling")
  })
```

- [ ] **Step 3: Run the integration test**

Make sure local Supabase is running (`npm run db:start`), then:

```powershell
npm run test:integration
```

Expected: 4 tests pass (the same count as before — we only thickened one existing test).

- [ ] **Step 4: Commit**

```powershell
git add tests/integration/rls.test.ts
git commit -m "test(db): extend update-isolation case to cover phase advance"
```

---

## Task 14: E2E — Plants Smoke Tests

**Files:**
- Create: `tests/e2e/plants.spec.ts`

Three Playwright cases: create + see on dashboard, edit, advance phase. Each test registers its own user to avoid cross-test data leaks.

- [ ] **Step 1: Write the test file**

Create `tests/e2e/plants.spec.ts`:

```typescript
import { test, expect, type Page } from "@playwright/test"

async function registerFreshUser(page: Page): Promise<string> {
  const email = `e2e-plants-${Date.now()}-${Math.floor(Math.random() * 1000)}@example.test`
  const password = "test-password-123!"
  await page.goto("/register")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Contraseña", { exact: true }).fill(password)
  await page.getByLabel("Confirmar contraseña").fill(password)
  await page.getByRole("button", { name: /crear cuenta/i }).click()
  await page.waitForURL("**/dashboard")
  return email
}

test("user can create a plant and see it on the dashboard", async ({ page }) => {
  await registerFreshUser(page)

  await page.getByRole("link", { name: /nueva planta/i }).click()
  await page.waitForURL("**/plants/new")

  await page.getByLabel(/nombre/i).fill("Planta 1")
  await page.getByLabel(/genética/i).fill("OG Kush")
  await page.getByLabel(/tamaño de maceta/i).fill("7L")
  await page.getByRole("radio", { name: /semilla/i }).check()
  await page.getByRole("button", { name: /crear planta/i }).click()

  await page.waitForURL(/\/plants\/[0-9a-f-]+$/)
  await expect(page.getByText("Planta 1")).toBeVisible()
  await expect(page.getByText("Plántula")).toBeVisible()

  await page.goto("/dashboard")
  await expect(page.getByText("Planta 1")).toBeVisible()
  await expect(page.getByText("OG Kush · 7L")).toBeVisible()
})

test("user can edit a plant", async ({ page }) => {
  await registerFreshUser(page)

  await page.getByRole("link", { name: /agregar la primera/i }).click()
  await page.getByLabel(/nombre/i).fill("Edit Me")
  await page.getByLabel(/genética/i).fill("Girl Scout")
  await page.getByLabel(/tamaño de maceta/i).fill("11L")
  await page.getByRole("radio", { name: /semilla/i }).check()
  await page.getByRole("button", { name: /crear planta/i }).click()
  await page.waitForURL(/\/plants\/[0-9a-f-]+$/)

  await page.getByRole("link", { name: /editar/i }).click()
  await page.waitForURL(/\/plants\/[0-9a-f-]+\/edit$/)
  await page.getByLabel(/nombre/i).fill("Edited Plant")
  await page.getByRole("button", { name: /guardar cambios/i }).click()

  await page.waitForURL(/\/plants\/[0-9a-f-]+$/)
  await expect(page.getByText("Edited Plant")).toBeVisible()

  await page.goto("/dashboard")
  await expect(page.getByText("Edited Plant")).toBeVisible()
})

test("user can advance a plant's growth phase", async ({ page }) => {
  await registerFreshUser(page)

  await page.getByRole("link", { name: /agregar la primera/i }).click()
  await page.getByLabel(/nombre/i).fill("Phaser")
  await page.getByLabel(/genética/i).fill("White Widow")
  await page.getByLabel(/tamaño de maceta/i).fill("7L")
  await page.getByRole("radio", { name: /semilla/i }).check()
  await page.getByRole("button", { name: /crear planta/i }).click()
  await page.waitForURL(/\/plants\/[0-9a-f-]+$/)

  await expect(page.getByText("Plántula")).toBeVisible()

  page.once("dialog", (dialog) => dialog.accept())
  await page.getByRole("button", { name: /pasar a vegetativa/i }).click()

  await expect(page.getByText("Vegetativa")).toBeVisible()
  await expect(page.getByRole("button", { name: /pasar a floración/i })).toBeVisible()
})
```

- [ ] **Step 2: Run the E2E suite**

Make sure local Supabase is running (`npm run db:start`). Playwright auto-starts `npm run dev`.

```powershell
npm run test:e2e
```

Expected: 5 tests pass (2 existing auth tests + 3 new plants tests).

- [ ] **Step 3: Commit**

```powershell
git add tests/e2e/plants.spec.ts
git commit -m "test(e2e): plants create, edit, and phase-advance smoke flows"
```

---

## Task 15: Final Verification

**Files:**
- None (verification only)

Run the whole suite from a clean state.

- [ ] **Step 1: Reset the database**

```powershell
npm run db:reset
```

Expected: all migrations apply cleanly.

- [ ] **Step 2: Type check**

```powershell
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Build**

```powershell
npm run build
```

Expected: build succeeds with zero warnings.

- [ ] **Step 4: Unit tests**

```powershell
npm test
```

Expected: all unit tests pass (Phase 1 tests + Tasks 1, 2, 6, 7).

- [ ] **Step 5: Integration tests**

```powershell
npm run test:integration
```

Expected: 4 RLS tests pass.

- [ ] **Step 6: E2E tests**

```powershell
npm run test:e2e
```

Expected: 5 tests pass.

- [ ] **Step 7: Manual smoke**

Open `http://localhost:3000`, register a new user, then verify:

1. Empty dashboard shows "Aún no agregaste plantas" with the "Agregar la primera" button.
2. Click `+` in the header → land on `/plants/new`.
3. Submit form with `name: "Manual"`, `genetic: "Test"`, `pot_size: "7L"`, `origin: seed` → land on detail page.
4. Detail page shows the plant info, "Plántula" badge, "Pasar a Vegetativa" button, and "Editar" link.
5. Click "Editar" → change name → save → see new name on detail and dashboard.
6. Click advance through every phase: Plántula → Vegetativa → Floración → Curado → Cosechada. After Cosechada, the advance button disappears.
7. Click "Cerrar sesión" → land on `/login`. Try `/dashboard` while logged out → redirected to `/login`.

If any step fails, stop and fix before declaring Phase 2 done.

(No commit — verification only.)

---

## Definition of Done

Phase 2 is complete when **all** of the following hold:

- [ ] `npm run build` succeeds with zero warnings or errors.
- [ ] `npx tsc --noEmit` has no errors.
- [ ] `npm test` (unit) passes — all Phase 1 tests + new tests from Tasks 1, 2, 6, 7.
- [ ] `npm run test:integration` (RLS) passes — 4 tests, including the extended phase-advance assertion.
- [ ] `npm run test:e2e` (Playwright) passes — 5 tests (2 auth + 3 plants).
- [ ] Manual smoke (Task 15, Step 7) passes end-to-end.
- [ ] Git log shows one commit per task: 13 task commits beyond the Phase 1 history (Tasks 12 and 15 are verification-only and don't commit).

If any item fails, fix the failing task before declaring Phase 2 done.

---

## Hand-off Notes for Phase 3

Phase 3 (Daily Log form) inherits:

- `/plants/[id]/page.tsx` — the natural mount point for the daily-log timeline and "Add log today" CTA. The detail page currently shows static plant info + advance/edit; Phase 3 adds a logs section beneath.
- `_actions.ts` pattern — follow the same Server Action layout for log mutations. Put log actions in `src/app/(app)/plants/[id]/log/_actions.ts` or a sibling file.
- `PlantForm` is a useful reference for `useFormState` + RHF-free forms with a Zod schema shared between client and server.
- `nextPhase` from `lib/plants/phases.ts` is available if Phase 3 wants to surface "X days into flowering" — read-only.
- `PlantStatusBadge` is reusable for surfacing log status indicators next to it (e.g., a "logged today" pill).

What Phase 3 will need to add: `daily_logs` form (riego, síntomas, excesses, deficiencies, notas, overall_status), image uploader, log timeline, and corresponding RLS test cases on `daily_logs` and `log_images`.
