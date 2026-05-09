# Images & Gallery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Per-plant photo upload (multi-file, backdatable), calendar gallery (month + day strip), fullscreen viewer with delete, and dashboard plant card thumbnail / "no photo today" warning.

**Architecture:** Client-direct upload to Supabase Storage (compressed to WebP via `browser-image-compression`); a `recordImages` Server Action upserts a `daily_logs` row for the date and inserts `log_images` rows. A `deleteImage` Server Action removes a row + storage object. The dashboard runs an extra parallel query for today's most recent image per plant and mints signed URLs server-side. No schema migrations.

**Tech Stack:** Next.js 14 App Router, Supabase (Postgres + Storage + RLS), `@supabase/ssr`, `browser-image-compression`, Zod, React Hook Form (existing), Vitest + React Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-05-09-images-and-gallery-design.md`

---

## File Structure

**New files:**
- `src/lib/schemas/log-image.schema.ts` — Zod schemas for `recordImages` and `deleteImage`.
- `src/lib/schemas/log-image.schema.test.ts` — schema tests.
- `src/lib/images/compress.ts` — `browser-image-compression` wrapper with fixed config.
- `src/lib/images/compress.test.ts` — compression wrapper tests (mocks the lib).
- `src/lib/images/signed-urls.ts` — server helper to mint signed URLs in batch.
- `src/components/images/upload-form.tsx` — client component (compress → upload → call action).
- `src/components/images/upload-form.test.tsx` — upload form tests.
- `src/components/images/gallery-calendar.tsx` — client month grid with day markers.
- `src/components/images/gallery-calendar.test.tsx` — calendar tests.
- `src/components/images/day-strip.tsx` — server-renderable image grid for a day.
- `src/components/images/image-viewer.tsx` — client fullscreen modal + delete.
- `src/components/images/image-viewer.test.tsx` — viewer tests.
- `src/app/(app)/plants/[id]/images/new/page.tsx` — server shell mounting `UploadForm`.
- `src/app/(app)/plants/[id]/gallery/page.tsx` — server: fetch dates, day's images, signed URLs.
- `src/app/(app)/plants/[id]/gallery/_date.ts` — parse / validate `?date=` query.
- `tests/e2e/images.spec.ts` — end-to-end flows.

**Modified files:**
- `src/app/(app)/plants/_actions.ts` — add `recordImages` and `deleteImage` actions.
- `src/components/plants/plant-card.tsx` — accept `todayImageUrl?` and `hasImageToday` props; render thumbnail + warning chip.
- `src/components/plants/plant-card.test.tsx` — extend with new prop cases (or create file if missing).
- `src/app/(app)/dashboard/page.tsx` — add today-images query + signed URL minting; pass new props to `PlantCard`.
- `src/app/(app)/plants/[id]/page.tsx` — add "Galería" link and "+ Foto" link.
- `tests/integration/rls.test.ts` — add SELECT + DELETE cases for `log_images`.

**Not touched:**
- No schema migrations. The schema, RLS, and storage bucket policies from Phase 1 already cover everything.
- `src/lib/supabase/*`.
- Auth pages, app shell, plant CRUD pages other than the detail page link addition.

---

## Task 1: Zod schemas for image actions

**Files:**
- Create: `src/lib/schemas/log-image.schema.ts`
- Test: `src/lib/schemas/log-image.schema.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/schemas/log-image.schema.test.ts`:

```ts
import { describe, it, expect } from "vitest"
import {
  recordImagesInputSchema,
  deleteImageInputSchema,
} from "./log-image.schema"

describe("recordImagesInputSchema", () => {
  const valid = {
    plantId: "11111111-1111-1111-1111-111111111111",
    date: "2026-05-09",
    paths: ["uid/pid/2026-05-09/1.webp"],
    caption: "",
  }

  it("accepts a valid input", () => {
    expect(recordImagesInputSchema.safeParse(valid).success).toBe(true)
  })

  it("rejects a non-uuid plantId", () => {
    const r = recordImagesInputSchema.safeParse({ ...valid, plantId: "not-a-uuid" })
    expect(r.success).toBe(false)
  })

  it("rejects a malformed date", () => {
    const r = recordImagesInputSchema.safeParse({ ...valid, date: "2026/05/09" })
    expect(r.success).toBe(false)
  })

  it("rejects an empty paths array", () => {
    const r = recordImagesInputSchema.safeParse({ ...valid, paths: [] })
    expect(r.success).toBe(false)
  })

  it("rejects more than 20 paths", () => {
    const paths = Array.from({ length: 21 }, (_, i) => `uid/pid/2026-05-09/${i}.webp`)
    const r = recordImagesInputSchema.safeParse({ ...valid, paths })
    expect(r.success).toBe(false)
  })

  it("rejects a caption longer than 200 chars", () => {
    const r = recordImagesInputSchema.safeParse({ ...valid, caption: "a".repeat(201) })
    expect(r.success).toBe(false)
  })

  it("accepts an omitted caption", () => {
    const { caption, ...withoutCaption } = valid
    expect(recordImagesInputSchema.safeParse(withoutCaption).success).toBe(true)
  })
})

describe("deleteImageInputSchema", () => {
  it("accepts a valid uuid", () => {
    expect(
      deleteImageInputSchema.safeParse({ imageId: "11111111-1111-1111-1111-111111111111" })
        .success,
    ).toBe(true)
  })

  it("rejects a non-uuid", () => {
    expect(deleteImageInputSchema.safeParse({ imageId: "x" }).success).toBe(false)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```
npx vitest run src/lib/schemas/log-image.schema.test.ts
```
Expected: FAIL with `Cannot find module './log-image.schema'`.

- [ ] **Step 3: Write the schema**

Create `src/lib/schemas/log-image.schema.ts`:

```ts
import { z } from "zod"

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export const recordImagesInputSchema = z.object({
  plantId: z.string().uuid(),
  date: z.string().regex(ISO_DATE, "Fecha inválida"),
  paths: z.array(z.string().min(1)).min(1).max(20),
  caption: z.string().trim().max(200).optional().or(z.literal("")),
})

export type RecordImagesInput = z.infer<typeof recordImagesInputSchema>

export const deleteImageInputSchema = z.object({
  imageId: z.string().uuid(),
})

export type DeleteImageInput = z.infer<typeof deleteImageInputSchema>
```

- [ ] **Step 4: Run tests to verify they pass**

```
npx vitest run src/lib/schemas/log-image.schema.test.ts
```
Expected: 8 passing.

- [ ] **Step 5: Commit**

```bash
git add src/lib/schemas/log-image.schema.ts src/lib/schemas/log-image.schema.test.ts
git commit -m "feat(images): zod schemas for record/delete image actions"
```

---

## Task 2: Image compression helper

**Files:**
- Create: `src/lib/images/compress.ts`
- Test: `src/lib/images/compress.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/images/compress.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("browser-image-compression", () => ({
  default: vi.fn(async (file: File) => new File([file], file.name + ".webp", { type: "image/webp" })),
}))

import imageCompression from "browser-image-compression"
import { compressToWebP } from "./compress"

describe("compressToWebP", () => {
  beforeEach(() => {
    vi.mocked(imageCompression).mockClear()
  })

  it("calls browser-image-compression with the configured options", async () => {
    const file = new File(["x"], "photo.jpg", { type: "image/jpeg" })
    await compressToWebP(file)
    expect(imageCompression).toHaveBeenCalledWith(file, {
      maxWidthOrHeight: 1600,
      fileType: "image/webp",
      initialQuality: 0.82,
      useWebWorker: true,
    })
  })

  it("returns the compressed file from the underlying lib", async () => {
    const file = new File(["x"], "photo.jpg", { type: "image/jpeg" })
    const out = await compressToWebP(file)
    expect(out.type).toBe("image/webp")
    expect(out.name).toBe("photo.jpg.webp")
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```
npx vitest run src/lib/images/compress.test.ts
```
Expected: FAIL with `Cannot find module './compress'`.

- [ ] **Step 3: Write the helper**

Create `src/lib/images/compress.ts`:

```ts
import imageCompression from "browser-image-compression"

export async function compressToWebP(file: File): Promise<File> {
  return imageCompression(file, {
    maxWidthOrHeight: 1600,
    fileType: "image/webp",
    initialQuality: 0.82,
    useWebWorker: true,
  })
}
```

- [ ] **Step 4: Run tests to verify they pass**

```
npx vitest run src/lib/images/compress.test.ts
```
Expected: 2 passing.

- [ ] **Step 5: Commit**

```bash
git add src/lib/images/compress.ts src/lib/images/compress.test.ts
git commit -m "feat(images): WebP compression helper"
```

---

## Task 3: Signed URLs server helper

**Files:**
- Create: `src/lib/images/signed-urls.ts`

This helper has no unit test of its own (it is a thin wrapper around the Supabase client; covered by E2E). It exists so calling sites stay tidy.

- [ ] **Step 1: Write the helper**

Create `src/lib/images/signed-urls.ts`:

```ts
import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/supabase/types"

const BUCKET = "grow-images"
const ONE_HOUR = 60 * 60

export async function signImagePaths(
  supabase: SupabaseClient<Database>,
  paths: string[],
): Promise<Map<string, string>> {
  if (paths.length === 0) return new Map()
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, ONE_HOUR)
  if (error || !data) return new Map()
  const out = new Map<string, string>()
  for (const item of data) {
    if (item.path && item.signedUrl) out.set(item.path, item.signedUrl)
  }
  return out
}
```

- [ ] **Step 2: Verify it type-checks**

```
npx tsc --noEmit
```
Expected: PASS with no errors related to the new file.

- [ ] **Step 3: Commit**

```bash
git add src/lib/images/signed-urls.ts
git commit -m "feat(images): batch signed URL helper"
```

---

## Task 4: `recordImages` server action

**Files:**
- Modify: `src/app/(app)/plants/_actions.ts` (append a new exported function; do not touch existing functions)

Behavior: validate input → resolve auth → assert each path starts with `${authUserId}/${plantId}/${date}/` → upsert `daily_logs(plant_id, log_date)` → insert `log_images` rows → `revalidatePath` → `redirect`.

This action is exercised end-to-end by Task 17. Unit-testing a Server Action that touches Supabase would require non-trivial mocking that mostly tests the mock; we rely on the E2E test for happy path and on the RLS integration test for security boundaries.

- [ ] **Step 1: Write the action**

Add the import at the top of `src/app/(app)/plants/_actions.ts`, alongside the existing imports:

```ts
import { recordImagesInputSchema } from "@/lib/schemas/log-image.schema"
```

(Task 5 will add a second import for `deleteImageInputSchema` from the same module.)

Then append at the bottom of the file:

```ts
export async function recordImages(input: {
  plantId: string
  date: string
  paths: string[]
  caption?: string
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = recordImagesInputSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: "Datos inválidos" }
  }
  const { plantId, date, paths, caption } = parsed.data

  const supabase = createClient()
  const { data: userResult } = await supabase.auth.getUser()
  if (!userResult.user) return { ok: false, error: "Sesión inválida" }
  const userId = userResult.user.id

  const expectedPrefix = `${userId}/${plantId}/${date}/`
  if (!paths.every((p) => p.startsWith(expectedPrefix))) {
    return { ok: false, error: "Ruta inválida" }
  }

  // Upsert daily_logs row for (plant_id, log_date).
  const { error: upsertErr } = await supabase
    .from("daily_logs")
    .upsert(
      { plant_id: plantId, user_id: userId, log_date: date },
      { onConflict: "plant_id,log_date", ignoreDuplicates: true },
    )
  if (upsertErr) return { ok: false, error: upsertErr.message }

  const { data: logRow, error: logSelectErr } = await supabase
    .from("daily_logs")
    .select("id")
    .eq("plant_id", plantId)
    .eq("log_date", date)
    .single()
  if (logSelectErr || !logRow) {
    return { ok: false, error: logSelectErr?.message ?? "No se pudo crear el registro del día" }
  }

  const trimmedCaption = caption?.trim() || null
  const rows = paths.map((storage_path) => ({
    log_id: logRow.id,
    plant_id: plantId,
    user_id: userId,
    storage_path,
    caption: trimmedCaption,
  }))
  const { error: insertErr } = await supabase.from("log_images").insert(rows)
  if (insertErr) return { ok: false, error: insertErr.message }

  revalidatePath("/dashboard")
  revalidatePath(`/plants/${plantId}/gallery`)
  return { ok: true }
}
```

(Note: this action returns `{ ok }` rather than redirecting. The client form handles the redirect via `router.push` after a successful response — easier than threading `redirect()` through a non-`useFormState` flow because we are calling the action programmatically with a typed argument, not via `<form action={...}>`.)

- [ ] **Step 2: Verify type-check**

```
npx tsc --noEmit
```
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/app/\(app\)/plants/_actions.ts
git commit -m "feat(images): recordImages server action with path validation"
```

---

## Task 5: `deleteImage` server action

**Files:**
- Modify: `src/app/(app)/plants/_actions.ts`

- [ ] **Step 1: Write the action**

Update the existing schema import in `src/app/(app)/plants/_actions.ts`:

```ts
import { recordImagesInputSchema, deleteImageInputSchema } from "@/lib/schemas/log-image.schema"
```

Then append to the bottom of the file:

```ts
export async function deleteImage(input: { imageId: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = deleteImageInputSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Datos inválidos" }
  const { imageId } = parsed.data

  const supabase = createClient()

  const { data: image, error: readErr } = await supabase
    .from("log_images")
    .select("storage_path, plant_id")
    .eq("id", imageId)
    .single()
  if (readErr || !image) return { ok: false, error: "Imagen no encontrada" }

  const { error: delErr } = await supabase.from("log_images").delete().eq("id", imageId)
  if (delErr) return { ok: false, error: delErr.message }

  // Best-effort storage removal; orphans are not user-visible.
  await supabase.storage.from("grow-images").remove([image.storage_path])

  revalidatePath("/dashboard")
  revalidatePath(`/plants/${image.plant_id}/gallery`)
  return { ok: true }
}
```

- [ ] **Step 2: Verify type-check**

```
npx tsc --noEmit
```
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/app/\(app\)/plants/_actions.ts
git commit -m "feat(images): deleteImage server action"
```

---

## Task 6: Extend RLS integration tests

**Files:**
- Modify: `tests/integration/rls.test.ts`

The existing "cross-tenant FK isolation" describe block already covers the INSERT case for `log_images`. Add SELECT and DELETE cases.

- [ ] **Step 1: Write the failing tests**

Edit `tests/integration/rls.test.ts`. In the "cross-tenant FK isolation" describe block, after the existing `it("user B cannot INSERT a log_image referencing user A's plant or log", ...)` test, add:

```ts
  it("user B cannot SELECT user A's log_images rows", async () => {
    const { data: imgRow, error: imgInsertErr } = await admin.from("log_images").insert({
      log_id: logA_id,
      plant_id: plantA_id,
      user_id: userA.userId,
      storage_path: `${userA.userId}/${plantA_id}/2026-05-08/seed.webp`,
    }).select("id").single()
    if (imgInsertErr) throw imgInsertErr

    const { data } = await userB.client.from("log_images").select("*").eq("id", imgRow!.id)
    expect(data).toEqual([])
  })

  it("user B cannot DELETE user A's log_images row", async () => {
    const { data: imgRow, error: imgInsertErr } = await admin.from("log_images").insert({
      log_id: logA_id,
      plant_id: plantA_id,
      user_id: userA.userId,
      storage_path: `${userA.userId}/${plantA_id}/2026-05-08/del.webp`,
    }).select("id").single()
    if (imgInsertErr) throw imgInsertErr

    const { data } = await userB.client.from("log_images").delete().eq("id", imgRow!.id).select()
    expect(data).toEqual([])

    const { data: stillThere } = await admin.from("log_images").select("id").eq("id", imgRow!.id)
    expect(stillThere).toHaveLength(1)
  })
```

- [ ] **Step 2: Run integration tests to verify both new cases pass**

```
npm run test:integration
```
Expected: previously-passing tests still pass; both new cases pass.

- [ ] **Step 3: Commit**

```bash
git add tests/integration/rls.test.ts
git commit -m "test(rls): cover log_images SELECT and DELETE cross-tenant isolation"
```

---

## Task 7: `UploadForm` client component

**Files:**
- Create: `src/components/images/upload-form.tsx`
- Test: `src/components/images/upload-form.test.tsx`

The form orchestrates: compress each file → upload each blob to Storage → call `recordImages` action with all paths → `router.push` to the gallery for the chosen date.

- [ ] **Step 1: Write the failing tests**

Create `src/components/images/upload-form.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { UploadForm } from "./upload-form"

const uploadMock = vi.fn(async () => ({ data: { path: "ok" }, error: null }))
const compressMock = vi.fn(async (f: File) => f)
const recordMock = vi.fn(async () => ({ ok: true as const }))
const pushMock = vi.fn()

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    storage: {
      from: () => ({ upload: uploadMock }),
    },
  }),
}))

vi.mock("@/lib/images/compress", () => ({
  compressToWebP: (f: File) => compressMock(f),
}))

vi.mock("@/app/(app)/plants/_actions", () => ({
  recordImages: (...args: unknown[]) => recordMock(...args),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}))

const PLANT_ID = "11111111-1111-1111-1111-111111111111"
const USER_ID = "22222222-2222-2222-2222-222222222222"

function makeFile(name: string): File {
  return new File(["x"], name, { type: "image/jpeg" })
}

beforeEach(() => {
  uploadMock.mockClear()
  compressMock.mockClear()
  recordMock.mockClear()
  pushMock.mockClear()
})

describe("UploadForm", () => {
  it("compresses each file, uploads to storage, and calls recordImages with the collected paths", async () => {
    render(<UploadForm plantId={PLANT_ID} userId={USER_ID} />)

    const input = screen.getByLabelText(/foto/i) as HTMLInputElement
    fireEvent.change(input, { target: { files: [makeFile("a.jpg"), makeFile("b.jpg")] } })

    fireEvent.click(screen.getByRole("button", { name: /subir/i }))

    await waitFor(() => expect(recordMock).toHaveBeenCalledTimes(1))

    expect(compressMock).toHaveBeenCalledTimes(2)
    expect(uploadMock).toHaveBeenCalledTimes(2)

    const callArg = recordMock.mock.calls[0][0] as {
      plantId: string
      date: string
      paths: string[]
    }
    expect(callArg.plantId).toBe(PLANT_ID)
    expect(callArg.paths).toHaveLength(2)
    callArg.paths.forEach((p) =>
      expect(p.startsWith(`${USER_ID}/${PLANT_ID}/${callArg.date}/`)).toBe(true),
    )
  })

  it("does not call recordImages if any storage upload fails", async () => {
    uploadMock.mockResolvedValueOnce({ data: null, error: { message: "boom" } as never })

    render(<UploadForm plantId={PLANT_ID} userId={USER_ID} />)

    const input = screen.getByLabelText(/foto/i) as HTMLInputElement
    fireEvent.change(input, { target: { files: [makeFile("a.jpg")] } })
    fireEvent.click(screen.getByRole("button", { name: /subir/i }))

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/no se pudo subir/i),
    )
    expect(recordMock).not.toHaveBeenCalled()
  })

  it("redirects to the gallery for the chosen date on success", async () => {
    render(<UploadForm plantId={PLANT_ID} userId={USER_ID} />)

    const dateInput = screen.getByLabelText(/fecha/i) as HTMLInputElement
    fireEvent.change(dateInput, { target: { value: "2026-05-01" } })

    const fileInput = screen.getByLabelText(/foto/i) as HTMLInputElement
    fireEvent.change(fileInput, { target: { files: [makeFile("a.jpg")] } })

    fireEvent.click(screen.getByRole("button", { name: /subir/i }))

    await waitFor(() => expect(pushMock).toHaveBeenCalled())
    expect(pushMock).toHaveBeenCalledWith(`/plants/${PLANT_ID}/gallery?date=2026-05-01`)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```
npx vitest run src/components/images/upload-form.test.tsx
```
Expected: FAIL with `Cannot find module './upload-form'`.

- [ ] **Step 3: Write the component**

Create `src/components/images/upload-form.tsx`:

```tsx
"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createClient } from "@/lib/supabase/client"
import { compressToWebP } from "@/lib/images/compress"
import { recordImages } from "@/app/(app)/plants/_actions"

const today = () => new Date().toISOString().slice(0, 10)

type Props = {
  plantId: string
  userId: string
}

export function UploadForm({ plantId, userId }: Props) {
  const router = useRouter()
  const [date, setDate] = useState(today())
  const [caption, setCaption] = useState("")
  const [files, setFiles] = useState<File[]>([])
  const [status, setStatus] = useState<"idle" | "working">("idle")
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    if (files.length === 0) {
      setError("Seleccioná al menos una foto.")
      return
    }
    if (files.length > 20) {
      setError("Máximo 20 fotos por subida.")
      return
    }

    setStatus("working")

    try {
      const supabase = createClient()
      const stamp = Date.now()
      const paths: string[] = []

      for (let i = 0; i < files.length; i++) {
        const compressed = await compressToWebP(files[i])
        const path = `${userId}/${plantId}/${date}/${stamp}-${i}.webp`
        const { error: upErr } = await supabase.storage
          .from("grow-images")
          .upload(path, compressed, { contentType: "image/webp" })
        if (upErr) {
          setError(`No se pudo subir ${files[i].name}: ${upErr.message}`)
          setStatus("idle")
          return
        }
        paths.push(path)
      }

      const result = await recordImages({ plantId, date, paths, caption })
      if (!result.ok) {
        setError(result.error)
        setStatus("idle")
        return
      }

      router.push(`/plants/${plantId}/gallery?date=${date}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado")
      setStatus("idle")
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="date">Fecha</Label>
        <Input
          id="date"
          type="date"
          value={date}
          max={today()}
          onChange={(e) => setDate(e.target.value)}
          disabled={status === "working"}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="files">Fotos</Label>
        <Input
          id="files"
          type="file"
          accept="image/*"
          // eslint-disable-next-line @typescript-eslint/ban-ts-comment
          // @ts-ignore — non-standard but supported on mobile
          capture="environment"
          multiple
          onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
          disabled={status === "working"}
        />
        {files.length > 0 && (
          <p className="text-xs text-muted-foreground">{files.length} archivo(s) seleccionado(s)</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="caption">Comentario (opcional)</Label>
        <Input
          id="caption"
          type="text"
          value={caption}
          maxLength={200}
          onChange={(e) => setCaption(e.target.value)}
          disabled={status === "working"}
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" disabled={status === "working"} className="w-full">
        {status === "working" ? "Subiendo..." : "Subir"}
      </Button>
    </form>
  )
}
```

- [ ] **Step 4: Run tests to verify they pass**

```
npx vitest run src/components/images/upload-form.test.tsx
```
Expected: 3 passing.

- [ ] **Step 5: Commit**

```bash
git add src/components/images/upload-form.tsx src/components/images/upload-form.test.tsx
git commit -m "feat(images): UploadForm with compression + direct storage upload"
```

---

## Task 8: Upload page

**Files:**
- Create: `src/app/(app)/plants/[id]/images/new/page.tsx`

- [ ] **Step 1: Write the page**

Create `src/app/(app)/plants/[id]/images/new/page.tsx`:

```tsx
import { notFound } from "next/navigation"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { UploadForm } from "@/components/images/upload-form"

export default async function NewImagePage({ params }: { params: { id: string } }) {
  const supabase = createClient()

  const { data: userResult } = await supabase.auth.getUser()
  if (!userResult.user) notFound()

  const { data: plant } = await supabase
    .from("plants")
    .select("id, name")
    .eq("id", params.id)
    .single()
  if (!plant) notFound()

  return (
    <div className="space-y-6 animate-drift-in">
      <Link
        href={`/plants/${params.id}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Volver a {plant.name}
      </Link>

      <header className="space-y-1">
        <p className="label-cap text-accent">— Nueva foto</p>
        <h1 className="font-display text-3xl italic">{plant.name}</h1>
      </header>

      <UploadForm plantId={plant.id} userId={userResult.user.id} />
    </div>
  )
}
```

- [ ] **Step 2: Verify type-check**

```
npx tsc --noEmit
```
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/app/\(app\)/plants/\[id\]/images/new/page.tsx
git commit -m "feat(images): /plants/[id]/images/new page mounting UploadForm"
```

---

## Task 9: Gallery date helper

**Files:**
- Create: `src/app/(app)/plants/[id]/gallery/_date.ts`

- [ ] **Step 1: Write the helper**

Create `src/app/(app)/plants/[id]/gallery/_date.ts`:

```ts
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

export function parseSelectedDate(raw: string | undefined): string {
  if (!raw || !ISO_DATE.test(raw)) return todayIso()
  const d = new Date(`${raw}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return todayIso()
  return raw
}
```

- [ ] **Step 2: Verify type-check**

```
npx tsc --noEmit
```
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/app/\(app\)/plants/\[id\]/gallery/_date.ts
git commit -m "feat(gallery): query-param date helper"
```

---

## Task 10: `GalleryCalendar` client component

**Files:**
- Create: `src/components/images/gallery-calendar.tsx`
- Test: `src/components/images/gallery-calendar.test.tsx`

- [ ] **Step 1: Write the failing tests**

Create `src/components/images/gallery-calendar.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { GalleryCalendar } from "./gallery-calendar"

const pushMock = vi.fn()
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}))

beforeEach(() => {
  pushMock.mockClear()
})

const PLANT_ID = "11111111-1111-1111-1111-111111111111"

describe("GalleryCalendar", () => {
  it("marks dates that have images", () => {
    render(
      <GalleryCalendar
        plantId={PLANT_ID}
        selectedDate="2026-05-09"
        datesWithImages={new Set(["2026-05-03", "2026-05-09"])}
      />,
    )
    const day3 = screen.getByRole("button", { name: /3 de mayo/i })
    const day4 = screen.getByRole("button", { name: /4 de mayo/i })
    expect(day3.getAttribute("data-has-images")).toBe("true")
    expect(day4.getAttribute("data-has-images")).toBe("false")
  })

  it("highlights the selected day", () => {
    render(
      <GalleryCalendar
        plantId={PLANT_ID}
        selectedDate="2026-05-09"
        datesWithImages={new Set()}
      />,
    )
    const day9 = screen.getByRole("button", { name: /9 de mayo/i })
    expect(day9.getAttribute("data-selected")).toBe("true")
  })

  it("pushes ?date= when a day is clicked", () => {
    render(
      <GalleryCalendar
        plantId={PLANT_ID}
        selectedDate="2026-05-09"
        datesWithImages={new Set()}
      />,
    )
    fireEvent.click(screen.getByRole("button", { name: /3 de mayo/i }))
    expect(pushMock).toHaveBeenCalledWith(`/plants/${PLANT_ID}/gallery?date=2026-05-03`, {
      scroll: false,
    })
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```
npx vitest run src/components/images/gallery-calendar.test.tsx
```
Expected: FAIL.

- [ ] **Step 3: Write the component**

Create `src/components/images/gallery-calendar.tsx`:

```tsx
"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ChevronLeft, ChevronRight } from "lucide-react"

type Props = {
  plantId: string
  selectedDate: string // YYYY-MM-DD
  datesWithImages: Set<string>
}

const MONTHS_ES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
]

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

function iso(year: number, month0: number, day: number): string {
  return `${year}-${pad(month0 + 1)}-${pad(day)}`
}

function daysInMonth(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate()
}

export function GalleryCalendar({ plantId, selectedDate, datesWithImages }: Props) {
  const router = useRouter()
  const [year, month0] = (() => {
    const [y, m] = selectedDate.split("-").map(Number)
    return [y, m - 1]
  })()
  const [viewYear, setViewYear] = useState(year)
  const [viewMonth, setViewMonth] = useState(month0)

  const today = new Date()
  const todayIso = iso(today.getFullYear(), today.getMonth(), today.getDate())

  const total = daysInMonth(viewYear, viewMonth)
  const days = Array.from({ length: total }, (_, i) => i + 1)

  function goPrev() {
    if (viewMonth === 0) {
      setViewYear(viewYear - 1)
      setViewMonth(11)
    } else setViewMonth(viewMonth - 1)
  }
  function goNext() {
    if (viewMonth === 11) {
      setViewYear(viewYear + 1)
      setViewMonth(0)
    } else setViewMonth(viewMonth + 1)
  }

  function pick(day: number) {
    const d = iso(viewYear, viewMonth, day)
    if (d > todayIso) return
    router.push(`/plants/${plantId}/gallery?date=${d}`, { scroll: false })
  }

  return (
    <div className="rounded-2xl border border-border/70 bg-card p-4">
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={goPrev}
          className="size-8 rounded-full hover:bg-muted/40 flex items-center justify-center"
          aria-label="Mes anterior"
        >
          <ChevronLeft className="size-4" />
        </button>
        <p className="font-display text-lg italic">
          {MONTHS_ES[viewMonth]} {viewYear}
        </p>
        <button
          type="button"
          onClick={goNext}
          className="size-8 rounded-full hover:bg-muted/40 flex items-center justify-center"
          aria-label="Mes siguiente"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const dIso = iso(viewYear, viewMonth, d)
          const has = datesWithImages.has(dIso)
          const selected = dIso === selectedDate
          const future = dIso > todayIso
          return (
            <button
              key={d}
              type="button"
              onClick={() => pick(d)}
              disabled={future}
              data-has-images={has ? "true" : "false"}
              data-selected={selected ? "true" : "false"}
              aria-label={`${d} de ${MONTHS_ES[viewMonth]}`}
              className={[
                "relative aspect-square text-sm rounded-md flex items-center justify-center",
                selected ? "bg-accent text-accent-foreground" : "hover:bg-muted/40",
                future ? "opacity-30" : "",
              ].join(" ")}
            >
              <span>{d}</span>
              {has && !selected && (
                <span
                  className="absolute bottom-1 size-1 rounded-full bg-accent"
                  aria-hidden
                />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Run tests to verify they pass**

```
npx vitest run src/components/images/gallery-calendar.test.tsx
```
Expected: 3 passing.

- [ ] **Step 5: Commit**

```bash
git add src/components/images/gallery-calendar.tsx src/components/images/gallery-calendar.test.tsx
git commit -m "feat(gallery): GalleryCalendar with markers and URL-driven selection"
```

---

## Task 11: `DayStrip` server component

**Files:**
- Create: `src/components/images/day-strip.tsx`

This is a presentational server component; its rendering is exercised by the gallery page test path and E2E. No isolated unit test.

- [ ] **Step 1: Write the component**

Create `src/components/images/day-strip.tsx`:

```tsx
import Link from "next/link"
import { Camera } from "lucide-react"

export type DayImage = {
  id: string
  signedUrl: string
  caption: string | null
  takenAt: string
}

type Props = {
  plantId: string
  date: string
  images: DayImage[]
}

export function DayStrip({ plantId, date, images }: Props) {
  if (images.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border/70 bg-card/40 p-6 text-center space-y-3">
        <Camera className="size-6 text-muted-foreground mx-auto" strokeWidth={1.5} />
        <p className="text-sm text-muted-foreground">No hay fotos para este día.</p>
        <Link
          href={`/plants/${plantId}/images/new?date=${date}`}
          className="inline-flex items-center text-sm text-accent hover:underline"
        >
          Subir foto
        </Link>
      </div>
    )
  }

  return (
    <ul className="grid grid-cols-3 gap-2" data-testid="day-strip">
      {images.map((img) => (
        <li key={img.id} className="aspect-square rounded-lg overflow-hidden bg-muted/30">
          <a
            href={`#image-${img.id}`}
            data-image-id={img.id}
            className="block w-full h-full"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={img.signedUrl}
              alt={img.caption ?? ""}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </a>
        </li>
      ))}
    </ul>
  )
}
```

- [ ] **Step 2: Verify type-check**

```
npx tsc --noEmit
```
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/components/images/day-strip.tsx
git commit -m "feat(gallery): DayStrip presentational grid"
```

---

## Task 12: `ImageViewer` client component

**Files:**
- Create: `src/components/images/image-viewer.tsx`
- Test: `src/components/images/image-viewer.test.tsx`

The viewer is a controlled modal that opens when an image is clicked. To keep this self-contained, expose it as a client wrapper that holds open/close state and binds to anchor clicks via `data-image-id`. We also accept an `onDelete` prop so the test can assert the call.

- [ ] **Step 1: Write the failing tests**

Create `src/components/images/image-viewer.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { ImageViewer } from "./image-viewer"

const deleteMock = vi.fn(async () => ({ ok: true as const }))

vi.mock("@/app/(app)/plants/_actions", () => ({
  deleteImage: (...args: unknown[]) => deleteMock(...args),
}))

beforeEach(() => {
  deleteMock.mockClear()
  vi.spyOn(window, "confirm").mockReturnValue(true)
})

const IMAGE = {
  id: "abc",
  signedUrl: "https://example.test/x.webp",
  caption: "hola",
  takenAt: "2026-05-09T12:00:00Z",
}

describe("ImageViewer", () => {
  it("renders nothing when no image is open", () => {
    render(<ImageViewer image={null} onClose={() => {}} />)
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("renders the image and caption when open", () => {
    render(<ImageViewer image={IMAGE} onClose={() => {}} />)
    expect(screen.getByRole("dialog")).toBeInTheDocument()
    expect(screen.getByAltText("hola")).toHaveAttribute("src", IMAGE.signedUrl)
  })

  it("calls deleteImage with the image id after confirm", async () => {
    const onClose = vi.fn()
    render(<ImageViewer image={IMAGE} onClose={onClose} />)
    fireEvent.click(screen.getByRole("button", { name: /eliminar/i }))
    await screen.findByRole("dialog") // still mounted until close
    expect(deleteMock).toHaveBeenCalledWith({ imageId: "abc" })
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```
npx vitest run src/components/images/image-viewer.test.tsx
```
Expected: FAIL.

- [ ] **Step 3: Write the component**

Create `src/components/images/image-viewer.tsx`:

```tsx
"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { X, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { deleteImage } from "@/app/(app)/plants/_actions"
import type { DayImage } from "./day-strip"

type Props = {
  image: DayImage | null
  onClose: () => void
}

export function ImageViewer({ image, onClose }: Props) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!image) return null

  async function handleDelete() {
    if (!image) return
    if (!window.confirm("¿Eliminar esta foto?")) return
    setBusy(true)
    setError(null)
    const result = await deleteImage({ imageId: image.id })
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    router.refresh()
    onClose()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/90 flex flex-col"
    >
      <header className="flex items-center justify-between p-3">
        <Button variant="ghost" size="sm" onClick={onClose} aria-label="Cerrar">
          <X className="size-5" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleDelete}
          disabled={busy}
          className="text-destructive"
        >
          <Trash2 className="size-4 mr-1" />
          Eliminar
        </Button>
      </header>

      <div className="flex-1 flex items-center justify-center px-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image.signedUrl}
          alt={image.caption ?? ""}
          className="max-w-full max-h-full object-contain"
        />
      </div>

      {(image.caption || error) && (
        <footer className="p-3 text-center space-y-1">
          {image.caption && <p className="text-sm text-foreground/90">{image.caption}</p>}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </footer>
      )}
    </div>
  )
}
```

- [ ] **Step 4: Run tests to verify they pass**

```
npx vitest run src/components/images/image-viewer.test.tsx
```
Expected: 3 passing.

- [ ] **Step 5: Commit**

```bash
git add src/components/images/image-viewer.tsx src/components/images/image-viewer.test.tsx
git commit -m "feat(gallery): ImageViewer modal with delete confirm"
```

---

## Task 13: Gallery page

**Files:**
- Create: `src/app/(app)/plants/[id]/gallery/page.tsx`

The page wires together the calendar, day strip, and viewer. Because `ImageViewer` is client and needs `image` state, we wrap the page client-side using a small `<GalleryClient>` shell — but to avoid an extra component file, we use an in-page client island that mounts the viewer after the day strip.

To keep file responsibilities focused, we'll create one tiny client island here as a default export of a separate file. Update File Structure: also create `src/components/images/gallery-client.tsx`.

**Files (revised for this task):**
- Create: `src/components/images/gallery-client.tsx`
- Create: `src/app/(app)/plants/[id]/gallery/page.tsx`

- [ ] **Step 1: Write the gallery client island**

Create `src/components/images/gallery-client.tsx`:

```tsx
"use client"

import { useState } from "react"
import { ImageViewer } from "./image-viewer"
import type { DayImage } from "./day-strip"

type Props = {
  images: DayImage[]
  children: React.ReactNode
}

export function GalleryClient({ images, children }: Props) {
  const [openId, setOpenId] = useState<string | null>(null)
  const open = images.find((i) => i.id === openId) ?? null

  function onClick(e: React.MouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement
    const a = target.closest("a[data-image-id]") as HTMLAnchorElement | null
    if (!a) return
    e.preventDefault()
    const id = a.getAttribute("data-image-id")
    if (id) setOpenId(id)
  }

  return (
    <div onClick={onClick}>
      {children}
      <ImageViewer image={open} onClose={() => setOpenId(null)} />
    </div>
  )
}
```

- [ ] **Step 2: Write the gallery page**

Create `src/app/(app)/plants/[id]/gallery/page.tsx`:

```tsx
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Plus } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { GalleryCalendar } from "@/components/images/gallery-calendar"
import { DayStrip, type DayImage } from "@/components/images/day-strip"
import { GalleryClient } from "@/components/images/gallery-client"
import { signImagePaths } from "@/lib/images/signed-urls"
import { parseSelectedDate } from "./_date"

export default async function GalleryPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { date?: string }
}) {
  const supabase = createClient()
  const selectedDate = parseSelectedDate(searchParams.date)

  const { data: plant } = await supabase
    .from("plants")
    .select("id, name")
    .eq("id", params.id)
    .single()
  if (!plant) notFound()

  const { data: dateRows } = await supabase
    .from("daily_logs")
    .select("log_date, log_images(id)")
    .eq("plant_id", plant.id)

  const datesWithImages = new Set<string>()
  for (const row of dateRows ?? []) {
    if (Array.isArray(row.log_images) && row.log_images.length > 0) {
      datesWithImages.add(row.log_date)
    }
  }

  const { data: dayRows } = await supabase
    .from("log_images")
    .select("id, storage_path, caption, taken_at, daily_logs!inner(log_date)")
    .eq("plant_id", plant.id)
    .eq("daily_logs.log_date", selectedDate)
    .order("taken_at", { ascending: false })

  const paths = (dayRows ?? []).map((r) => r.storage_path)
  const signed = await signImagePaths(supabase, paths)
  const images: DayImage[] = (dayRows ?? []).map((r) => ({
    id: r.id,
    signedUrl: signed.get(r.storage_path) ?? "",
    caption: r.caption,
    takenAt: r.taken_at,
  }))

  return (
    <div className="space-y-6 animate-drift-in">
      <Link
        href={`/plants/${plant.id}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Volver a {plant.name}
      </Link>

      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="label-cap text-accent">— Galería</p>
          <h1 className="font-display text-3xl italic">{plant.name}</h1>
        </div>
        <Link
          href={`/plants/${plant.id}/images/new?date=${selectedDate}`}
          className="inline-flex items-center gap-1 text-sm text-accent hover:underline"
        >
          <Plus className="size-4" />
          Foto
        </Link>
      </header>

      <GalleryCalendar
        plantId={plant.id}
        selectedDate={selectedDate}
        datesWithImages={datesWithImages}
      />

      <GalleryClient images={images}>
        <DayStrip plantId={plant.id} date={selectedDate} images={images} />
      </GalleryClient>
    </div>
  )
}
```

- [ ] **Step 3: Verify type-check**

```
npx tsc --noEmit
```
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/components/images/gallery-client.tsx src/app/\(app\)/plants/\[id\]/gallery/page.tsx
git commit -m "feat(gallery): /plants/[id]/gallery page with calendar, day strip, and viewer"
```

---

## Task 14: Plant detail links to gallery + upload

**Files:**
- Modify: `src/app/(app)/plants/[id]/page.tsx`

Add two `<Button render={<Link.../>}>` actions to the existing action bar (the `<div className="flex flex-col gap-2">` block at the bottom of the page) — one for the gallery and one for the upload page.

- [ ] **Step 1: Add the imports**

In `src/app/(app)/plants/[id]/page.tsx`, no new icon import is required (we'll keep the action bar visually consistent with the existing "Editar" button). Confirm the file's existing imports are unchanged.

- [ ] **Step 2: Add the two Button-as-Link entries inside the action bar**

Replace the existing action bar (lines around the bottom of the page that look like this):

```tsx
      <div className="flex flex-col gap-2">
        <AdvancePhaseButton plantId={plant.id} currentPhase={phase} />
        <Button variant="ghost" render={<Link href={`/plants/${plant.id}/edit`} />}>
          Editar
        </Button>
      </div>
```

…with:

```tsx
      <div className="flex flex-col gap-2">
        <AdvancePhaseButton plantId={plant.id} currentPhase={phase} />
        <Button variant="ghost" render={<Link href={`/plants/${plant.id}/gallery`} />}>
          Galería
        </Button>
        <Button variant="ghost" render={<Link href={`/plants/${plant.id}/images/new`} />}>
          Foto
        </Button>
        <Button variant="ghost" render={<Link href={`/plants/${plant.id}/edit`} />}>
          Editar
        </Button>
      </div>
```

- [ ] **Step 3: Verify**

```
npx tsc --noEmit
npx next lint
```
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/app/\(app\)/plants/\[id\]/page.tsx
git commit -m "feat(plants): detail page links to gallery and image upload"
```

---

## Task 15: PlantCard thumbnail + warning

**Files:**
- Modify: `src/components/plants/plant-card.tsx`
- Create-or-modify: `src/components/plants/plant-card.test.tsx`

- [ ] **Step 1: Write failing tests**

Create or replace `src/components/plants/plant-card.test.tsx`:

```tsx
import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { PlantCard } from "./plant-card"

const BASE = {
  id: "11111111-1111-1111-1111-111111111111",
  name: "Test",
  genetic: "OG",
  pot_size: "7L",
  growth_phase: "vegetative" as const,
  phase_started_at: "2026-05-01",
}

describe("PlantCard", () => {
  it("renders the today image when hasImageToday is true", () => {
    render(
      <PlantCard
        plant={BASE}
        hasImageToday
        todayImageUrl="https://example.test/today.webp"
      />,
    )
    const img = screen.getByAltText(/foto de hoy/i) as HTMLImageElement
    expect(img.src).toBe("https://example.test/today.webp")
    expect(screen.queryByText(/sin foto hoy/i)).toBeNull()
  })

  it("renders the warning chip when hasImageToday is false", () => {
    render(<PlantCard plant={BASE} hasImageToday={false} />)
    expect(screen.getByText(/sin foto hoy/i)).toBeInTheDocument()
    expect(screen.queryByAltText(/foto de hoy/i)).toBeNull()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```
npx vitest run src/components/plants/plant-card.test.tsx
```
Expected: FAIL (props don't exist yet).

- [ ] **Step 3: Modify the component**

Edit `src/components/plants/plant-card.tsx`:

1. Update the `PlantCardProps` type to include the new optional fields:

```ts
type PlantCardProps = {
  plant: {
    id: string
    name: string
    genetic: string
    pot_size: string
    growth_phase: GrowthPhase
    phase_started_at: string
  }
  hasImageToday?: boolean
  todayImageUrl?: string
}
```

2. Update the function signature: `export function PlantCard({ plant, hasImageToday, todayImageUrl }: PlantCardProps) {`.

3. In the taxonomic header row (the flex container that already shows the № tag and phase label), insert a warning chip just before the phase label when `hasImageToday === false`:

```tsx
{hasImageToday === false && (
  <span className="inline-flex items-center gap-1 text-[0.65rem] uppercase tracking-wider text-yellow-400/80 mr-2">
    <span className="size-1.5 rounded-full bg-yellow-400/80" aria-hidden />
    Sin foto hoy
  </span>
)}
```

4. Replace the existing `ArrowUpRight` "hover affordance" `<div>` (the one positioned `absolute bottom-3 right-3 ...`) with a thumbnail when `todayImageUrl` is set, otherwise keep the arrow:

```tsx
{todayImageUrl ? (
  <div className="absolute bottom-3 right-3 size-12 rounded-lg overflow-hidden border border-border/70 bg-muted/30">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img
      src={todayImageUrl}
      alt="Foto de hoy"
      className="w-full h-full object-cover"
      loading="lazy"
    />
  </div>
) : (
  <div className="absolute bottom-3 right-3 size-8 rounded-full border border-border/70 bg-background/60 flex items-center justify-center opacity-0 -translate-x-1 group-hover/card:opacity-100 group-hover/card:translate-x-0 transition-all">
    <ArrowUpRight className="size-4 text-accent" aria-hidden />
  </div>
)}
```

- [ ] **Step 4: Run tests to verify they pass**

```
npx vitest run src/components/plants/plant-card.test.tsx
```
Expected: 2 passing.

- [ ] **Step 5: Commit**

```bash
git add src/components/plants/plant-card.tsx src/components/plants/plant-card.test.tsx
git commit -m "feat(plants): PlantCard thumbnail and 'sin foto hoy' chip"
```

---

## Task 16: Dashboard query for today's images

**Files:**
- Modify: `src/app/(app)/dashboard/page.tsx`

- [ ] **Step 1: Add the query and pass new props**

In `src/app/(app)/dashboard/page.tsx`, after the existing plants fetch, add an extra query for today's images and mint signed URLs:

```ts
import { signImagePaths } from "@/lib/images/signed-urls"

// inside DashboardPage(), after `const { data: plants } = ...`:
const today = new Date().toISOString().slice(0, 10)
const plantIds = (plants ?? []).map((p) => p.id)

let todayByPlant = new Map<string, string>() // plantId -> storage_path
if (plantIds.length > 0) {
  const { data: imgs } = await supabase
    .from("log_images")
    .select("plant_id, storage_path, taken_at, daily_logs!inner(log_date)")
    .in("plant_id", plantIds)
    .eq("daily_logs.log_date", today)
    .order("taken_at", { ascending: false })

  for (const row of imgs ?? []) {
    if (!todayByPlant.has(row.plant_id)) {
      todayByPlant.set(row.plant_id, row.storage_path)
    }
  }
}

const signed = await signImagePaths(supabase, Array.from(todayByPlant.values()))
```

Then update the `PlantCard` JSX to pass the new props:

```tsx
{plants.map((plant, i) => {
  const storagePath = todayByPlant.get(plant.id)
  const todayImageUrl = storagePath ? signed.get(storagePath) : undefined
  return (
    <li
      key={plant.id}
      style={{ animationDelay: `${i * 60}ms` }}
      className="animate-drift-in"
    >
      <PlantCard
        plant={{
          id: plant.id,
          name: plant.name,
          genetic: plant.genetic,
          pot_size: plant.pot_size,
          growth_phase: plant.growth_phase as GrowthPhase,
          phase_started_at: plant.phase_started_at,
        }}
        hasImageToday={Boolean(todayImageUrl)}
        todayImageUrl={todayImageUrl}
      />
    </li>
  )
})}
```

- [ ] **Step 2: Verify**

```
npx tsc --noEmit
npm run build
```
Expected: PASS, no warnings.

- [ ] **Step 3: Commit**

```bash
git add src/app/\(app\)/dashboard/page.tsx
git commit -m "feat(dashboard): surface today's image and warning per plant card"
```

---

## Task 17: E2E images flow

**Files:**
- Create: `tests/e2e/images.spec.ts`

- [ ] **Step 1: Write the E2E spec**

Create `tests/e2e/images.spec.ts`:

```ts
import { test, expect, type Page } from "@playwright/test"
import path from "node:path"
import fs from "node:fs"
import os from "node:os"

const PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=",
  "base64",
)

function tmpPng(name: string): string {
  const p = path.join(os.tmpdir(), `${name}-${Date.now()}.png`)
  fs.writeFileSync(p, PNG_BYTES)
  return p
}

async function registerFreshUser(page: Page): Promise<void> {
  const email = `e2e-img-${Date.now()}-${Math.floor(Math.random() * 1000)}@example.test`
  const password = "test-password-123!"
  await page.goto("/register")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Contraseña", { exact: true }).fill(password)
  await page.getByLabel("Confirmar contraseña").fill(password)
  await page.getByRole("button", { name: /crear cuenta/i }).click()
  await page.waitForURL("**/dashboard")
}

async function createPlant(page: Page, name: string) {
  await page.getByRole("link", { name: /agregar la primera|nueva planta/i }).click()
  await page.getByLabel(/nombre/i).fill(name)
  await page.getByLabel(/genética/i).fill("OG")
  await page.getByLabel(/tamaño de maceta/i).fill("7L")
  await page.getByRole("radio", { name: /semilla/i }).check()
  await page.getByRole("button", { name: /crear planta/i }).click()
  await page.waitForURL(/\/plants\/[0-9a-f-]+$/)
}

test("upload + gallery + dashboard reflects today image", async ({ page }) => {
  await registerFreshUser(page)
  await createPlant(page, "Foto-Hoy")

  await page.getByRole("link", { name: /foto/i }).first().click()
  await page.waitForURL(/\/plants\/[0-9a-f-]+\/images\/new$/)

  await page.getByLabel(/fotos/i).setInputFiles([tmpPng("a"), tmpPng("b")])
  await page.getByRole("button", { name: /subir/i }).click()

  await page.waitForURL(/\/plants\/[0-9a-f-]+\/gallery/)
  const tiles = page.locator('[data-testid="day-strip"] img')
  await expect(tiles).toHaveCount(2)

  await page.goto("/dashboard")
  await expect(page.getByAltText("Foto de hoy").first()).toBeVisible()
  await expect(page.getByText(/sin foto hoy/i)).toHaveCount(0)
})

test("backdated upload appears under that date", async ({ page }) => {
  await registerFreshUser(page)
  await createPlant(page, "Backdate")

  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)

  await page.getByRole("link", { name: /foto/i }).first().click()
  await page.getByLabel(/fecha/i).fill(yesterday)
  await page.getByLabel(/fotos/i).setInputFiles([tmpPng("y")])
  await page.getByRole("button", { name: /subir/i }).click()

  await page.waitForURL(new RegExp(`/gallery\\?date=${yesterday}`))
  await expect(page.locator('[data-testid="day-strip"] img')).toHaveCount(1)

  await page.goto("/dashboard")
  await expect(page.getByText(/sin foto hoy/i)).toBeVisible()
})

test("delete an image removes it and resurfaces the warning", async ({ page }) => {
  await registerFreshUser(page)
  await createPlant(page, "Delete-Me")

  await page.getByRole("link", { name: /foto/i }).first().click()
  await page.getByLabel(/fotos/i).setInputFiles([tmpPng("d")])
  await page.getByRole("button", { name: /subir/i }).click()
  await page.waitForURL(/\/plants\/[0-9a-f-]+\/gallery/)

  await page.locator('[data-testid="day-strip"] a').first().click()
  page.once("dialog", (d) => d.accept())
  await page.getByRole("button", { name: /eliminar/i }).click()

  await expect(page.locator('[data-testid="day-strip"] a')).toHaveCount(0)

  await page.goto("/dashboard")
  await expect(page.getByText(/sin foto hoy/i)).toBeVisible()
})

test("no upload shows missing-today warning on dashboard", async ({ page }) => {
  await registerFreshUser(page)
  await createPlant(page, "No-Photo")

  await page.goto("/dashboard")
  await expect(page.getByText(/sin foto hoy/i)).toBeVisible()
})
```

- [ ] **Step 2: Run E2E to verify**

```
npm run test:e2e
```
Expected: previously-passing tests still pass; the four new tests pass.

- [ ] **Step 3: Commit**

```bash
git add tests/e2e/images.spec.ts
git commit -m "test(e2e): images upload, gallery, delete, and dashboard warning"
```

---

## Task 18: Final verification

- [ ] **Step 1: Type-check**

```
npx tsc --noEmit
```
Expected: PASS.

- [ ] **Step 2: Lint**

```
npx next lint
```
Expected: PASS with no new warnings.

- [ ] **Step 3: Unit tests**

```
npm test
```
Expected: previous tests + new ones (≥10 new test cases) pass.

- [ ] **Step 4: Integration tests**

```
npm run test:integration
```
Expected: PASS, with 2 new RLS cases for `log_images`.

- [ ] **Step 5: E2E**

```
npm run test:e2e
```
Expected: existing 3 + 4 new = 7 passing.

- [ ] **Step 6: Build**

```
npm run build
```
Expected: PASS with zero warnings.

- [ ] **Step 7: Manual smoke test on a phone (the spec's stated DoD)**

Open the app on a real phone (or browser dev-tools mobile emulation):

- Take a photo with the camera from `/plants/[id]/images/new`. Verify it appears on the gallery and dashboard card.
- Pick from the photo library; same verification.
- Open a photo in the viewer, delete it, verify the gallery and dashboard refresh.
- Plant with no photos today: verify "Sin foto hoy" chip on the dashboard.

If anything regresses, fix in a follow-up commit before considering Phase 3a complete.
