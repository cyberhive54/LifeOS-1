-- ============================================
-- Create Storage Bucket for Journal Photos
-- ============================================

-- Note: This needs to be run manually in Supabase dashboard or via Supabase CLI
-- as storage bucket creation is not available via SQL

-- After creating the bucket 'journal-photos' in Supabase Storage UI:
-- 1. Go to Storage > journal-photos
-- 2. Set the bucket to be private (not public)
-- 3. Add RLS policies:

-- Allow authenticated users to upload their own photos
-- Policy name: Users can upload their own photos
-- Allowed operation: INSERT
-- Policy definition: (bucket_id = 'journal-photos' AND auth.uid()::text = (storage.foldername(name))[1])

-- Allow authenticated users to read their own photos
-- Policy name: Users can read their own photos  
-- Allowed operation: SELECT
-- Policy definition: (bucket_id = 'journal-photos' AND auth.uid()::text = (storage.foldername(name))[1])

-- Allow authenticated users to delete their own photos
-- Policy name: Users can delete their own photos
-- Allowed operation: DELETE
-- Policy definition: (bucket_id = 'journal-photos' AND auth.uid()::text = (storage.foldername(name))[1])
