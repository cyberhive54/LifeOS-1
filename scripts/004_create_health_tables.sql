-- ============================================
-- LifeOS Database Schema - Health/Medical
-- ============================================

-- Disease Episodes
CREATE TABLE IF NOT EXISTS public.disease_episodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE,
  severity INTEGER CHECK (severity >= 1 AND severity <= 10),
  medications TEXT,
  possible_cause TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_disease_episodes_user ON public.disease_episodes(user_id);
CREATE INDEX idx_disease_episodes_dates ON public.disease_episodes(start_date, end_date);

ALTER TABLE public.disease_episodes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "disease_episodes_select_own" ON public.disease_episodes FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "disease_episodes_insert_own" ON public.disease_episodes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "disease_episodes_update_own" ON public.disease_episodes FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "disease_episodes_delete_own" ON public.disease_episodes FOR DELETE USING (auth.uid() = user_id);
