# Customizing Journal and Task Tags

This guide explains how to customize the mood options, day tags for journal entries, and task tags in the LifeOS application.

## Overview

The LifeOS application uses centralized configuration files to manage available options for:

- **Journal Moods**: Mood options that can be selected when creating or editing a journal entry
- **Journal Day Tags**: Tags that can be applied to journal entries to categorize days
- **Task Tags**: Tags used to categorize tasks with associated colors

By editing these configuration files, you can customize these options to match your personal preferences without modifying the application code.

---

## Journal Configuration

### File Location

The journal configuration is located at: `lib/journal-config.ts`

### What Can Be Customized

1. **MOOD_OPTIONS**: List of available mood options for journal entries
2. **DAY_TAG_OPTIONS**: List of available day tags that can be applied to journal entries

### How to Customize

#### Adding or Removing Mood Options

Open `lib/journal-config.ts` and modify the `MOOD_OPTIONS` array:

```typescript
export const MOOD_OPTIONS = [
  "happy",
  "content",
  "excited",
  "grateful",
  "peaceful",
  "tired",
  "stressed",
  "anxious",
  "sad",
  "frustrated",
  "angry",
  "bored",
  "lonely",
  "motivated",
  "inspired",
  "your-new-mood", // Add your custom mood here
] as const
```

#### Adding or Removing Day Tags

Modify the `DAY_TAG_OPTIONS` array:

```typescript
export const DAY_TAG_OPTIONS = [
  "productive",
  "lazy",
  "focus",
  "distracted",
  "healthy",
  "sick",
  "social",
  "alone",
  "creative",
  "routine",
  "adventure",
  "rest",
  "learning",
  "exercise",
  "indulgent",
  "your-new-tag", // Add your custom tag here
] as const
```

### Important Notes

- All values must be lowercase strings
- Values are case-insensitive in the UI (automatically capitalized)
- Changes take effect immediately after saving the file (if using hot reload)
- Existing journal entries will still display their original values even if you remove them from the list
- The `as const` assertion is required for TypeScript type safety

---

## Task Configuration

### File Location

The task configuration is located at: `lib/task-config.ts`

### What Can Be Customized

1. **TASK_TAGS**: List of available tag options for tasks
2. **TAG_COLORS**: Color styling for each tag (used in the UI)

### How to Customize

#### Adding or Removing Task Tags

Open `lib/task-config.ts` and modify the `TASK_TAGS` array:

```typescript
export const TASK_TAGS = [
  "health",
  "work",
  "study",
  "personal",
  "grocery",
  "food",
  "casual",
  "your-new-tag", // Add your custom tag here
] as const
```

#### Customizing Tag Colors

When adding a new tag, you must also add its color configuration to the `TAG_COLORS` object:

```typescript
export const TAG_COLORS: Record<(typeof TASK_TAGS)[number], string> = {
  health: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  work: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  study: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  personal: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  grocery: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  food: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  casual: "bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400",
  "your-new-tag": "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400", // Add color for new tag
}
```

#### Color Format

The color format follows Tailwind CSS classes:

- Light mode: `bg-[color]-100 text-[color]-800`
- Dark mode: `dark:bg-[color]-900/30 dark:text-[color]-400`

Available color options include:
- `red`, `blue`, `purple`, `green`, `orange`, `yellow`, `gray`, `indigo`, `pink`, `teal`, `cyan`, etc.

### Important Notes

- All tag values must be lowercase strings
- Every tag in `TASK_TAGS` must have a corresponding entry in `TAG_COLORS`
- Changes take effect immediately after saving the file
- Existing tasks will still display their original tags even if you remove them from the list
- The TypeScript type system ensures all tags have colors defined

---

## Journal Edit Modal Improvements

### What Changed

The journal edit modal has been completely redesigned for a better user experience:

1. **Better Layout**: Improved spacing and organization using shadcn/ui components
2. **Enhanced Rating Slider**: Shows a badge with the current rating value
3. **Improved Mood Selection**: Uses a proper Select dropdown instead of a basic HTML select
4. **Better Tag Selection**: Tags are displayed in a bordered container with clear visual feedback
5. **Delete Functionality**: Added a delete button with confirmation dialog
6. **Better Read Mode**: Improved formatting and layout when viewing entries

### New Features

#### Delete Functionality

- Click the "Delete" button in the journal entry view modal
- A confirmation dialog will appear
- Confirming will permanently delete the journal entry and all associated photos
- This action cannot be undone

#### Improved UI Components

- Uses shadcn/ui `Label` components for consistent styling
- Uses shadcn/ui `Select` components for better dropdowns
- Uses shadcn/ui `Textarea` components for text input
- Better visual hierarchy with proper spacing and separators

---

## Configuration Files Summary

### Journal Configuration (`lib/journal-config.ts`)

```typescript
export const MOOD_OPTIONS = [...] // Mood options array
export const DAY_TAG_OPTIONS = [...] // Day tags array
export type MoodOption = ... // TypeScript types
export type DayTagOption = ... // TypeScript types
```

**Used in:**
- `app/(app)/journal/page.tsx` - Journal listing and edit page
- `app/(app)/journal/new/page.tsx` - New journal entry page

### Task Configuration (`lib/task-config.ts`)

```typescript
export const TASK_TAGS = [...] // Task tags array
export const TAG_COLORS = {...} // Tag colors object
export type TaskTag = ... // TypeScript type
```

**Used in:**
- `app/(app)/todos/page.tsx` - Tasks page (filters, forms, display)

---

## Example: Adding Custom Options

### Example 1: Adding a New Mood

1. Open `lib/journal-config.ts`
2. Add your mood to the `MOOD_OPTIONS` array:

```typescript
export const MOOD_OPTIONS = [
  "happy",
  "content",
  // ... existing moods
  "energetic", // Your new mood
] as const
```

3. Save the file
4. The new mood will immediately appear in all mood dropdowns

### Example 2: Adding a New Task Tag with Custom Color

1. Open `lib/task-config.ts`
2. Add the tag to `TASK_TAGS`:

```typescript
export const TASK_TAGS = [
  "health",
  "work",
  // ... existing tags
  "finance", // Your new tag
] as const
```

3. Add the color to `TAG_COLORS`:

```typescript
export const TAG_COLORS: Record<(typeof TASK_TAGS)[number], string> = {
  // ... existing colors
  finance: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-800",
}
```

4. Save the file
5. The new tag will appear in all task tag dropdowns with your custom color

---

## Troubleshooting

### TypeScript Errors

If you see TypeScript errors after modifying the configuration files:

1. Make sure all array values are lowercase strings
2. Ensure all task tags have corresponding entries in `TAG_COLORS`
3. Check that you haven't removed the `as const` assertion
4. Restart your TypeScript server if errors persist

### Changes Not Appearing

If changes don't appear in the UI:

1. Save all files
2. Restart the development server if needed
3. Clear browser cache
4. Hard refresh the page (Ctrl+Shift+R or Cmd+Shift+R)

### Existing Data

- Existing journal entries will keep their original mood/tag values even if you remove them from the configuration
- Existing tasks will keep their original tags even if you remove them from the configuration
- This is intentional to preserve data integrity

---

## Best Practices

1. **Keep it Simple**: Use short, clear names for tags and moods
2. **Be Consistent**: Use lowercase for all values
3. **Test Changes**: After modifying configurations, test in both light and dark modes
4. **Backup First**: Consider backing up your configuration files before making major changes
5. **Document Custom Tags**: Keep a note of any custom tags you add for future reference

---

## Related Files

- `lib/journal-config.ts` - Journal moods and day tags configuration
- `lib/task-config.ts` - Task tags and colors configuration
- `app/(app)/journal/page.tsx` - Journal page implementation
- `app/(app)/journal/new/page.tsx` - New journal entry page
- `app/(app)/todos/page.tsx` - Tasks page implementation

---

## Questions or Issues?

If you encounter any issues or have questions about customizing these configurations, please refer to the main project documentation or open an issue in the project repository.

