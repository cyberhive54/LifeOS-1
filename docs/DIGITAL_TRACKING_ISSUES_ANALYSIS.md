# Digital Tracking Implementation - Issues Analysis

## Overview
This document analyzes the digital tracking implementation, including SQL schema, enhancement scripts, and TypeScript code, to identify issues and inconsistencies.

---

## 🔴 **Critical Issues**

### 1. **Schema Migration Inconsistency: app_name vs app_id**

**Problem:**
- **Original schema** (`005_create_digital_tracking_tables.sql`) uses `app_name` TEXT field in:
  - `android_usage_slots` (line 31)
  - `android_daily_totals` (line 54)
  - `android_data_usage` (line 78)

- **Enhancement script** (`012_enhance_android_tracking.sql`) adds `app_id` UUID columns and tries to:
  - Drop old constraints using `app_name`
  - Create new constraints using `app_id`
  - Change unique constraints to use `app_id`

**Issue:**
- The enhancement script assumes constraints exist with specific names that may not match the actual database
- Both `app_name` and `app_id` columns exist simultaneously, creating confusion
- No data migration path from `app_name` to `app_id`

**Affected Tables:**
- `android_usage_slots`
- `android_daily_totals`
- `android_data_usage`

---

### 2. **Code Inconsistency: Import Components Still Use app_name**

**Location:** `components/import/android-usage-import.tsx`

**Problem:**
- Lines 129, 136, 146, 153, 163, 172, 182: All use `app_name` field
- Line 129: Queries tracked apps by `app_name`
- Line 146: Inserts into `android_usage_slots` with `app_name`
- Line 153: Conflict resolution uses `life_day_id,app_name,slot_index`
- Line 163: Inserts into `android_daily_totals` with `app_name`
- Line 172: Conflict resolution uses `life_day_id,app_name`
- Line 182: Inserts into `android_data_usage` with `app_name`
- Line 187: Conflict resolution uses `life_day_id,app_name`

**Expected Behavior:**
- Should use `app_id` after schema migration
- Should query `android_tracked_apps` to get `app_id` first
- Should use `app_id` in all inserts/upserts

---

### 3. **Track Usage Page Uses app_id, But Schema May Not Support It**

**Location:** `app/(app)/track-usage/page.tsx`

**Problem:**
- Line 127: Reads `slot.app_id` from database
- Line 377: Inserts with `app_id: appId`
- Line 383: Conflict resolution uses `life_day_id,app_id,slot_index`

**Expected Behavior:**
- If enhancement script hasn't been run, `app_id` column doesn't exist
- Code will fail when trying to read/write `app_id`

**Check:**
- Need to verify if enhancement script (012) has been executed
- If not, code should fall back to `app_name`

---

### 4. **Constraint Name Mismatch in Enhancement Script**

**Location:** `scripts/012_enhance_android_tracking.sql`

**Problem:**
- Line 27: Tries to drop constraint: `android_usage_slots_life_day_id_app_name_slot_index_key`
- Line 40: Tries to drop constraint: `android_daily_totals_life_day_id_app_name_key`
- Line 53: Tries to drop constraint: `android_data_usage_life_day_id_app_name_key`

**Issue:**
- PostgreSQL constraint names are auto-generated if not explicitly named
- The actual constraint names in the database may differ
- The script will fail if constraints don't exist with these exact names

**Original Schema Constraints:**
- Line 38 in 005: `UNIQUE(life_day_id, app_name, slot_index)` - No explicit name
- Line 63 in 005: `UNIQUE(life_day_id, app_name)` - No explicit name  
- Line 84 in 005: `UNIQUE(life_day_id, app_name)` - No explicit name

**Solution:**
- Need to query database to find actual constraint names
- Or use `DROP CONSTRAINT IF EXISTS` with pattern matching
- Or explicitly name constraints in original schema

---

### 5. **Missing app_id Foreign Key References**

**Location:** Enhancement script and usage tables

**Problem:**
- Enhancement script adds `app_id` column with `REFERENCES android_tracked_apps(id)`
- But RLS policies still check `user_id` directly
- Need to ensure RLS policies work correctly when joining through `app_id`

**Example:**
```sql
-- android_usage_slots has user_id and app_id
-- RLS policy checks: auth.uid() = user_id
-- But if app_id is used, need to verify user_id is correctly set
```

---

## ⚠️ **Medium Priority Issues**

### 6. **Missing UPDATE Policy for android_daily_totals**

**Location:** `scripts/005_create_digital_tracking_tables.sql`

**Problem:**
- Line 71: Only has INSERT policy for `android_daily_totals`
- No UPDATE policy defined
- Users cannot update daily totals after initial insert

**Impact:**
- If totals need to be recalculated/adjusted, users cannot update them
- Need to either add UPDATE policy or handle updates differently

---

### 7. **Missing UPDATE Policy for android_data_usage**

**Location:** `scripts/005_create_digital_tracking_tables.sql`

**Problem:**
- Line 92: Only has INSERT policy for `android_data_usage`
- No UPDATE policy defined

**Impact:**
- Users cannot update data usage if corrections are needed

---

### 8. **Inconsistent Constraint Resolution in Import Components**

**Location:** `components/import/android-usage-import.tsx`

**Problem:**
- Uses `onConflict` with constraint names that may not exist if:
  - Enhancement script hasn't been run (still uses `app_name`)
  - Enhancement script has been run (uses `app_id`)

**Lines:**
- 153: `onConflict: "life_day_id,app_name,slot_index"`
- 172: `onConflict: "life_day_id,app_name"`
- 187: `onConflict: "life_day_id,app_name"`

**Solution:**
- Need dynamic conflict resolution based on schema version
- Or ensure schema is consistent before code runs

---

### 9. **Missing Error Handling for App ID Lookup**

**Location:** `components/import/android-usage-import.tsx`

**Problem:**
- Line 125-130: Queries for tracked app by `app_name`
- If app doesn't exist, creates new one (line 134-137)
- But doesn't retrieve the `id` after insertion
- Subsequent operations may fail if they need `app_id`

**Solution:**
- After inserting new app, retrieve its `id`
- Store mapping of `app_name` to `app_id`
- Use `app_id` in all subsequent operations

---

### 10. **PC Import Missing Life Day Check**

**Location:** `components/import/pc-import.tsx`

**Problem:**
- Line 112: Creates new life_day but doesn't check if creation was successful
- Line 114: Uses `lifeDayId = newDay?.id` which could be undefined
- Line 119: Inserts pc_sessions with potentially undefined `life_day_id`

**Impact:**
- Foreign key constraint violation if `life_day_id` is undefined
- Silent failure if day creation fails

**Solution:**
- Add proper error handling
- Verify `lifeDayId` exists before inserting sessions

---

## 📝 **Minor Issues / Observations**

### 11. **Battery Import Uses app_name (Not app_id)**

**Location:** `components/import/android-battery-import.tsx`

**Observation:**
- Line 137: Uses `app_name` field
- This is probably fine since `battery_slot_apps` table may not have been migrated
- But should be consistent with usage tracking

---

### 12. **Analytics Query May Need Update**

**Location:** `app/(app)/analytics/page.tsx`

**Observation:**
- Line 132-135: Queries `android_daily_totals` with joins
- Uses `raw_screen_minutes` field
- Should verify this works correctly if schema has been migrated

---

### 13. **Missing Life Day Columns**

**Location:** Various import components

**Observation:**
- Import components try to update `life_days` with:
  - Line 195 in android-usage-import: `android_total_minutes`
  - Line 137 in pc-import: `pc_total_minutes`
- Need to verify these columns exist in `life_days` table

**Check:** `scripts/001_create_core_tables.sql` to see if these columns exist

---

## 🔧 **Recommended Fixes**

### Priority 1: Schema Consistency

1. **Decide on migration strategy:**
   - Option A: Complete migration to `app_id` (remove `app_name`)
   - Option B: Support both during transition period
   - Option C: Revert to `app_name` only

2. **Update enhancement script:**
   - Use `IF EXISTS` for constraint drops
   - Or query constraint names dynamically
   - Add proper data migration if moving to `app_id`

3. **Update import components:**
   - Check schema version
   - Use appropriate field (`app_name` or `app_id`)
   - Handle app lookup/creation correctly

### Priority 2: Code Updates

1. **Fix import components:**
   - `android-usage-import.tsx`: Support both `app_name` and `app_id`
   - Add proper error handling
   - Retrieve `app_id` after creating new tracked app

2. **Fix track-usage page:**
   - Add fallback to `app_name` if `app_id` doesn't exist
   - Or verify schema before allowing edits

3. **Add missing RLS policies:**
   - UPDATE policies for `android_daily_totals`
   - UPDATE policies for `android_data_usage`

### Priority 3: Verification

1. **Verify life_days columns:**
   - Check if `android_total_minutes` exists
   - Check if `pc_total_minutes` exists
   - Add if missing

2. **Test migration path:**
   - Create test data with `app_name`
   - Run enhancement script
   - Verify data is accessible with `app_id`
   - Test import functionality

---

## 📋 **Checklist for Fixes**

- [ ] Verify current database schema state
- [ ] Decide on migration strategy (app_name vs app_id)
- [ ] Fix constraint dropping in enhancement script
- [ ] Update import components to use correct field
- [ ] Add missing RLS UPDATE policies
- [ ] Add error handling for app lookup/creation
- [ ] Verify life_days columns exist
- [ ] Test complete import flow
- [ ] Document migration process

---

## 🔍 **Files to Review/Modify**

1. `scripts/005_create_digital_tracking_tables.sql` - Original schema
2. `scripts/012_enhance_android_tracking.sql` - Enhancement script
3. `components/import/android-usage-import.tsx` - Import logic
4. `components/import/android-battery-import.tsx` - Battery import
5. `components/import/pc-import.tsx` - PC import
6. `app/(app)/track-usage/page.tsx` - Manual tracking page
7. `app/(app)/analytics/page.tsx` - Analytics queries
8. `scripts/001_create_core_tables.sql` - Verify life_days columns

---

## ✅ **Verified - Not Issues**

### 14. **Life Days Columns Exist**

**Location:** `scripts/001_create_core_tables.sql`

**Verified:**
- Line 58: `android_total_minutes INTEGER DEFAULT 0` ✅
- Line 59: `pc_total_minutes INTEGER DEFAULT 0` ✅
- Columns exist in the schema, so imports can update them safely

---

## 💡 **Questions to Answer**

1. Has the enhancement script (012) been executed in the database?
2. Should we migrate fully to `app_id` or support both?
3. What is the intended migration path for existing data?
4. Should import components auto-create tracked apps if they don't exist?
5. What is the current state of the database schema (before or after enhancement script)?

