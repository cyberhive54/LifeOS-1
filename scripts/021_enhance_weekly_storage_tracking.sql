-- ============================================
-- LifeOS Database Enhancement - Enhanced Weekly Storage Tracking
-- Version: 021
-- Purpose: Enhance weekly storage tracking with system storage, free space,
--          category breakdown, and top apps tracking
-- ============================================

-- Step 1: Update android_weekly_storage table
-- Add system_storage_gb and free_space_gb columns
ALTER TABLE public.android_weekly_storage
  ADD COLUMN IF NOT EXISTS system_storage_gb DECIMAL(10,2),
  ADD COLUMN IF NOT EXISTS free_space_gb DECIMAL(10,2);

-- Step 2: Create weekly_storage_categories table
CREATE TABLE IF NOT EXISTS public.weekly_storage_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_storage_id UUID NOT NULL REFERENCES public.android_weekly_storage(id) ON DELETE CASCADE,
  category_name TEXT NOT NULL CHECK (category_name IN (
    'Downloads',
    'Videos',
    'Images',
    'Audio',
    'Documents',
    'Apps'
  )),
  storage_gb DECIMAL(10,2) NOT NULL CHECK (storage_gb >= 0),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(week_storage_id, category_name)
);

CREATE INDEX idx_weekly_storage_categories_storage ON public.weekly_storage_categories(week_storage_id);
CREATE INDEX idx_weekly_storage_categories_user ON public.weekly_storage_categories(user_id);

ALTER TABLE public.weekly_storage_categories ENABLE ROW LEVEL SECURITY;

-- RLS Policies for weekly_storage_categories
CREATE POLICY "weekly_storage_categories_select_own" 
  ON public.weekly_storage_categories FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "weekly_storage_categories_insert_own" 
  ON public.weekly_storage_categories FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "weekly_storage_categories_update_own" 
  ON public.weekly_storage_categories FOR UPDATE 
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "weekly_storage_categories_delete_own" 
  ON public.weekly_storage_categories FOR DELETE 
  USING (auth.uid() = user_id);

-- Step 3: Create weekly_storage_top_apps table
CREATE TABLE IF NOT EXISTS public.weekly_storage_top_apps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_storage_id UUID NOT NULL REFERENCES public.android_weekly_storage(id) ON DELETE CASCADE,
  app_id UUID NOT NULL REFERENCES public.android_tracked_apps(id) ON DELETE CASCADE,
  storage_gb DECIMAL(10,2) NOT NULL CHECK (storage_gb >= 0),
  rank INTEGER NOT NULL CHECK (rank >= 1 AND rank <= 15),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(week_storage_id, app_id),
  UNIQUE(week_storage_id, rank)
);

CREATE INDEX idx_weekly_storage_top_apps_storage ON public.weekly_storage_top_apps(week_storage_id);
CREATE INDEX idx_weekly_storage_top_apps_user ON public.weekly_storage_top_apps(user_id);
CREATE INDEX idx_weekly_storage_top_apps_app ON public.weekly_storage_top_apps(app_id);

ALTER TABLE public.weekly_storage_top_apps ENABLE ROW LEVEL SECURITY;

-- RLS Policies for weekly_storage_top_apps
CREATE POLICY "weekly_storage_top_apps_select_own" 
  ON public.weekly_storage_top_apps FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "weekly_storage_top_apps_insert_own" 
  ON public.weekly_storage_top_apps FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "weekly_storage_top_apps_update_own" 
  ON public.weekly_storage_top_apps FOR UPDATE 
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "weekly_storage_top_apps_delete_own" 
  ON public.weekly_storage_top_apps FOR DELETE 
  USING (auth.uid() = user_id);

-- Step 4: Add UPDATE and DELETE policies for android_weekly_storage (if not exist)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'android_weekly_storage' 
    AND policyname = 'android_weekly_storage_update_own'
  ) THEN
    CREATE POLICY "android_weekly_storage_update_own" 
      ON public.android_weekly_storage FOR UPDATE 
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'android_weekly_storage' 
    AND policyname = 'android_weekly_storage_delete_own'
  ) THEN
    CREATE POLICY "android_weekly_storage_delete_own" 
      ON public.android_weekly_storage FOR DELETE 
      USING (auth.uid() = user_id);
  END IF;
END $$;

-- Step 5: Create function to update updated_at timestamp for categories
CREATE OR REPLACE FUNCTION update_weekly_storage_categories_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 6: Create trigger for categories updated_at
DROP TRIGGER IF EXISTS trigger_update_weekly_storage_categories_updated_at ON public.weekly_storage_categories;
CREATE TRIGGER trigger_update_weekly_storage_categories_updated_at
  BEFORE UPDATE ON public.weekly_storage_categories
  FOR EACH ROW
  EXECUTE FUNCTION update_weekly_storage_categories_updated_at();

-- Step 7: Create function to update updated_at timestamp for top apps
CREATE OR REPLACE FUNCTION update_weekly_storage_top_apps_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 8: Create trigger for top apps updated_at
DROP TRIGGER IF EXISTS trigger_update_weekly_storage_top_apps_updated_at ON public.weekly_storage_top_apps;
CREATE TRIGGER trigger_update_weekly_storage_top_apps_updated_at
  BEFORE UPDATE ON public.weekly_storage_top_apps
  FOR EACH ROW
  EXECUTE FUNCTION update_weekly_storage_top_apps_updated_at();

-- ============================================
-- IMPORTANT NOTES:
-- ============================================
-- 1. android_weekly_storage now tracks:
--    - system_storage_gb: Total phone storage capacity
--    - free_space_gb: Available free space
--    - used_storage_gb: Used storage (can be calculated: system - free)
--
-- 2. weekly_storage_categories tracks storage by category:
--    - Downloads, Videos, Images, Audio, Documents, Apps
--    - Each category has storage_gb
--    - Unique per week_storage_id and category_name
--
-- 3. weekly_storage_top_apps tracks top 10-15 apps:
--    - app_id: Reference to android_tracked_apps
--    - storage_gb: Storage used by the app
--    - rank: Position (1-15)
--    - Unique per week_storage_id and app_id
--    - Unique per week_storage_id and rank (ensures no duplicate ranks)
--
-- 4. All tables support full CRUD operations with proper RLS policies
-- ============================================

