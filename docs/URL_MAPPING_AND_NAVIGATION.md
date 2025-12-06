# URL Mapping & Navigation Guide

This comprehensive guide documents all URL parameters, filters, sorts, tabs, sections, and date handling for all pages in the LifeOS application.

---

## Table of Contents

1. [Daily Log Page (`/day`)](#daily-log-page)
2. [Journal Page (`/journal`)](#journal-page)
3. [Todos Page (`/todos`)](#todos-page)
4. [Health Page (`/health`)](#health-page)
5. [App Management Page (`/apps`)](#app-management-page)
6. [URL Format Standards](#url-format-standards)

---

## Daily Log Page

**Route:** `/day`

### Overview
The Daily Log page allows users to log various activities and data for a specific date. It uses tabs and sections to organize different types of data.

### URL Parameters

#### Base Parameters

| Parameter | Type | Default | Description | Example Values |
|-----------|------|---------|-------------|----------------|
| `date` | `string` | Today's date (IST) | Date in DD-MM-YYYY format (IST timezone). Use `"today"` or `"default"` for today | `"15-01-2024"`, `"today"` |
| `tab` | `string` | `"basics"` | Active tab identifier | `"basics"`, `"meals"`, `"activities"` |
| `section` | `string` | `null` | Section ID to highlight/scroll to | See sections below |

### Tabs

The Daily Log page is organized into three tabs:

#### 1. **Basics Tab** (`tab=basics`)
Contains essential daily activities:
- `sleep` - Sleep tracking (start/end times)
- `more-sleep-sessions` - Additional sleep sessions
- `brush` - Teeth brushing (morning/night)
- `bathroom` - Bathroom activities
- `no-fap` - NoFap tracking
- `no-porn-watch` - No porn watching tracking
- `study` - Study time
- `work` - Work activities
- `finance` - Earning and spending

#### 2. **Meals Tab** (`tab=meals`)
Contains meal-related activities:
- `meals` - Meal tracking (breakfast, lunch, dinner, etc.)
- `cooking` - Cooking activities

#### 3. **Activities Tab** (`tab=activities`)
Contains physical and other activities:
- `steps` - Step count
- `weight` - Weight measurement
- `exercise` - Exercise sessions
- `bath` - Bath time
- `laundry` - Laundry activities
- `meditation` - Meditation sessions

### Sections

Each section can be directly linked using the `section` parameter:

**Available Sections:**
- `sleep`
- `more-sleep-sessions`
- `brush`
- `bathroom`
- `no-fap`
- `no-porn-watch`
- `study`
- `work`
- `finance`
- `meals`
- `cooking`
- `steps`
- `weight`
- `exercise`
- `bath`
- `laundry`
- `meditation`

### URL Examples

```
# View today's basics tab
/day

# View specific date with basics tab
/day?date=15-01-2024

# View meals tab for today
/day?tab=meals

# View activities tab for specific date
/day?date=15-01-2024&tab=activities

# View specific section (sleep) - automatically switches to correct tab
/day?section=sleep

# View specific section on specific date
/day?date=15-01-2024&tab=basics&section=sleep

# View finance section
/day?tab=basics&section=finance
```

### Special Behaviors

- **Section Scrolling**: When `section` parameter is provided, the page automatically scrolls to that section and highlights it
- **Tab Auto-Switch**: If a section is specified, the page automatically switches to the tab containing that section
- **Date Format**: Dates are in `DD-MM-YYYY` format (IST timezone, GMT+5:30)
- **Default Date**: If no date is provided, today's date (IST) is used

---

## Journal Page

**Route:** `/journal`

### Overview
The Journal page allows users to create, view, and manage journal entries with mood tracking and day tags.

### URL Parameters

#### Base Parameters

| Parameter | Type | Default | Description | Example Values |
|-----------|------|---------|-------------|----------------|
| `date` | `string` | Today's date (IST) | Selected date for journal entry (DD-MM-YYYY format, IST timezone) | `"15-01-2024"` |
| `section` | `string` | `"journal"` | Current section view | `"journal"`, `"history"` |
| `entry` | `string` | `null` | UUID of journal entry to view/edit | UUID string |
| `mode` | `string` | `"view"` | View or edit mode | `"view"`, `"edit"` |

#### History Section Parameters

These parameters are only used when `section=history`:

| Parameter | Type | Default | Description | Example Values |
|-----------|------|---------|-------------|----------------|
| `dayFilter` | `string` | `"week"` | Date range filter | `"week"`, `"month"`, `"all"`, `"custom"` |
| `startDate` | `string` | `null` | Custom start date in DD-MM-YYYY format (when `dayFilter=custom`, IST timezone) | `"01-01-2024"` |
| `endDate` | `string` | `null` | Custom end date in DD-MM-YYYY format (when `dayFilter=custom`, IST timezone) | `"31-01-2024"` |
| `mood` | `string` | `"all"` | Mood filter | `"all"`, `"happy"`, `"sad"`, etc. (see moods below) |
| `tag` | `string[]` | `[]` | Array of day tags to filter by | `["productive","healthy"]` |

### Sections

#### 1. **Journal Section** (`section=journal`)
- Create or edit journal entry for selected date
- Set day rating (1-10)
- Select mood tag
- Add day tags
- Write journal text
- Add photos

#### 2. **History Section** (`section=history`)
- View past journal entries
- Filter by date range
- Filter by mood
- Filter by day tags
- View entry details

### Filters

#### Mood Filter (`mood`)
Available moods (from `lib/journal-config.ts`):
- `all` - Show all entries (default)
- `happy`
- `content`
- `excited`
- `grateful`
- `peaceful`
- `tired`
- `stressed`
- `anxious`
- `sad`
- `frustrated`
- `angry`
- `bored`
- `lonely`
- `motivated`
- `inspired`

#### Day Tags Filter (`tag`)
Available day tags (from `lib/journal-config.ts`):
- `productive`
- `lazy`
- `focus`
- `distracted`
- `healthy`
- `sick`
- `social`
- `alone`
- `creative`
- `routine`
- `adventure`
- `rest`
- `learning`
- `exercise`
- `indulgent`

Multiple tags can be selected using array notation in URL.

#### Date Range Filter (`dayFilter`)

| Value | Description |
|-------|-------------|
| `week` | Last 7 days (default) |
| `month` | Last 30 days |
| `all` | All entries |
| `custom` | Custom date range (requires `startDate` and `endDate`) |

### URL Examples

```
# View journal for today
/journal

# View journal for specific date
/journal?date=15-01-2024

# View history section
/journal?section=history

# View history with month filter
/journal?section=history&dayFilter=month

# View history with custom date range
/journal?section=history&dayFilter=custom&startDate=01-01-2024&endDate=31-01-2024

# Filter by mood
/journal?section=history&mood=happy

# Filter by tags (multiple)
/journal?section=history&tag=productive&tag=healthy

# View specific entry
/journal?entry=550e8400-e29b-41d4-a716-446655440000

# Edit specific entry
/journal?entry=550e8400-e29b-41d4-a716-446655440000&mode=edit

# Combine filters
/journal?section=history&dayFilter=month&mood=happy&tag=productive
```

---

## Todos Page

**Route:** `/todos`

### Overview
The Todos page allows users to create, view, and manage tasks and recurring tasks.

### URL Parameters

#### Base Parameters

| Parameter | Type | Default | Description | Example Values |
|-----------|------|---------|-------------|----------------|
| `date` | `string` | Today's date (IST) | Selected date for tasks (DD-MM-YYYY format, IST timezone) | `"15-01-2024"` |
| `tab` | `string` | `"tasks"` | Active tab | `"tasks"`, `"recurring"` |
| `section` | `string` | `"selected-date"` | Current section view | `"selected-date"`, `"history"` |
| `entry` | `string` | `null` | UUID of task/recurring rule to view/edit | UUID string |
| `entryType` | `string` | `null` | Type of entry | `"todo"`, `"recurring"` |
| `mode` | `string` | `"view"` | View or edit mode | `"view"`, `"edit"` |

#### Selected Date Section Parameters

These parameters are only used when `section=selected-date`:

| Parameter | Type | Default | Description | Example Values |
|-----------|------|---------|-------------|----------------|
| `priority` | `string` | `"all"` | Priority filter | `"all"`, `"high"`, `"medium"`, `"low"` |
| `sort-by` | `string` | `"high-to-low"` | Sort order | `"high-to-low"`, `"low-to-high"`, `"latest-created"`, `"earliest-created"` |
| `task-type` | `string` | `"all"` | Task type filter | `"all"`, `"tasks"`, `"recurring"` |

#### History Section Parameters

These parameters are only used when `section=history`:

| Parameter | Type | Default | Description | Example Values |
|-----------|------|---------|-------------|----------------|
| `dayFilter` | `string` | `"week"` | Date range filter | `"week"`, `"month"`, `"all"`, `"custom"` |
| `startDate` | `string` | `null` | Custom start date in DD-MM-YYYY format (when `dayFilter=custom`, IST timezone) | `"01-01-2024"` |
| `endDate` | `string` | `null` | Custom end date in DD-MM-YYYY format (when `dayFilter=custom`, IST timezone) | `"31-01-2024"` |
| `status` | `string` | `"all"` | Status filter | `"all"`, `"pending"`, `"done"`, `"skipped"` |
| `priority` | `string` | `"all"` | Priority filter | `"all"`, `"high"`, `"medium"`, `"low"` |
| `sort-by` | `string` | `"high-to-low"` | Sort order | `"high-to-low"`, `"low-to-high"`, `"latest-created"`, `"earliest-created"` |

### Tabs

#### 1. **Tasks Tab** (`tab=tasks`)
- View and manage tasks for selected date
- Create new tasks
- Filter and sort tasks

#### 2. **Recurring Tab** (`tab=recurring`)
- View and manage recurring task rules
- Create new recurring rules
- Activate/deactivate recurring rules

### Sections

#### 1. **Selected Date Section** (`section=selected-date`)
- Shows tasks for the selected date
- Filter by priority, task type
- Sort by priority or creation date

#### 2. **History Section** (`section=history`)
- View tasks across date range
- Filter by status, priority
- Sort by priority or creation date
- Filter by date range

### Filters

#### Priority Filter (`priority`)
- `all` - Show all priorities (default)
- `high` - High priority only
- `medium` - Medium priority only
- `low` - Low priority only

#### Status Filter (`status`) - History Section Only
- `all` - Show all statuses (default)
- `pending` - Pending tasks only
- `done` - Completed tasks only
- `skipped` - Skipped tasks only

#### Task Type Filter (`task-type`) - Selected Date Section Only
- `all` - Show all task types (default)
- `tasks` - Regular tasks only
- `recurring` - Recurring tasks only

### Sort Options (`sort-by`)

| Value | Description |
|-------|-------------|
| `high-to-low` | Sort by priority: high → medium → low (default) |
| `low-to-high` | Sort by priority: low → medium → high |
| `latest-created` | Sort by creation date: newest first |
| `earliest-created` | Sort by creation date: oldest first |

### Date Range Filter (`dayFilter`) - History Section Only

| Value | Description |
|-------|-------------|
| `week` | Last 7 days (default) |
| `month` | Last 30 days |
| `all` | All tasks |
| `custom` | Custom date range (requires `startDate` and `endDate`) |

### URL Examples

```
# View tasks for today
/todos

# View tasks for specific date
/todos?date=15-01-2024

# View recurring tab
/todos?tab=recurring

# View history section
/todos?section=history

# Filter by priority in selected date
/todos?priority=high

# Sort by latest created
/todos?sort-by=latest-created

# Filter by task type
/todos?task-type=recurring

# View history with filters
/todos?section=history&dayFilter=month&status=done&priority=high

# View history with custom date range
/todos?section=history&dayFilter=custom&startDate=01-01-2024&endDate=31-01-2024

# View specific task
/todos?entry=550e8400-e29b-41d4-a716-446655440000&entryType=todo

# Edit specific task
/todos?entry=550e8400-e29b-41d4-a716-446655440000&entryType=todo&mode=edit

# View specific recurring rule
/todos?entry=550e8400-e29b-41d4-a716-446655440000&entryType=recurring

# Combined filters
/todos?section=selected-date&priority=high&sort-by=latest-created&task-type=all
```

---

## Health Page

**Route:** `/health`

### Overview
The Health page allows users to track disease episodes and health-related information.

### URL Parameters

#### Base Parameters

| Parameter | Type | Default | Description | Example Values |
|-----------|------|---------|-------------|----------------|
| `date` | `string` | Today's date (IST) | Selected date (DD-MM-YYYY format, IST timezone) | `"15-01-2024"` |
| `section` | `string` | `"selected-date"` | Current section view | `"selected-date"`, `"history"` |
| `episode` | `string` | `null` | UUID of disease episode to view/edit | UUID string |
| `mode` | `string` | `"view"` | View or edit mode | `"view"`, `"edit"` |

#### History Section Parameters

These parameters are only used when `section=history`:

| Parameter | Type | Default | Description | Example Values |
|-----------|------|---------|-------------|----------------|
| `dayFilter` | `string` | `"week"` | Date range filter | `"week"`, `"month"`, `"all"`, `"custom"` |
| `startDate` | `string` | `null` | Custom start date in DD-MM-YYYY format (when `dayFilter=custom`, IST timezone) | `"01-01-2024"` |
| `endDate` | `string` | `null` | Custom end date in DD-MM-YYYY format (when `dayFilter=custom`, IST timezone) | `"31-01-2024"` |
| `severity` | `string` | `"all"` | Severity filter | `"all"`, `"1"`, `"2"`, `"3"`, `"4"`, `"5"` |
| `duration` | `string` | `"all"` | Duration filter | `"all"`, `"1-3"`, `"4-7"`, `"8-14"`, `"15-30"`, `"30+"`, `"custom"` |
| `custom-duration` | `string` | `null` | Custom duration in days (when `duration=custom`) | `"45"` |

### Sections

#### 1. **Selected Date Section** (`section=selected-date`)
- View episodes active on the selected date
- Create new disease episodes
- View episode details

#### 2. **History Section** (`section=history`)
- View all disease episodes
- Filter by date range
- Filter by severity
- Filter by duration
- View episode details

### Filters

#### Severity Filter (`severity`)
- `all` - Show all severities (default)
- `1` - Severity level 1 (mild)
- `2` - Severity level 2
- `3` - Severity level 3 (moderate)
- `4` - Severity level 4
- `5` - Severity level 5 (severe)

#### Duration Filter (`duration`)

| Value | Description |
|-------|-------------|
| `all` | Show all durations (default) |
| `1-3` | 1-3 days |
| `4-7` | 4-7 days |
| `8-14` | 8-14 days |
| `15-30` | 15-30 days |
| `30+` | More than 30 days |
| `custom` | Custom duration (requires `custom-duration` parameter) |

#### Date Range Filter (`dayFilter`)

| Value | Description |
|-------|-------------|
| `week` | Last 7 days (default) |
| `month` | Last 30 days |
| `all` | All episodes |
| `custom` | Custom date range (requires `startDate` and `endDate`) |

### URL Examples

```
# View health for today
/health

# View health for specific date
/health?date=15-01-2024

# View history section
/health?section=history

# Filter by severity
/health?section=history&severity=3

# Filter by duration
/health?section=history&duration=4-7

# Custom duration filter
/health?section=history&duration=custom&custom-duration=45

# Filter by date range
/health?section=history&dayFilter=month

# Custom date range
/health?section=history&dayFilter=custom&startDate=01-01-2024&endDate=31-01-2024

# View specific episode
/health?episode=550e8400-e29b-41d4-a716-446655440000

# Edit specific episode
/health?episode=550e8400-e29b-41d4-a716-446655440000&mode=edit

# Combined filters
/health?section=history&dayFilter=month&severity=3&duration=4-7
```

---

## App Management Page

**Route:** `/apps`

### Overview
The App Management page allows users to manage tracked Android apps with search, filter, and sort functionality.

### URL Parameters

| Parameter | Type | Default | Description | Example Values |
|-----------|------|---------|-------------|----------------|
| `search` | `string` | `""` | Search query (app name or package name) | `"whatsapp"`, `"com.whatsapp"` |
| `category` | `string` | `"all"` | Category filter | `"all"`, `"social"`, `"productivity"`, etc. |
| `status` | `string` | `"all"` | Status filter | `"all"`, `"active"`, `"inactive"`, `"default"`, `"not-default"` |
| `sort` | `string` | `"name-asc"` | Sort order | `"name-asc"`, `"name-desc"`, `"latest"`, `"oldest"` |

### Filters

#### Category Filter (`category`)
Available categories (from `lib/app-category-config.ts`):
- `all` - Show all categories (default)
- `social` - Social media apps
- `productivity` - Productivity apps
- `entertainment` - Entertainment apps
- `education` - Educational apps
- `shopping` - Shopping apps
- `news` - News apps
- `health` - Health & Fitness apps
- `gaming` - Gaming apps
- `communication` - Communication apps
- `other` - Other apps

Additional categories may exist based on existing apps in the database.

#### Status Filter (`status`)

| Value | Description |
|-------|-------------|
| `all` | Show all apps (default) |
| `active` | Active apps only |
| `inactive` | Inactive apps only |
| `default` | Default tracking apps only |
| `not-default` | Non-default tracking apps only |

### Sort Options (`sort`)

| Value | Description |
|-------|-------------|
| `name-asc` | Sort by name A → Z (default) |
| `name-desc` | Sort by name Z → A |
| `latest` | Sort by creation date: newest first |
| `oldest` | Sort by creation date: oldest first |

### Search

The `search` parameter performs a case-insensitive search on:
- App name (`app_name`)
- Package name (`package_name`)

Search is debounced (500ms) to avoid excessive URL updates while typing.

### URL Examples

```
# View all apps (default)
/apps

# Search for apps
/apps?search=whatsapp

# Filter by category
/apps?category=social

# Filter by status
/apps?status=active

# Sort by latest
/apps?sort=latest

# Combined filters
/apps?search=whatsapp&category=communication&status=active&sort=latest

# Filter default tracking apps
/apps?status=default

# Filter inactive apps
/apps?status=inactive

# Sort by name descending
/apps?sort=name-desc
```

---

## URL Format Standards

### Date Format

All dates in URLs use the `DD-MM-YYYY` format:
- ✅ `15-01-2024` - Valid
- ✅ `06-12-2025` - Valid
- ❌ `01/15/2024` - Invalid
- ❌ `2024-01-15` - Invalid

**Timezone:** All dates are interpreted in IST (Indian Standard Time, GMT+5:30).

### Date URL Encoding

The application uses utility functions from `lib/url-date-utils.ts`:
- `formatDateToUrl(date: string)` - Converts internal date (YYYY-MM-DD) to URL format (DD-MM-YYYY, IST timezone)
- `parseDateFromUrl(urlDate: string)` - Parses URL date (DD-MM-YYYY or DD-MM-YY) to internal format (YYYY-MM-DD, IST timezone)

**Note:** Internal date storage uses `YYYY-MM-DD` format, but URLs use `DD-MM-YYYY` format for better readability. All dates are interpreted in IST (GMT+5:30) timezone.

### Special Date Values

Some pages support special date values:
- `"today"` - Today's date in IST (GMT+5:30)
- `"default"` - Default date (usually today) in IST (GMT+5:30)

### Parameter Encoding

- **Spaces**: URL-encoded as `%20` or `+`
- **Special Characters**: Properly URL-encoded
- **Arrays**: Multiple values can be specified using multiple query parameters: `?tag=productive&tag=healthy`

### Default Values

Parameters with default values are typically omitted from URLs. For example:
- `/journal` instead of `/journal?section=journal&dayFilter=week`
- `/todos` instead of `/todos?tab=tasks&section=selected-date`

Only non-default values are included in URLs for cleaner, shareable links.

### Debouncing

Some URL updates are debounced to avoid excessive URL changes:
- **Search queries**: 500ms debounce (apps page)
- **Date selections**: 200ms debounce (journal, todos, health pages)

### Browser Navigation

All URL changes use `router.replace()` instead of `router.push()` to:
- Avoid cluttering browser history
- Enable browser back/forward navigation
- Support bookmarking and sharing

### Scroll Behavior

- URLs with `section` parameters automatically scroll to that section
- Smooth scrolling is used when navigating to sections
- Sections are highlighted when accessed via URL

---

## Common Patterns

### Viewing a Specific Item

Most pages support viewing/editing specific items using UUIDs:

```
# View item
/page?entry=UUID&mode=view

# Edit item
/page?entry=UUID&mode=edit
```

### Filtering and Sorting

Most pages follow a consistent pattern:
```
/page?section=history&filter=value&sort=value
```

### Date Selection

All date-based pages support:
```
/page?date=15-01-2024
```

### Combining Parameters

Multiple parameters can be combined:
```
/page?date=15-01-2024&section=history&filter=value&sort=value
```

---

## Best Practices

### 1. **Use Default Values**
Only include parameters when they differ from defaults.

### 2. **Shareable URLs**
URLs should be shareable and work when copied/pasted.

### 3. **Browser Back/Forward**
All navigation should support browser back/forward buttons.

### 4. **Deep Linking**
Users should be able to bookmark or share specific views.

### 5. **Clean URLs**
Remove unnecessary parameters to keep URLs clean.

---

## Technical Implementation

### URL Parameter Utilities

The application uses utilities from `lib/url-params.ts`:
- `getStringParam()` - Get string parameter
- `getValidatedStringParam()` - Get validated string parameter
- `getValidatedArrayParam()` - Get validated array parameter
- `buildSearchParams()` - Build search params object
- `isValidUUID()` - Validate UUID format

### Date Utilities

The application uses utilities from `lib/url-date-utils.ts`:
- `formatDateToUrl()` - Converts internal date (YYYY-MM-DD) to URL format (DD-MM-YYYY, IST timezone)
- `parseDateFromUrl()` - Parses URL date (DD-MM-YYYY or DD-MM-YY) to internal format (YYYY-MM-DD, IST timezone)

All dates are interpreted in IST (Indian Standard Time, GMT+5:30) timezone.

### Configuration Files

- `lib/day-page-config.ts` - Daily Log page tabs and sections
- `lib/journal-config.ts` - Journal moods and day tags
- `lib/app-category-config.ts` - App categories

---

## Summary Table

| Page | Date | Tabs | Sections | Filters | Sort | Other Params |
|------|------|------|----------|---------|------|--------------|
| Daily Log (`/day`) | ✅ | ✅ | ✅ | ❌ | ❌ | - |
| Journal (`/journal`) | ✅ | ❌ | ✅ | ✅ | ❌ | `entry`, `mode` |
| Todos (`/todos`) | ✅ | ✅ | ✅ | ✅ | ✅ | `entry`, `entryType`, `mode` |
| Health (`/health`) | ✅ | ❌ | ✅ | ✅ | ❌ | `episode`, `mode` |
| Apps (`/apps`) | ❌ | ❌ | ❌ | ✅ | ✅ | `search` |

---

## Quick Reference

### Daily Log
- **Tabs**: `basics`, `meals`, `activities`
- **Sections**: `sleep`, `brush`, `meals`, `exercise`, etc.
- **URL**: `/day?date=DD-MM-YYYY&tab=TAB&section=SECTION` (IST timezone)

### Journal
- **Sections**: `journal`, `history`
- **Filters**: `mood`, `tag`, `dayFilter`
- **URL**: `/journal?date=DD-MM-YYYY&section=history&mood=happy` (IST timezone)

### Todos
- **Tabs**: `tasks`, `recurring`
- **Sections**: `selected-date`, `history`
- **Filters**: `priority`, `status`, `task-type`
- **Sort**: `sort-by`
- **URL**: `/todos?date=DD-MM-YYYY&tab=tasks&section=history&priority=high` (IST timezone)

### Health
- **Sections**: `selected-date`, `history`
- **Filters**: `severity`, `duration`, `dayFilter`
- **URL**: `/health?date=DD-MM-YYYY&section=history&severity=3` (IST timezone)

### Apps
- **Filters**: `category`, `status`
- **Sort**: `sort`
- **Search**: `search`
- **URL**: `/apps?search=whatsapp&category=social&status=active&sort=latest`

---

**Last Updated:** 06-12-2025 6:00 PM IST [GMT+5:30]
**Version:** 1.0

