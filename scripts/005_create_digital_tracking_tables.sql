-- ============================================
-- LifeOS Database Schema - Digital Tracking
-- ============================================

-- Android Tracked Apps
CREATE TABLE IF NOT EXISTS public.android_tracked_apps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  app_name TEXT NOT NULL,
  category TEXT, -- social, productivity, entertainment, etc.
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(user_id, app_name)
);

CREATE INDEX idx_android_tracked_apps_user ON public.android_tracked_apps(user_id);

ALTER TABLE public.android_tracked_apps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "android_tracked_apps_select_own" ON public.android_tracked_apps FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "android_tracked_apps_insert_own" ON public.android_tracked_apps FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "android_tracked_apps_update_own" ON public.android_tracked_apps FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "android_tracked_apps_delete_own" ON public.android_tracked_apps FOR DELETE USING (auth.uid() = user_id);

-- Android Usage Slots (24 x 1-hour slots per day per app)
CREATE TABLE IF NOT EXISTS public.android_usage_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  life_day_id UUID NOT NULL REFERENCES public.life_days(id) ON DELETE CASCADE,
  app_name TEXT NOT NULL,
  slot_index INTEGER NOT NULL CHECK (slot_index >= 0 AND slot_index <= 23),
  screen_minutes INTEGER DEFAULT 0,
  opens INTEGER DEFAULT 0,
  notifications INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(life_day_id, app_name, slot_index)
);

CREATE INDEX idx_android_usage_slots_day ON public.android_usage_slots(life_day_id);

ALTER TABLE public.android_usage_slots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "android_usage_slots_select_own" ON public.android_usage_slots FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "android_usage_slots_insert_own" ON public.android_usage_slots FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "android_usage_slots_update_own" ON public.android_usage_slots FOR UPDATE USING (auth.uid() = user_id);

-- Android Daily App Totals
CREATE TABLE IF NOT EXISTS public.android_daily_totals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  life_day_id UUID NOT NULL REFERENCES public.life_days(id) ON DELETE CASCADE,
  app_name TEXT NOT NULL,
  raw_screen_minutes INTEGER DEFAULT 0,
  raw_opens INTEGER DEFAULT 0,
  raw_notifications INTEGER DEFAULT 0,
  adjusted_screen_minutes INTEGER DEFAULT 0,
  adjusted_opens INTEGER DEFAULT 0,
  adjusted_notifications INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(life_day_id, app_name)
);

CREATE INDEX idx_android_daily_totals_day ON public.android_daily_totals(life_day_id);

ALTER TABLE public.android_daily_totals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "android_daily_totals_select_own" ON public.android_daily_totals FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "android_daily_totals_insert_own" ON public.android_daily_totals FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Android Data Usage
CREATE TABLE IF NOT EXISTS public.android_data_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  life_day_id UUID NOT NULL REFERENCES public.life_days(id) ON DELETE CASCADE,
  app_name TEXT NOT NULL,
  wifi_mb DECIMAL(10,2) DEFAULT 0,
  mobile_mb DECIMAL(10,2) DEFAULT 0,
  total_data_mb DECIMAL(10,2) GENERATED ALWAYS AS (wifi_mb + mobile_mb) STORED,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(life_day_id, app_name)
);

CREATE INDEX idx_android_data_usage_day ON public.android_data_usage(life_day_id);

ALTER TABLE public.android_data_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "android_data_usage_select_own" ON public.android_data_usage FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "android_data_usage_insert_own" ON public.android_data_usage FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Android Weekly Storage
CREATE TABLE IF NOT EXISTS public.android_weekly_storage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_end_date DATE NOT NULL,
  used_storage_gb DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(user_id, week_end_date)
);

CREATE INDEX idx_android_weekly_storage_user ON public.android_weekly_storage(user_id);

ALTER TABLE public.android_weekly_storage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "android_weekly_storage_select_own" ON public.android_weekly_storage FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "android_weekly_storage_insert_own" ON public.android_weekly_storage FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Android Battery Slots (12 x 2-hour slots per day)
CREATE TABLE IF NOT EXISTS public.android_battery_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  life_day_id UUID NOT NULL REFERENCES public.life_days(id) ON DELETE CASCADE,
  slot_index INTEGER NOT NULL CHECK (slot_index >= 0 AND slot_index <= 11),
  battery_start_percent INTEGER,
  battery_end_percent INTEGER,
  battery_drop_percent INTEGER,
  screen_on_minutes INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(life_day_id, slot_index)
);

CREATE INDEX idx_android_battery_slots_day ON public.android_battery_slots(life_day_id);

ALTER TABLE public.android_battery_slots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "android_battery_slots_select_own" ON public.android_battery_slots FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "android_battery_slots_insert_own" ON public.android_battery_slots FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Battery Slot App Usage (top 5-6 apps per slot)
CREATE TABLE IF NOT EXISTS public.battery_slot_apps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  battery_slot_id UUID NOT NULL REFERENCES public.android_battery_slots(id) ON DELETE CASCADE,
  app_name TEXT NOT NULL,
  screen_minutes INTEGER DEFAULT 0,
  background_minutes INTEGER DEFAULT 0,
  battery_percent_used DECIMAL(5,2),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_battery_slot_apps_slot ON public.battery_slot_apps(battery_slot_id);

ALTER TABLE public.battery_slot_apps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "battery_slot_apps_select_own" ON public.battery_slot_apps FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "battery_slot_apps_insert_own" ON public.battery_slot_apps FOR INSERT WITH CHECK (auth.uid() = user_id);

-- PC Sessions (from StayFree)
CREATE TABLE IF NOT EXISTS public.pc_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  life_day_id UUID REFERENCES public.life_days(id) ON DELETE CASCADE,
  device_name TEXT NOT NULL,
  source TEXT DEFAULT 'stayfree',
  app_name TEXT,
  domain TEXT,
  url TEXT,
  category TEXT, -- coding, study, entertainment, social, gaming, utility, etc.
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_pc_sessions_user ON public.pc_sessions(user_id);
CREATE INDEX idx_pc_sessions_life_day ON public.pc_sessions(life_day_id);

ALTER TABLE public.pc_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pc_sessions_select_own" ON public.pc_sessions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "pc_sessions_insert_own" ON public.pc_sessions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pc_sessions_delete_own" ON public.pc_sessions FOR DELETE USING (auth.uid() = user_id);
