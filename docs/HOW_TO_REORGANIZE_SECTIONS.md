# How to Reorganize Day Page Sections

Now that the day page uses a config file, reorganizing tabs and sections is super easy!

## Quick Start

Edit the file: **`lib/day-page-config.ts`**

## Examples

### Change Tab Name

Simply change the `label` property of any tab:

```typescript
export const DEFAULT_DAY_PAGE_CONFIG: DayPageConfig = {
  tabs: [
    {
      id: "basics",
      label: "Daily Basics", // Changed from "Basics"
      sectionIds: [
        // ...
      ],
    },
    {
      id: "meals",
      label: "Food & Cooking", // Changed from "Meals"
      sectionIds: ["meals", "cooking"],
    },
    {
      id: "activities",
      label: "Physical Activities", // Changed from "Activities"
      sectionIds: ["steps", "weight", "exercise", "bath", "laundry", "meditation"],
    },
  ],
}
```

The tab ID (`id`) stays the same (it's used internally), only the displayed label changes!

### Move a Section to a Different Tab

To move "study" from "Basics" tab to "Activities" tab:

1. Remove `"study"` from the `basics` tab's `sectionIds` array
2. Add `"study"` to the `activities` tab's `sectionIds` array

```typescript
export const DEFAULT_DAY_PAGE_CONFIG: DayPageConfig = {
  tabs: [
    {
      id: "basics",
      label: "Basics",
      sectionIds: [
        "sleep",
        "more-sleep-sessions",
        "brush",
        "bathroom",
        "no-fap",
        "no-porn-watch",
        // "study", // Removed from here
        "work",
        "finance",
      ],
    },
    // ... other tabs
    {
      id: "activities",
      label: "Activities",
      sectionIds: [
        "steps",
        "weight",
        "exercise",
        "bath",
        "laundry",
        "meditation",
        "study", // Added here
      ],
    },
  ],
}
```

### Change Section Order

Just reorder the section IDs in the array. Sections render in the order they appear:

```typescript
sectionIds: [
  "sleep",
  "brush",        // Moved up
  "more-sleep-sessions",  // Moved down
  "bathroom",
  // ...
]
```

### Add a New Tab

1. Add a new tab ID to the `TabId` type
2. Add the new tab object to the `tabs` array
3. Assign sections to it

```typescript
export type TabId = "basics" | "meals" | "activities" | "health" // Added "health"

export const DEFAULT_DAY_PAGE_CONFIG: DayPageConfig = {
  tabs: [
    // ... existing tabs
    {
      id: "health",
      label: "Health",
      sectionIds: ["steps", "weight", "meditation"],
    },
  ],
}
```

### Hide a Section Temporarily

Remove its section ID from all tabs. The section component still exists in the code, just won't render.

To completely remove it, you'd also need to:
1. Remove from `SectionId` type in `day-page-config.ts`
2. Remove from `SECTION_COMPONENTS` in `lib/day-section-components.tsx`
3. Delete the component file (if not used elsewhere)

## Available Sections

Here are all the section IDs you can use:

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

## Adding a New Section

If you want to add a completely new section:

1. **Create the component** in `components/day/your-section.tsx`
2. **Add section ID** to `SectionId` type in `lib/day-page-config.ts`
3. **Import and map** the component in `lib/day-section-components.tsx`:
   - Import your component
   - Add to `SECTION_COMPONENTS` object
   - Update `renderSection` function if it needs special props
4. **Add to config** - add the section ID to a tab's `sectionIds` array

## That's It!

No need to touch the main day page component anymore. Just edit the config file and everything updates automatically! 🎉

