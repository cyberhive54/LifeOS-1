-- ============================================
-- LifeOS Database Schema - Update No-Fap to Support Sessions
-- Migration: 016_update_no_fap_to_sessions.sql
-- ============================================
-- This migration updates no-fap tracking to support sessions like no porn watch

-- Add no_fap_done tracking field to life_days table
ALTER TABLE public.life_days 
ADD COLUMN IF NOT EXISTS no_fap_done BOOLEAN DEFAULT FALSE;

-- Add 'no_fap' to the type constraint in time_blocks table
-- First, drop the existing constraint
ALTER TABLE public.time_blocks 
DROP CONSTRAINT IF EXISTS time_blocks_type_check;

-- Add the new constraint with 'no_fap' included
ALTER TABLE public.time_blocks 
ADD CONSTRAINT time_blocks_type_check 
CHECK (type IN ('meal', 'exercise', 'bath', 'cooking', 'laundry', 'bathroom', 'meditation', 'no_porn_watch', 'work', 'more_sleep', 'no_fap', 'other'));

-- Add comment for documentation
COMMENT ON COLUMN public.life_days.no_fap_done IS 'Boolean flag: true if no-fap was maintained today, false if not maintained';

-- Note: No-fap sessions will be stored in time_blocks table with type 'no_fap'
-- The existing nullable start_time and end_time fields support this
-- If only duration is provided (no start_time), it will be stored in the notes field
-- The existing no_fap_success field is kept for backward compatibility

