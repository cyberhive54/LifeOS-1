-- ============================================
-- LifeOS Database Enhancement - Custom Battery Systems
-- Version: 020
-- Purpose: Allow users to add custom systems for battery tracking
--          Support both slot-specific and global custom systems
-- ============================================

-- Step 1: Create table for custom battery systems
CREATE TABLE IF NOT EXISTS public.custom_battery_systems (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  system_name TEXT NOT NULL,
  is_global BOOLEAN DEFAULT false, -- true = available for all slots, false = slot-specific
  slot_index INTEGER, -- NULL if global, otherwise the slot index (0-11)
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_custom_battery_systems_user ON public.custom_battery_systems(user_id);
CREATE INDEX idx_custom_battery_systems_slot ON public.custom_battery_systems(slot_index) WHERE slot_index IS NOT NULL;

-- Step 1b: Create partial unique indexes for uniqueness constraints
-- Global systems: unique per user (system_name must be unique per user for global systems)
CREATE UNIQUE INDEX IF NOT EXISTS custom_battery_systems_global_unique 
ON public.custom_battery_systems(user_id, system_name) 
WHERE is_global = true;

-- Slot-specific systems: unique per user per slot (system_name must be unique per user per slot)
CREATE UNIQUE INDEX IF NOT EXISTS custom_battery_systems_slot_unique 
ON public.custom_battery_systems(user_id, system_name, slot_index) 
WHERE is_global = false AND slot_index IS NOT NULL;

ALTER TABLE public.custom_battery_systems ENABLE ROW LEVEL SECURITY;

-- RLS Policies for custom_battery_systems
CREATE POLICY "custom_battery_systems_select_own" 
  ON public.custom_battery_systems FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "custom_battery_systems_insert_own" 
  ON public.custom_battery_systems FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "custom_battery_systems_update_own" 
  ON public.custom_battery_systems FOR UPDATE 
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "custom_battery_systems_delete_own" 
  ON public.custom_battery_systems FOR DELETE 
  USING (auth.uid() = user_id);

-- Step 2: Update battery_slot_systems to remove CHECK constraint and allow custom systems
-- First, drop the existing CHECK constraint if it exists
ALTER TABLE public.battery_slot_systems
  DROP CONSTRAINT IF EXISTS battery_slot_systems_system_name_check;

-- Step 3: Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_custom_battery_systems_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 4: Create trigger to automatically update updated_at
DROP TRIGGER IF EXISTS trigger_update_custom_battery_systems_updated_at ON public.custom_battery_systems;
CREATE TRIGGER trigger_update_custom_battery_systems_updated_at
  BEFORE UPDATE ON public.custom_battery_systems
  FOR EACH ROW
  EXECUTE FUNCTION update_custom_battery_systems_updated_at();

-- ============================================
-- IMPORTANT NOTES:
-- ============================================
-- 1. Predefined systems (hardcoded in app):
--    - CPU, screen, Mobile networks, voice calls, Wifi, bluetooth, GPS, Camera, hotspot tethering
--
-- 2. Custom systems can be:
--    - Global: Available for all slots (is_global = true, slot_index = NULL)
--    - Slot-specific: Only available for a specific slot (is_global = false, slot_index = 0-11)
--
-- 3. System names must be unique per user per scope (enforced by partial unique indexes):
--    - Global systems: unique(user_id, system_name) where is_global = true
--    - Slot-specific systems: unique(user_id, system_name, slot_index) where is_global = false
--
-- 4. battery_slot_systems now accepts any system_name (no CHECK constraint)
--    Validation should be done in the application layer
-- ============================================

