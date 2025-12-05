-- ============================================
-- LifeOS Database Schema - Journal & Photos
-- ============================================

-- Journal Entries
CREATE TABLE IF NOT EXISTS public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  life_day_id UUID NOT NULL REFERENCES public.life_days(id) ON DELETE CASCADE,
  text TEXT, -- can be empty for photo-only entries
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(life_day_id)
);

CREATE INDEX idx_journal_entries_user ON public.journal_entries(user_id);

ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "journal_entries_select_own" ON public.journal_entries FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "journal_entries_insert_own" ON public.journal_entries FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "journal_entries_update_own" ON public.journal_entries FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "journal_entries_delete_own" ON public.journal_entries FOR DELETE USING (auth.uid() = user_id);

-- Journal Photos
CREATE TABLE IF NOT EXISTS public.journal_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  journal_entry_id UUID NOT NULL REFERENCES public.journal_entries(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL, -- path in Supabase Storage
  caption TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_journal_photos_entry ON public.journal_photos(journal_entry_id);

ALTER TABLE public.journal_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "journal_photos_select_own" ON public.journal_photos FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "journal_photos_insert_own" ON public.journal_photos FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "journal_photos_delete_own" ON public.journal_photos FOR DELETE USING (auth.uid() = user_id);
