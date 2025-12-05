-- ============================================
-- LifeOS Database Schema - Settings
-- ============================================

-- Time Windows (for discipline tracking)
CREATE TABLE IF NOT EXISTS public.time_windows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  -- Sleep windows
  sleep_target_start TIME, -- should sleep before this
  sleep_target_wake TIME, -- should wake before this
  
  -- Meal windows
  breakfast_window_start TIME,
  breakfast_window_end TIME,
  lunch_window_start TIME,
  lunch_window_end TIME,
  dinner_window_start TIME,
  dinner_window_end TIME,
  
  -- Brush windows
  morning_brush_before TIME,
  night_brush_after TIME,
  
  -- Exercise windows
  exercise_window_1_start TIME,
  exercise_window_1_end TIME,
  exercise_window_2_start TIME,
  exercise_window_2_end TIME,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(user_id)
);

ALTER TABLE public.time_windows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "time_windows_select_own" ON public.time_windows FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "time_windows_insert_own" ON public.time_windows FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "time_windows_update_own" ON public.time_windows FOR UPDATE USING (auth.uid() = user_id);

-- Digital Settings
CREATE TABLE IF NOT EXISTS public.digital_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  -- Android slot alignment
  slot_alignment TEXT DEFAULT 'wake-based' CHECK (slot_alignment IN ('wake-based', 'fixed')),
  default_wake_time TIME DEFAULT '07:00:00',
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(user_id)
);

ALTER TABLE public.digital_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "digital_settings_select_own" ON public.digital_settings FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "digital_settings_insert_own" ON public.digital_settings FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "digital_settings_update_own" ON public.digital_settings FOR UPDATE USING (auth.uid() = user_id);

-- PC Category Rules (domain/app -> category mappings)
CREATE TABLE IF NOT EXISTS public.pc_category_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  pattern TEXT NOT NULL, -- domain or app name pattern
  category TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(user_id, pattern)
);

CREATE INDEX idx_pc_category_rules_user ON public.pc_category_rules(user_id);

ALTER TABLE public.pc_category_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pc_category_rules_select_own" ON public.pc_category_rules FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "pc_category_rules_insert_own" ON public.pc_category_rules FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pc_category_rules_update_own" ON public.pc_category_rules FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "pc_category_rules_delete_own" ON public.pc_category_rules FOR DELETE USING (auth.uid() = user_id);

-- Life Score Weights
CREATE TABLE IF NOT EXISTS public.life_score_weights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  sleep_weight DECIMAL(5,2) DEFAULT 20.00,
  digital_weight DECIMAL(5,2) DEFAULT 25.00,
  physical_weight DECIMAL(5,2) DEFAULT 20.00,
  study_weight DECIMAL(5,2) DEFAULT 15.00,
  mood_weight DECIMAL(5,2) DEFAULT 10.00,
  health_weight DECIMAL(5,2) DEFAULT 10.00,
  
  last_updated TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(user_id),
  CHECK (sleep_weight + digital_weight + physical_weight + study_weight + mood_weight + health_weight = 100)
);

ALTER TABLE public.life_score_weights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "life_score_weights_select_own" ON public.life_score_weights FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "life_score_weights_insert_own" ON public.life_score_weights FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "life_score_weights_update_own" ON public.life_score_weights FOR UPDATE USING (auth.uid() = user_id);

-- Notification Settings
CREATE TABLE IF NOT EXISTS public.notification_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  daily_log_reminder_enabled BOOLEAN DEFAULT TRUE,
  daily_log_reminder_time TIME DEFAULT '22:30:00',
  
  morning_planning_enabled BOOLEAN DEFAULT TRUE,
  morning_planning_time TIME DEFAULT '07:30:00',
  
  habit_reminders_enabled BOOLEAN DEFAULT FALSE,
  
  task_due_reminders_enabled BOOLEAN DEFAULT TRUE,
  task_reminder_minutes_before INTEGER DEFAULT 15,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(user_id)
);

ALTER TABLE public.notification_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "notification_settings_select_own" ON public.notification_settings FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "notification_settings_insert_own" ON public.notification_settings FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "notification_settings_update_own" ON public.notification_settings FOR UPDATE USING (auth.uid() = user_id);
