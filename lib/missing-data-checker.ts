import { createClient } from "@/lib/supabase/client"

export type MissingDataType = "sleep" | "brush_morning" | "brush_night"

export interface MissingDataAlert {
  date: string
  displayDate: string
  missingFields: MissingDataType[]
  type: "yesterday" | "today"
}

/**
 * Check if current time in IST is >= 6:00 AM
 */
export function isAfter6AMISt(): boolean {
  const now = new Date()
  const istTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
  return istTime.getHours() >= 6
}

/**
 * Get yesterday's date in IST (GMT+5:30)
 */
export function getYesterdayDate(): string {
  const now = new Date()
  // Get current date in IST timezone
  const istDate = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
  istDate.setDate(istDate.getDate() - 1)
  const year = istDate.getFullYear()
  const month = String(istDate.getMonth() + 1).padStart(2, "0")
  const day = String(istDate.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

/**
 * Get today's date in IST (GMT+5:30)
 */
export function getTodayDate(): string {
  const now = new Date()
  // Get current date in IST timezone
  const istDate = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
  const year = istDate.getFullYear()
  const month = String(istDate.getMonth() + 1).padStart(2, "0")
  const day = String(istDate.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

/**
 * Format date to readable format
 */
export function formatDisplayDate(dateStr: string): string {
  const date = new Date(dateStr + "T00:00:00")
  return date.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })
}

/**
 * Check for missing data for a specific date
 */
async function checkMissingDataForDate(userId: string, dateStr: string): Promise<MissingDataType[]> {
  const supabase = createClient()

  try {
    const { data, error } = await supabase
      .from("life_days")
      .select("sleep_start, sleep_end, brush_morning_done, brush_night_done")
      .eq("user_id", userId)
      .eq("date", dateStr)
      .single()

    if (error || !data) {
      // No record means all data is missing
      return ["sleep", "brush_morning", "brush_night"]
    }

    const missing: MissingDataType[] = []

    // Check if sleep is filled
    if (!data.sleep_start || !data.sleep_end) {
      missing.push("sleep")
    }

    // Check if morning brush is filled
    if (!data.brush_morning_done) {
      missing.push("brush_morning")
    }

    // Check if night brush is filled
    if (!data.brush_night_done) {
      missing.push("brush_night")
    }

    return missing
  } catch (error) {
    console.error("[v0] Error checking missing data:", error)
    return []
  }
}

/**
 * Check if user should see missing data modal
 */
export async function checkMissingDataAlert(userId: string): Promise<MissingDataAlert | null> {
  const yesterdayDate = getYesterdayDate()
  const todayDate = getTodayDate()

  // Check yesterday's data first (always show if missing)
  const yesterdayMissing = await checkMissingDataForDate(userId, yesterdayDate)

  if (yesterdayMissing.length > 0) {
    return {
      date: yesterdayDate,
      displayDate: formatDisplayDate(yesterdayDate),
      missingFields: yesterdayMissing,
      type: "yesterday",
    }
  }

  // Check today's data only if time is >= 6:00 AM IST
  if (isAfter6AMISt()) {
    const todayMissing = await checkMissingDataForDate(userId, todayDate)

    // Only return today's alert if sleep and/or morning brush is missing
    const todayAlert = todayMissing.filter((field) => field === "sleep" || field === "brush_morning")

    if (todayAlert.length > 0) {
      return {
        date: todayDate,
        displayDate: formatDisplayDate(todayDate),
        missingFields: todayAlert,
        type: "today",
      }
    }
  }

  return null
}

/**
 * Get skip/remind status from localStorage
 */
export function getModalStatus(dateStr: string): {
  skipped: boolean
  remindAt: number | null
} {
  try {
    const stored = localStorage.getItem(`missing-data-modal-${dateStr}`)
    if (!stored) return { skipped: false, remindAt: null }

    const parsed = JSON.parse(stored)
    const remindAt = parsed.remindAt

    // If remind time has passed, clear the status
    if (remindAt && Date.now() >= remindAt) {
      localStorage.removeItem(`missing-data-modal-${dateStr}`)
      return { skipped: false, remindAt: null }
    }

    return parsed
  } catch {
    return { skipped: false, remindAt: null }
  }
}

/**
 * Mark modal as skipped or remind later
 */
export function setModalStatus(dateStr: string, action: "skip" | "remind", remindMinutes?: number): void {
  if (action === "skip") {
    localStorage.setItem(`missing-data-modal-${dateStr}`, JSON.stringify({ skipped: true, remindAt: null }))
  } else if (action === "remind" && remindMinutes) {
    const remindAt = Date.now() + remindMinutes * 60 * 1000
    localStorage.setItem(`missing-data-modal-${dateStr}`, JSON.stringify({ skipped: false, remindAt }))
  }
}
