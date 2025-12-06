-- ============================================
-- LifeOS Database Schema - Add Steps, Weight, Laundry, Finance, and Bathroom Tracking
-- Migration: 014_add_steps_weight_laundry_finance_bathroom.sql
-- ============================================
-- This migration adds multiple new tracking features

-- Add steps field to life_days table
ALTER TABLE public.life_days 
ADD COLUMN IF NOT EXISTS steps INTEGER DEFAULT 0;

-- Add weight tracking fields to life_days table
ALTER TABLE public.life_days 
ADD COLUMN IF NOT EXISTS weight_measured BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS weight_kg DECIMAL(5,2);

-- Add laundry tracking fields to life_days table
ALTER TABLE public.life_days 
ADD COLUMN IF NOT EXISTS laundry_done BOOLEAN DEFAULT FALSE;

-- Add finance tracking fields to life_days table
ALTER TABLE public.life_days 
ADD COLUMN IF NOT EXISTS earning DECIMAL(10,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS spending DECIMAL(10,2) DEFAULT 0;

-- Add bathroom tracking fields to life_days table
ALTER TABLE public.life_days 
ADD COLUMN IF NOT EXISTS bathroom_morning_done BOOLEAN DEFAULT FALSE;

-- Add 'laundry' and 'bathroom' to the type constraint in time_blocks table
-- First, drop the existing constraint
ALTER TABLE public.time_blocks 
DROP CONSTRAINT IF EXISTS time_blocks_type_check;

-- Add the new constraint with 'laundry' and 'bathroom' included
ALTER TABLE public.time_blocks 
ADD CONSTRAINT time_blocks_type_check 
CHECK (type IN ('meal', 'exercise', 'bath', 'cooking', 'laundry', 'bathroom', 'other'));

-- Add comments for documentation
COMMENT ON COLUMN public.life_days.steps IS 'Number of walking steps for the day';
COMMENT ON COLUMN public.life_days.weight_measured IS 'Boolean flag: true if weight was measured today, false if not measured';
COMMENT ON COLUMN public.life_days.weight_kg IS 'Weight in kilograms (only set if weight_measured is true)';
COMMENT ON COLUMN public.life_days.laundry_done IS 'Boolean flag: true if laundry was done today, false if not done';
COMMENT ON COLUMN public.life_days.earning IS 'Daily earnings amount';
COMMENT ON COLUMN public.life_days.spending IS 'Daily spending amount';
COMMENT ON COLUMN public.life_days.bathroom_morning_done IS 'Boolean flag: true if morning bathroom was done today, false if not done';

-- Note: Laundry and bathroom sessions will be stored in time_blocks table with types 'laundry' and 'bathroom'
-- The existing nullable start_time and end_time fields support this
-- If only duration is provided (no start_time), it will be stored in the notes field

