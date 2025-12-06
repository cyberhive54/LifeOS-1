/**
 * Configuration for Daily Log Page Tabs and Sections
 * 
 * This configuration defines:
 * - Which tabs are shown on the daily log page
 * - Which sections belong to each tab
 * - The display order of sections within each tab
 */

export type SectionId =
  | "sleep"
  | "more-sleep-sessions"
  | "brush"
  | "bathroom"
  | "no-fap"
  | "no-porn-watch"
  | "study"
  | "work"
  | "finance"
  | "meals"
  | "cooking"
  | "steps"
  | "weight"
  | "exercise"
  | "bath"
  | "laundry"
  | "meditation"

export type TabId = "basics" | "meals" | "activities"

export interface TabConfig {
  id: TabId
  label: string
  sectionIds: SectionId[]
}

export interface DayPageConfig {
  tabs: TabConfig[]
}

/**
 * Default configuration for the Daily Log page
 * 
 * To reorganize sections:
 * 1. Move section IDs between tab sectionIds arrays
 * 2. Add new sections to the SectionId type and import the component
 * 3. Update the day page component to use this config
 */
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
        "study",
        "work",
        "finance",
      ],
    },
    {
      id: "meals",
      label: "Meals",
      sectionIds: ["meals", "cooking"],
    },
    {
      id: "activities",
      label: "Activities",
      sectionIds: ["steps", "weight", "exercise", "bath", "laundry", "meditation"],
    },
  ],
}

