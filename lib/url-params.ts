/**
 * URL Parameter Utilities
 * 
 * Helper functions for reading, writing, and validating URL query parameters
 */

import { ReadonlyURLSearchParams } from "next/navigation"

/**
 * Get a string parameter from URL search params
 * @param params - URLSearchParams object
 * @param key - Parameter key
 * @param defaultValue - Default value if not found or invalid
 * @returns Parameter value or default
 */
export function getStringParam(
  params: ReadonlyURLSearchParams | URLSearchParams,
  key: string,
  defaultValue: string = ""
): string {
  const value = params.get(key)
  return value !== null ? value : defaultValue
}

/**
 * Get a string parameter with validation against allowed values
 * @param params - URLSearchParams object
 * @param key - Parameter key
 * @param allowedValues - Array of allowed values
 * @param defaultValue - Default value if not found or invalid
 * @returns Valid parameter value or default
 */
export function getValidatedStringParam(
  params: ReadonlyURLSearchParams | URLSearchParams,
  key: string,
  allowedValues: readonly string[],
  defaultValue: string
): { value: string; isValid: boolean } {
  const value = params.get(key)
  if (value === null) {
    return { value: defaultValue, isValid: true }
  }
  const isValid = allowedValues.includes(value)
  return { value: isValid ? value : defaultValue, isValid }
}

/**
 * Get an array parameter from comma-separated string
 * @param params - URLSearchParams object
 * @param key - Parameter key
 * @param defaultValue - Default array if not found
 * @returns Array of values
 */
export function getArrayParam(
  params: ReadonlyURLSearchParams | URLSearchParams,
  key: string,
  defaultValue: string[] = []
): string[] {
  const value = params.get(key)
  if (value === null || value === "") {
    return defaultValue
  }
  // Split by comma and filter out empty strings
  return value.split(",").map((v) => v.trim()).filter((v) => v.length > 0)
}

/**
 * Get an array parameter with validation against allowed values
 * @param params - URLSearchParams object
 * @param key - Parameter key
 * @param allowedValues - Array of allowed values
 * @param defaultValue - Default array if not found or invalid
 * @returns Object with valid array and invalid items
 */
export function getValidatedArrayParam(
  params: ReadonlyURLSearchParams | URLSearchParams,
  key: string,
  allowedValues: readonly string[],
  defaultValue: string[] = []
): { value: string[]; invalidItems: string[] } {
  const rawArray = getArrayParam(params, key, defaultValue)
  const validItems: string[] = []
  const invalidItems: string[] = []

  rawArray.forEach((item) => {
    if (allowedValues.includes(item)) {
      validItems.push(item)
    } else {
      invalidItems.push(item)
    }
  })

  return {
    value: validItems.length > 0 ? validItems : defaultValue,
    invalidItems,
  }
}

/**
 * Get a number parameter from URL search params
 * @param params - URLSearchParams object
 * @param key - Parameter key
 * @param defaultValue - Default value if not found or invalid
 * @param min - Minimum allowed value (optional)
 * @param max - Maximum allowed value (optional)
 * @returns Parameter value or default
 */
export function getNumberParam(
  params: ReadonlyURLSearchParams | URLSearchParams,
  key: string,
  defaultValue: number,
  min?: number,
  max?: number
): number {
  const value = params.get(key)
  if (value === null) {
    return defaultValue
  }

  const num = parseInt(value, 10)
  if (isNaN(num)) {
    return defaultValue
  }

  if (min !== undefined && num < min) {
    return defaultValue
  }

  if (max !== undefined && num > max) {
    return defaultValue
  }

  return num
}

/**
 * Build URL search params object from a record
 * Only includes non-empty values
 * @param params - Record of parameter key-value pairs
 * @returns URLSearchParams object
 */
export function buildSearchParams(params: Record<string, string | string[] | null | undefined>): URLSearchParams {
  const searchParams = new URLSearchParams()

  Object.entries(params).forEach(([key, value]) => {
    if (value === null || value === undefined || value === "") {
      return // Skip empty values
    }

    if (Array.isArray(value)) {
      if (value.length > 0) {
        searchParams.set(key, value.join(","))
      }
    } else {
      searchParams.set(key, value)
    }
  })

  return searchParams
}

/**
 * Check if a UUID is valid
 * @param uuid - UUID string to validate
 * @returns True if valid UUID format
 */
export function isValidUUID(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  return uuidRegex.test(uuid)
}

