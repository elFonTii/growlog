-- supabase/migrations/20260516000001_profiles_pin.sql
-- Netflix-style PIN auth: profiles table + per-user secret + 3 seeded users.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ========== profiles ==========
-- Public-facing identity for each user. The hashed PIN lives here; the
-- supabase password lives in profile_secrets (service-role-only).
CREATE TABLE public.profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name  TEXT NOT NULL UNIQUE,
  avatar_color  TEXT NOT NULL,
  pin_hash      TEXT,
  pin_set_at    TIMESTAMPTZ,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX profiles_sort_idx ON public.profiles(sort_order);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Authenticated users may read their own row (defense in depth — all writes go
-- through service role from server actions). Anon never reads this table.
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (id = auth.uid());

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ========== profile_secrets ==========
-- The Supabase Auth password is a random per-user secret the server reads to
-- mint a session after a successful PIN check. Never exposed to anon/auth.
CREATE TABLE public.profile_secrets (
  profile_id        UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  supabase_email    TEXT NOT NULL,
  supabase_password TEXT NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profile_secrets ENABLE ROW LEVEL SECURITY;
-- No policies → no anon/authenticated access; service_role bypasses RLS.

REVOKE ALL ON public.profile_secrets FROM anon, authenticated;

CREATE TRIGGER profile_secrets_set_updated_at
  BEFORE UPDATE ON public.profile_secrets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ========== seed: Elian, Javier, Felipe ==========
DO $$
DECLARE
  v_seed RECORD;
  v_user_id UUID;
  v_password TEXT;
BEGIN
  FOR v_seed IN
    SELECT * FROM (VALUES
      ('Elian',  'elian@growlog.local',  'sage',  1),
      ('Javier', 'javier@growlog.local', 'amber', 2),
      ('Felipe', 'felipe@growlog.local', 'plum',  3)
    ) AS t(display_name, email, color, sort)
  LOOP
    SELECT id INTO v_user_id FROM auth.users WHERE email = v_seed.email;
    IF v_user_id IS NOT NULL THEN
      CONTINUE;
    END IF;

    v_user_id := gen_random_uuid();
    v_password := encode(gen_random_bytes(24), 'hex');

    INSERT INTO auth.users (
      id, instance_id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) VALUES (
      v_user_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated', 'authenticated',
      v_seed.email, crypt(v_password, gen_salt('bf')),
      NOW(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
      '{}'::jsonb,
      NOW(), NOW(),
      '', '', '', ''
    );

    INSERT INTO auth.identities (
      id, user_id, provider, provider_id, identity_data,
      last_sign_in_at, created_at, updated_at
    ) VALUES (
      gen_random_uuid(), v_user_id, 'email', v_user_id::text,
      jsonb_build_object('sub', v_user_id::text, 'email', v_seed.email, 'email_verified', true),
      NOW(), NOW(), NOW()
    );

    INSERT INTO public.profiles (id, display_name, avatar_color, sort_order)
    VALUES (v_user_id, v_seed.display_name, v_seed.color, v_seed.sort);

    INSERT INTO public.profile_secrets (profile_id, supabase_email, supabase_password)
    VALUES (v_user_id, v_seed.email, v_password);
  END LOOP;
END $$;
