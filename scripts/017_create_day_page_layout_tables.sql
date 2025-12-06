-- ============================================
-- LifeOS Database Schema - Day Page Layout Configuration
-- ============================================
-- 
-- This allows users to customize which tabs and sections
-- appear on their daily log page and in what order.
-- 
-- If you don't need user customization, use lib/day-page-config.ts instead
-- ============================================

-- Day Page Tabs (user-customizable tabs)
CREATE TABLE IF NOT EXISTS public.day_page_tabs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  
  tab_id TEXT NOT NULL, -- 'basics', 'meals', 'activities', etc.
  label TEXT NOT NULL, -- 'Basics', 'Meals', 'Activities'
  display_order INTEGER NOT NULL DEFAULT 0, -- Order of tabs (0, 1, 2, ...)
  is_enabled BOOLEAN DEFAULT TRUE, -- Allow users to hide tabs
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- For global defaults, user_id is NULL
  -- For user overrides, user_id is set
  UNIQUE(user_id, tab_id)
);

CREATE INDEX idx_day_page_tabs_user ON public.day_page_tabs(user_id);
CREATE INDEX idx_day_page_tabs_display_order ON public.day_page_tabs(user_id, display_order);

ALTER TABLE public.day_page_tabs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "day_page_tabs_select_own" ON public.day_page_tabs FOR SELECT 
  USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "day_page_tabs_insert_own" ON public.day_page_tabs FOR INSERT 
  WITH CHECK (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "day_page_tabs_update_own" ON public.day_page_tabs FOR UPDATE 
  USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "day_page_tabs_delete_own" ON public.day_page_tabs FOR DELETE 
  USING (user_id IS NULL OR auth.uid() = user_id);

-- Day Page Sections (which sections belong to which tabs)
CREATE TABLE IF NOT EXISTS public.day_page_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  
  tab_id TEXT NOT NULL, -- Which tab this section belongs to
  section_id TEXT NOT NULL, -- 'sleep', 'brush', 'meals', etc.
  display_order INTEGER NOT NULL DEFAULT 0, -- Order within the tab
  is_enabled BOOLEAN DEFAULT TRUE, -- Allow users to hide sections
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- For global defaults, user_id is NULL
  -- For user overrides, user_id is set
  UNIQUE(user_id, tab_id, section_id)
);

CREATE INDEX idx_day_page_sections_user_tab ON public.day_page_sections(user_id, tab_id);
CREATE INDEX idx_day_page_sections_display_order ON public.day_page_sections(user_id, tab_id, display_order);

ALTER TABLE public.day_page_sections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "day_page_sections_select_own" ON public.day_page_sections FOR SELECT 
  USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "day_page_sections_insert_own" ON public.day_page_sections FOR INSERT 
  WITH CHECK (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "day_page_sections_update_own" ON public.day_page_sections FOR UPDATE 
  USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "day_page_sections_delete_own" ON public.day_page_sections FOR DELETE 
  USING (user_id IS NULL OR auth.uid() = user_id);

-- Insert default global configuration
-- These will be used if user hasn't customized
INSERT INTO public.day_page_tabs (user_id, tab_id, label, display_order, is_enabled) VALUES
  (NULL, 'basics', 'Basics', 0, TRUE),
  (NULL, 'meals', 'Meals', 1, TRUE),
  (NULL, 'activities', 'Activities', 2, TRUE)
ON CONFLICT (user_id, tab_id) DO NOTHING;

-- Insert default section mappings
INSERT INTO public.day_page_sections (user_id, tab_id, section_id, display_order, is_enabled) VALUES
  -- Basics tab
  (NULL, 'basics', 'sleep', 0, TRUE),
  (NULL, 'basics', 'more-sleep-sessions', 1, TRUE),
  (NULL, 'basics', 'brush', 2, TRUE),
  (NULL, 'basics', 'bathroom', 3, TRUE),
  (NULL, 'basics', 'no-fap', 4, TRUE),
  (NULL, 'basics', 'no-porn-watch', 5, TRUE),
  (NULL, 'basics', 'study', 6, TRUE),
  (NULL, 'basics', 'work', 7, TRUE),
  (NULL, 'basics', 'finance', 8, TRUE),
  
  -- Meals tab
  (NULL, 'meals', 'meals', 0, TRUE),
  (NULL, 'meals', 'cooking', 1, TRUE),
  
  -- Activities tab
  (NULL, 'activities', 'steps', 0, TRUE),
  (NULL, 'activities', 'weight', 1, TRUE),
  (NULL, 'activities', 'exercise', 2, TRUE),
  (NULL, 'activities', 'bath', 3, TRUE),
  (NULL, 'activities', 'laundry', 4, TRUE),
  (NULL, 'activities', 'meditation', 5, TRUE)
ON CONFLICT (user_id, tab_id, section_id) DO NOTHING;

