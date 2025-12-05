-- ============================================
-- LifeOS Database Schema - Core Tables
-- ============================================

-- Users/Profiles table (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  timezone TEXT DEFAULT 'Asia/Kolkata',
  theme TEXT DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Life Days table (central anchor)
CREATE TABLE IF NOT EXISTS public.life_days (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  day_rating INTEGER CHECK (day_rating >= 1 AND day_rating <= 10),
  mood_tag TEXT,
  day_tags TEXT[], -- array of tags like: focus, lazy, sick, etc.
  notes TEXT,
  
  -- Physical metrics
  sleep_start TIMESTAMPTZ,
  sleep_end TIMESTAMPTZ,
  sleep_hours DECIMAL(4,2),
  sleep_on_time BOOLEAN,
  wake_on_time BOOLEAN,
  
  -- Brush
  brush_morning_done BOOLEAN DEFAULT FALSE,
  brush_morning_time TIME,
  brush_morning_on_time BOOLEAN,
  brush_night_done BOOLEAN DEFAULT FALSE,
  brush_night_time TIME,
  brush_night_on_time BOOLEAN,
  
  -- No-fap
  no_fap_success BOOLEAN,
  
  -- Study
  study_minutes INTEGER DEFAULT 0,
  
  -- Exercise and bath totals (derived from time blocks)
  exercise_total_minutes INTEGER DEFAULT 0,
  bath_total_minutes INTEGER DEFAULT 0,
  
  -- Digital metrics (derived from digital sessions)
  digital_total_minutes INTEGER DEFAULT 0,
  android_total_minutes INTEGER DEFAULT 0,
  pc_total_minutes INTEGER DEFAULT 0,
  
  -- Scores
  life_score DECIMAL(5,2),
  physical_score DECIMAL(5,2),
  digital_score DECIMAL(5,2),
  health_score DECIMAL(5,2),
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(user_id, date)
);

CREATE INDEX idx_life_days_user_date ON public.life_days(user_id, date DESC);

ALTER TABLE public.life_days ENABLE ROW LEVEL SECURITY;

CREATE POLICY "life_days_select_own" ON public.life_days FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "life_days_insert_own" ON public.life_days FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "life_days_update_own" ON public.life_days FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "life_days_delete_own" ON public.life_days FOR DELETE USING (auth.uid() = user_id);

-- Time Blocks table (meals, exercise, bath)
CREATE TABLE IF NOT EXISTS public.time_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  life_day_id UUID NOT NULL REFERENCES public.life_days(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('meal', 'exercise', 'bath', 'other')),
  label TEXT NOT NULL, -- breakfast, lunch, dinner, snack, gym, walk, cold_shower
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER GENERATED ALWAYS AS (
    EXTRACT(EPOCH FROM (end_time - start_time)) / 60
  ) STORED,
  on_time BOOLEAN,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_time_blocks_user ON public.time_blocks(user_id);
CREATE INDEX idx_time_blocks_life_day ON public.time_blocks(life_day_id);

ALTER TABLE public.time_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "time_blocks_select_own" ON public.time_blocks FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "time_blocks_insert_own" ON public.time_blocks FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "time_blocks_update_own" ON public.time_blocks FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "time_blocks_delete_own" ON public.time_blocks FOR DELETE USING (auth.uid() = user_id);
