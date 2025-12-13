/**
 * PC App Category Configuration
 * 
 * This file contains the configuration for PC app categories.
 * You can customize the available categories by editing the array below.
 * 
 * PC_APP_CATEGORIES: List of available category options for PC tracked apps
 * 
 * IMPORTANT: The "browser" category is MANDATORY and must always be included.
 * It is used to identify browser apps that can host websites.
 * 
 * To add a new category:
 * 1. Add the category name to the PC_APP_CATEGORIES array below
 * 2. The category will automatically appear in:
 *    - App add/edit forms
 *    - Filter dropdowns
 *    - Category badges
 * 
 * To remove a category:
 * 1. Remove it from the PC_APP_CATEGORIES array
 * 2. Note: The "browser" category cannot be removed
 * 3. Existing apps with that category will still show it, but you won't be able to assign it to new apps
 */

export const PC_APP_CATEGORIES = [
  "browser",        // MANDATORY: Browser apps (Chrome, Brave, Edge, Firefox, etc.)
  "coding",         // IDEs, code editors, GitHub, StackOverflow
  "study",          // Educational sites, online courses, documentation
  "entertainment",  // YouTube, Netflix, gaming, social media
  "social",         // Facebook, Twitter, Reddit, Discord
  "gaming",         // Steam, Epic Games, game applications
  "utility",        // File managers, system tools, email clients
  "tests",          // Online exams, assessment platforms
  "forms",          // Google Forms, surveys
  "notes",          // Note-taking apps like Notion, Evernote
] as const

export type PCAppCategory = (typeof PC_APP_CATEGORIES)[number]

/**
 * Get a human-readable display name for a category
 */
export function getPCCategoryDisplayName(category: string | null): string {
  if (!category) return "Uncategorized"
  
  return category
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

/**
 * Check if a category is valid
 */
export function isValidPCCategory(category: string | null): category is PCAppCategory {
  if (!category) return false
  return (PC_APP_CATEGORIES as readonly string[]).includes(category)
}

/**
 * Get the default category for apps with invalid/removed categories
 * Returns "utility" as the fallback category
 */
export function getPCDefaultCategory(): string {
  // Check if "utility" exists in config (case-insensitive)
  const utilityCategory = PC_APP_CATEGORIES.find(
    (cat) => cat.toLowerCase() === "utility"
  )
  return utilityCategory || "utility"
}

/**
 * Validate and normalize a category - returns valid category or default "utility"
 * This is used to auto-fix apps with invalid/removed categories
 * 
 * IMPORTANT: The "browser" category is preserved if it exists, even if removed from config
 */
export function validateOrDefaultPCCategory(category: string | null): string {
  if (!category) return getPCDefaultCategory()
  
  // Always preserve "browser" category (mandatory)
  if (category.toLowerCase() === "browser") {
    return "browser"
  }
  
  // Check if category exists in config (case-insensitive match)
  const normalizedCategory = PC_APP_CATEGORIES.find(
    (cat) => cat.toLowerCase() === category.toLowerCase()
  )
  
  // If found (even with different case), return the configured version
  if (normalizedCategory) return normalizedCategory
  
  // Category doesn't exist in config - return default
  return getPCDefaultCategory()
}

/**
 * Check if a category is the mandatory "browser" category
 */
export function isBrowserCategory(category: string | null): boolean {
  return category?.toLowerCase() === "browser"
}
