# Customizing PC App Categories

This guide explains how to add, remove, or modify PC app categories in the PC App Management page.

---

## 📁 Configuration File Location

All PC app categories are managed in a single configuration file:

**File:** `lib/pc-app-category-config.ts`

This central file controls which categories are available throughout the PC app management system.

---

## 🎯 Default Categories

The default PC app categories are:

- `browser` - **MANDATORY** - Browser apps (Chrome, Brave, Edge, Firefox, etc.)
- `coding` - IDEs, code editors, GitHub, StackOverflow
- `study` - Educational sites, online courses, documentation
- `entertainment` - YouTube, Netflix, gaming, social media
- `social` - Facebook, Twitter, Reddit, Discord
- `gaming` - Steam, Epic Games, game applications
- `utility` - File managers, system tools, email clients
- `tests` - Online exams, assessment platforms
- `forms` - Google Forms, surveys
- `notes` - Note-taking apps like Notion, Evernote

---

## ⚠️ Important: Browser Category is Mandatory

The **`browser`** category is **MANDATORY** and must always be included in the configuration. This category is used to:

1. Identify browser apps that can host websites
2. Populate the browser dropdown when adding websites
3. Ensure proper categorization of browser applications

**You cannot remove the "browser" category** - it is required for the website tracking feature to work correctly.

---

## ➕ Adding a New Category

### Step 1: Open the Configuration File

Navigate to: `lib/pc-app-category-config.ts`

### Step 2: Add Your Category

Add your new category name to the `PC_APP_CATEGORIES` array:

```typescript
export const PC_APP_CATEGORIES = [
  "browser",        // MANDATORY - Do not remove
  "coding",
  "study",
  "entertainment",
  "social",
  "gaming",
  "utility",
  "tests",
  "forms",
  "notes",
  "productivity",   // ← Add your new category here
  "development",    // ← Or add multiple at once
] as const
```

### Step 3: Save the File

After saving, the new category will automatically appear in:

- ✅ **Add App** form dropdown
- ✅ **Bulk Add** form dropdown  
- ✅ **Edit App** form dropdown
- ✅ **Filter by Category** dropdown
- ✅ Category badges on app cards

### Example: Adding "Productivity" Category

**Before:**
```typescript
export const PC_APP_CATEGORIES = [
  "browser",
  "coding",
  // ... other categories
  "notes",
] as const
```

**After:**
```typescript
export const PC_APP_CATEGORIES = [
  "browser",
  "coding",
  // ... other categories
  "notes",
  "productivity",  // ← New category added
] as const
```

**Result:** The "Productivity" category will now appear in all category dropdowns and can be assigned to apps.

---

## ❌ Removing a Category

### Step 1: Open the Configuration File

Navigate to: `lib/pc-app-category-config.ts`

### Step 2: Remove the Category

Remove the category name from the `PC_APP_CATEGORIES` array:

```typescript
export const PC_APP_CATEGORIES = [
  "browser",        // MANDATORY - Do not remove
  "coding",
  // "study",       ← Remove this line (but keep "browser")
  "entertainment",
  // ... rest of categories
] as const
```

### Important Notes:

✅ **Automatic Reassignment:**
- When you remove a category from the config file, apps using that category will **automatically** be reassigned to the "utility" category
- This happens automatically when you load the PC App Management page
- You'll see a notification showing how many apps were reassigned

⚠️ **Browser Category Protection:**
- The "browser" category **cannot be removed**
- If you try to remove it, it will be automatically preserved
- Browser apps will always maintain their "browser" category

💡 **To fully remove a category:**
1. Remove it from the config file (except "browser")
2. Save the config file
3. Open the PC App Management page - apps will be auto-reassigned to "utility"
4. You'll see a notification: "X app(s) automatically reassigned to 'utility' category"
5. No manual reassignment needed!

**Example:**
- You remove "tests" category from config
- 2 apps currently have "tests" as their category
- When you open PC App Management page, those 2 apps automatically get "utility" category
- Database is updated automatically

---

## ✏️ Renaming a Category

To rename a category (e.g., change "utility" to "system-tools"):

### Option 1: Simple Rename (Affects New Apps Only)

1. Remove the old category from `PC_APP_CATEGORIES`
2. Add the new category name to `PC_APP_CATEGORIES`
3. Existing apps will keep the old category name
4. New apps can only use the new category name

### Option 2: Complete Migration (Recommended)

1. **Update the config file:**
   ```typescript
   // Change "utility" to "system-tools"
   export const PC_APP_CATEGORIES = [
     "browser",
     // ...
     "system-tools",  // ← Renamed from "utility"
     // ...
   ] as const
   ```

2. **Update existing apps in database:**
   - Manually update apps in the database, OR
   - Use a SQL script to bulk update:
   ```sql
   UPDATE pc_apps 
   SET category = 'system-tools' 
   WHERE category = 'utility';
   ```

---

## 📝 Category Naming Guidelines

### Best Practices:

1. **Use lowercase** - Categories are stored in lowercase
2. **Use hyphens for multi-word** - `system-tools`, `note-taking`
3. **Keep names short** - One or two words maximum
4. **Be descriptive** - The name should clearly indicate the app type
5. **Use singular form** - Prefer `game` over `games`

### Examples:

✅ **Good:**
- `browser`
- `system-tools`
- `note-taking`
- `productivity`

❌ **Avoid:**
- `Browser` (use lowercase)
- `system_tools` (use hyphens, not underscores)
- `System Tools Apps` (too long, use hyphens)

---

## 🎨 Custom Display Names

The configuration file automatically handles display names. Multi-word categories are automatically formatted:

- `browser` → "Browser"
- `system-tools` → "System Tools"
- `note-taking` → "Note Taking"

The `getPCCategoryDisplayName()` function handles this automatically - you don't need to configure display names separately.

---

## 🔍 Where Categories Appear

After updating the config file, categories automatically appear in:

1. **Add App Form** - Dropdown for selecting category when adding a new app
2. **Bulk Add Form** - Category dropdown in bulk add interface
3. **Edit App Form** - Category dropdown when editing an app
4. **Filter Dropdown** - "Filter by Category" dropdown in the apps list
5. **Category Badges** - Badges displayed on each app card
6. **Browser Dropdown** - When adding websites, only apps with "browser" category appear

---

## 🌐 Browser Category and Website Tracking

The `browser` category has special functionality:

### How It Works:

1. **Browser Apps:** Apps with category "browser" are identified as browser applications
2. **Website Selection:** When adding a website (`is_website = true`), a dropdown appears showing only apps with the "browser" category
3. **Mandatory Requirement:** The browser category must exist for website tracking to work

### Example Workflow:

1. **Add Browser App:**
   - App Name: "Chrome"
   - Category: "browser" ← Must be "browser"
   - Save the app

2. **Add Website:**
   - App Name: "YouTube"
   - Is Website: ✅ (checked)
   - Browser Name: **Dropdown appears** ← Shows "Chrome" (and other browser apps)
   - Select "Chrome" from dropdown

3. **Result:** YouTube is tracked as a website under Chrome browser

---

## 📋 Example: Complete Category Update

Let's say you want to:
- Add "productivity" category
- Add "development" category  
- Remove "tests" category
- Rename "utility" to "system-tools"

### Step 1: Update Config File

**File:** `lib/pc-app-category-config.ts`

```typescript
export const PC_APP_CATEGORIES = [
  "browser",        // MANDATORY - Do not remove
  "coding",
  "study",
  "entertainment",
  "social",
  "gaming",
  "system-tools",  // ← Renamed from "utility"
  // "tests",       ← Removed
  "forms",
  "notes",
  "productivity",  // ← Added
  "development",   // ← Added
] as const
```

### Step 2: Update Existing Apps (Optional)

If you renamed "utility" to "system-tools", update existing apps:

```sql
UPDATE pc_apps 
SET category = 'system-tools' 
WHERE category = 'utility';
```

### Step 3: Verify Changes

1. Restart your development server (if running)
2. Navigate to PC App Management page
3. Check that:
   - "Productivity" and "Development" appear in category dropdowns
   - "Tests" no longer appears for new apps
   - "System Tools" appears instead of "Utility"
   - Browser dropdown works correctly when adding websites

---

## 🚀 Quick Reference

### File to Edit
```
lib/pc-app-category-config.ts
```

### Array to Modify
```typescript
export const PC_APP_CATEGORIES = [
  "browser",  // MANDATORY - Do not remove
  // Add/remove/modify other categories here
] as const
```

### After Making Changes
1. Save the file
2. The changes are automatically applied
3. No server restart needed (hot reload will handle it)

---

## ❓ Frequently Asked Questions

### Q: Can I remove the "browser" category?

**A:** No, the "browser" category is **mandatory** and cannot be removed. It is required for website tracking functionality. If you try to remove it, the system will preserve it automatically.

### Q: Will my changes affect existing apps?

**A:** 
- **Removed categories:** Existing apps keep the old category, but you can't assign it to new apps
- **Renamed categories:** Existing apps keep the old name unless you update them in the database
- **New categories:** Immediately available for all apps (new and existing)
- **Browser category:** Always preserved for browser apps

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
- Exception: "browser" category is always preserved

### Q: How does the browser dropdown work?

**A:** 
- When you check "This is a website" while adding/editing an app
- The "Browser Name" field changes from text input to a dropdown
- The dropdown shows only apps that have category = "browser"
- You select the browser app from the dropdown
- This links the website to the browser app

---

## 📚 Related Files

- **Config File:** `lib/pc-app-category-config.ts`
- **PC App Management Page:** `app/(app)/pc-apps/page.tsx`
- **PC Import Components:** `components/import/pc-import.tsx`

---

## 💡 Tips

1. **Plan your categories** before adding apps to avoid re-categorization later
2. **Use consistent naming** - follow the lowercase + hyphen pattern
3. **Keep it simple** - too many categories can be overwhelming
4. **Group similar apps** - if you only have 1-2 apps in a category, consider using "utility"
5. **Always keep "browser" category** - it's required for website tracking

---

## 🛠️ Advanced: Custom Display Names

If you need custom display names (e.g., "browser" should show as "Web Browser" instead of just "Browser"), you can modify the `getPCCategoryDisplayName()` function in the config file:

```typescript
export function getPCCategoryDisplayName(category: string | null): string {
  if (!category) return "Uncategorized"
  
  // Custom mappings for special cases
  const customNames: Record<string, string> = {
    "browser": "Web Browser",
    "coding": "Development",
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

1. ✅ All PC categories are managed in `lib/pc-app-category-config.ts`
2. ✅ Just edit the `PC_APP_CATEGORIES` array to add/remove categories
3. ✅ The "browser" category is **MANDATORY** and cannot be removed
4. ✅ Changes apply automatically (no server restart needed)
5. ✅ Categories appear in all forms, filters, and badges automatically
6. ✅ Use lowercase with hyphens for multi-word categories
7. ✅ Display names are automatically formatted
8. ✅ Browser dropdown shows only apps with "browser" category

---

**Need Help?** Check the config file comments for inline documentation, or refer to the Android category config file (`lib/app-category-config.ts`) for similar patterns.
