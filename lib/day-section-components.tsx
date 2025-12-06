/**
 * Maps section IDs to their React components
 * This file connects the config system to the actual section components
 */

import { ComponentType, ReactElement } from "react"
import { SectionId } from "./day-page-config"
import { SleepSection } from "@/components/day/sleep-section"
import { BrushSection } from "@/components/day/brush-section"
import { NoFapSection } from "@/components/day/no-fap-section"
import { StudySection } from "@/components/day/study-section"
import { FinanceSection } from "@/components/day/finance-section"
import { BathroomSection } from "@/components/day/bathroom-section"
import { MealsSection } from "@/components/day/meals-section"
import { CookingSection } from "@/components/day/cooking-section"
import { ExerciseSection } from "@/components/day/exercise-section"
import { BathSection } from "@/components/day/bath-section"
import { StepsSection } from "@/components/day/steps-section"
import { WeightSection } from "@/components/day/weight-section"
import { LaundrySection } from "@/components/day/laundry-section"
import { MeditationSection } from "@/components/day/meditation-section"
import { NoPornWatchSection } from "@/components/day/no-porn-watch-section"
import { WorkSection } from "@/components/day/work-section"
import { MoreSleepSessionsSection } from "@/components/day/more-sleep-sessions-section"

// Common prop types
type SimpleSectionProps = {
  data: any
  onSave: (updates: any) => Promise<void>
  isSaving: boolean
  selectedDate?: string
  sleepData?: any
}

type TimeBlockSectionProps = {
  lifeDayId?: string
  date: string
  sleepData: any
  data: any
  onSave: (updates: any) => Promise<void>
}

type SectionComponentProps = SimpleSectionProps & TimeBlockSectionProps

/**
 * Component mapper - maps section IDs to their React components
 * 
 * To add a new section:
 * 1. Add the section ID to SectionId type in day-page-config.ts
 * 2. Import the component here
 * 3. Add it to the SECTION_COMPONENTS object
 * 4. Update the renderSection function to handle the new section's props
 */
export const SECTION_COMPONENTS: Record<SectionId, ComponentType<any>> = {
  sleep: SleepSection,
  "more-sleep-sessions": MoreSleepSessionsSection,
  brush: BrushSection,
  bathroom: BathroomSection,
  "no-fap": NoFapSection,
  "no-porn-watch": NoPornWatchSection,
  study: StudySection,
  work: WorkSection,
  finance: FinanceSection,
  meals: MealsSection,
  cooking: CookingSection,
  steps: StepsSection,
  weight: WeightSection,
  exercise: ExerciseSection,
  bath: BathSection,
  laundry: LaundrySection,
  meditation: MeditationSection,
}

/**
 * Renders a section component with appropriate props based on section ID
 */
export function renderSection(
  sectionId: SectionId,
  props: SectionComponentProps
): ReactElement | null {
  const Component = SECTION_COMPONENTS[sectionId]
  
  if (!Component) {
    console.warn(`[Day Page] Section component not found for: ${sectionId}`)
    return null
  }

  // Sections that use time blocks pattern (need lifeDayId, date, sleepData)
  const timeBlockSections: SectionId[] = [
    "more-sleep-sessions",
    "bathroom",
    "no-fap",
    "no-porn-watch",
    "work",
    "cooking",
    "exercise",
    "bath",
    "laundry",
    "meditation",
  ]

  // Sections that use simple pattern (need data, onSave, isSaving)
  const simpleSections: SectionId[] = [
    "sleep",
    "brush",
    "study",
    "finance",
    "steps",
  ]
  
  // Weight section needs lifeDayId but not time blocks
  if (sectionId === "weight") {
    return (
      <Component
        lifeDayId={props.lifeDayId}
        data={props.data}
        onSave={props.onSave}
      />
    )
  }

  // Meals section has its own pattern
  if (sectionId === "meals") {
    return (
      <Component
        lifeDayId={props.lifeDayId}
        date={props.date}
        sleepData={props.sleepData}
      />
    )
  }

  // Time block sections
  if (timeBlockSections.includes(sectionId)) {
    return (
      <Component
        lifeDayId={props.lifeDayId}
        date={props.date}
        sleepData={props.sleepData}
        data={props.data}
        onSave={props.onSave}
      />
    )
  }

  // Simple sections
  if (simpleSections.includes(sectionId)) {
    const sectionProps: any = {
      data: props.data,
      onSave: props.onSave,
      isSaving: props.isSaving,
    }

    // Add selectedDate for sections that need it
    if (sectionId === "sleep") {
      sectionProps.selectedDate = props.selectedDate
    }

    // Add sleepData for sections that need it
    if (sectionId === "brush") {
      sectionProps.sleepData = props.sleepData
    }

    return <Component {...sectionProps} />
  }

  // Fallback
  console.warn(`[Day Page] Unknown section pattern for: ${sectionId}`)
  return null
}

