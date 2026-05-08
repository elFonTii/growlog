GrowLog — Arquitectura del Sistema
Sistema de registro diario de cultivo indoor de cannabis

1. Visión General
GrowLog es una PWA mobile-first construida con Next.js 14 (App Router) + Supabase como backend completo (PostgreSQL, auth, storage, realtime). El objetivo es registrar el estado diario de cada planta con trazabilidad total, historial de cambios y galería fotográfica.

2. Stack Tecnológico
CapaTecnologíaJustificaciónFrontendNext.js 14 + TypeScriptApp Router, SSR/ISR, PWAEstilosTailwind CSS + shadcn/uiMobile-first, accesibleEstado globalZustandLiviano, sin boilerplateFormulariosReact Hook Form + ZodValidación tipadaBackend / DBSupabase (PostgreSQL)Auth, storage, RLS incluidosImágenesSupabase StorageBuckets por planta/díaDeployVercelEdge-compatible con Next.jsOfflinenext-pwa + service workerCache para uso sin señal

3. Modelo de Datos
plants — información estática de cada planta
sqlCREATE TABLE plants (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES auth.users NOT NULL,
  name        TEXT NOT NULL,           -- "Planta 1"
  genetic     TEXT NOT NULL,           -- "OG Kush"
  pot_size    TEXT NOT NULL,           -- "7L", "20L"
  description TEXT,
  supplier    TEXT,
  origin      TEXT CHECK (origin IN ('seed', 'clone')) NOT NULL,
  is_active   BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
daily_logs — registro diario por planta (único por planta+día)
sqlCREATE TABLE daily_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plant_id        UUID REFERENCES plants(id) ON DELETE CASCADE NOT NULL,
  user_id         UUID REFERENCES auth.users NOT NULL,
  log_date        DATE NOT NULL DEFAULT CURRENT_DATE,

  -- Riego
  watered         BOOLEAN DEFAULT FALSE,
  water_ml        INTEGER,
  water_type      TEXT CHECK (water_type IN ('sweet', 'distilled', 'osmosis', 'tap')),

  -- Estado de la planta
  stress_symptoms TEXT[],   -- ["wind burn", "overwatering"]
  excesses        TEXT[],   -- ["nitrogen", "calcium"]
  deficiencies    TEXT[],   -- ["magnesium", "iron"]
  overall_status  TEXT CHECK (overall_status IN ('excellent', 'good', 'warning', 'critical')),

  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE (plant_id, log_date)
);
log_images — fotos del log
sqlCREATE TABLE log_images (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  log_id       UUID REFERENCES daily_logs(id) ON DELETE CASCADE NOT NULL,
  plant_id     UUID REFERENCES plants(id) NOT NULL,
  storage_path TEXT NOT NULL,   -- path en Supabase Storage
  caption      TEXT,
  taken_at     TIMESTAMPTZ DEFAULT NOW()
);
log_history — auditoría automática vía trigger
sqlCREATE TABLE log_history (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  log_id     UUID REFERENCES daily_logs(id) NOT NULL,
  plant_id   UUID NOT NULL,
  changed_at TIMESTAMPTZ DEFAULT NOW(),
  changed_by UUID REFERENCES auth.users,
  old_data   JSONB,
  new_data   JSONB
);

-- Trigger que se dispara en cada UPDATE de daily_logs
CREATE OR REPLACE FUNCTION log_changes() RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO log_history (log_id, plant_id, old_data, new_data, changed_by)
  VALUES (OLD.id, OLD.plant_id, row_to_json(OLD), row_to_json(NEW), auth.uid());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER daily_logs_audit
AFTER UPDATE ON daily_logs
FOR EACH ROW EXECUTE FUNCTION log_changes();
Row Level Security (RLS)
sqlALTER TABLE plants    ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE log_images ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own_plants" ON plants    USING (user_id = auth.uid());
CREATE POLICY "own_logs"   ON daily_logs USING (user_id = auth.uid());
CREATE POLICY "own_images" ON log_images
  USING (EXISTS (SELECT 1 FROM daily_logs d WHERE d.id = log_id AND d.user_id = auth.uid()));

4. Estructura de la App (Next.js App Router)
src/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   └── (app)/
│       ├── layout.tsx               ← Shell con bottom nav mobile
│       ├── dashboard/page.tsx       ← Cards de todas las plantas
│       ├── plants/
│       │   ├── new/page.tsx         ← Alta de planta
│       │   └── [id]/
│       │       ├── page.tsx         ← Detalle + historial
│       │       └── log/page.tsx     ← Formulario del día
│       └── history/page.tsx         ← Historial global con filtros
├── components/
│   ├── plants/ → PlantCard, PlantForm, PlantStatusBadge
│   └── logs/   → DailyLogForm, WaterSection, SymptomsSection,
│                 ImageUploader, LogTimeline
├── lib/
│   ├── supabase/ → client.ts, server.ts
│   ├── schemas/  → plant.schema.ts, log.schema.ts (Zod)
│   └── constants/ → symptoms.ts, water-types.ts
├── hooks/ → usePlants, useDailyLog, useImageUpload
└── store/ → grow.store.ts (Zustand)

5. Catálogos de Síntomas
typescriptexport const STRESS_SYMPTOMS = [
  "Wind burn", "Light stress", "Heat stress",
  "Overwatering", "Underwatering", "Root bound",
  "pH fluctuation", "Transplant shock"
]

export const EXCESSES = [
  "Nitrogen (N)", "Phosphorus (P)", "Potassium (K)",
  "Calcium (Ca)", "Magnesium (Mg)", "Iron (Fe)", "Boron (B)", "Zinc (Zn)"
]

export const DEFICIENCIES = [
  "Nitrogen (N)", "Phosphorus (P)", "Potassium (K)",
  "Calcium (Ca)", "Magnesium (Mg)", "Sulfur (S)",
  "Iron (Fe)", "Manganese (Mn)", "Boron (B)", "Zinc (Zn)", "Copper (Cu)"
]

export const WATER_TYPES = [
  { value: "sweet",     label: "Dulce (corriente)" },
  { value: "distilled", label: "Destilada" },
  { value: "osmosis",   label: "Ósmosis inversa" },
  { value: "tap",       label: "Sin filtrar" }
]

6. Storage de Imágenes

Bucket: grow-images (privado, RLS)
Path: {user_id}/{plant_id}/{log_date}/{timestamp}.webp
Las imágenes se comprimen a WebP en el cliente antes del upload (browser-image-compression)
Se guardan URLs firmadas con expiración larga, generadas server-side
En la DB se guarda el storage_path, nunca la URL directa


7. Diseño Visual — Mobile-First
Sistema de diseño:

Dark mode por defecto: fondo #0d1117, verde #4ade80 / #16a34a, ámbar para warnings, rojo para critical
Tipografía: Inter 400/500/700
Componentes: shadcn/ui con tema custom, rounded-2xl, cards con sombra sutil
Iconos: Lucide React

Dashboard (375px base):
┌────────────────────────┐
│  🌿 GrowLog     [ + ]  │  ← header sticky
├────────────────────────┤
│  ╔══════════════════╗  │
│  ║ 🌱 Planta 1      ║  │
│  ║ OG Kush · 7L     ║  │  ← PlantCard
│  ║ ● Excelente      ║  │
│  ║ Último log: hoy  ║  │
│  ╚══════════════════╝  │
│  ╔══════════════════╗  │
│  ║ 🌿 Planta 2      ║  │
│  ║ Girl Scout · 11L ║  │
│  ║ ⚠ Atención       ║  │
│  ╚══════════════════╝  │
├────────────────────────┤
│ 🏠 Inicio  📋 Historial │  ← bottom nav
└────────────────────────┘
Formulario de Log Diario:
┌────────────────────────┐
│ ← OG Kush  |  08 May  │
├────────────────────────┤
│ ESTADO GENERAL         │
│ [Excelente][Bien][⚠][🔴]│  ← toggle chips
├────────────────────────┤
│ RIEGO                  │
│ ○ Sin riego  ● Con riego│
│ Cantidad: [____] ml    │
│ Agua: [ Dulce ▾ ]      │
├────────────────────────┤
│ SÍNTOMAS DE ESTRÉS     │
│ [Wind burn] [Heat] [+] │  ← multi-select chips
├────────────────────────┤
│ EXCESOS                │
│ [Ninguno] [N] [+]      │
├────────────────────────┤
│ DEFICIENCIAS           │
│ [Ninguna] [Mg] [+]     │
├────────────────────────┤
│ 📷 FOTO DEL DÍA        │
│ ┌──────────────────┐   │
│ │  [Tomar / Elegir]│   │
│ └──────────────────┘   │
├────────────────────────┤
│ NOTAS                  │
│ ┌──────────────────┐   │
│ │  textarea libre  │   │
│ └──────────────────┘   │
├────────────────────────┤
│     [ GUARDAR LOG ]    │
└────────────────────────┘
Timeline de historial:
- 08 May ─ ● Excelente
  💧 500ml · Destilada | Sin síntomas
  [foto miniatura]

- 07 May ─ ⚠ Atención
  💧 Sin riego | Estrés: Wind burn
  [foto miniatura]

8. Seguridad

Auth: Supabase Auth (email/password o magic link)
RLS en todas las tablas — sin excepción
Bucket privado, acceso solo vía URL firmada generada server-side
SUPABASE_SERVICE_ROLE_KEY únicamente en servidor, nunca expuesta al cliente


9. Offline / PWA

Service worker cachea el app shell y los logs recientes
El formulario de log diario funciona offline: datos en localStorage, sync cuando vuelve la conexión (queue con Zustand persist)
Imágenes cacheadas con Cache-API para navegación offline