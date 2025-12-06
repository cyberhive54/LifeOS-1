-- ============================================
-- LifeOS Database Schema - Add Exercise & Bath Boolean Fields
-- Migration: 009_add_exercise_bath_booleans.sql
-- ============================================
-- This migration adds boolean fields for exercise and bath tracking
-- and allows time blocks to be saved with only start time, only end time, or both

-- Add boolean fields to life_days table for exercise and bath
ALTER TABLE public.life_days 
ADD COLUMN IF NOT EXISTS exercise_done BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS bath_done BOOLEAN DEFAULT FALSE;

-- Modify time_blocks table to allow nullable start_time and end_time
-- This allows saving sessions with only start time, only end time, or both
ALTER TABLE public.time_blocks 
ALTER COLUMN start_time DROP NOT NULL,
ALTER COLUMN end_time DROP NOT NULL;

-- Update the duration_minutes generated column to handle nullable times
-- Drop the existing generated column
ALTER TABLE public.time_blocks 
DROP COLUMN IF EXISTS duration_minutes;

-- Re-add duration_minutes as a generated column that handles nullable times
ALTER TABLE public.time_blocks 
ADD COLUMN duration_minutes INTEGER GENERATED ALWAYS AS (
  CASE 
    WHEN start_time IS NOT NULL AND end_time IS NOT NULL THEN
      EXTRACT(EPOCH FROM (end_time - start_time)) / 60
    ELSE
      NULL
  END
) STORED;

-- Add comments for documentation
COMMENT ON COLUMN public.life_days.exercise_done IS 'Boolean flag: true if exercise was done, false if not done';
COMMENT ON COLUMN public.life_days.bath_done IS 'Boolean flag: true if bath/shower was done, false if not done';
COMMENT ON COLUMN public.time_blocks.start_time IS 'Start time of the activity (nullable - can be saved with only end_time)';
COMMENT ON COLUMN public.time_blocks.end_time IS 'End time of the activity (nullable - can be saved with only start_time)';
COMMENT ON COLUMN public.time_blocks.duration_minutes IS 'Calculated duration in minutes (only when both start_time and end_time are present)';

