import { createClient } from "@/lib/supabase/client"

export type MissingDataType = "sleep"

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
      .select("sleep_start, sleep_end")
      .eq("user_id", userId)
      .eq("date", dateStr)
      .single()

    if (error || !data) {
      // No record means sleep data is missing
      return ["sleep"]
    }

    const missing: MissingDataType[] = []

    // Check if sleep is filled (both start and end required)
    if (!data.sleep_start || !data.sleep_end) {
      missing.push("sleep")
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

    // Return today's alert if sleep is missing
    if (todayMissing.length > 0) {
      return {
        date: todayDate,
        displayDate: formatDisplayDate(todayDate),
        missingFields: todayMissing,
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
  skipUntil: number | null
} {
  try {
    const stored = localStorage.getItem(`missing-data-modal-${dateStr}`)
    if (!stored) return { skipped: false, remindAt: null, skipUntil: null }

    const parsed = JSON.parse(stored)
    const remindAt = parsed.remindAt
    const skipUntil = parsed.skipUntil

    // If remind time has passed, clear the remind status
    if (remindAt && Date.now() >= remindAt) {
      const newStatus = { ...parsed, remindAt: null }
      if (newStatus.skipUntil) {
        localStorage.setItem(`missing-data-modal-${dateStr}`, JSON.stringify(newStatus))
      } else {
        localStorage.removeItem(`missing-data-modal-${dateStr}`)
      }
      return { skipped: parsed.skipped || false, remindAt: null, skipUntil }
    }

    // If skip cooldown has passed, clear the skip status
    if (skipUntil && Date.now() >= skipUntil) {
      const newStatus = { ...parsed, skipped: false, skipUntil: null }
      if (newStatus.remindAt) {
        localStorage.setItem(`missing-data-modal-${dateStr}`, JSON.stringify(newStatus))
      } else {
        localStorage.removeItem(`missing-data-modal-${dateStr}`)
      }
      return { skipped: false, remindAt, skipUntil: null }
    }

    return parsed
  } catch {
    return { skipped: false, remindAt: null, skipUntil: null }
  }
}

/**
 * Mark modal as skipped or remind later
 */
export function setModalStatus(dateStr: string, action: "skip" | "remind", minutes?: number): void {
  if (action === "skip") {
    // Skip with cooldown (default 5 minutes if not specified)
    const skipMinutes = minutes || 5
    const skipUntil = Date.now() + skipMinutes * 60 * 1000
    localStorage.setItem(
      `missing-data-modal-${dateStr}`,
      JSON.stringify({ skipped: true, skipUntil, remindAt: null })
    )
  } else if (action === "remind" && minutes) {
    const remindAt = Date.now() + minutes * 60 * 1000
    const currentStatus = getModalStatus(dateStr)
    localStorage.setItem(
      `missing-data-modal-${dateStr}`,
      JSON.stringify({ skipped: currentStatus.skipped || false, remindAt, skipUntil: currentStatus.skipUntil || null })
    )
  }
}
