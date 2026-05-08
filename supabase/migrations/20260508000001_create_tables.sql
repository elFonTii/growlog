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
