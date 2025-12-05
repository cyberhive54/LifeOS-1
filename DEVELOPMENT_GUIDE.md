# LifeOS - Development Guide

Complete documentation for the Life Tracker web application.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Tech Stack](#tech-stack)
3. [Architecture](#architecture)
4. [Database Schema](#database-schema)
5. [Features Implemented](#features-implemented)
6. [Features Pending](#features-pending)
7. [Key Files & Structure](#key-files--structure)
8. [Common Patterns](#common-patterns)
9. [Important Notes](#important-notes)
10. [Development Workflow](#development-workflow)

---

## Project Overview

**LifeOS** is a comprehensive life tracking web application that helps users monitor and analyze various aspects of their daily life including physical habits, digital usage, health episodes, tasks, and journaling.

**Primary Goal:** Enable users to track their entire life in one place and gain insights through analytics and scoring systems.

**Target Users:** Single or multi-user setup with proper authentication and data isolation.

---

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19.2, TypeScript
- **Styling:** Tailwind CSS v4, shadcn/ui components
- **Backend:** Next.js API routes, Server Components
- **Database:** Supabase (PostgreSQL)
- **Authentication:** Supabase Auth (email/password)
- **Storage:** Supabase Storage (for journal photos)
- **Charts:** Recharts (via shadcn/ui charts)
- **State Management:** React hooks, SWR for client-side data fetching

---

## Architecture

### App Structure

\`\`\`
app/
├── (auth)/                    # Authentication routes
│   ├── login/
│   ├── sign-up/
│   └── verify-email/
├── (app)/                     # Protected application routes
│   ├── dashboard/             # Main dashboard with summary
│   ├── day/                   # Daily logging (physical habits)
│   ├── analytics/             # Charts and life scores
│   ├── journal/               # Journal entries with photos
│   │   └── new/              # Create new journal entry
│   ├── todos/                 # Task management
│   ├── health/                # Disease episode tracking
│   │   └── new/              # Create new health episode
│   ├── import/                # Digital data imports (Android/PC)
│   └── settings/              # User settings and configuration
├── api/                       # API routes (if needed)
└── layout.tsx                 # Root layout
\`\`\`

### Key Components

- **Bottom Navigation** (`components/bottom-nav.tsx`): Mobile-first navigation bar
- **Sidebar Navigation** (`components/sidebar-nav.tsx`): Desktop sidebar
- **Theme Toggle** (`components/theme-toggle.tsx`): Light/dark mode switcher
- **Day Sections** (`components/day/*`): Physical habit tracking components

### Supabase Integration

- **Client-side:** `lib/supabase/client.ts` - Uses `createBrowserClient` from `@supabase/ssr`
- **Server-side:** `lib/supabase/server.ts` - Uses `createServerClient` from `@supabase/ssr`
- **Middleware:** `lib/supabase/proxy.ts` + `proxy.ts` - Token refresh and auth protection

---

## Database Schema

All tables have Row Level Security (RLS) enabled for multi-user support.

### Core Tables

**1. profiles**
- User profile data (auto-created on signup)
- Links to auth.users

**2. life_days**
- Central entity for each calendar day per user
- Contains: date, day_rating (1-10), mood_tag, day_tags[]
- Physical metrics: sleep times, brush times, no_fap_success, study_minutes
- Links to: journal entries, time blocks, digital data

**3. time_blocks**
- Generic time intervals for meals, exercise, bath, etc.
- Type: meal | exercise | bath | other
- Label: breakfast, lunch, dinner, gym, walk, etc.
- Contains: start_time, end_time, duration_minutes, on_time boolean

**4. journal_entries**
- Text entries linked to life_days
- Separate text field (can be null)
- Links to journal_photos

**5. journal_photos**
- Stored in Supabase Storage bucket "journal-photos"
- Contains storage_path reference

**6. todos**
- Task management with tags, priorities, due dates
- Status: pending | done | skipped
- Tag: health | work | study | personal | grocery | food | casual
- Links to recurring_todos if it's from a recurring rule

**7. recurring_todos**
- Recurring task patterns
- Pattern: daily | weekdays | weekends | monday | tuesday | etc.
- Auto-instantiates tasks on matching days

**8. disease_episodes**
- Health issue tracking
- Contains: name, start_date, end_date, severity (1-10), medications, possible_cause, notes

### Digital Tracking Tables

**9. android_tracked_apps**
- List of 15-20 tracked apps per user
- Everything else grouped as "OTHERS"

**10. android_usage_slots**
- 24 hourly slots (0-23) per app per day
- Contains: screen_minutes, opens, notifications
- Slot mode: wake-based (default) or fixed midnight

**11. android_daily_totals**
- Per-day per-app totals
- Raw and adjusted metrics (must stay within ±5%)

**12. android_data_usage**
- Data usage per app per day
- wifi_mb, mobile_mb, total_data_mb

**13. android_battery_slots**
- 12 two-hour slots per day (0-11)
- Contains: battery_start_percent, battery_end_percent, battery_drop_percent, screen_on_minutes

**14. android_battery_app_usage**
- Top 5-6 battery-consuming apps per slot
- screen_minutes, background_minutes, battery_percent_used

**15. android_storage_weekly**
- Weekly storage snapshots
- used_storage_gb

**16. pc_sessions**
- StayFree import data
- Contains: app_name, domain, url, category, start/end timestamps, duration_minutes
- Categories: coding, study, entertainment, social, gaming, utility, tests, forms, notes

### Settings Tables

**17. user_settings**
- General: theme, default_view, timezone
- Digital tracking: android_slot_mode, default_wake_time

**18. time_windows**
- Discipline time ranges for habits
- Sleep: target_sleep_start, target_wake_time
- Meals: breakfast_start/end, lunch_start/end, dinner_start/end
- Brush: morning_deadline, night_earliest
- Exercise: windows (morning/evening slots)

**19. life_score_weights**
- Customizable weights for score calculation
- Fields: sleep_weight, digital_weight, physical_weight, study_weight, mood_weight, health_weight, exercise_weight
- Monthly edit frequency limit

---

## Features Implemented

### ✅ Completed Features

**Authentication & Authorization**
- Email/password signup and login
- Email verification flow
- Protected routes with middleware
- Row Level Security (RLS) on all tables
- Multi-user support

**Navigation & Layout**
- Mobile-first bottom navigation bar
- Desktop sidebar navigation
- Light/dark theme toggle with persistence
- Responsive design throughout

**Physical Life Tracking**
- Sleep tracking (start/end times, on-time/late indicators)
- Brush tracking (morning/night with timestamps)
- No-fap success/fail tracking with streak calculation
- Study time logging (manual minutes)
- Meals tracking (breakfast/lunch/dinner/snacks as time blocks)
- Exercise tracking (multiple sessions per day)
- Bath/shower tracking (time blocks)
- On-time/late indicators based on time windows

**Journal System**
- Create journal entries with:
  - Day rating (1-10 slider)
  - Mood selection (15 options)
  - Multiple day tags
  - Long-form text (optional)
  - Multiple photo uploads
- View journal entries in list
- View full entry in dialog with photos
- Edit existing entries (rating, mood, tags, text)
- Photo storage in Supabase Storage

**Health/Medical Tracking**
- Disease episode management
- Create episodes with: name, start/end dates, severity, medications, possible cause, notes
- View episodes in list (active vs past)
- Edit episodes inline in dialog
- Delete episodes with confirmation
- Active episode indicators in dashboard

**To-Do System**
- Create tasks with:
  - Title, description
  - Tag (health, work, study, personal, grocery, food, casual)
  - Priority (low, medium, high)
  - Due date and optional due time
  - Estimated minutes
- Mark tasks as done/skipped
- Filter by tag and status
- Create recurring tasks with patterns:
  - Daily, weekdays, weekends
  - Specific days (Monday, Tuesday, etc.)
- Auto-instantiation of recurring tasks on matching days
- Recurring rule management (activate/deactivate)

**Digital Tracking Imports**
- Android usage import (JSON):
  - 24 hourly slots per app
  - Screen time, opens, notifications
  - Data usage (WiFi/mobile)
  - Support for OTHERS category
- Android battery import (JSON):
  - 12 two-hour battery slots
  - Top consuming apps per slot
  - Battery drop percentages
- PC sessions import (StayFree JSON):
  - App and domain tracking
  - Session timestamps
  - Automatic categorization
- JSON validation and preview before import
- Duplicate prevention (upserts)

**Analytics & Life Score**
- Period selection (7/30/90 days)
- Score cards showing:
  - Overall life score (0-100)
  - Physical score
  - Digital score
  - Health score
- Line charts for score trends
- Bar charts for:
  - Journal ratings over time
  - Digital usage breakdown (phone vs PC, categories)
- Customizable life score weights
- Monthly weight edit frequency limits

**Settings System**
- General Settings:
  - Theme selection (light/dark/system)
  - Default view preference
  - Timezone configuration
- Time Windows:
  - Sleep targets
  - Meal windows (breakfast/lunch/dinner)
  - Brush deadlines
  - Exercise windows
- Digital Tracking:
  - Android slot mode (wake-based vs fixed)
  - Default wake time
- Life Score Weights:
  - Percentage sliders for all components
  - Validation (must total 100%)
  - Monthly edit limits with countdown

**Dashboard**
- Today's summary cards with week averages
- Habit completion progress with individual statuses
- Pending tasks (top 5 for today)
- Active health alerts
- Latest journal entry preview
- Quick action buttons for all features

---

## Features Pending

### 🔲 Not Yet Implemented

**Notifications**
- Daily log reminder (e.g., 22:30)
- Morning planning reminder
- Habit reminders (brush, exercise, etc.)
- Task due reminders
- Web push notifications setup

**Advanced Analytics**
- Heatmaps for habits over weeks/months
- Correlation analysis (sleep vs mood, exercise vs productivity)
- Weekly/monthly reports
- Trend predictions
- Export analytics to PDF

**Data Management**
- Bulk data export (CSV, JSON)
- Data backup/restore
- Import historical data from other sources
- Data deletion/archiving

**Digital Tracking Enhancements**
- PC category rule editor UI (currently basic)
- Android app category customization
- Weekly storage chart
- Digital discipline alerts (e.g., too much screen time)

**Social Features** (if desired)
- Share journal entries (optional)
- Compare scores with friends (anonymized)
- Community challenges

**Mobile App**
- Native Android/iOS app
- Offline support
- Background tracking integration

**AI Insights**
- AI-generated life insights
- Habit recommendations
- Mood pattern analysis
- Personalized coaching

---

## Key Files & Structure

### Critical Files to Know

**Supabase Configuration**
\`\`\`
lib/supabase/
├── client.ts          # Browser client (use in client components)
├── server.ts          # Server client (use in server components/actions)
└── proxy.ts           # Auth middleware utilities

proxy.ts               # Root-level middleware for auth
\`\`\`

**Database Scripts**
\`\`\`
scripts/
├── 001_create_core_tables.sql
├── 002_create_journal_tables.sql
├── 003_create_todos_tables.sql
├── 004_create_health_tables.sql
├── 005_create_digital_tracking_tables.sql
├── 006_create_settings_tables.sql
├── 007_create_profile_trigger.sql
└── 008_create_storage_bucket.sql
\`\`\`

**Scoring Logic**
\`\`\`
lib/calculate-life-score.ts    # Life score algorithm
\`\`\`

**Day Tracking Components**
\`\`\`
components/day/
├── sleep-section.tsx
├── brush-section.tsx
├── no-fap-section.tsx
├── study-section.tsx
├── meals-section.tsx
├── exercise-section.tsx
└── bath-section.tsx
\`\`\`

**Import Components**
\`\`\`
components/import/
├── android-usage-import.tsx
├── android-battery-import.tsx
└── pc-import.tsx
\`\`\`

---

## Common Patterns

### 1. Supabase Queries (Client Components)

\`\`\`typescript
"use client"

import { createBrowserClient } from "@/lib/supabase/client"

const supabase = createBrowserClient()

// Get current user
const { data: { user } } = await supabase.auth.getUser()

// Query with RLS (automatically filters by user)
const { data, error } = await supabase
  .from("table_name")
  .select("*")
  .eq("user_id", user.id)
\`\`\`

### 2. Supabase Queries (Server Components)

\`\`\`typescript
import { createServerClient } from "@/lib/supabase/server"

const supabase = await createServerClient()

// Same query pattern as client
const { data, error } = await supabase
  .from("table_name")
  .select("*")
\`\`\`

### 3. Toast Notifications

\`\`\`typescript
import { useToast } from "@/hooks/use-toast"

const { toast } = useToast()

// Success
toast({
  title: "Success",
  description: "Operation completed successfully",
})

// Error
toast({
  variant: "destructive",
  title: "Error",
  description: "Something went wrong",
})
\`\`\`

### 4. Loading States

\`\`\`typescript
const [isLoading, setIsLoading] = useState(true)

// In component
{isLoading ? (
  <Skeleton className="h-48 w-full" />
) : (
  // Content
)}

// On buttons
<Button disabled={isSaving}>
  {isSaving ? "Saving..." : "Save"}
</Button>
\`\`\`

### 5. Dialog Pattern (View/Edit)

\`\`\`typescript
const [viewingItem, setViewingItem] = useState<Item | null>(null)
const [isEditing, setIsEditing] = useState(false)

<Dialog open={!!viewingItem} onOpenChange={() => {
  setViewingItem(null)
  setIsEditing(false)
}}>
  <DialogContent>
    {isEditing ? (
      // Edit form
    ) : (
      // View mode
    )}
  </DialogContent>
</Dialog>
\`\`\`

---

## Important Notes

### Routing Conflicts (SOLVED)

**Problem:** Dynamic routes `[id]` were catching static routes like `/journal/new` and `/health/new`.

**Solution:** Deleted dynamic detail pages and use dialog-based viewing/editing instead. This avoids all routing conflicts and provides better UX on mobile.

**Pattern Used:**
- List page → Click item → Opens dialog with details
- Dialog has "Edit" button → Switches to edit mode inline
- Static `/new` routes work without conflicts

### Environment Variables

All Supabase environment variables are automatically provided:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL` (for email verification redirects)

### Database Queries

- Always use `.maybeSingle()` instead of `.single()` when a row might not exist
- Always check for `user` before querying to ensure proper RLS filtering
- Use `!inner` joins when you need to filter on joined table conditions

### Recurring Tasks Logic

Recurring tasks auto-instantiate when:
1. The todos page loads
2. A recurring rule matches today's date pattern
3. No task from that rule exists for today yet

This happens client-side on page load. Future improvement: Add a server-side cron job.

### Life Score Calculation

The score algorithm (`lib/calculate-life-score.ts`) considers:
- Sleep: duration (7-9h optimal) + on-time/late
- Exercise: duration + on-time/late
- Physical habits: completion percentage (brush, meals, bath, no-fap)
- Digital: productive vs waste time ratio, total screen time penalty
- Study: minutes logged
- Mood: journal rating (1-10 → 0-100 scale)
- Health: penalized by active episodes and severity

Weights are customizable per user and can only be changed monthly.

---

## Development Workflow

### Starting Development

1. Clone the repository
2. Environment variables are pre-configured (Supabase integration)
3. Run database scripts in order (001-008) if starting fresh
4. `npm install` (dependencies auto-detected in Next.js)
5. `npm run dev` to start development server

### Adding New Features

1. **Database changes:**
   - Create new migration script (e.g., `009_add_new_feature.sql`)
   - Add RLS policies
   - Run script via Supabase

2. **API/Data Layer:**
   - Create server actions in relevant page files or `app/api/`
   - Use `createServerClient` for server-side operations

3. **UI Components:**
   - Create in `components/` or page-specific folders
   - Follow existing patterns (loading states, toasts, dialogs)
   - Use shadcn/ui components for consistency

4. **Navigation:**
   - Add route to `components/bottom-nav.tsx` and `components/sidebar-nav.tsx`
   - Ensure route is in `(app)` group for protection

### Testing Checklist

- [ ] Test on mobile viewport (primary target)
- [ ] Test light and dark themes
- [ ] Test with no data (empty states)
- [ ] Test with lots of data (performance)
- [ ] Test error cases (network failures, invalid data)
- [ ] Test RLS (try accessing other users' data - should fail)
- [ ] Test loading states and skeleton loaders
- [ ] Test toast notifications appear correctly

### Common Issues & Solutions

**Issue:** "Failed to fetch" from Supabase
- **Solution:** Check environment variables are loaded, verify Supabase project is active

**Issue:** "Column does not exist"
- **Solution:** Check table schema, ensure migrations ran successfully, verify column name spelling

**Issue:** "Cannot read property of undefined"
- **Solution:** Add null checks, use optional chaining (`?.`), check data shape from database

**Issue:** Routing to `/new` shows "not found"
- **Solution:** Use dialog-based viewing instead of dynamic `[id]` routes

**Issue:** RLS policy blocking query
- **Solution:** Ensure `user_id` is correctly filtered, check policy allows the operation

---

## Future Improvements

### Code Quality
- Add TypeScript types for all database tables (generate from Supabase)
- Create shared type definitions in `lib/types.ts`
- Add input validation schemas (Zod)
- Add unit tests for scoring algorithm
- Add E2E tests for critical flows

### Performance
- Implement React Server Components more extensively
- Add data caching with SWR or React Query
- Optimize image loading (lazy load, compression)
- Add database indexes for frequently queried columns
- Paginate large lists (journal entries, todos)

### UX Enhancements
- Add keyboard shortcuts for power users
- Add undo/redo for destructive actions
- Add drag-and-drop for todos reordering
- Add calendar view for journal/health episodes
- Add data export in multiple formats

### DevOps
- Add CI/CD pipeline
- Add database migration tooling (automated)
- Add error tracking (Sentry)
- Add analytics (PostHog, Plausible)
- Add automated backups

---

## Contributing Guidelines

When working on this project:

1. **Read this guide first** - Understand the architecture and patterns
2. **Check existing code** - Look for similar features before creating new patterns
3. **Follow patterns** - Use the same patterns for Supabase queries, loading states, toasts
4. **Test thoroughly** - Mobile-first, light/dark themes, error cases
5. **Document changes** - Update this guide when adding major features
6. **Commit messages** - Use clear, descriptive commit messages

---

## Contact & Support

For questions or issues with the codebase, refer to:
- Supabase docs: https://supabase.com/docs
- Next.js docs: https://nextjs.org/docs
- shadcn/ui docs: https://ui.shadcn.com

---

**Last Updated:** December 2025
**Version:** 1.0.0
**Status:** Active Development
