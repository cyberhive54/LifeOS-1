/**
 * Task Configuration
 * 
 * This file contains the configuration for task tags and their associated colors.
 * You can customize the available tags and their colors by editing the arrays and object below.
 * 
 * TASK_TAGS: List of available tag options for tasks
 * TAG_COLORS: Mapping of tag names to their color classes (for UI styling)
 */

export const TASK_TAGS = [
  "health",
  "work",
  "study",
  "personal",
  "grocery",
  "food",
  "casual",
] as const

export const TAG_COLORS: Record<(typeof TASK_TAGS)[number], string> = {
  health: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  work: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  study: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  personal: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  grocery: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  food: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  casual: "bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400",
}

export type TaskTag = (typeof TASK_TAGS)[number]

