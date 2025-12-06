/**
 * App Category Configuration
 * 
 * This file contains the configuration for Android app categories.
 * You can customize the available categories by editing the array below.
 * 
 * APP_CATEGORIES: List of available category options for Android tracked apps
 * 
 * To add a new category:
 * 1. Add the category name to the APP_CATEGORIES array below
 * 2. The category will automatically appear in:
 *    - App add/edit forms
 *    - Filter dropdowns
 *    - Category badges
 * 
 * To remove a category:
 * 1. Remove it from the APP_CATEGORIES array
 * 2. Note: Existing apps with this category will still show it, but you won't be able to assign it to new apps
 */

export const APP_CATEGORIES = [
  "social",
  "productivity",
  "entertainment",
  "Payments",
  "Travel",
  "Food",
  "Groceries",
  "Utilities",
  "Health",
  "Gaming",
  "Communication",
  "Education",
  "Shopping",
  "News",
  "Other",
] as const

export type AppCategory = (typeof APP_CATEGORIES)[number]

/**
 * Get a human-readable display name for a category
 */
export function getCategoryDisplayName(category: string | null): string {
  if (!category) return "Uncategorized"
  
  return category
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

/**
 * Check if a category is valid
 */
export function isValidCategory(category: string | null): category is AppCategory {
  if (!category) return false
  return (APP_CATEGORIES as readonly string[]).includes(category)
}

/**
 * Get the default category for apps with invalid/removed categories
 * Returns "other" (normalized to lowercase) as the fallback category
 */
export function getDefaultCategory(): string {
  // Check if "other" exists in config (case-insensitive)
  const otherCategory = APP_CATEGORIES.find(
    (cat) => cat.toLowerCase() === "other"
  )
  return otherCategory || "other"
}

/**
 * Validate and normalize a category - returns valid category or default "other"
 * This is used to auto-fix apps with invalid/removed categories
 */
export function validateOrDefaultCategory(category: string | null): string {
  if (!category) return getDefaultCategory()
  
  // Check if category exists in config (case-insensitive match)
  const normalizedCategory = APP_CATEGORIES.find(
    (cat) => cat.toLowerCase() === category.toLowerCase()
  )
  
  // If found (even with different case), return the configured version
  if (normalizedCategory) return normalizedCategory
  
  // Category doesn't exist in config - return default
  return getDefaultCategory()
}

