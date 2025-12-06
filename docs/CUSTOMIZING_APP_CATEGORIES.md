# Customizing App Categories

This guide explains how to add, remove, or modify app categories in the App Management page.

---

## 📁 Configuration File Location

All app categories are managed in a single configuration file:

**File:** `lib/app-category-config.ts`

This central file controls which categories are available throughout the app management system.

---

## 🎯 Default Categories

The default categories are:

- `social` - Social media apps (Facebook, Instagram, Twitter, etc.)
- `productivity` - Productivity tools (Notion, Trello, Google Workspace, etc.)
- `entertainment` - Entertainment apps (YouTube, Netflix, Spotify, etc.)
- `education` - Educational apps (Coursera, Duolingo, Khan Academy, etc.)
- `shopping` - Shopping apps (Amazon, eBay, etc.)
- `news` - News and information apps
- `health` - Health & Fitness apps (MyFitnessPal, Strava, etc.)
- `gaming` - Gaming apps
- `communication` - Communication apps (WhatsApp, Telegram, Discord, etc.)
- `other` - Other apps that don't fit into the above categories

---

## ➕ Adding a New Category

### Step 1: Open the Configuration File

Navigate to: `lib/app-category-config.ts`

### Step 2: Add Your Category

Add your new category name to the `APP_CATEGORIES` array:

```typescript
export const APP_CATEGORIES = [
  "social",
  "productivity",
  "entertainment",
  "education",
  "shopping",
  "news",
  "health",
  "gaming",
  "communication",
  "other",
  "finance",        // ← Add your new category here
  "travel",         // ← Or add multiple at once
] as const
```

### Step 3: Save the File

After saving, the new category will automatically appear in:

- ✅ **Add App** form dropdown
- ✅ **Bulk Add** form dropdown  
- ✅ **Edit App** form dropdown
- ✅ **Filter by Category** dropdown
- ✅ Category badges on app cards

### Example: Adding "Finance" Category

**Before:**
```typescript
export const APP_CATEGORIES = [
  "social",
  "productivity",
  // ... other categories
  "other",
] as const
```

**After:**
```typescript
export const APP_CATEGORIES = [
  "social",
  "productivity",
  // ... other categories
  "other",
  "finance",  // ← New category added
] as const
```

**Result:** The "Finance" category will now appear in all category dropdowns and can be assigned to apps.

---

## ❌ Removing a Category

### Step 1: Open the Configuration File

Navigate to: `lib/app-category-config.ts`

### Step 2: Remove the Category

Remove the category name from the `APP_CATEGORIES` array:

```typescript
export const APP_CATEGORIES = [
  "social",
  "productivity",
  // "entertainment",  ← Remove this line
  "education",
  // ... rest of categories
] as const
```

### Important Notes:

✅ **Automatic Reassignment:**
- When you remove a category from the config file, apps using that category will **automatically** be reassigned to the "other" category
- This happens automatically when you load the App Management page
- You'll see a notification showing how many apps were reassigned

⚠️ **How it works:**
- Invalid categories are detected when fetching apps
- Apps with removed/invalid categories are automatically updated in the database
- The "other" category is used as the default fallback

💡 **To fully remove a category:**
1. Remove it from the config file
2. Save the config file
3. Open the App Management page - apps will be auto-reassigned to "other"
4. You'll see a notification: "X app(s) automatically reassigned to 'other' category"
5. No manual reassignment needed!

**Example:**
- You remove "news" category from config
- 3 apps currently have "news" as their category
- When you open App Management page, those 3 apps automatically get "other" category
- Database is updated automatically

---

## ✏️ Renaming a Category

To rename a category (e.g., change "health" to "health-fitness"):

### Option 1: Simple Rename (Affects New Apps Only)

1. Remove the old category from `APP_CATEGORIES`
2. Add the new category name to `APP_CATEGORIES`
3. Existing apps will keep the old category name
4. New apps can only use the new category name

### Option 2: Complete Migration (Recommended)

1. **Update the config file:**
   ```typescript
   // Change "health" to "health-fitness"
   export const APP_CATEGORIES = [
     // ...
     "health-fitness",  // ← Renamed
     // ...
   ] as const
   ```

2. **Update existing apps in database:**
   - Manually update apps in the database, OR
   - Use a SQL script to bulk update:
   ```sql
   UPDATE android_tracked_apps 
   SET category = 'health-fitness' 
   WHERE category = 'health';
   ```

---

## 📝 Category Naming Guidelines

### Best Practices:

1. **Use lowercase** - Categories are stored in lowercase
2. **Use hyphens for multi-word** - `health-fitness`, `social-media`
3. **Keep names short** - One or two words maximum
4. **Be descriptive** - The name should clearly indicate the app type
5. **Use singular form** - Prefer `game` over `games`

### Examples:

✅ **Good:**
- `social`
- `health-fitness`
- `social-media`
- `productivity`

❌ **Avoid:**
- `Social` (use lowercase)
- `health_fitness` (use hyphens, not underscores)
- `Social Media Apps` (too long, use hyphens)

---

## 🎨 Custom Display Names

The configuration file automatically handles display names. Multi-word categories are automatically formatted:

- `social` → "Social"
- `health-fitness` → "Health Fitness"
- `social-media` → "Social Media"

The `getCategoryDisplayName()` function handles this automatically - you don't need to configure display names separately.

---

## 🔍 Where Categories Appear

After updating the config file, categories automatically appear in:

1. **Add App Form** - Dropdown for selecting category when adding a new app
2. **Bulk Add Form** - Category dropdown in bulk add interface
3. **Edit App Form** - Category dropdown when editing an app
4. **Filter Dropdown** - "Filter by Category" dropdown in the apps list
5. **Category Badges** - Badges displayed on each app card
6. **Import Components** - When importing Android usage data, categories are validated

---

## 📋 Example: Complete Category Update

Let's say you want to:
- Add "finance" category
- Add "travel" category  
- Remove "news" category
- Rename "health" to "health-fitness"

### Step 1: Update Config File

**File:** `lib/app-category-config.ts`

```typescript
export const APP_CATEGORIES = [
  "social",
  "productivity",
  "entertainment",
  "education",
  "shopping",
  // "news",              ← Removed
  "health-fitness",      ← Renamed from "health"
  "gaming",
  "communication",
  "other",
  "finance",            ← Added
  "travel",             ← Added
] as const
```

### Step 2: Update Existing Apps (Optional)

If you renamed "health" to "health-fitness", update existing apps:

```sql
UPDATE android_tracked_apps 
SET category = 'health-fitness' 
WHERE category = 'health';
```

### Step 3: Verify Changes

1. Restart your development server (if running)
2. Navigate to App Management page
3. Check that:
   - "Finance" and "Travel" appear in category dropdowns
   - "News" no longer appears for new apps
   - "Health Fitness" appears instead of "Health"

---

## 🚀 Quick Reference

### File to Edit
```
lib/app-category-config.ts
```

### Array to Modify
```typescript
export const APP_CATEGORIES = [
  // Add/remove/modify categories here
] as const
```

### After Making Changes
1. Save the file
2. The changes are automatically applied
3. No server restart needed (hot reload will handle it)

---

## ❓ Frequently Asked Questions

### Q: Will my changes affect existing apps?

**A:** 
- **Removed categories:** Existing apps keep the old category, but you can't assign it to new apps
- **Renamed categories:** Existing apps keep the old name unless you update them in the database
- **New categories:** Immediately available for all apps (new and existing)

### Q: Do I need to restart the server?

**A:** No, Next.js hot reload will pick up the changes automatically. However, if you're using the dev server, it will reload automatically.

### Q: Can I use special characters in category names?

**A:** It's recommended to use:
- Lowercase letters
- Hyphens for word separation
- Numbers if needed

Avoid: spaces, special characters, uppercase (except for display formatting which is handled automatically)

### Q: How many categories can I have?

**A:** There's no hard limit, but it's recommended to keep it manageable (10-15 categories) for better user experience.

### Q: What happens if I use a category that's not in the config?

**A:** 
- The category will still work for existing apps (backward compatibility)
- It will appear in the filter dropdown for filtering
- You won't be able to assign it to new apps through the UI
- It's recommended to add it to the config for consistency

---

## 📚 Related Files

- **Config File:** `lib/app-category-config.ts`
- **App Management Page:** `app/(app)/apps/page.tsx`
- **Import Components:** `components/import/android-usage-import.tsx`

---

## 💡 Tips

1. **Plan your categories** before adding apps to avoid re-categorization later
2. **Use consistent naming** - follow the lowercase + hyphen pattern
3. **Keep it simple** - too many categories can be overwhelming
4. **Group similar apps** - if you only have 1-2 apps in a category, consider using "other"

---

## 🛠️ Advanced: Custom Display Names

If you need custom display names (e.g., "health" should show as "Health & Wellness" instead of just "Health"), you can modify the `getCategoryDisplayName()` function in the config file:

```typescript
export function getCategoryDisplayName(category: string | null): string {
  if (!category) return "Uncategorized"
  
  // Custom mappings for special cases
  const customNames: Record<string, string> = {
    "health": "Health & Wellness",
    "social": "Social Media",
    // Add more custom mappings here
  }
  
  if (customNames[category]) {
    return customNames[category]
  }
  
  // Default: capitalize and format
  return category
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}
```

---

## 📝 Summary

1. ✅ All categories are managed in `lib/app-category-config.ts`
2. ✅ Just edit the `APP_CATEGORIES` array to add/remove categories
3. ✅ Changes apply automatically (no server restart needed)
4. ✅ Categories appear in all forms, filters, and badges automatically
5. ✅ Use lowercase with hyphens for multi-word categories
6. ✅ Display names are automatically formatted

---

**Need Help?** Check the config file comments for inline documentation, or refer to other config files like `lib/task-config.ts` or `lib/journal-config.ts` for similar patterns.

