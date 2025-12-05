-- ============================================
-- Auto-create profile on user signup
-- ============================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Create profile
  INSERT INTO public.profiles (id, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NULL)
  )
  ON CONFLICT (id) DO NOTHING;
  
  -- Create default time windows
  INSERT INTO public.time_windows (
    user_id,
    sleep_target_start,
    sleep_target_wake,
    breakfast_window_start,
    breakfast_window_end,
    lunch_window_start,
    lunch_window_end,
    dinner_window_start,
    dinner_window_end,
    morning_brush_before,
    night_brush_after,
    exercise_window_1_start,
    exercise_window_1_end
  ) VALUES (
    NEW.id,
    '23:00:00',
    '07:00:00',
    '07:00:00',
    '09:00:00',
    '12:00:00',
    '14:00:00',
    '19:00:00',
    '21:00:00',
    '08:00:00',
    '22:00:00',
    '06:00:00',
    '08:00:00'
  )
  ON CONFLICT (user_id) DO NOTHING;
  
  -- Create default digital settings
  INSERT INTO public.digital_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  
  -- Create default life score weights
  INSERT INTO public.life_score_weights (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  
  -- Create default notification settings
  INSERT INTO public.notification_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
