-- supabase/migrations/20260508000004_storage_bucket.sql

INSERT INTO storage.buckets (id, name, public)
VALUES ('grow-images', 'grow-images', false)
ON CONFLICT (id) DO NOTHING;

-- Path layout: {user_id}/{plant_id}/{log_date}/{timestamp}.webp
-- First folder segment must equal the authenticated user's id.

CREATE POLICY "grow_images_select_own" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'grow-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "grow_images_insert_own" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'grow-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "grow_images_update_own" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'grow-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  ) WITH CHECK (
    bucket_id = 'grow-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "grow_images_delete_own" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'grow-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
