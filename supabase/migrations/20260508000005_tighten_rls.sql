-- supabase/migrations/20260508000005_tighten_rls.sql
-- Closes a cross-tenant gap: previous policies allowed inserting/updating daily_logs
-- and log_images with foreign keys pointing at other users' plants/logs.

-- ========== daily_logs ==========
DROP POLICY "daily_logs_insert_own" ON public.daily_logs;
CREATE POLICY "daily_logs_insert_own" ON public.daily_logs
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.plants p
      WHERE p.id = plant_id AND p.user_id = auth.uid()
    )
  );

DROP POLICY "daily_logs_update_own" ON public.daily_logs;
CREATE POLICY "daily_logs_update_own" ON public.daily_logs
  FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.plants p
      WHERE p.id = plant_id AND p.user_id = auth.uid()
    )
  );

-- ========== log_images ==========
DROP POLICY "log_images_insert_own" ON public.log_images;
CREATE POLICY "log_images_insert_own" ON public.log_images
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.plants p
      WHERE p.id = plant_id AND p.user_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.daily_logs d
      WHERE d.id = log_id AND d.user_id = auth.uid()
    )
  );

DROP POLICY "log_images_update_own" ON public.log_images;
CREATE POLICY "log_images_update_own" ON public.log_images
  FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.plants p
      WHERE p.id = plant_id AND p.user_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.daily_logs d
      WHERE d.id = log_id AND d.user_id = auth.uid()
    )
  );
