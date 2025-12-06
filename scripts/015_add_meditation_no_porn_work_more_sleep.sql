-- ============================================
-- LifeOS Database Schema - Add Meditation, No Porn Watch, Work, and More Sleep Sessions
-- Migration: 015_add_meditation_no_porn_work_more_sleep.sql
-- ============================================
-- This migration adds multiple new tracking features

-- Add meditation tracking field to life_days table
ALTER TABLE public.life_days 
ADD COLUMN IF NOT EXISTS meditation_done BOOLEAN DEFAULT FALSE;

-- Add no porn watch tracking field to life_days table
ALTER TABLE public.life_days 
ADD COLUMN IF NOT EXISTS no_porn_watch_done BOOLEAN DEFAULT FALSE;

-- Add work tracking field to life_days table
ALTER TABLE public.life_days 
ADD COLUMN IF NOT EXISTS work_done BOOLEAN DEFAULT FALSE;

-- Add more sleep sessions tracking field to life_days table
ALTER TABLE public.life_days 
ADD COLUMN IF NOT EXISTS more_sleep_sessions_done BOOLEAN DEFAULT FALSE;

-- Add 'meditation', 'no_porn_watch', 'work', and 'more_sleep' to the type constraint in time_blocks table
-- First, drop the existing constraint
ALTER TABLE public.time_blocks 
DROP CONSTRAINT IF EXISTS time_blocks_type_check;

-- Add the new constraint with all types included
ALTER TABLE public.time_blocks 
ADD CONSTRAINT time_blocks_type_check 
CHECK (type IN ('meal', 'exercise', 'bath', 'cooking', 'laundry', 'bathroom', 'meditation', 'no_porn_watch', 'work', 'more_sleep', 'other'));

-- Add comments for documentation
COMMENT ON COLUMN public.life_days.meditation_done IS 'Boolean flag: true if meditation was done today, false if not done';
COMMENT ON COLUMN public.life_days.no_porn_watch_done IS 'Boolean flag: true if no porn was watched today, false if watched';
COMMENT ON COLUMN public.life_days.work_done IS 'Boolean flag: true if work was done today (office/field), false if not done';
COMMENT ON COLUMN public.life_days.more_sleep_sessions_done IS 'Boolean flag: true if additional sleep sessions were taken today, false if not';

-- Note: Meditation, no porn watch, work, and more sleep sessions will be stored in time_blocks table
-- The existing nullable start_time and end_time fields support this
-- If only duration is provided (no start_time), it will be stored in the notes field

