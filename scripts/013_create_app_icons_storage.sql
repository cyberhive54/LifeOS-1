-- ============================================
-- Create Storage Bucket for App Icons
-- ============================================

-- Note: This needs to be run manually in Supabase dashboard or via Supabase CLI
-- as storage bucket creation is not available via SQL

-- Instructions:
-- 1. Go to Supabase Dashboard > Storage
-- 2. Click "New bucket"
-- 3. Bucket name: 'app-icons'
-- 4. Make it PUBLIC (so icons can be displayed without authentication)
-- 5. Click "Create bucket"

-- Then, add RLS policies in the Storage Policies section:

-- Policy 1: Allow authenticated users to upload their own icons
-- Bucket: app-icons
-- Policy name: Users can upload their own app icons
-- Allowed operation: INSERT
-- Policy definition: 
-- (bucket_id = 'app-icons' AND auth.uid()::text = (storage.foldername(name))[1])

-- Policy 2: Allow everyone to read app icons (public access)
-- Bucket: app-icons  
-- Policy name: Anyone can read app icons
-- Allowed operation: SELECT
-- Policy definition:
-- bucket_id = 'app-icons'

-- Policy 3: Allow authenticated users to delete their own icons
-- Bucket: app-icons
-- Policy name: Users can delete their own app icons
-- Allowed operation: DELETE
-- Policy definition:
-- (bucket_id = 'app-icons' AND auth.uid()::text = (storage.foldername(name))[1])

-- Policy 4: Allow authenticated users to update their own icons
-- Bucket: app-icons
-- Policy name: Users can update their own app icons
-- Allowed operation: UPDATE
-- Policy definition:
-- (bucket_id = 'app-icons' AND auth.uid()::text = (storage.foldername(name))[1])
