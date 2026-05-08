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
