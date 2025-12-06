# LifeOS Database Structure & Score Calculation

## 📊 Database Tables Overview

This document provides a comprehensive overview of all database tables, the data stored in each, and how scores are calculated.

---

## 1. CORE TABLES

### 1.1 `profiles`
**Purpose:** User profile information (extends auth.users)

**Fields:**
- `id` (UUID) - References auth.users(id)
- `full_name` (TEXT)
- `timezone` (TEXT) - Default: 'Asia/Kolkata'
- `theme` (TEXT) - 'light', 'dark', or 'system'
- `created_at`, `updated_at` (TIMESTAMPTZ)

---

### 1.2 `life_days` ⭐ **CENTRAL TABLE**
**Purpose:** Main table storing daily tracking data - one row per user per day

**Physical & Health Metrics:**
- `sleep_start`, `sleep_end` (TIMESTAMPTZ)
- `sleep_hours` (DECIMAL(4,2))
- `sleep_on_time`, `wake_on_time` (BOOLEAN)
- `brush_morning_done`, `brush_night_done` (BOOLEAN)
- `brush_morning_time`, `brush_night_time` (TIME)
- `brush_morning_on_time`, `brush_night_on_time` (BOOLEAN)
- `bathroom_morning_done` (BOOLEAN)
- `no_fap_success` (BOOLEAN) - Legacy field
- `no_fap_done` (BOOLEAN) - New session-based tracking
- `study_minutes` (INTEGER)

**Activity Tracking:**
- `exercise_done` (BOOLEAN)
- `exercise_total_minutes` (INTEGER) - Derived from time_blocks
- `bath_done` (BOOLEAN)
- `bath_total_minutes` (INTEGER) - Derived from time_blocks
- `cooking_done` (BOOLEAN)
- `meditation_done` (BOOLEAN)
- `work_done` (BOOLEAN)
- `more_sleep_sessions_done` (BOOLEAN)
- `no_porn_watch_done` (BOOLEAN)
- `laundry_done` (BOOLEAN)

**Health & Fitness:**
- `steps` (INTEGER)
- `weight_measured` (BOOLEAN)
- `weight_kg` (DECIMAL(5,2))

**Finance:**
- `earning` (DECIMAL(10,2))
- `spending` (DECIMAL(10,2))

**Digital Metrics:**
- `digital_total_minutes` (INTEGER) - Total screen time
- `android_total_minutes` (INTEGER)
- `pc_total_minutes` (INTEGER)
- `phone_unlocks` (INTEGER)

**Daily Reflection:**
- `day_rating` (INTEGER) - 1-10 rating
- `mood_tag` (TEXT)
- `day_tags` (TEXT[]) - Array of tags
- `notes` (TEXT)

**Scores (Calculated):**
- `life_score` (DECIMAL(5,2)) - Overall life score 0-100
- `physical_score` (DECIMAL(5,2)) - Physical health score 0-100
- `digital_score` (DECIMAL(5,2)) - Digital wellness score 0-100
- `health_score` (DECIMAL(5,2)) - Health episode score 0-100

**Metadata:**
- `date` (DATE) - Unique per user
- `created_at`, `updated_at` (TIMESTAMPTZ)

---

### 1.3 `time_blocks`
**Purpose:** Stores time-based activities (meals, exercise, bath, cooking, etc.)

**Fields:**
- `id` (UUID)
- `user_id` (UUID)
- `life_day_id` (UUID) - References life_days(id)
- `type` (TEXT) - One of: 'meal', 'exercise', 'bath', 'cooking', 'laundry', 'bathroom', 'meditation', 'no_porn_watch', 'work', 'more_sleep', 'no_fap', 'other'
- `label` (TEXT) - e.g., 'breakfast', 'lunch', 'dinner', 'gym', 'walk', 'cold_shower'
- `start_time` (TIMESTAMPTZ) - **Nullable** (can save with only end_time)
- `end_time` (TIMESTAMPTZ) - **Nullable** (can save with only start_time)
- `duration_minutes` (INTEGER) - **Generated column** (calculated when both times present)
- `on_time` (BOOLEAN) - Whether activity was done within time window
- `notes` (TEXT)

---

## 2. JOURNAL TABLES

### 2.1 `journal_entries`
**Purpose:** Daily journal entries linked to life_days

**Fields:**
- `id` (UUID)
- `user_id` (UUID)
- `life_day_id` (UUID) - **Unique** (one entry per day)
- `text` (TEXT) - Can be empty for photo-only entries
- `created_at`, `updated_at` (TIMESTAMPTZ)

---

### 2.2 `journal_photos`
**Purpose:** Photos attached to journal entries

**Fields:**
- `id` (UUID)
- `user_id` (UUID)
- `journal_entry_id` (UUID) - References journal_entries(id)
- `storage_path` (TEXT) - Path in Supabase Storage bucket 'journal-photos'
- `caption` (TEXT)
- `created_at` (TIMESTAMPTZ)

**Storage:** Photos stored at `{user_id}/{life_day_id}/{timestamp}.{ext}`

---

## 3. TODOS TABLES

### 3.1 `recurring_rules`
**Purpose:** Templates for recurring tasks

**Fields:**
- `id` (UUID)
- `user_id` (UUID)
- `title` (TEXT)
- `description` (TEXT)
- `tag` (TEXT) - 'health', 'work', 'study', 'personal', 'grocery', 'food', 'casual'
- `priority` (TEXT) - 'low', 'medium', 'high'
- `estimated_minutes` (INTEGER)
- `recurrence_pattern` (TEXT) - 'daily', 'weekdays', 'weekly_monday', etc.
- `is_active` (BOOLEAN)
- `created_at`, `updated_at` (TIMESTAMPTZ)

---

### 3.2 `todos`
**Purpose:** Individual tasks/to-dos

**Fields:**
- `id` (UUID)
- `user_id` (UUID)
- `life_day_id` (UUID) - Optional link to life_days
- `recurring_rule_id` (UUID) - Optional link to recurring_rules
- `title` (TEXT)
- `description` (TEXT)
- `tag` (TEXT) - Same as recurring_rules
- `priority` (TEXT) - 'low', 'medium', 'high'
- `due_date` (DATE)
- `due_time` (TIME)
- `estimated_minutes` (INTEGER)
- `status` (TEXT) - 'pending', 'done', 'skipped'
- `created_at`, `updated_at` (TIMESTAMPTZ)

---

## 4. HEALTH TABLES

### 4.1 `disease_episodes`
**Purpose:** Track health issues/disease episodes

**Fields:**
- `id` (UUID)
- `user_id` (UUID)
- `name` (TEXT) - Disease/issue name
- `start_date` (DATE)
- `end_date` (DATE) - NULL if still active
- `severity` (INTEGER) - 1-10 scale
- `medications` (TEXT)
- `possible_cause` (TEXT)
- `notes` (TEXT)
- `created_at`, `updated_at` (TIMESTAMPTZ)

---

## 5. DIGITAL TRACKING TABLES

### 5.1 `android_tracked_apps`
**Purpose:** Apps being tracked on Android device

**Fields:**
- `id` (UUID)
- `user_id` (UUID)
- `app_name` (TEXT) - **Unique per user**
- `package_name` (TEXT)
- `category` (TEXT) - 'social', 'productivity', 'entertainment', etc.
- `icon_url` (TEXT)
- `is_active` (BOOLEAN)
- `is_default_tracking` (BOOLEAN)
- `created_at` (TIMESTAMPTZ)

---

### 5.2 `android_usage_slots`
**Purpose:** Hourly usage slots (24 slots per day per app)

**Fields:**
- `id` (UUID)
- `user_id` (UUID)
- `life_day_id` (UUID)
- `app_id` (UUID) - References android_tracked_apps(id)
- `app_name` (TEXT) - Legacy field (for backward compatibility)
- `slot_index` (INTEGER) - 0-23 (hour of day)
- `screen_minutes` (INTEGER)
- `opens` (INTEGER)
- `notifications` (INTEGER)
- `created_at` (TIMESTAMPTZ)

**Unique:** (life_day_id, app_id, slot_index)

---

### 5.3 `android_daily_totals`
**Purpose:** Daily aggregated totals per app

**Fields:**
- `id` (UUID)
- `user_id` (UUID)
- `life_day_id` (UUID)
- `app_id` (UUID) - References android_tracked_apps(id)
- `app_name` (TEXT) - Legacy field
- `raw_screen_minutes` (INTEGER)
- `raw_opens` (INTEGER)
- `raw_notifications` (INTEGER)
- `adjusted_screen_minutes` (INTEGER)
- `adjusted_opens` (INTEGER)
- `adjusted_notifications` (INTEGER)
- `created_at` (TIMESTAMPTZ)

**Unique:** (life_day_id, app_id)

---

### 5.4 `android_data_usage`
**Purpose:** Data usage per app per day

**Fields:**
- `id` (UUID)
- `user_id` (UUID)
- `life_day_id` (UUID)
- `app_id` (UUID) - References android_tracked_apps(id)
- `app_name` (TEXT) - Legacy field
- `wifi_mb` (DECIMAL(10,2))
- `mobile_mb` (DECIMAL(10,2))
- `total_data_mb` (DECIMAL(10,2)) - **Generated column** (wifi + mobile)
- `created_at` (TIMESTAMPTZ)

**Unique:** (life_day_id, app_id)

---

### 5.5 `android_weekly_storage`
**Purpose:** Weekly storage usage tracking

**Fields:**
- `id` (UUID)
- `user_id` (UUID)
- `week_end_date` (DATE)
- `used_storage_gb` (DECIMAL(10,2))
- `created_at` (TIMESTAMPTZ)

**Unique:** (user_id, week_end_date)

---

### 5.6 `android_battery_slots`
**Purpose:** 2-hour battery usage slots (12 slots per day)

**Fields:**
- `id` (UUID)
- `user_id` (UUID)
- `life_day_id` (UUID)
- `slot_index` (INTEGER) - 0-11
- `battery_start_percent` (INTEGER)
- `battery_end_percent` (INTEGER)
- `battery_drop_percent` (INTEGER)
- `screen_on_minutes` (INTEGER)
- `created_at` (TIMESTAMPTZ)

**Unique:** (life_day_id, slot_index)

---

### 5.7 `battery_slot_apps`
**Purpose:** Top 5-6 apps per battery slot

**Fields:**
- `id` (UUID)
- `user_id` (UUID)
- `battery_slot_id` (UUID) - References android_battery_slots(id)
- `app_name` (TEXT)
- `screen_minutes` (INTEGER)
- `background_minutes` (INTEGER)
- `battery_percent_used` (DECIMAL(5,2))
- `created_at` (TIMESTAMPTZ)

---

### 5.8 `pc_sessions`
**Purpose:** PC/Desktop usage sessions (from StayFree)

**Fields:**
- `id` (UUID)
- `user_id` (UUID)
- `life_day_id` (UUID) - Optional
- `device_name` (TEXT)
- `source` (TEXT) - Default: 'stayfree'
- `app_name` (TEXT)
- `domain` (TEXT)
- `url` (TEXT)
- `category` (TEXT) - 'coding', 'study', 'entertainment', 'social', 'gaming', etc.
- `start_time` (TIMESTAMPTZ)
- `end_time` (TIMESTAMPTZ)
- `duration_minutes` (INTEGER)
- `created_at` (TIMESTAMPTZ)

---

## 6. SETTINGS TABLES

### 6.1 `time_windows`
**Purpose:** User-defined time windows for discipline tracking

**Fields:**
- `id` (UUID)
- `user_id` (UUID) - **Unique**
- `sleep_target_start` (TIME) - Should sleep before this
- `sleep_target_wake` (TIME) - Should wake before this
- `breakfast_window_start`, `breakfast_window_end` (TIME)
- `lunch_window_start`, `lunch_window_end` (TIME)
- `dinner_window_start`, `dinner_window_end` (TIME)
- `morning_brush_before` (TIME)
- `night_brush_after` (TIME)
- `exercise_window_1_start`, `exercise_window_1_end` (TIME)
- `exercise_window_2_start`, `exercise_window_2_end` (TIME)
- `created_at`, `updated_at` (TIMESTAMPTZ)

**Default Values (on user creation):**
- Sleep: 23:00 - 07:00
- Breakfast: 07:00 - 09:00
- Lunch: 12:00 - 14:00
- Dinner: 19:00 - 21:00
- Morning brush: Before 08:00
- Night brush: After 22:00
- Exercise: 06:00 - 08:00

---

### 6.2 `digital_settings`
**Purpose:** Digital tracking configuration

**Fields:**
- `id` (UUID)
- `user_id` (UUID) - **Unique**
- `slot_alignment` (TEXT) - 'wake-based' or 'fixed' (Default: 'wake-based')
- `default_wake_time` (TIME) - Default: '07:00:00'
- `created_at`, `updated_at` (TIMESTAMPTZ)

---

### 6.3 `pc_category_rules`
**Purpose:** Custom domain/app → category mappings

**Fields:**
- `id` (UUID)
- `user_id` (UUID)
- `pattern` (TEXT) - Domain or app name pattern
- `category` (TEXT)
- `created_at` (TIMESTAMPTZ)

**Unique:** (user_id, pattern)

---

### 6.4 `life_score_weights` ⚙️ **SCORE CALCULATION SETTINGS**
**Purpose:** Customizable weights for life score calculation

**Fields:**
- `id` (UUID)
- `user_id` (UUID) - **Unique**
- `sleep_weight` (DECIMAL(5,2)) - Default: 20.00
- `digital_weight` (DECIMAL(5,2)) - Default: 25.00
- `physical_weight` (DECIMAL(5,2)) - Default: 20.00
- `study_weight` (DECIMAL(5,2)) - Default: 15.00
- `mood_weight` (DECIMAL(5,2)) - Default: 10.00
- `health_weight` (DECIMAL(5,2)) - Default: 10.00
- `last_updated`, `created_at` (TIMESTAMPTZ)

**Constraint:** All weights must sum to 100

**Default Weights:**
- Sleep: 20%
- Digital: 25%
- Physical: 20%
- Study: 15%
- Mood: 10%
- Health: 10%
- **Total: 100%**

---

### 6.5 `notification_settings`
**Purpose:** Notification preferences

**Fields:**
- `id` (UUID)
- `user_id` (UUID) - **Unique**
- `daily_log_reminder_enabled` (BOOLEAN) - Default: TRUE
- `daily_log_reminder_time` (TIME) - Default: '22:30:00'
- `morning_planning_enabled` (BOOLEAN) - Default: TRUE
- `morning_planning_time` (TIME) - Default: '07:30:00'
- `habit_reminders_enabled` (BOOLEAN) - Default: FALSE
- `task_due_reminders_enabled` (BOOLEAN) - Default: TRUE
- `task_reminder_minutes_before` (INTEGER) - Default: 15
- `created_at`, `updated_at` (TIMESTAMPTZ)

---

## 7. LAYOUT CONFIGURATION TABLES

### 7.1 `day_page_tabs`
**Purpose:** Customizable tabs for daily log page (optional, uses lib/day-page-config.ts if not customized)

**Fields:**
- `id` (UUID)
- `user_id` (UUID) - NULL for global defaults
- `tab_id` (TEXT) - 'basics', 'meals', 'activities'
- `label` (TEXT)
- `display_order` (INTEGER)
- `is_enabled` (BOOLEAN)
- `created_at`, `updated_at` (TIMESTAMPTZ)

**Unique:** (user_id, tab_id)

---

### 7.2 `day_page_sections`
**Purpose:** Customizable sections within tabs

**Fields:**
- `id` (UUID)
- `user_id` (UUID) - NULL for global defaults
- `tab_id` (TEXT)
- `section_id` (TEXT) - 'sleep', 'brush', 'meals', etc.
- `display_order` (INTEGER)
- `is_enabled` (BOOLEAN)
- `created_at`, `updated_at` (TIMESTAMPTZ)

**Unique:** (user_id, tab_id, section_id)

---

## 🎯 SCORE CALCULATION SYSTEM

### Score Types

1. **Physical Score** (0-100)
2. **Digital Score** (0-100)
3. **Health Score** (0-100)
4. **Life Score** (0-100) - Overall composite score

---

### How Physical Score is Calculated

**Location:** `lib/calculate-life-score.ts` - `calculatePhysicalScore()`

**Components:**

1. **Sleep Score (0-100)** - Weight: 20% (default)
   - Optimal (7-9 hours): 100 points
   - Good (6-7 or 9-10 hours): 80 points
   - Acceptable (5-6 or 10-11 hours): 60 points
   - Poor (<5 or >11 hours): 40 points
   - **Bonus:** +10 points if sleep on time
   - **Bonus:** +10 points if wake on time

2. **Exercise Score (0-100)** - Weight: 15% (default)
   - ≥60 minutes: 100 points
   - ≥30 minutes: 80 points
   - ≥15 minutes: 60 points
   - <15 minutes: 40 points
   - **Bonus:** +10 points if done on time

3. **Habits Score (0-100)** - Weight: 15% (default)
   - Morning brush: 100 (on time) or 80 (done late) or 0 (not done)
   - Night brush: 100 (on time) or 80 (done late) or 0 (not done)
   - No-fap success: 100 (success) or 0 (failure)
   - Meal timing: Percentage of meals done on time
   - **Average** of all habits tracked

4. **Study Score (0-100)** - Weight: 10% (default)
   - ≥180 minutes: 100 points
   - ≥120 minutes: 80 points
   - ≥60 minutes: 60 points
   - >0 minutes: 40 points
   - 0 minutes: 0 points

**Final Physical Score:**
```
Physical Score = (Sleep × sleep_weight + Exercise × exercise_weight + Habits × habits_weight + Study × study_weight) / total_weight
```

---

### How Digital Score is Calculated

**Location:** `lib/calculate-life-score.ts` - `calculateDigitalScore()`

**Components:**

1. **Screen Time Penalty:**
   - ≤180 minutes (3 hours): 100 points
   - ≤300 minutes (5 hours): 80 points
   - ≤420 minutes (7 hours): 60 points
   - ≤540 minutes (9 hours): 40 points
   - >540 minutes: 20 points

2. **Productivity Bonus:**
   - Calculates productive ratio from PC sessions
   - Productive categories: 'coding', 'study', 'tests'
   - Bonus = productive_ratio × 20 points (max +20)

**Final Digital Score:**
```
Digital Score = Screen Time Score + Productivity Bonus (capped at 100)
```

---

### How Health Score is Calculated

**Location:** `lib/calculate-life-score.ts` - `calculateHealthScore()`

**Components:**

1. **Base Score:** 100 points (if no active episodes)

2. **Penalty for Active Episodes:**
   - Each active episode reduces score
   - Penalty = (severity / 10) × 50 points
   - Multiple episodes: penalties are **added**
   - Example: Severity 8 episode = 40 point penalty

**Final Health Score:**
```
Health Score = max(0, 100 - total_penalties)
```

---

### How Life Score is Calculated

**Location:** `lib/calculate-life-score.ts` - `calculateLifeScore()`

**Components:**

Uses weights from `life_score_weights` table (or defaults):

1. **Physical Component** - Uses Physical Score
   - Weight = sleep_weight + exercise_weight + habits_weight + study_weight
   - Default: 20% + 15% + 15% + 10% = **60%**

2. **Digital Component** - Uses Digital Score
   - Weight = digital_weight
   - Default: **25%**

3. **Health Component** - Uses Health Score
   - Weight = health_weight
   - Default: **10%**

4. **Mood Component** - From Journal Entry Rating
   - Weight = mood_weight
   - Default: **10%**
   - Score = (day_rating / 10) × 100
   - Only included if journal entry exists

**Final Life Score:**
```
Life Score = (
    Physical Score × physical_component_weight +
    Digital Score × digital_weight +
    Health Score × health_weight +
    Mood Score × mood_weight
) / total_weight
```

**Note:** If no journal entry exists, mood component is excluded from calculation.

---

## ⚙️ Role of Settings in Score Calculation

### Settings Used in Calculation:

1. **`life_score_weights` Table:**
   - **Purpose:** Customize how different aspects contribute to Life Score
   - **Weights:** sleep_weight, digital_weight, physical_weight, study_weight, mood_weight, health_weight
   - **Constraint:** Must sum to 100%
   - **Default Values:**
     - Sleep: 20%
     - Digital: 25%
     - Physical: 20%
     - Study: 15%
     - Mood: 10%
     - Health: 10%

2. **`time_windows` Table:**
   - **Purpose:** Define "on time" windows for activities
   - Used to calculate:
     - `sleep_on_time`, `wake_on_time` booleans
     - `brush_morning_on_time`, `brush_night_on_time` booleans
     - `on_time` boolean in time_blocks (meals, exercise)
   - **Impact:** Affects Physical Score (bonus points for on-time activities)

3. **Settings NOT Currently Used:**
   - `digital_settings` - Not used in score calculation (only for UI display)
   - `notification_settings` - Not used in score calculation

---

## 📝 Important Notes

1. **Score Storage:** Scores are stored in `life_days` table but calculation functions exist in `lib/calculate-life-score.ts`. Scores may be:
   - Calculated on-demand when viewing
   - Calculated and saved when data is updated
   - Need to verify implementation in codebase

2. **Weight System:**
   - Database uses percentages (20.00 = 20%)
   - Code uses decimals (0.2 = 20%)
   - Conversion: divide database value by 100

3. **Default Weights:**
   - If user hasn't customized weights, defaults from `DEFAULT_WEIGHTS` constant are used
   - Database defaults are same as code defaults

4. **Missing Data Handling:**
   - If a component has no data (e.g., no exercise), its weight is excluded from total
   - Score is normalized by actual weights used

5. **Score Calculation Functions:**
   - All functions accept optional `weights` parameter
   - If not provided, uses `DEFAULT_WEIGHTS`
   - Should fetch user's custom weights from `life_score_weights` table when calculating

---

## 🔗 Relationships

- `life_days` is the central anchor table
- All daily data links to `life_days` via `life_day_id`
- Scores stored in `life_days` table
- Settings stored in separate settings tables, linked by `user_id`

---

**Last Updated:** Based on SQL files 001-017 and `lib/calculate-life-score.ts`

