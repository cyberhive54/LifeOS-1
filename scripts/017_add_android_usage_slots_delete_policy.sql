-- ============================================
-- LifeOS Database Enhancement - Add DELETE Policy
-- Version: 017
-- Purpose: Add missing DELETE policy for android_usage_slots table
-- ============================================

-- Add DELETE policy for android_usage_slots
CREATE POLICY "android_usage_slots_delete_own" 
ON public.android_usage_slots 
FOR DELETE 
USING (auth.uid() = user_id);

