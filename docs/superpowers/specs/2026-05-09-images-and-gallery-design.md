# GrowLog — Phase 3a: Images & Gallery Design

**Status:** Draft for review.
**Predecessor:** `docs/superpowers/specs/2026-05-09-plants-crud-design.md` (Phase 2: Plants CRUD, complete).
**Successor:** Phase 3b — Daily Log form (mounts on the same `daily_logs` rows this phase creates implicitly).

---

## 1. Goal

Let an authenticated user upload photos for any plant on any date, browse them through a calendar gallery, and see today's photo (or a "missing" warning) on the dashboard plant card.

## 2. Scope

### In scope

- Per-plant upload page (`/plants/[id]/images/new`): pick a date (defaults to today), select 1–N photos from camera or library, optional caption, submit.
- Per-plant gallery page (`/plants/[id]/gallery`): month calendar with markers on dates that have images; tapping a date shows that day's photos. Defaults to today.
- Image fullscreen viewer with delete.
- Dashboard plant card: shows today's most recent image; shows a "no photo today" warning when the plant has zero images for `CURRENT_DATE`.
- Implicit creation of a `daily_logs` row when an image is uploaded for a date that has no log yet (all log fields stay null/default).

### Out of scope

- Daily-log form (the rest of `daily_logs` columns: watered, water_ml, symptoms, etc.). Phase 3b owns this.
- Editing image caption or image date after upload.
- Cover-image pinning. The card always shows the most recently uploaded image for today (`taken_at DESC LIMIT 1`).
- Cross-plant gallery / global timeline.
- Bulk delete or multi-select on the gallery.
- Server-side image processing (resizing, EXIF stripping). Compression happens client-side.
- Phase history or image-to-phase tagging.

## 3. Decisions and rationale

| Decision | Choice | Why |
|---|---|---|
| Image ↔ log relationship | Auto-upsert empty `daily_logs` row on image upload | Keeps `log_images.log_id NOT NULL` from the existing schema with no migration. Phase 3b's daily-log form just edits the same row when it lands. |
| Page granularity | Per-plant routes | Matches existing `/plants/[id]/*` shape. Each plant's gallery is independent. A global gallery can be added later without restructuring. |
| Submit shape | Multi-image, single date per submit | Matches the user mental model of "uploading photos for a day." Natural for backdating: pick a date once, dump several photos. |
| Card image pick | `ORDER BY taken_at DESC LIMIT 1` for today | Predictable, no extra column. The latest photo is usually the most informative. |
| Missing-today warning | Plant has zero images dated today (server's `CURRENT_DATE`) | Simple, matches the literal goal. No coupling to log presence. |
| Gallery layout | Month calendar on top, day strip below | Calendar acts both as filter and as overview ("which days have photos?"). Defaults to today. |
| Input source | Single `<input type="file" accept="image/*" capture="environment" multiple>` | Mobile shows camera + library; desktop shows file picker. One control covers both. |
| Image ops this phase | View + delete | Caption/date editing adds server actions and tests for a low-frequency need. Defer. |
| Upload pipeline | Client-direct upload to Storage, then Server Action records rows | Bypasses Vercel's ~4.5 MB function body limit; reuses `browser-image-compression` (already in deps) and existing storage RLS policies. Orphan blobs on partial failure are practical, not security-relevant. |
| Compression target | WebP, max edge 1600 px, quality 0.82 | Matches the existing storage path convention (`*.webp`). 1600 px is enough for fullscreen on the largest phones; quality 0.82 keeps files <200 KB typical. |
| Signed URL strategy | Mint server-side per request, scoped to the day strip and the dashboard "today" image | Avoids leaking long-lived URLs in HTML. ~1 hour expiry. Day switches re-render the page via `?date=` query param so URLs refresh naturally. |

## 4. Architecture

### 4.1 Layering

- **Server Components** for read paths: gallery page (fetches plant, image-date markers, signed URLs for the selected day) and dashboard (extended to fetch today's image per plant).
- **Client Components** for interaction: upload form (compression + direct storage upload), gallery calendar (selected-date state synced to URL), image viewer (fullscreen modal + delete confirm).
- **Server Actions** in `src/app/(app)/plants/_actions.ts` for `recordImages` and `deleteImage`. They follow the same shape as the Phase 2 actions.
- **Browser Supabase client** is used by the upload form *only* to PUT blobs to Storage. All DB writes still go through Server Actions.
- **Zod schemas** in `src/lib/schemas/log-image.schema.ts` validate the action input on the server (defense in depth; the client also pre-validates).

### 4.2 Why this layering

- Direct-to-Storage upload from the browser is necessary because Vercel function bodies cap at ~4.5 MB. Compressed photos average 100–200 KB, but a multi-image submit easily exceeds the cap.
- The Server Action stays the source of truth for "an image now exists logically": it owns the `daily_logs` upsert and the `log_images` insert. The client never inserts DB rows.
- Storage RLS policies (Phase 1, migration `20260508000004_storage_bucket.sql`) already require the path's first segment to equal `auth.uid()`, so the browser upload is authorized identically to any other user action — no new policies needed.
- The Server Action additionally validates that submitted paths start with `{authenticated_user_id}/{plantId}/{date}/` before insert. This guards against a hostile client recording a path it didn't actually own (RLS storage already prevents the *upload*, but the action shouldn't trust the path string blindly).

### 4.3 Data flow — upload

1. Client opens `/plants/[id]/images/new`. The Server Component fetches the plant (RLS-scoped; `notFound()` if missing) and renders `<UploadForm plantId={id} userId={user.id} />`.
2. User picks a date (default = today, type=date input), selects N files (camera or library), enters an optional caption.
3. On submit, the client:
   1. For each file: `imageCompression(file, { maxWidthOrHeight: 1600, fileType: 'image/webp', initialQuality: 0.82 })`.
   2. Builds path: `${userId}/${plantId}/${date}/${Date.now()}-${i}.webp`.
   3. `await supabase.storage.from('grow-images').upload(path, blob, { contentType: 'image/webp' })`. RLS storage policy authorizes via `auth.uid()`.
   4. Tracks success/failure per file. On any failure, renders an inline per-file error and stops before calling the action — no partial DB state.
4. With all N paths uploaded, the form invokes `recordImages({ plantId, date, paths, caption })`.
5. Server action:
   1. Re-validates input via Zod.
   2. Re-checks the authenticated user id and asserts every path starts with `${authUserId}/${plantId}/${date}/`.
   3. Upserts the daily_logs row: `INSERT INTO daily_logs (plant_id, user_id, log_date) VALUES (...) ON CONFLICT (plant_id, log_date) DO NOTHING RETURNING id`. If no row returned (already existed), `SELECT id FROM daily_logs WHERE plant_id = ? AND log_date = ?`.
   4. Inserts N `log_images` rows: `log_id`, `plant_id`, `user_id`, `storage_path`, `caption` (or null), `taken_at = NOW()`.
   5. `revalidatePath('/dashboard')` and `revalidatePath('/plants/[id]/gallery')`.
   6. `redirect('/plants/[id]/gallery?date=YYYY-MM-DD')`.
6. If the action errors after Storage uploads succeeded, the blobs become orphans (no DB row references them). They are not user-visible. We do not garbage-collect them in Phase 3a.

### 4.4 Data flow — gallery

1. `/plants/[id]/gallery?date=YYYY-MM-DD` Server Component (when `?date=` is missing or malformed, the helper in `_date.ts` falls back to today):
   1. Fetches the plant (notFound on miss).
   2. Fetches all `(daily_logs.log_date)` distinct values that have at least one image for this plant — used to mark the calendar. Query: `SELECT DISTINCT dl.log_date FROM daily_logs dl JOIN log_images li ON li.log_id = dl.id WHERE dl.plant_id = ?`.
   3. Fetches the selected day's images: `SELECT li.id, li.storage_path, li.caption, li.taken_at FROM log_images li JOIN daily_logs dl ON dl.id = li.log_id WHERE dl.plant_id = ? AND dl.log_date = ? ORDER BY li.taken_at DESC`.
   4. Mints signed URLs (1 h) for the day's images: `supabase.storage.from('grow-images').createSignedUrls(paths, 3600)`.
2. `<GalleryCalendar selectedDate plantId datesWithImages />` (Client) renders the month grid. Tapping another day pushes `?date=YYYY-MM-DD` via `router.push`, triggering a server re-render with fresh signed URLs.
3. `<DayStrip images={signedImages} />` renders the day's photos as a grid. Tapping one opens `<ImageViewer image onDelete={deleteImageAction} />` (Client) — fullscreen with a delete button.
4. The `?date=` param is the single source of truth for selected day; refresh-safe and shareable.

### 4.5 Data flow — delete

1. ImageViewer's delete button opens a `window.confirm("¿Eliminar esta foto?")`.
2. On confirm, calls `deleteImage(imageId)`:
   1. `SELECT storage_path FROM log_images WHERE id = ?` (RLS-scoped; rejects if not the user's).
   2. `DELETE FROM log_images WHERE id = ?`. RLS protects.
   3. `supabase.storage.from('grow-images').remove([storage_path])`. If this fails (already gone), ignore.
3. `revalidatePath('/dashboard')` and `revalidatePath('/plants/[id]/gallery')`.
4. The viewer closes; the day strip re-renders with one fewer item.
5. We do **not** delete the implicit `daily_logs` row when its last image is removed. Phase 3b will reuse it; an empty log is harmless.

### 4.6 Data flow — dashboard plant card

1. The dashboard Server Component already runs one query for plants. It now runs one extra query in parallel:
   ```sql
   SELECT li.plant_id, li.storage_path, li.taken_at
   FROM log_images li
   JOIN daily_logs dl ON dl.id = li.log_id
   WHERE li.plant_id = ANY(:plantIds) AND dl.log_date = CURRENT_DATE
   ORDER BY li.plant_id, li.taken_at DESC
   ```
   The dashboard groups by `plant_id` in JS and keeps the first (most recent) row per plant.
2. For each plant with a today image, mint a signed URL (~1 h). Pass `todayImageUrl?: string` and `hasImageToday: boolean` to `<PlantCard>`.
3. `<PlantCard>` renders the image as a small thumbnail anchored at the bottom-right of the card (see 6.5). When `!hasImageToday`, it renders a small warning chip ("Sin foto hoy") near the day count.

## 5. Files

### New

```
src/
├── app/(app)/plants/[id]/
│   ├── images/new/page.tsx              (Server shell; mounts <UploadForm>)
│   └── gallery/
│       ├── page.tsx                     (Server: fetch plant, dates-with-images, day's images, signed URLs)
│       └── _date.ts                     (small helper to parse and validate ?date=)
├── components/images/
│   ├── upload-form.tsx                  (Client; compression + direct storage upload; calls recordImages)
│   ├── upload-form.test.tsx
│   ├── gallery-calendar.tsx             (Client; month grid with markers; pushes ?date=)
│   ├── gallery-calendar.test.tsx
│   ├── day-strip.tsx                    (Server-renderable; just lays out signed image URLs)
│   ├── image-viewer.tsx                 (Client; fullscreen modal + delete confirm)
│   └── image-viewer.test.tsx
└── lib/
    ├── schemas/
    │   ├── log-image.schema.ts          (Zod schemas: recordImagesInput, deleteImageInput)
    │   └── log-image.schema.test.ts
    └── images/
        ├── compress.ts                  (browser-image-compression wrapper, fixed config)
        ├── compress.test.ts
        └── signed-urls.ts               (server helper: bulk createSignedUrls + path validation)
```

### Modified

- `src/app/(app)/plants/_actions.ts` — add `recordImages` and `deleteImage`. Existing actions untouched.
- `src/app/(app)/dashboard/page.tsx` — add the "today images" query and pass `todayImageUrl`/`hasImageToday` props into `<PlantCard>`.
- `src/components/plants/plant-card.tsx` — accept new optional props; render thumbnail or warning chip; nothing else changes.
- `src/app/(app)/plants/[id]/page.tsx` — add a small "Galería" link/button pointing to `/plants/[id]/gallery` and a "+ Foto" link pointing to `/plants/[id]/images/new`.
- `tests/integration/rls.test.ts` — extend with three cases:
  - User B cannot insert a `log_images` row referencing User A's plant.
  - User B cannot SELECT User A's `log_images` rows.
  - User B cannot DELETE User A's `log_images` row.

### Not touched

- No new migrations. The existing `daily_logs`, `log_images`, storage bucket, and RLS policies all suffice.
- `lib/supabase/*` — already final.
- Auth, app shell, plant CRUD pages.

## 6. Components

### 6.1 `UploadForm` (Client)

```
plantId: string
userId: string
```

- Fields: `date` (type=date, default today, max=today), `caption` (optional textarea, shared across the batch), `files` (input type=file, accept="image/*", capture="environment", multiple, required min 1, max 20).
- Local state: `status: 'idle' | 'compressing' | 'uploading' | 'recording' | 'done' | 'error'`, plus per-file progress.
- On submit:
  1. Disable inputs.
  2. Compress files in parallel (`Promise.all`).
  3. Upload to Storage in parallel; collect successful paths.
  4. If all uploads succeeded, call `recordImages` server action with the path list.
  5. On action success, redirects (handled inside the action).
- On error at any step: surface a top-of-form `<p role="alert">` plus the per-file row's failure flag. The user can fix the affected file(s) and retry.

### 6.2 `GalleryCalendar` (Client)

```
plantId: string
selectedDate: string            // YYYY-MM-DD
datesWithImages: Set<string>    // YYYY-MM-DD strings
```

- Month grid for the month containing `selectedDate`. Prev/next month chevrons.
- Days with images get a small accent dot beneath the number; the selected day is highlighted.
- Tapping a day calls `router.push(`/plants/${plantId}/gallery?date=${YYYY-MM-DD}`, { scroll: false })`.
- Future dates are disabled (no upload-from-the-future).

### 6.3 `DayStrip` (Server)

```
images: Array<{ id: string, signedUrl: string, caption: string | null, takenAt: string }>
```

- Renders a 3-column grid (mobile) of square thumbnails. Each tile is a button that opens `<ImageViewer>`.
- Empty state: "No hay fotos para este día." with a `<Link>` to `/plants/[id]/images/new?date=...`.

### 6.4 `ImageViewer` (Client)

```
image: { id: string, signedUrl: string, caption: string | null, takenAt: string }
onClose: () => void
```

- Full-screen modal (Base UI dialog). Tap outside or press Esc to close.
- Shows the image at native resolution, caption below, taken_at as relative time.
- "Eliminar" button → `window.confirm("¿Eliminar esta foto?")` → `deleteImage(image.id)` server action → close on success.

### 6.5 `PlantCard` modifications

Adds two optional props:

```
todayImageUrl?: string
hasImageToday: boolean
```

- When `todayImageUrl` is set: a `size-12` rounded square thumbnail (`<img>` with the signed URL) anchors the bottom-right of the card, replacing the existing `ArrowUpRight` hover affordance. Tapping the card still navigates to the detail page; the thumbnail itself is non-interactive (the link wraps the whole card).
- When `!hasImageToday`: a small warning chip ("Sin foto hoy") with a yellow accent dot is rendered inside the taxonomic header row, to the left of the phase label. The rest of the card layout is unchanged.

## 7. Validation

### 7.1 `src/lib/schemas/log-image.schema.ts`

```ts
import { z } from "zod"

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export const recordImagesInputSchema = z.object({
  plantId: z.string().uuid(),
  date:    z.string().regex(ISO_DATE, "Fecha inválida"),
  paths:   z.array(z.string().min(1)).min(1).max(20),
  caption: z.string().trim().max(200).optional().or(z.literal("")),
})
export type RecordImagesInput = z.infer<typeof recordImagesInputSchema>

export const deleteImageInputSchema = z.object({
  imageId: z.string().uuid(),
})
export type DeleteImageInput = z.infer<typeof deleteImageInputSchema>
```

### 7.2 Server-side enforcement

- `recordImages` re-runs the schema (defense in depth).
- After validation, the action looks up the authenticated user (`supabase.auth.getUser()`) and asserts every path starts with `${authUserId}/${plantId}/${date}/`. Any mismatch → return `{ error: "Ruta inválida" }` and abort. RLS already guards inserts (`user_id = auth.uid()`), but path validation prevents associating a row with a path the user didn't upload.
- `deleteImage` reads the `storage_path` via the user-scoped Supabase client; RLS makes the lookup safe ("not yours" returns no row).

## 8. Error handling

| Surface | Strategy |
|---|---|
| Compression failure (one file) | Inline per-file error; the file is excluded from the batch. User can retry by reselecting. |
| Storage upload failure (one file) | Same: per-file error, batch aborted, no Server Action call. User retries. |
| `recordImages` action failure | Returned as `formError`; uploaded blobs become orphans. Form re-enables for retry. |
| `deleteImage` storage remove fails | We swallow it (the row is already gone). Next gallery render will not list this image. The blob is an orphan. |
| Plant not found / not yours | `notFound()` from the Server Component. RLS makes "not yours" indistinguishable from "doesn't exist". |
| Signed URL expired | Day strip re-renders on date change; a minute-old `?date=` link still works for ~1 h. We don't add live URL refresh in this phase. |
| Stale gallery (image added/removed elsewhere) | `revalidatePath` after every write. Acceptable. |

## 9. Testing strategy

### 9.1 Unit (Vitest + RTL)

- `lib/schemas/log-image.schema.test.ts` — accepts valid input, rejects bad date, rejects empty paths, rejects too-many paths, rejects bad UUIDs.
- `lib/images/compress.test.ts` — calls `imageCompression` with the configured options; passes through the `File` it gets back. (We mock `browser-image-compression`.)
- `components/images/upload-form.test.tsx` — renders fields, calls compress per file, calls `supabase.storage.upload` per file, calls `recordImages` with the collected paths; on storage failure, the Server Action is never called.
- `components/images/gallery-calendar.test.tsx` — renders markers on dates in `datesWithImages`; clicking a day calls `router.push` with the right query.
- `components/images/image-viewer.test.tsx` — delete button shows confirm; on confirm, calls `deleteImage` with the image id.

### 9.2 Integration (Vitest, runs against local Supabase)

Extend `tests/integration/rls.test.ts`:
1. User B cannot INSERT a `log_images` row with `user_id = userA.id` or with a `plant_id` belonging to user A.
2. User B's SELECT on `log_images` returns zero rows for user A's images.
3. User B cannot DELETE user A's `log_images` row.

Storage policies are already covered transitively in Phase 1 tests; no duplication.

### 9.3 E2E (Playwright)

New file `tests/e2e/images.spec.ts`:
1. **Upload + gallery + dashboard:** create a plant; upload 2 images for today; on the gallery, today's marker is present and the day strip shows both; on the dashboard, the plant card shows a thumbnail and no warning.
2. **Backdate:** from the upload page, change the date to "yesterday" (computed as today - 1 in test); upload one image; gallery shows yesterday's marker and that day's strip has the image.
3. **Delete:** from the day strip, open viewer, delete; confirm gallery no longer shows it; if it was today's only image, dashboard now shows the warning.
4. **Missing-today warning:** create a plant, do not upload, dashboard shows warning chip.

## 10. Definition of done

- `npm run build` passes with zero warnings.
- `npx tsc --noEmit` passes.
- `npm test` passes (existing + new unit tests).
- `npm run test:integration` passes (existing + 3 new RLS cases).
- `npm run test:e2e` passes (existing + 4 new image tests).
- Manually on a real phone: upload from the camera, upload from the photo library, view gallery, delete an image, observe dashboard reflecting changes.
- Git log shows one commit per task per the implementation plan.

## 11. Hand-off to Phase 3b (Daily Log form)

Phase 3b inherits:
- `daily_logs` rows for any date that already has images. The log form just reads/writes the *other* columns on the same row; no schema change needed.
- The plant detail page already links to `/plants/[id]/gallery` and `/plants/[id]/images/new`. Phase 3b adds a daily-log section on the same detail page.
- Storage layout, signed-URL helper, image components — all reusable inside the daily-log form when it wants to attach a new photo as part of "log today".
