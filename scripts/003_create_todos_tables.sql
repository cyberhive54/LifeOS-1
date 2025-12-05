-- ============================================
-- LifeOS Database Schema - To-Dos
-- ============================================

-- Recurring Rules
CREATE TABLE IF NOT EXISTS public.recurring_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  tag TEXT NOT NULL CHECK (tag IN ('health', 'work', 'study', 'personal', 'grocery', 'food', 'casual')),
  priority TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high')),
  estimated_minutes INTEGER,
  recurrence_pattern TEXT NOT NULL, -- 'daily', 'weekdays', 'weekly_sunday', etc.
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_recurring_rules_user ON public.recurring_rules(user_id);

ALTER TABLE public.recurring_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "recurring_rules_select_own" ON public.recurring_rules FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "recurring_rules_insert_own" ON public.recurring_rules FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "recurring_rules_update_own" ON public.recurring_rules FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "recurring_rules_delete_own" ON public.recurring_rules FOR DELETE USING (auth.uid() = user_id);

-- To-Dos
CREATE TABLE IF NOT EXISTS public.todos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  life_day_id UUID REFERENCES public.life_days(id) ON DELETE CASCADE,
  recurring_rule_id UUID REFERENCES public.recurring_rules(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  tag TEXT NOT NULL CHECK (tag IN ('health', 'work', 'study', 'personal', 'grocery', 'food', 'casual')),
  priority TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high')),
  due_date DATE NOT NULL,
  due_time TIME,
  estimated_minutes INTEGER,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done', 'skipped')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_todos_user ON public.todos(user_id);
CREATE INDEX idx_todos_life_day ON public.todos(life_day_id);
CREATE INDEX idx_todos_due_date ON public.todos(due_date);

ALTER TABLE public.todos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "todos_select_own" ON public.todos FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "todos_insert_own" ON public.todos FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "todos_update_own" ON public.todos FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "todos_delete_own" ON public.todos FOR DELETE USING (auth.uid() = user_id);
