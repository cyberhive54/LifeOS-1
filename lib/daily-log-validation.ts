type TimeBlock = {
  start_time: string
  end_time: string
}

type SleepData = {
  sleep_start: string | null
  sleep_end: string | null
}

/**
 * Parse time string (HH:MM or ISO datetime) to minutes since midnight
 */
function parseTimeToMinutes(timeStr: string): number {
  const date = new Date(timeStr)
  return date.getHours() * 60 + date.getMinutes()
}

/**
 * Check if two time ranges overlap
 */
export function checkTimeOverlap(start1: string, end1: string, start2: string, end2: string): boolean {
  const s1 = parseTimeToMinutes(start1)
  const e1 = parseTimeToMinutes(end1)
  const s2 = parseTimeToMinutes(start2)
  const e2 = parseTimeToMinutes(end2)

  // Handle overnight periods (e.g., 23:00 to 01:00)
  const adjustedE1 = e1 < s1 ? e1 + 1440 : e1
  const adjustedE2 = e2 < s2 ? e2 + 1440 : e2

  return s1 < adjustedE2 && adjustedE1 > s2
}

/**
 * Check if two times coincide (overlap or very close)
 */
export function checkTimeCoincide(start1: string, end1: string, start2: string, end2: string): boolean {
  const s1 = parseTimeToMinutes(start1)
  const e1 = parseTimeToMinutes(end1)
  const s2 = parseTimeToMinutes(start2)
  const e2 = parseTimeToMinutes(end2)

  // Handle overnight periods
  const adjustedE1 = e1 < s1 ? e1 + 1440 : e1
  const adjustedE2 = e2 < s2 ? e2 + 1440 : e2

  // Check if times overlap or touch (within 1 minute)
  return s1 < adjustedE2 + 1 && adjustedE1 + 1 > s2
}

/**
 * Check if time is within sleep period
 */
export function isDuringSleep(timeStr: string, sleepData: SleepData): boolean {
  if (!sleepData.sleep_start || !sleepData.sleep_end) return false

  const time = parseTimeToMinutes(timeStr)
  const sleepStart = parseTimeToMinutes(sleepData.sleep_start)
  const sleepEnd = parseTimeToMinutes(sleepData.sleep_end)

  // Handle overnight sleep
  if (sleepEnd < sleepStart) {
    return time >= sleepStart || time <= sleepEnd
  }

  return time >= sleepStart && time <= sleepEnd
}

/**
 * Check if time is after wake up time
 */
export function isAfterWakeUp(timeStr: string, sleepData: SleepData): boolean {
  if (!sleepData.sleep_end) return false
  return parseTimeToMinutes(timeStr) >= parseTimeToMinutes(sleepData.sleep_end)
}

/**
 * Check if time is before sleep time
 */
export function isBeforeSleep(timeStr: string, sleepData: SleepData): boolean {
  if (!sleepData.sleep_start) return false
  return parseTimeToMinutes(timeStr) <= parseTimeToMinutes(sleepData.sleep_start)
}

/**
 * Validate if sleep data is filled
 */
export function validateSleepFilled(sleepData: SleepData): {
  isValid: boolean
  message: string
} {
  if (!sleepData.sleep_start || !sleepData.sleep_end) {
    return {
      isValid: false,
      message: "Please fill sleep and wake up times first before logging other activities",
    }
  }
  return { isValid: true, message: "" }
}

/**
 * Validate morning brush time
 */
export function validateMorningBrush(
  time: string,
  sleepData: SleepData,
): {
  isValid: boolean
  message: string
} {
  const sleepCheck = validateSleepFilled(sleepData)
  if (!sleepCheck.isValid) return sleepCheck

  if (!isAfterWakeUp(time, sleepData)) {
    return {
      isValid: false,
      message: "Morning brush time must be after wake up time",
    }
  }

  return { isValid: true, message: "" }
}

/**
 * Validate brush time doesn't coincide with meals/exercise/bath
 */
export function validateBrushCoincidence(
  brushTime: string,
  sleepData: SleepData,
  existingBlocks: TimeBlock[],
): {
  isValid: boolean
  message: string
} {
  const sleepCheck = validateSleepFilled(sleepData)
  if (!sleepCheck.isValid) return sleepCheck

  // Check overlap with other blocks (treat brush as 15-min activity)
  const brushEnd = new Date(brushTime)
  brushEnd.setMinutes(brushEnd.getMinutes() + 15)

  for (const block of existingBlocks) {
    if (checkTimeCoincide(brushTime, brushEnd.toISOString(), block.start_time, block.end_time)) {
      return {
        isValid: false,
        message: "Brush time cannot coincide with meals/exercise/bath",
      }
    }
  }

  return { isValid: true, message: "" }
}

/**
 * Validate meal time
 */
export function validateMealTime(
  startTime: string,
  endTime: string,
  mealType: string,
  sleepData: SleepData,
  existingBlocks: TimeBlock[],
): {
  isValid: boolean
  message: string
} {
  const sleepCheck = validateSleepFilled(sleepData)
  if (!sleepCheck.isValid) return sleepCheck

  // Check if meal overlaps with sleep
  if (isDuringSleep(startTime, sleepData) || isDuringSleep(endTime, sleepData)) {
    return {
      isValid: false,
      message: "Meal times cannot be during sleep period",
    }
  }

  // Morning meals (breakfast, brunch) must be after wake up
  if ((mealType === "breakfast" || mealType === "brunch") && !isAfterWakeUp(startTime, sleepData)) {
    return {
      isValid: false,
      message: `${mealType.charAt(0).toUpperCase() + mealType.slice(1)} must be after wake up time`,
    }
  }

  // Check overlap with other blocks
  for (const block of existingBlocks) {
    if (checkTimeOverlap(startTime, endTime, block.start_time, block.end_time)) {
      return {
        isValid: false,
        message: "Meal time overlaps with another activity",
      }
    }
  }

  return { isValid: true, message: "" }
}

/**
 * Validate exercise time
 */
export function validateExerciseTime(
  startTime: string,
  endTime: string,
  sleepData: SleepData,
  existingBlocks: TimeBlock[],
): {
  isValid: boolean
  message: string
} {
  const sleepCheck = validateSleepFilled(sleepData)
  if (!sleepCheck.isValid) return sleepCheck

  if (isDuringSleep(startTime, sleepData) || isDuringSleep(endTime, sleepData)) {
    return {
      isValid: false,
      message: "Exercise cannot be during sleep period",
    }
  }

  for (const block of existingBlocks) {
    if (checkTimeOverlap(startTime, endTime, block.start_time, block.end_time)) {
      return {
        isValid: false,
        message: "Exercise time overlaps with another activity",
      }
    }
  }

  return { isValid: true, message: "" }
}

/**
 * Validate bath time
 */
export function validateBathTime(
  startTime: string,
  endTime: string,
  sleepData: SleepData,
  existingBlocks: TimeBlock[],
): {
  isValid: boolean
  message: string
} {
  const sleepCheck = validateSleepFilled(sleepData)
  if (!sleepCheck.isValid) return sleepCheck

  if (isDuringSleep(startTime, sleepData) || isDuringSleep(endTime, sleepData)) {
    return {
      isValid: false,
      message: "Bath cannot be during sleep period",
    }
  }

  for (const block of existingBlocks) {
    if (checkTimeOverlap(startTime, endTime, block.start_time, block.end_time)) {
      return {
        isValid: false,
        message: "Bath time overlaps with another activity",
      }
    }
  }

  return { isValid: true, message: "" }
}
