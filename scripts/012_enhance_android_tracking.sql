-- ============================================
-- LifeOS Database Enhancement - Android Tracking
-- Version: 012
-- Purpose: Add phone unlock tracking, icon URLs, package names, and default tracking
-- ============================================

-- Step 1: Add new columns to android_tracked_apps table
ALTER TABLE public.android_tracked_apps 
  ADD COLUMN IF NOT EXISTS package_name TEXT,
  ADD COLUMN IF NOT EXISTS icon_url TEXT,
  ADD COLUMN IF NOT EXISTS is_default_tracking BOOLEAN DEFAULT FALSE;

-- Step 2: Add phone_unlocks column to life_days table
ALTER TABLE public.life_days
  ADD COLUMN IF NOT EXISTS phone_unlocks INTEGER DEFAULT 0;

-- Step 3: Update android_usage_slots to use app_id instead of app_name
-- First, add the new column
ALTER TABLE public.android_usage_slots
  ADD COLUMN IF NOT EXISTS app_id UUID REFERENCES public.android_tracked_apps(id) ON DELETE CASCADE;

-- Create index for app_id
CREATE INDEX IF NOT EXISTS idx_android_usage_slots_app ON public.android_usage_slots(app_id);

-- Step 4: Drop the old unique constraint and create new one with app_id
ALTER TABLE public.android_usage_slots
  DROP CONSTRAINT IF EXISTS android_usage_slots_life_day_id_app_name_slot_index_key;

ALTER TABLE public.android_usage_slots
  ADD CONSTRAINT android_usage_slots_life_day_id_app_id_slot_unique 
  UNIQUE(life_day_id, app_id, slot_index);

-- Step 5: Update android_daily_totals similarly
ALTER TABLE public.android_daily_totals
  ADD COLUMN IF NOT EXISTS app_id UUID REFERENCES public.android_tracked_apps(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_android_daily_totals_app ON public.android_daily_totals(app_id);

ALTER TABLE public.android_daily_totals
  DROP CONSTRAINT IF EXISTS android_daily_totals_life_day_id_app_name_key;

ALTER TABLE public.android_daily_totals
  ADD CONSTRAINT android_daily_totals_life_day_id_app_id_unique 
  UNIQUE(life_day_id, app_id);

-- Step 6: Update android_data_usage similarly  
ALTER TABLE public.android_data_usage
  ADD COLUMN IF NOT EXISTS app_id UUID REFERENCES public.android_tracked_apps(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_android_data_usage_app ON public.android_data_usage(app_id);

ALTER TABLE public.android_data_usage
  DROP CONSTRAINT IF EXISTS android_data_usage_life_day_id_app_name_key;

ALTER TABLE public.android_data_usage
  ADD CONSTRAINT android_data_usage_life_day_id_app_id_unique 
  UNIQUE(life_day_id, app_id);

-- ============================================
-- IMPORTANT INSTRUCTIONS:
-- ============================================
-- 1. Run this SQL script in Supabase SQL Editor
-- 2. After running, the old app_name columns will still exist in usage tables
--    for backward compatibility, but new code will use app_id
-- 3. If you want to migrate existing data from app_name to app_id:
--    - You'll need to manually match app_name values to their corresponding
--      app_id in android_tracked_apps table
--    - This migration script does NOT auto-migrate old data
-- 4. The app_name column can be dropped later once migration is complete
-- ============================================
