/**
 * Journal Configuration
 * 
 * This file contains the configuration for journal moods and day tags.
 * You can customize the available moods and tags by editing the arrays below.
 * 
 * MOOD_OPTIONS: List of available mood options for journal entries
 * DAY_TAG_OPTIONS: List of available day tags that can be applied to journal entries
 */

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
] as const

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
] as const

export type MoodOption = (typeof MOOD_OPTIONS)[number]
export type DayTagOption = (typeof DAY_TAG_OPTIONS)[number]

