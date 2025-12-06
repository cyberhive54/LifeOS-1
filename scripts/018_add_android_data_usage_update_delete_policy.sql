-- ============================================
-- LifeOS Database Enhancement - Android Tracking
-- Version: 018
-- Purpose: Add UPDATE and DELETE RLS policies for android_data_usage
-- ============================================

-- Add UPDATE policy for android_data_usage
CREATE POLICY "android_data_usage_update_own"
ON public.android_data_usage
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Add DELETE policy for android_data_usage
CREATE POLICY "android_data_usage_delete_own"
ON public.android_data_usage
FOR DELETE
USING (auth.uid() = user_id);

