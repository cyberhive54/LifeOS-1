/**
 * URL Date Format Utilities
 * 
 * Converts between internal date format (YYYY-MM-DD) and URL format (DD-MM-YYYY)
 * Used for URL query parameters to keep URLs readable
 * All dates are in IST (Indian Standard Time, GMT+5:30) timezone
 */

/**
 * Converts YYYY-MM-DD format to DD-MM-YYYY format for URL parameters
 * @param date - Date string in YYYY-MM-DD format (IST timezone)
 * @returns Date string in DD-MM-YYYY format, or empty string if invalid
 */
export function formatDateToUrl(date: string): string {
  if (!date) return ""

  try {
    // Parse the date string (YYYY-MM-DD)
    const dateObj = new Date(date + "T00:00:00")
    
    // Check if date is valid
    if (isNaN(dateObj.getTime())) {
      return ""
    }

    // Extract day, month, year (4-digit year)
    const day = String(dateObj.getDate()).padStart(2, "0")
    const month = String(dateObj.getMonth() + 1).padStart(2, "0")
    const year = String(dateObj.getFullYear()).padStart(4, "0") // Full 4-digit year

    return `${day}-${month}-${year}`
  } catch (error) {
    return ""
  }
}

/**
 * Converts DD-MM-YYYY or DD-MM-YY format to YYYY-MM-DD format with validation
 * Supports both 4-digit (DD-MM-YYYY) and 2-digit year (DD-MM-YY) for backward compatibility
 * @param dateStr - Date string in DD-MM-YYYY or DD-MM-YY format (IST timezone)
 * @returns Date string in YYYY-MM-DD format, or null if invalid
 */
export function parseDateFromUrl(dateStr: string): string | null {
  if (!dateStr || typeof dateStr !== "string") {
    return null
  }

  try {
    // Match DD-MM-YYYY or DD-MM-YY format (supports both for backward compatibility)
    const match = dateStr.match(/^(\d{1,2})-(\d{1,2})-(\d{2,4})$/)
    if (!match) {
      return null
    }

    const [, dayStr, monthStr, yearStr] = match
    const day = parseInt(dayStr, 10)
    const month = parseInt(monthStr, 10)
    let year = parseInt(yearStr, 10)

    // Convert 2-digit year to 4-digit (assume 20xx for 00-99, but could be 1900-2099)
    // This provides backward compatibility with old URLs that used 2-digit years
    if (yearStr.length === 2) {
      // For years 00-30, assume 2000-2030, for 31-99 assume 1931-1999
      year = year <= 30 ? 2000 + year : 1900 + year
    }

    // Validate ranges
    if (month < 1 || month > 12) return null
    if (day < 1 || day > 31) return null

    // Create date object to validate (handles invalid dates like 31-02-2024)
    const dateObj = new Date(year, month - 1, day)
    
    // Check if date is valid (handles cases like 31 Feb)
    if (
      dateObj.getFullYear() !== year ||
      dateObj.getMonth() !== month - 1 ||
      dateObj.getDate() !== day
    ) {
      return null
    }

    // Format as YYYY-MM-DD
    const formattedYear = String(year).padStart(4, "0")
    const formattedMonth = String(month).padStart(2, "0")
    const formattedDay = String(day).padStart(2, "0")

    return `${formattedYear}-${formattedMonth}-${formattedDay}`
  } catch (error) {
    return null
  }
}

