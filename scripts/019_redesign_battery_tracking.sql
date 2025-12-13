-- ============================================
-- LifeOS Database Enhancement - Redesign Battery Tracking
-- Version: 019
-- Purpose: Redesign battery tracking to track screen time per slot, 
--          battery consumption for custom apps, and system-level battery consumption
-- ============================================

-- Step 1: Update android_battery_slots table
-- Remove battery_start_percent, battery_end_percent, battery_drop_percent
-- Keep screen_on_minutes (rename to screen_time_minutes for clarity)

-- First, drop the columns if they exist
ALTER TABLE public.android_battery_slots
  DROP COLUMN IF EXISTS battery_start_percent,
  DROP COLUMN IF EXISTS battery_end_percent,
  DROP COLUMN IF EXISTS battery_drop_percent;

-- Rename screen_on_minutes to screen_time_minutes for clarity
ALTER TABLE public.android_battery_slots
  RENAME COLUMN screen_on_minutes TO screen_time_minutes;

-- Make screen_time_minutes NOT NULL (required field)
ALTER TABLE public.android_battery_slots
  ALTER COLUMN screen_time_minutes SET NOT NULL,
  ALTER COLUMN screen_time_minutes SET DEFAULT 0;

-- Step 2: Update battery_slot_apps table
-- Remove screen_minutes (screen time is tracked per slot, not per app)
-- Rename battery_percent_used to battery_consumption_percent
-- Add app_id reference to android_tracked_apps for custom selected apps
-- Keep app_name for backward compatibility (make it nullable)

-- Drop screen_minutes column
ALTER TABLE public.battery_slot_apps
  DROP COLUMN IF EXISTS screen_minutes;

-- Rename battery_percent_used to battery_consumption_percent
ALTER TABLE public.battery_slot_apps
  RENAME COLUMN battery_percent_used TO battery_consumption_percent;

-- Add app_id column (nullable for backward compatibility, but new entries should use it)
ALTER TABLE public.battery_slot_apps
  ADD COLUMN IF NOT EXISTS app_id UUID REFERENCES public.android_tracked_apps(id) ON DELETE CASCADE;

-- Create index for app_id
CREATE INDEX IF NOT EXISTS idx_battery_slot_apps_app ON public.battery_slot_apps(app_id);

-- Make app_name nullable (since we'll use app_id going forward)
ALTER TABLE public.battery_slot_apps
  ALTER COLUMN app_name DROP NOT NULL;

-- Make background_minutes nullable (optional field)
ALTER TABLE public.battery_slot_apps
  ALTER COLUMN background_minutes DROP NOT NULL;

-- Make battery_consumption_percent NOT NULL (required field)
ALTER TABLE public.battery_slot_apps
  ALTER COLUMN battery_consumption_percent SET NOT NULL;

-- Add unique constraint for (battery_slot_id, app_id) when app_id is not null
-- Note: We use a partial unique index since app_id can be null (for backward compatibility)
CREATE UNIQUE INDEX IF NOT EXISTS battery_slot_apps_slot_app_unique 
ON public.battery_slot_apps(battery_slot_id, app_id) 
WHERE app_id IS NOT NULL;

-- Also add a unique constraint for (battery_slot_id, app_name) when app_id is null (backward compatibility)
CREATE UNIQUE INDEX IF NOT EXISTS battery_slot_apps_slot_app_name_unique 
ON public.battery_slot_apps(battery_slot_id, app_name) 
WHERE app_id IS NULL AND app_name IS NOT NULL;

-- Step 3: Create new battery_slot_systems table for system-level battery consumption
CREATE TABLE IF NOT EXISTS public.battery_slot_systems (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  battery_slot_id UUID NOT NULL REFERENCES public.android_battery_slots(id) ON DELETE CASCADE,
  system_name TEXT NOT NULL CHECK (system_name IN (
    'CPU',
    'screen',
    'Mobile networks',
    'voice calls',
    'Wifi',
    'bluetooth',
    'GPS',
    'Camera',
    'hotspot tethering'
  )),
  battery_consumption_percent DECIMAL(5,2) NOT NULL CHECK (battery_consumption_percent >= 0 AND battery_consumption_percent <= 100),
  total_time_minutes INTEGER, -- Optional field
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(battery_slot_id, system_name)
);

CREATE INDEX idx_battery_slot_systems_slot ON public.battery_slot_systems(battery_slot_id);
CREATE INDEX idx_battery_slot_systems_user ON public.battery_slot_systems(user_id);

ALTER TABLE public.battery_slot_systems ENABLE ROW LEVEL SECURITY;

-- RLS Policies for battery_slot_systems
CREATE POLICY "battery_slot_systems_select_own" 
  ON public.battery_slot_systems FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "battery_slot_systems_insert_own" 
  ON public.battery_slot_systems FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "battery_slot_systems_update_own" 
  ON public.battery_slot_systems FOR UPDATE 
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "battery_slot_systems_delete_own" 
  ON public.battery_slot_systems FOR DELETE 
  USING (auth.uid() = user_id);

-- Step 4: Add UPDATE and DELETE policies for android_battery_slots (if not exist)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'android_battery_slots' 
    AND policyname = 'android_battery_slots_update_own'
  ) THEN
    CREATE POLICY "android_battery_slots_update_own" 
      ON public.android_battery_slots FOR UPDATE 
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'android_battery_slots' 
    AND policyname = 'android_battery_slots_delete_own'
  ) THEN
    CREATE POLICY "android_battery_slots_delete_own" 
      ON public.android_battery_slots FOR DELETE 
      USING (auth.uid() = user_id);
  END IF;
END $$;

-- Step 5: Add UPDATE and DELETE policies for battery_slot_apps (if not exist)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'battery_slot_apps' 
    AND policyname = 'battery_slot_apps_update_own'
  ) THEN
    CREATE POLICY "battery_slot_apps_update_own" 
      ON public.battery_slot_apps FOR UPDATE 
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'battery_slot_apps' 
    AND policyname = 'battery_slot_apps_delete_own'
  ) THEN
    CREATE POLICY "battery_slot_apps_delete_own" 
      ON public.battery_slot_apps FOR DELETE 
      USING (auth.uid() = user_id);
  END IF;
END $$;

-- Step 6: Create function to update updated_at timestamp for battery_slot_systems
CREATE OR REPLACE FUNCTION update_battery_slot_systems_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 7: Create trigger to automatically update updated_at
DROP TRIGGER IF EXISTS trigger_update_battery_slot_systems_updated_at ON public.battery_slot_systems;
CREATE TRIGGER trigger_update_battery_slot_systems_updated_at
  BEFORE UPDATE ON public.battery_slot_systems
  FOR EACH ROW
  EXECUTE FUNCTION update_battery_slot_systems_updated_at();

-- ============================================
-- IMPORTANT NOTES:
-- ============================================
-- 1. Slot timing (12 slots, 2 hours each):
--    - Slot 0: 12:00 AM - 2:00 AM
--    - Slot 1: 2:00 AM - 4:00 AM
--    - Slot 2: 4:00 AM - 6:00 AM
--    - Slot 3: 6:00 AM - 8:00 AM
--    - Slot 4: 8:00 AM - 10:00 AM
--    - Slot 5: 10:00 AM - 12:00 PM
--    - Slot 6: 12:00 PM - 2:00 PM
--    - Slot 7: 2:00 PM - 4:00 PM
--    - Slot 8: 4:00 PM - 6:00 PM
--    - Slot 9: 6:00 PM - 8:00 PM
--    - Slot 10: 8:00 PM - 10:00 PM
--    - Slot 11: 10:00 PM - 12:00 AM
--
-- 2. android_battery_slots now tracks:
--    - screen_time_minutes (required): Screen time for the slot
--
-- 3. battery_slot_apps now tracks:
--    - app_id (preferred): Reference to android_tracked_apps for custom selected apps
--    - app_name (optional, for backward compatibility)
--    - battery_consumption_percent (required): Battery % consumed by app
--    - background_minutes (optional): Background time for the app
--
-- 4. battery_slot_systems tracks:
--    - system_name: One of 9 predefined systems
--    - battery_consumption_percent (required): Battery % consumed by system
--    - total_time_minutes (optional): Total time the system was active
--
-- 5. All tables support full CRUD operations with proper RLS policies
-- ============================================

