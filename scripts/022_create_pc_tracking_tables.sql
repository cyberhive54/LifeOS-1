-- ============================================
-- LifeOS Database Schema - PC Tracking Tables
-- Version: 022
-- Purpose: Create comprehensive PC tracking system with apps, packages, usage slots, data usage, and storage
-- ============================================

-- Step 1: Create PC Apps table (similar to android_tracked_apps)
CREATE TABLE IF NOT EXISTS public.pc_apps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  app_name TEXT NOT NULL,
  package_name TEXT, -- For Windows apps (e.g., com.microsoft.office)
  category TEXT, -- coding, study, entertainment, social, gaming, utility, etc.
  icon_url TEXT,
  is_website BOOLEAN DEFAULT FALSE, -- true if this is a website (e.g., YouTube under Chrome)
  browser_name TEXT, -- Browser name if is_website is true (e.g., "Chrome", "Brave")
  is_default_tracking BOOLEAN DEFAULT FALSE,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(user_id, app_name)
);

CREATE INDEX idx_pc_apps_user ON public.pc_apps(user_id);
CREATE INDEX idx_pc_apps_active ON public.pc_apps(user_id, is_active);

ALTER TABLE public.pc_apps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pc_apps_select_own" ON public.pc_apps FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "pc_apps_insert_own" ON public.pc_apps FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pc_apps_update_own" ON public.pc_apps FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "pc_apps_delete_own" ON public.pc_apps FOR DELETE USING (auth.uid() = user_id);

-- Step 2: Create PC App Packages table (packages under apps, e.g., braveupdate under Brave)
CREATE TABLE IF NOT EXISTS public.pc_app_packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  app_id UUID NOT NULL REFERENCES public.pc_apps(id) ON DELETE CASCADE,
  package_name TEXT NOT NULL, -- e.g., "braveupdate"
  description TEXT, -- Optional description
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(app_id, package_name)
);

CREATE INDEX idx_pc_app_packages_user ON public.pc_app_packages(user_id);
CREATE INDEX idx_pc_app_packages_app ON public.pc_app_packages(app_id);

ALTER TABLE public.pc_app_packages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pc_app_packages_select_own" ON public.pc_app_packages FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "pc_app_packages_insert_own" ON public.pc_app_packages FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pc_app_packages_update_own" ON public.pc_app_packages FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "pc_app_packages_delete_own" ON public.pc_app_packages FOR DELETE USING (auth.uid() = user_id);

-- Step 3: Create PC Usage Slots table (24 x 1-hour slots per day per app)
CREATE TABLE IF NOT EXISTS public.pc_usage_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  life_day_id UUID NOT NULL REFERENCES public.life_days(id) ON DELETE CASCADE,
  app_id UUID NOT NULL REFERENCES public.pc_apps(id) ON DELETE CASCADE,
  app_name TEXT NOT NULL, -- Denormalized for easier queries
  slot_index INTEGER NOT NULL CHECK (slot_index >= 0 AND slot_index <= 23),
  sessions INTEGER DEFAULT 0, -- Number of sessions in this slot
  use_time INTEGER DEFAULT 0, -- Use time in minutes
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(life_day_id, app_id, slot_index)
);

CREATE INDEX idx_pc_usage_slots_day ON public.pc_usage_slots(life_day_id);
CREATE INDEX idx_pc_usage_slots_app ON public.pc_usage_slots(app_id);
CREATE INDEX idx_pc_usage_slots_user ON public.pc_usage_slots(user_id);

ALTER TABLE public.pc_usage_slots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pc_usage_slots_select_own" ON public.pc_usage_slots FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "pc_usage_slots_insert_own" ON public.pc_usage_slots FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pc_usage_slots_update_own" ON public.pc_usage_slots FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "pc_usage_slots_delete_own" ON public.pc_usage_slots FOR DELETE USING (auth.uid() = user_id);

-- Step 4: Create PC Data Usage table (Wi-Fi data per app per day)
CREATE TABLE IF NOT EXISTS public.pc_data_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  life_day_id UUID NOT NULL REFERENCES public.life_days(id) ON DELETE CASCADE,
  app_id UUID NOT NULL REFERENCES public.pc_apps(id) ON DELETE CASCADE,
  app_name TEXT NOT NULL, -- Denormalized for easier queries
  wifi_mb DECIMAL(10,2) DEFAULT 0,
  total_data_mb DECIMAL(10,2) GENERATED ALWAYS AS (wifi_mb) STORED,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(life_day_id, app_id)
);

CREATE INDEX idx_pc_data_usage_day ON public.pc_data_usage(life_day_id);
CREATE INDEX idx_pc_data_usage_app ON public.pc_data_usage(app_id);
CREATE INDEX idx_pc_data_usage_user ON public.pc_data_usage(user_id);

ALTER TABLE public.pc_data_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pc_data_usage_select_own" ON public.pc_data_usage FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "pc_data_usage_insert_own" ON public.pc_data_usage FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pc_data_usage_update_own" ON public.pc_data_usage FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "pc_data_usage_delete_own" ON public.pc_data_usage FOR DELETE USING (auth.uid() = user_id);

-- Step 5: Create PC Package Data Usage table (separate data tracking for packages)
CREATE TABLE IF NOT EXISTS public.pc_package_data_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  life_day_id UUID NOT NULL REFERENCES public.life_days(id) ON DELETE CASCADE,
  package_id UUID NOT NULL REFERENCES public.pc_app_packages(id) ON DELETE CASCADE,
  app_id UUID NOT NULL REFERENCES public.pc_apps(id) ON DELETE CASCADE,
  package_name TEXT NOT NULL, -- Denormalized
  wifi_mb DECIMAL(10,2) DEFAULT 0,
  total_data_mb DECIMAL(10,2) GENERATED ALWAYS AS (wifi_mb) STORED,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(life_day_id, package_id)
);

CREATE INDEX idx_pc_package_data_usage_day ON public.pc_package_data_usage(life_day_id);
CREATE INDEX idx_pc_package_data_usage_package ON public.pc_package_data_usage(package_id);
CREATE INDEX idx_pc_package_data_usage_app ON public.pc_package_data_usage(app_id);
CREATE INDEX idx_pc_package_data_usage_user ON public.pc_package_data_usage(user_id);

ALTER TABLE public.pc_package_data_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pc_package_data_usage_select_own" ON public.pc_package_data_usage FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "pc_package_data_usage_insert_own" ON public.pc_package_data_usage FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pc_package_data_usage_update_own" ON public.pc_package_data_usage FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "pc_package_data_usage_delete_own" ON public.pc_package_data_usage FOR DELETE USING (auth.uid() = user_id);

-- Step 6: Create PC Disks table (disk management)
CREATE TABLE IF NOT EXISTS public.pc_disks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  disk_letter TEXT NOT NULL, -- C, D, E, etc.
  disk_name TEXT NOT NULL, -- OS, Data, etc.
  disk_type TEXT NOT NULL CHECK (disk_type IN ('os', 'data')), -- 'os' for C: (fixed categories), 'data' for others (customizable)
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(user_id, disk_letter)
);

CREATE INDEX idx_pc_disks_user ON public.pc_disks(user_id);
CREATE INDEX idx_pc_disks_active ON public.pc_disks(user_id, is_active);

ALTER TABLE public.pc_disks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pc_disks_select_own" ON public.pc_disks FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "pc_disks_insert_own" ON public.pc_disks FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pc_disks_update_own" ON public.pc_disks FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "pc_disks_delete_own" ON public.pc_disks FOR DELETE USING (auth.uid() = user_id);

-- Step 7: Create PC Disk Categories table (categories per disk)
CREATE TABLE IF NOT EXISTS public.pc_disk_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  disk_id UUID NOT NULL REFERENCES public.pc_disks(id) ON DELETE CASCADE,
  category_name TEXT NOT NULL,
  display_order INTEGER DEFAULT 0, -- For ordering categories
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(disk_id, category_name)
);

CREATE INDEX idx_pc_disk_categories_user ON public.pc_disk_categories(user_id);
CREATE INDEX idx_pc_disk_categories_disk ON public.pc_disk_categories(disk_id);

ALTER TABLE public.pc_disk_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pc_disk_categories_select_own" ON public.pc_disk_categories FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "pc_disk_categories_insert_own" ON public.pc_disk_categories FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pc_disk_categories_update_own" ON public.pc_disk_categories FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "pc_disk_categories_delete_own" ON public.pc_disk_categories FOR DELETE USING (auth.uid() = user_id);

-- Step 8: Create PC Weekly Storage table (weekly storage tracking)
CREATE TABLE IF NOT EXISTS public.pc_weekly_storage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_end_date DATE NOT NULL, -- Sunday date
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(user_id, week_end_date)
);

CREATE INDEX idx_pc_weekly_storage_user ON public.pc_weekly_storage(user_id);
CREATE INDEX idx_pc_weekly_storage_week ON public.pc_weekly_storage(week_end_date);

ALTER TABLE public.pc_weekly_storage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pc_weekly_storage_select_own" ON public.pc_weekly_storage FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "pc_weekly_storage_insert_own" ON public.pc_weekly_storage FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pc_weekly_storage_update_own" ON public.pc_weekly_storage FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "pc_weekly_storage_delete_own" ON public.pc_weekly_storage FOR DELETE USING (auth.uid() = user_id);

-- Step 9: Create PC Disk Storage Entries table (storage entries per disk per week)
CREATE TABLE IF NOT EXISTS public.pc_disk_storage_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_storage_id UUID NOT NULL REFERENCES public.pc_weekly_storage(id) ON DELETE CASCADE,
  disk_id UUID NOT NULL REFERENCES public.pc_disks(id) ON DELETE CASCADE,
  total_storage_gb DECIMAL(10,2) NOT NULL,
  storage_left_gb DECIMAL(10,2) NOT NULL,
  storage_used_gb DECIMAL(10,2) GENERATED ALWAYS AS (total_storage_gb - storage_left_gb) STORED,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(week_storage_id, disk_id)
);

CREATE INDEX idx_pc_disk_storage_entries_week ON public.pc_disk_storage_entries(week_storage_id);
CREATE INDEX idx_pc_disk_storage_entries_disk ON public.pc_disk_storage_entries(disk_id);
CREATE INDEX idx_pc_disk_storage_entries_user ON public.pc_disk_storage_entries(user_id);

ALTER TABLE public.pc_disk_storage_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pc_disk_storage_entries_select_own" ON public.pc_disk_storage_entries FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "pc_disk_storage_entries_insert_own" ON public.pc_disk_storage_entries FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pc_disk_storage_entries_update_own" ON public.pc_disk_storage_entries FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "pc_disk_storage_entries_delete_own" ON public.pc_disk_storage_entries FOR DELETE USING (auth.uid() = user_id);

-- Step 10: Create PC Disk Category Storage table (storage by category per disk per week)
CREATE TABLE IF NOT EXISTS public.pc_disk_category_storage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  disk_storage_entry_id UUID NOT NULL REFERENCES public.pc_disk_storage_entries(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.pc_disk_categories(id) ON DELETE SET NULL, -- NULL for OS disk fixed categories
  category_name TEXT NOT NULL, -- Category name (for OS disk fixed categories or denormalized)
  storage_gb DECIMAL(10,2) NOT NULL CHECK (storage_gb >= 0),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(disk_storage_entry_id, category_name)
);

CREATE INDEX idx_pc_disk_category_storage_entry ON public.pc_disk_category_storage(disk_storage_entry_id);
CREATE INDEX idx_pc_disk_category_storage_category ON public.pc_disk_category_storage(category_id);
CREATE INDEX idx_pc_disk_category_storage_user ON public.pc_disk_category_storage(user_id);

ALTER TABLE public.pc_disk_category_storage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pc_disk_category_storage_select_own" ON public.pc_disk_category_storage FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "pc_disk_category_storage_insert_own" ON public.pc_disk_category_storage FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pc_disk_category_storage_update_own" ON public.pc_disk_category_storage FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "pc_disk_category_storage_delete_own" ON public.pc_disk_category_storage FOR DELETE USING (auth.uid() = user_id);

-- Step 11: Create PC Top Apps Storage table (top 10-15 apps storage for OS disk)
CREATE TABLE IF NOT EXISTS public.pc_top_apps_storage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  disk_storage_entry_id UUID NOT NULL REFERENCES public.pc_disk_storage_entries(id) ON DELETE CASCADE,
  app_id UUID REFERENCES public.pc_apps(id) ON DELETE SET NULL,
  app_name TEXT NOT NULL, -- Denormalized
  storage_gb DECIMAL(10,2) NOT NULL CHECK (storage_gb >= 0),
  rank INTEGER NOT NULL CHECK (rank >= 1 AND rank <= 15),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(disk_storage_entry_id, app_id),
  UNIQUE(disk_storage_entry_id, rank)
);

CREATE INDEX idx_pc_top_apps_storage_entry ON public.pc_top_apps_storage(disk_storage_entry_id);
CREATE INDEX idx_pc_top_apps_storage_app ON public.pc_top_apps_storage(app_id);
CREATE INDEX idx_pc_top_apps_storage_user ON public.pc_top_apps_storage(user_id);

ALTER TABLE public.pc_top_apps_storage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pc_top_apps_storage_select_own" ON public.pc_top_apps_storage FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "pc_top_apps_storage_insert_own" ON public.pc_top_apps_storage FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pc_top_apps_storage_update_own" ON public.pc_top_apps_storage FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "pc_top_apps_storage_delete_own" ON public.pc_top_apps_storage FOR DELETE USING (auth.uid() = user_id);

-- Step 12: Add updated_at triggers
CREATE OR REPLACE FUNCTION update_pc_apps_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_pc_apps_updated_at
  BEFORE UPDATE ON public.pc_apps
  FOR EACH ROW
  EXECUTE FUNCTION update_pc_apps_updated_at();

CREATE OR REPLACE FUNCTION update_pc_app_packages_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_pc_app_packages_updated_at
  BEFORE UPDATE ON public.pc_app_packages
  FOR EACH ROW
  EXECUTE FUNCTION update_pc_app_packages_updated_at();

CREATE OR REPLACE FUNCTION update_pc_usage_slots_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_pc_usage_slots_updated_at
  BEFORE UPDATE ON public.pc_usage_slots
  FOR EACH ROW
  EXECUTE FUNCTION update_pc_usage_slots_updated_at();

CREATE OR REPLACE FUNCTION update_pc_data_usage_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_pc_data_usage_updated_at
  BEFORE UPDATE ON public.pc_data_usage
  FOR EACH ROW
  EXECUTE FUNCTION update_pc_data_usage_updated_at();

CREATE OR REPLACE FUNCTION update_pc_package_data_usage_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_pc_package_data_usage_updated_at
  BEFORE UPDATE ON public.pc_package_data_usage
  FOR EACH ROW
  EXECUTE FUNCTION update_pc_package_data_usage_updated_at();

CREATE OR REPLACE FUNCTION update_pc_disks_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_pc_disks_updated_at
  BEFORE UPDATE ON public.pc_disks
  FOR EACH ROW
  EXECUTE FUNCTION update_pc_disks_updated_at();

CREATE OR REPLACE FUNCTION update_pc_disk_categories_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_pc_disk_categories_updated_at
  BEFORE UPDATE ON public.pc_disk_categories
  FOR EACH ROW
  EXECUTE FUNCTION update_pc_disk_categories_updated_at();

CREATE OR REPLACE FUNCTION update_pc_weekly_storage_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_pc_weekly_storage_updated_at
  BEFORE UPDATE ON public.pc_weekly_storage
  FOR EACH ROW
  EXECUTE FUNCTION update_pc_weekly_storage_updated_at();

CREATE OR REPLACE FUNCTION update_pc_disk_storage_entries_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_pc_disk_storage_entries_updated_at
  BEFORE UPDATE ON public.pc_disk_storage_entries
  FOR EACH ROW
  EXECUTE FUNCTION update_pc_disk_storage_entries_updated_at();

CREATE OR REPLACE FUNCTION update_pc_disk_category_storage_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_pc_disk_category_storage_updated_at
  BEFORE UPDATE ON public.pc_disk_category_storage
  FOR EACH ROW
  EXECUTE FUNCTION update_pc_disk_category_storage_updated_at();

CREATE OR REPLACE FUNCTION update_pc_top_apps_storage_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_pc_top_apps_storage_updated_at
  BEFORE UPDATE ON public.pc_top_apps_storage
  FOR EACH ROW
  EXECUTE FUNCTION update_pc_top_apps_storage_updated_at();

-- Step 13: Initialize default disks (C: and D:) for existing users
-- This will be done via application code, not SQL, to avoid issues

-- ============================================
-- IMPORTANT NOTES:
-- ============================================
-- 1. pc_apps: Main apps table with is_website flag for websites
-- 2. pc_app_packages: Packages under apps (e.g., braveupdate under Brave)
-- 3. pc_usage_slots: 24-hour slots with sessions (count) and use_time (minutes)
-- 4. pc_data_usage: Wi-Fi data per app per day
-- 5. pc_package_data_usage: Separate data tracking for packages
-- 6. pc_disks: Disk management (C:, D:, etc.)
-- 7. pc_disk_categories: Categories per disk (customizable for data disks)
-- 8. pc_weekly_storage: Weekly storage tracking
-- 9. pc_disk_storage_entries: Storage entries per disk per week
-- 10. pc_disk_category_storage: Storage by category per disk per week
-- 11. pc_top_apps_storage: Top 10-15 apps storage for OS disk
--
-- OS Disk (C:) Fixed Categories:
-- - System & reserves
-- - Installed apps (top 10-15 tracked separately)
-- - Desktop
-- - Downloads
-- - Documents
-- - Pictures
-- - Music
-- - Videos
-- - Temporary Files
-- - Other Profiles
-- - Others
--
-- Data Disks (D:, E:, etc.): Customizable categories per disk
-- ============================================
