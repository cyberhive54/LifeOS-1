-- ============================================
-- LifeOS Database Schema - Add Cooking Tracking
-- Migration: 010_add_cooking_tracking.sql
-- ============================================
-- This migration adds cooking tracking functionality

-- Add boolean field to life_days table for cooking
ALTER TABLE public.life_days 
ADD COLUMN IF NOT EXISTS cooking_done BOOLEAN DEFAULT FALSE;

-- Add 'cooking' to the type constraint in time_blocks table
-- First, drop the existing constraint
ALTER TABLE public.time_blocks 
DROP CONSTRAINT IF EXISTS time_blocks_type_check;

-- Add the new constraint with 'cooking' included
ALTER TABLE public.time_blocks 
ADD CONSTRAINT time_blocks_type_check 
CHECK (type IN ('meal', 'exercise', 'bath', 'cooking', 'other'));

-- Add comment for documentation
COMMENT ON COLUMN public.life_days.cooking_done IS 'Boolean flag: true if cooking was done today, false if not done';

-- Note: Cooking sessions will be stored in time_blocks table with type 'cooking'
-- The existing nullable start_time and end_time fields (from migration 009) support this
-- If only duration is provided (no start_time), it will be stored in the notes field

