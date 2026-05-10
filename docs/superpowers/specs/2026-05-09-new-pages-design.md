# New Pages Design — Galería global, Registrar, Historial

Date: 2026-05-09  
Status: Approved

---

## Overview

Add three new screens and redesign the bottom navigation bar:

1. **Galería global** (`/gallery`) — cross-plant image gallery with calendar filter
2. **Registrar** (`/log/new`) — quick daily entry: plant picker → photo + irrigation form
3. **Historial** (`/history`) — audit timeline filtered by plant from `log_history` table

---

## 1. Navigation Bar

**File:** `src/components/layout/bottom-nav.tsx`

Change from `grid-cols-2` to `grid-cols-4` with an elevated center action button:

```
[ Inicio ] [ Galería ] [  ✚  ] [ Historial ]
```

- Slot 1 — **Inicio**: `Home` icon, links to `/dashboard`
- Slot 2 — **Galería**: `Images` icon, links to `/gallery`
- Slot 3 — **Registrar**: `Plus` icon, filled accent circle (`bg-accent text-accent-foreground`), elevated with `-mt-5`, `rounded-full`, shadow ring. Links to `/log/new`. No active-state top bar (it's an action, not a destination).
- Slot 4 — **Historial**: `ClipboardList` icon, links to `/history`

Active state (top bar indicator) applies to Inicio, Galería, and Historial only, driven by the current pathname.

---

## 2. Galería Global

**Route:** `/gallery`  
**File:** `src/app/(app)/gallery/page.tsx`

### Behavior

Same UX pattern as `/plants/[id]/gallery` but aggregated across all active plants.

- Calendar with markers on dates that have images from **any** plant
- Selecting a date queries all `log_images` joined with `daily_logs` for that date across all plants
- Images grouped by plant, each plant gets a labeled section with its name
- Reuses `GalleryCalendar`, `DayStrip`, and `GalleryClient` (image viewer modal)
- Default selected date: today

### Data queries

1. **Calendar markers:** `log_images` joined with `daily_logs` on `log_id`, group by `log_date`, collect all dates with at least one image (no plant filter)
2. **Day images:** same join, filtered by `log_date = selectedDate`, also joined to `plants` for name, ordered by `plant_id, taken_at DESC`
3. Sign all `storage_path` values via `signImagePaths`

### Component layout

```
<GalleryCalendar datesWithImages={...} (no plantId) />
{plantSections.map(section => (
  <section key={section.plantId}>
    <h2>{section.plantName}</h2>
    <GalleryClient images={section.images}>
      <DayStrip date={selectedDate} images={section.images} />
    </GalleryClient>
  </section>
))}
```

`GalleryCalendar` currently requires `plantId` to build per-plant URLs. It will be extended to accept an optional `plantId`; when absent it links to `/gallery?date=…` instead.

---

## 3. Registrar

**Route:** `/log/new` (plant picker) and `/log/new?plant=<id>` (quick form)  
**Files:**
- `src/app/(app)/log/new/page.tsx` — server component
- `src/app/(app)/log/new/_actions.ts` — server action
- `src/components/log/log-quick-form.tsx` — client form component

### Step 1 — Plant picker (no `?plant` param)

Server component loads all active plants. If only one plant exists, redirect immediately to `/log/new?plant=<id>`. Otherwise renders a list of plant cards (name + genetic + phase badge) as links to `/log/new?plant=<id>`.

### Step 2 — Quick form (`?plant=<id>`)

Server component loads the plant by id (404 if not found). Renders `LogQuickForm` with `plantId` and `userId`.

`LogQuickForm` fields:

**Foto (optional)**
- File input with preview (reuse compress logic from `src/lib/images/compress.ts`)
- Caption text input (optional)

**Riego (optional)**
- Toggle: "¿Regaste hoy?" (`watered` boolean)
- If toggled on: `water_ml` number input + `water_type` select (values from `src/lib/constants/water-types.ts`)

**Submit button:** "Guardar registro"

### Server action

`saveQuickLog(formData)`:
1. Parse and validate fields with zod schema
2. Upsert `daily_logs` for `(plant_id, log_date=today)` — only sets `watered`, `water_ml`, `water_type`; does not touch symptoms/notes/status
3. If photo provided: upload to Supabase Storage → insert `log_images` referencing the upserted `daily_logs.id`
4. Redirect to `/plants/<id>` on success

The upsert uses `onConflict('plant_id,log_date')` with `ignoreDuplicates: false` so existing logs get their irrigation fields updated without overwriting other fields.

### Validation schema

New file `src/lib/schemas/quick-log.schema.ts`:
- `plant_id`: uuid, required
- `watered`: boolean, default false
- `water_ml`: number, positive, optional (required when `watered = true`)
- `water_type`: string enum from water-types constants, optional
- `caption`: string max 280, optional

---

## 4. Historial

**Route:** `/history`  
**File:** `src/app/(app)/history/page.tsx`

### Behavior

- Plant filter at the top: select of all active plants
- Driven by `?plant=<id>` search param; when empty shows a prompt to select a plant
- Queries `log_history` filtered by `plant_id`, ordered by `changed_at DESC`, limit 100
- Each entry rendered as a timeline row

### Timeline row

Each `log_history` row has: `op` (INSERT/UPDATE/DELETE), `changed_at`, `old_data`, `new_data`.

Display:
- **Date/time** header (relative: "hace 2 días" + absolute as title attribute)
- **Op badge**: "Creado" (INSERT), "Actualizado" (UPDATE), "Eliminado" (DELETE)
- **Diff**: for UPDATE, compare `old_data` and `new_data` JSON, list only changed fields with before → after values. Map DB field names to Spanish labels (`watered` → "Riego", `water_ml` → "ml agua", `notes` → "Notas", etc.). For INSERT, show key fields from `new_data`. For DELETE, show key fields from `old_data`.

### Data

`log_history` rows do not join back to `daily_logs` (the log may have been deleted). The log date is read from `new_data.log_date` or `old_data.log_date`.

---

## File Map

| File | Change |
|---|---|
| `src/components/layout/bottom-nav.tsx` | Redesign to 4-col + elevated center FAB |
| `src/components/images/gallery-calendar.tsx` | Make `plantId` optional, derive link URL accordingly |
| `src/app/(app)/gallery/page.tsx` | New — global gallery |
| `src/app/(app)/log/new/page.tsx` | New — plant picker + quick form mount |
| `src/app/(app)/log/new/_actions.ts` | New — server action for quick log |
| `src/components/log/log-quick-form.tsx` | New — client form component |
| `src/lib/schemas/quick-log.schema.ts` | New — zod validation schema |
| `src/app/(app)/history/page.tsx` | New — audit timeline |

---

## Out of scope

- Full day log editor (symptoms, deficiencies, overall status) — accessible via plant detail page
- Registrar for past dates — always logs for today
- Pagination on Historial — limit 100 is sufficient for now
