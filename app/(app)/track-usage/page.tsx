"use client"

import { useEffect, useState, useRef } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Settings, Save, Pencil, ListFilter, Eye, Trash2, Search, Download, Upload, Wifi } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { Checkbox } from "@/components/ui/checkbox"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip"
import { getTodayDate } from "@/lib/missing-data-checker"
import { DataUsageModal } from "@/components/track-usage/data-usage-modal"
import { DataUsageSection } from "@/components/track-usage/data-usage-section"
import { BatterySection } from "@/components/track-usage/battery-section"
import { BatteryModal } from "@/components/track-usage/battery-modal"
import { WeeklyStorageSection } from "@/components/track-usage/weekly-storage-section"
import { WeeklyStorageModal } from "@/components/track-usage/weekly-storage-modal"

interface App {
  id: string // Database uses 'id' as primary key, not 'app_id'
  app_name: string
  package_name: string | null
  category: string
  icon_url: string | null
  is_default_tracking: boolean
  is_active: boolean
}

interface SlotData {
  screen_minutes: number
  opens: number
  notifications: number
}

interface UsageData {
  [appId: string]: {
    [slot: number]: SlotData
  }
}

interface BackupData {
  date: string // DD-MM-YYYY format (for storage key)
  dateISO: string // YYYY-MM-DD format (for app logic)
  usageData: UsageData // All slot data for all apps
  selectedAppIds: string[] // Array of selected app IDs
  phoneUnlocks: number // Phone unlocks count
  backupTimestamp: number // Unix timestamp when backup was created
  lastUpdatedTimestamp: number // Unix timestamp of last update
  version: string // Backup version for compatibility
}

interface BackupMetadata {
  date: string // DD-MM-YYYY format
  dateISO: string // YYYY-MM-DD format
  backupTimestamp: number
  lastUpdatedTimestamp: number
  formattedBackupTime: string // Human-readable backup time
  formattedUpdateTime: string // Human-readable update time
}

export default function TrackUsagePage() {
  const [selectedDate, setSelectedDate] = useState(getTodayDate())
  const [allApps, setAllApps] = useState<App[]>([])
  const [selectedAppIds, setSelectedAppIds] = useState<Set<string>>(new Set())
  const [tempSelectedAppIds, setTempSelectedAppIds] = useState<Set<string>>(new Set())
  const [usageData, setUsageData] = useState<UsageData>({})
  const [phoneUnlocks, setPhoneUnlocks] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [isDataFromDatabase, setIsDataFromDatabase] = useState(false)
  const [isEditingEnabled, setIsEditingEnabled] = useState(false)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [appToRemove, setAppToRemove] = useState<string | null>(null)
  const [showRemoveWarning, setShowRemoveWarning] = useState(false)
  const [isChangingDate, setIsChangingDate] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [isRestoreDialogOpen, setIsRestoreDialogOpen] = useState(false)
  const [currentDateBackup, setCurrentDateBackup] = useState<BackupMetadata | null>(null)
  const [hasDataChangedSinceBackup, setHasDataChangedSinceBackup] = useState(false)
  const [isDataUsageModalOpen, setIsDataUsageModalOpen] = useState(false)
  const [isBatteryModalOpen, setIsBatteryModalOpen] = useState(false)
  const [isWeeklyStorageModalOpen, setIsWeeklyStorageModalOpen] = useState(false)
  const [currentLifeDayId, setCurrentLifeDayId] = useState<string | null>(null)
  const [dataUsageRefreshKey, setDataUsageRefreshKey] = useState(0)
  const [batteryRefreshKey, setBatteryRefreshKey] = useState(0)
  const [storageRefreshKey, setStorageRefreshKey] = useState(0)
  const isRestoringRef = useRef(false)
  const { toast } = useToast()
  const supabase = createBrowserClient()

  const slots = Array.from({ length: 24 }, (_, i) => i)

  const selectedApps = allApps.filter((app) => selectedAppIds.has(app.id))

  // Date conversion helper functions
  const formatDateForStorage = (dateISO: string): string => {
    // Convert YYYY-MM-DD to DD-MM-YYYY
    const [year, month, day] = dateISO.split("-")
    return `${day}-${month}-${year}`
  }

  const parseDateFromStorage = (dateStr: string): string => {
    // Convert DD-MM-YYYY to YYYY-MM-DD
    const [day, month, year] = dateStr.split("-")
    return `${year}-${month}-${day}`
  }

  const getBackupKey = (dateISO: string): string => {
    const storageDate = formatDateForStorage(dateISO)
    return `lifeos-android-usage-backup-${storageDate}`
  }

  // Format timestamp to human-readable date/time
  const formatTimestamp = (timestamp: number): string => {
    const date = new Date(timestamp)
    return date.toLocaleString("en-US", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
  }

  // Format slot time in 12-hour format
  const formatSlotTime = (slot: number): string => {
    const nextSlot = (slot + 1) % 24
    
    const formatHour = (hour: number): string => {
      if (hour === 0) return "12:00 AM"
      if (hour === 12) return "12:00 PM"
      if (hour < 12) return `${hour}:00 AM`
      return `${hour - 12}:00 PM`
    }

    const startTime = formatHour(slot)
    const endTime = formatHour(nextSlot)
    
    return `${startTime} (${startTime} - ${endTime})`
  }

  useEffect(() => {
    fetchApps()
  }, [])

  useEffect(() => {
    loadDataForDate()
  }, [selectedDate])

  // Update currentDateBackup when selectedDate changes
  useEffect(() => {
    try {
      const backup = getBackupData(selectedDate)
      if (backup) {
        setCurrentDateBackup({
          date: backup.date,
          dateISO: backup.dateISO,
          backupTimestamp: backup.backupTimestamp,
          lastUpdatedTimestamp: backup.lastUpdatedTimestamp,
          formattedBackupTime: formatTimestamp(backup.backupTimestamp),
          formattedUpdateTime: formatTimestamp(backup.lastUpdatedTimestamp),
        })
        // Reset change tracking when date changes
        setHasDataChangedSinceBackup(false)
      } else {
        setCurrentDateBackup(null)
        setHasDataChangedSinceBackup(false)
      }
    } catch (error) {
      console.error("Error loading backup metadata:", error)
      setCurrentDateBackup(null)
      setHasDataChangedSinceBackup(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate])

  // Track changes to usageData, selectedAppIds, phoneUnlocks, and editing state
  useEffect(() => {
    if (isEditingEnabled) {
      setHasDataChangedSinceBackup(true)
    }
  }, [usageData, selectedAppIds, phoneUnlocks, isEditingEnabled])

  const loadDataForDate = async () => {
    // Skip loading if we're restoring from backup
    if (isRestoringRef.current) {
      isRestoringRef.current = false
      return
    }

    setIsChangingDate(true)
    setIsLoading(true)

    setUsageData({})
    setPhoneUnlocks(0)
    setIsDataFromDatabase(false)
    setIsEditingEnabled(false)
      setCurrentLifeDayId(null)

    try {
      const user = (await supabase.auth.getUser()).data.user
      if (!user) {
        return
      }

      // Helper function to fetch default tracking apps from database
      const fetchDefaultAppIds = async () => {
        const { data: defaultApps, error: defaultError } = await supabase
          .from("android_tracked_apps")
          .select("id")
          .eq("user_id", user.id)
          .eq("is_active", true)
          .eq("is_default_tracking", true)
        
        if (defaultError) {
          console.error("Error fetching default apps:", defaultError)
          return new Set<string>()
        }
        
        return new Set(defaultApps?.map((app) => app.id) || [])
      }

      const { data: dayData, error: dayError } = await supabase
        .from("life_days")
        .select("*")
        .eq("user_id", user.id)
        .eq("date", selectedDate)
        .single()

      if (dayError && dayError.code !== "PGRST116") {
        console.error("Error fetching day data:", dayError)
        const defaultAppIds = await fetchDefaultAppIds()
        setSelectedAppIds(defaultAppIds)
        setCurrentLifeDayId(null)
        return
      }

      if (dayData) {
        const { data: usageSlotsData, error: usageError } = await supabase
          .from("android_usage_slots")
          .select("*")
          .eq("life_day_id", dayData.id)

        if (usageError) {
          console.error("Error fetching usage slots:", usageError)
          const defaultAppIds = await fetchDefaultAppIds()
          setSelectedAppIds(defaultAppIds)
          return
        }

        const loadedUsageData: UsageData = {}
        const loadedAppIds = new Set<string>()
        const appHasData = new Map<string, boolean>() // Track if each app has actual data
        let hasActualData = false // Track if there's any non-zero data globally

        usageSlotsData?.forEach((slot) => {
          const appId = slot.app_id
          const screenMinutes = slot.screen_minutes || 0
          const opens = slot.opens || 0
          const notifications = slot.notifications || 0
          
          // Check if this slot has any actual data (non-zero values)
          const slotHasData = screenMinutes > 0 || opens > 0 || notifications > 0
          
          if (slotHasData) {
            hasActualData = true
            appHasData.set(appId, true)
            loadedAppIds.add(appId) // Only add app if it has at least one slot with data
          }

          // Store all slot data, but only include app in loadedAppIds if it has actual data
          if (!loadedUsageData[appId]) {
            loadedUsageData[appId] = {}
          }

          loadedUsageData[appId][slot.slot_index] = {
            screen_minutes: screenMinutes,
            opens: opens,
            notifications: notifications,
          }
        })
        
        // Only include apps that have at least one slot with actual data
        // Also include slot data only for apps with actual data
        const filteredUsageData: UsageData = {}
        loadedAppIds.forEach((appId) => {
          if (appHasData.get(appId)) {
            filteredUsageData[appId] = loadedUsageData[appId]
          }
        })

        // If day data exists but has no usage slots OR all slots have zero data,
        // use default tracking apps (like initial state)
        if (loadedAppIds.size === 0 || !hasActualData) {
          const defaultAppIds = await fetchDefaultAppIds()
          setSelectedAppIds(defaultAppIds)
          setUsageData({})
          // No actual usage data, so treat as new/initial state
          setIsDataFromDatabase(false)
          setIsEditingEnabled(false)
        } else {
        setSelectedAppIds(loadedAppIds)
          setUsageData(filteredUsageData) // Only include apps with actual data
          // Usage data exists, so mark as from database (will need to enable edit)
        setIsDataFromDatabase(true)
        setIsEditingEnabled(false)
        }

        setPhoneUnlocks(dayData.phone_unlocks || 0)
        setCurrentLifeDayId(dayData.id)
      } else {
        // No day data exists, use default tracking apps
        const defaultAppIds = await fetchDefaultAppIds()
        setSelectedAppIds(defaultAppIds)
        setCurrentLifeDayId(null)
      }
    } catch (error) {
      console.error("Error in loadDataForDate:", error)
      try {
        const user = (await supabase.auth.getUser()).data.user
        if (user) {
          const { data: defaultApps } = await supabase
            .from("android_tracked_apps")
            .select("id")
            .eq("user_id", user.id)
            .eq("is_active", true)
            .eq("is_default_tracking", true)
          
          const defaultAppIds = new Set(defaultApps?.map((app) => app.id) || [])
          setSelectedAppIds(defaultAppIds)
        }
      } catch (fetchError) {
        console.error("Error fetching default apps in catch:", fetchError)
      }
    } finally {
      setIsLoading(false)
      setIsChangingDate(false)
    }
  }

  const fetchApps = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from("android_tracked_apps")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .order("app_name")

      if (error) throw error

      const apps = data || []
      const defaultTrackingApps = apps.filter((app) => app.is_default_tracking)

      setAllApps(apps)

      // Only set default apps if no apps are currently selected
      // This prevents overriding apps loaded from database in loadDataForDate
      setSelectedAppIds((prev) => {
        if (prev.size === 0) {
          const defaultAppIds = defaultTrackingApps.map((app) => app.id)
          return new Set(defaultAppIds)
        }
        return prev
      })
    } catch (error) {
      console.error("Error fetching apps:", error)
      toast({
        title: "Error",
        description: "Failed to load apps",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleAppToggle = (appId: string, checked: boolean) => {
    setTempSelectedAppIds((prev) => {
      const newSet = new Set(prev)
      if (checked) {
        newSet.add(appId)
      } else {
        newSet.delete(appId)
      }
      return newSet
    })
  }

  const handleConfirmSelection = () => {
    const removed: string[] = []
    selectedAppIds.forEach((appId) => {
      if (!tempSelectedAppIds.has(appId)) {
        if (usageData[appId]) {
          const hasData = Object.values(usageData[appId]).some(
            (slot) => slot.screen_minutes > 0 || slot.opens > 0 || slot.notifications > 0,
          )
          if (hasData) {
            removed.push(appId)
          }
        }
      }
    })

    if (removed.length > 0) {
      setAppToRemove(removed[0])
      setShowRemoveWarning(true)
    } else {
      applySelection()
    }
  }

  const applySelection = () => {
    setSelectedAppIds(new Set(tempSelectedAppIds))
    setUsageData((prevData) => {
      const newData = { ...prevData }
      Object.keys(newData).forEach((appId) => {
        if (!tempSelectedAppIds.has(appId)) {
          delete newData[appId]
        }
      })
      return newData
    })
    setIsDialogOpen(false)
    setShowRemoveWarning(false)
  }

  const handleDialogOpen = (open: boolean) => {
    if (open) {
      setTempSelectedAppIds(new Set(selectedAppIds))
      setSearchQuery("") // Reset search when opening modal
    }
    setIsDialogOpen(open)
  }

  // Filter and sort apps for the modal
  const filteredAndSortedApps = allApps
    .filter((app) => {
      if (!searchQuery) return true
      const query = searchQuery.toLowerCase()
      const appName = app.app_name?.toLowerCase() || ""
      const packageName = app.package_name?.toLowerCase() || ""
      return appName.includes(query) || packageName.includes(query)
    })
    .sort((a, b) => a.app_name.localeCompare(b.app_name))

  const defaultApps = filteredAndSortedApps.filter((app) => app.is_default_tracking)
  const otherApps = filteredAndSortedApps.filter((app) => !app.is_default_tracking)

  // Helper function to chunk array into rows
  const chunkArray = <T,>(array: T[], size: number): T[][] => {
    const chunks: T[][] = []
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size))
    }
    return chunks
  }

  // Create combined grid rows: each row has 5 columns (3 other apps + 2 default apps)
  const createGridRows = () => {
    const rows: Array<{
      otherApps: (typeof otherApps[0] | null)[]
      defaultApps: (typeof defaultApps[0] | null)[]
    }> = []
    
    const otherAppsRows = chunkArray(otherApps, 3) // 3 columns for other apps
    const defaultAppsRows = chunkArray(defaultApps, 2) // 2 columns for default apps
    const maxRows = Math.max(otherAppsRows.length, defaultAppsRows.length, 4) // Minimum 4 rows
    
    for (let i = 0; i < maxRows; i++) {
      rows.push({
        otherApps: otherAppsRows[i] || [],
        defaultApps: defaultAppsRows[i] || [],
      })
    }
    return rows
  }
  
  const gridRows = createGridRows()

  const updateSlotData = (appId: string, slot: number, field: keyof SlotData, value: string) => {
    // Handle empty string, null, or undefined (user cleared the field)
    if (value === "" || value === null || value === undefined || value.trim() === "") {
      setUsageData((prev) => {
        const updatedData = { ...prev }
        
        // Initialize app if it doesn't exist
        if (!updatedData[appId]) {
          updatedData[appId] = {}
        }
        
        // Initialize slot if it doesn't exist
        if (!updatedData[appId][slot]) {
          updatedData[appId][slot] = { screen_minutes: 0, opens: 0, notifications: 0 }
        }
        
        // Set the field to 0
        updatedData[appId][slot] = {
          ...updatedData[appId][slot],
          [field]: 0,
        }
        
        // If all fields are now 0, remove the slot entry to keep it clean
        const slotData = updatedData[appId][slot]
        if (
          slotData.screen_minutes === 0 &&
          slotData.opens === 0 &&
          slotData.notifications === 0
        ) {
          delete updatedData[appId][slot]
          
          // If app has no slots left, remove the app entry too
          if (Object.keys(updatedData[appId]).length === 0) {
            delete updatedData[appId]
          }
        }

        return updatedData
      })
      return
    }

    // Handle numeric input
    const numValue = Number.parseInt(value)

    // Validate
    if (isNaN(numValue)) return
    if (field === "screen_minutes" && (numValue < 0 || numValue > 60)) return
    if ((field === "opens" || field === "notifications") && numValue < 0) return
    if ((field === "opens" || field === "notifications") && !Number.isInteger(Number.parseFloat(value)))
      return

    setUsageData((prev) => {
      const updatedData = {
        ...prev,
        [appId]: {
          ...prev[appId],
          [slot]: {
            ...(prev[appId]?.[slot] || { screen_minutes: 0, opens: 0, notifications: 0 }),
            [field]: numValue,
          },
        },
      }

      return updatedData
    })
  }

  const calculateTotals = () => {
    let totalScreen = 0
    let totalOpens = 0
    let totalNotifications = 0

    Object.values(usageData).forEach((appData) => {
      Object.values(appData).forEach((slotData) => {
        totalScreen += slotData.screen_minutes || 0
        totalOpens += slotData.opens || 0
        totalNotifications += slotData.notifications || 0
      })
    })

    return { totalScreen, totalOpens, totalNotifications }
  }

  const calculateAppTotals = (appId: string) => {
    let totalScreen = 0
    let totalOpens = 0
    let totalNotifications = 0

    if (usageData[appId]) {
      Object.values(usageData[appId]).forEach((slotData) => {
        totalScreen += slotData.screen_minutes || 0
        totalOpens += slotData.opens || 0
        totalNotifications += slotData.notifications || 0
      })
    }

    return { totalScreen, totalOpens, totalNotifications }
  }

  const generateJSON = () => {
    const appList = selectedApps.map((app) => ({
      app_name: app.app_name,
      package_name: app.package_name,
      category: app.category,
      slots: slots.map((slot) => {
        const slotData = usageData[app.id]?.[slot]
        return {
          slot_index: slot,
          screen_minutes: slotData?.screen_minutes || 0,
          opens: slotData?.opens || 0,
          notifications: slotData?.notifications || 0,
        }
      }),
    }))

    return JSON.stringify(
      {
        date: selectedDate,
        phone_unlocks: phoneUnlocks,
        apps: appList,
      },
      null,
      2,
    )
  }

  const handleSave = async () => {
    setIsLoading(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const { data: dayData, error: dayError } = await supabase
        .from("life_days")
        .select("id")
        .eq("user_id", user.id)
        .eq("date", selectedDate)
        .maybeSingle()

      let lifeDayId: string

      if (dayError || !dayData) {
        const { data: newDay, error: createError } = await supabase
          .from("life_days")
          .insert([{ user_id: user.id, date: selectedDate, phone_unlocks: phoneUnlocks }])
          .select()
          .single()

        if (createError) {
          throw createError
        }
        lifeDayId = newDay.id
      } else {
        lifeDayId = dayData.id
        const { error: updateError } = await supabase
          .from("life_days")
          .update({ phone_unlocks: phoneUnlocks })
          .eq("id", lifeDayId)

        if (updateError) {
          throw updateError
      }
      }

      // First, get all existing slots for this day to clean up zeros
      const { data: existingSlots } = await supabase
        .from("android_usage_slots")
        .select("id, app_id, slot_index")
        .eq("life_day_id", lifeDayId)

      const slotsWithData = new Set<string>() // Track slots we're saving with data

      // Save only slots with actual data (non-zero values)
      for (const appId of Object.keys(usageData)) {
        // Find the app to get app_name (required by database schema)
        const app = allApps.find((a) => a.id === appId)
        if (!app) {
          throw new Error(`App with id ${appId} not found`)
        }

        for (const slotIndex of Object.keys(usageData[appId])) {
          const slotData = usageData[appId][Number.parseInt(slotIndex)]
          const slot = Number.parseInt(slotIndex)
          const slotKey = `${appId}-${slot}`

          // Check if this slot has actual data (non-zero values)
          const hasData = 
            (slotData.screen_minutes || 0) > 0 ||
            (slotData.opens || 0) > 0 ||
            (slotData.notifications || 0) > 0

          if (hasData) {
            // Save slots with data
            slotsWithData.add(slotKey)

            // Use column names format (same as import component)
            // Include app_name as it's still required (NOT NULL) in the schema
            const upsertPayload = {
              user_id: user.id,
              life_day_id: lifeDayId,
              app_id: appId,
              app_name: app.app_name, // Required: app_name column is still NOT NULL
              slot_index: slot,
              screen_minutes: slotData.screen_minutes,
              opens: slotData.opens,
              notifications: slotData.notifications,
            }
            
            const { error: upsertError } = await supabase
              .from("android_usage_slots")
              .upsert(upsertPayload, {
                onConflict: "life_day_id,app_id,slot_index",
              })
              .select()

            if (upsertError) {
              throw upsertError
        }
      }
        }
      }

      // Delete slots that are now zero or removed (clean up old data)
      // This includes:
      // 1. Slots in usageData that are now zero
      // 2. Slots in DB that are not in selectedAppIds (app was deselected)
      // 3. Slots in DB that exist but are not in slotsWithData (were cleared to zero)
      if (existingSlots && existingSlots.length > 0) {
        const slotsToDeleteIds: string[] = []
        const selectedAppIdsSet = new Set(selectedAppIds)
        
        existingSlots.forEach((slot) => {
          const slotKey = `${slot.app_id}-${slot.slot_index}`
          const shouldDelete = 
            // Delete if it's not in our current data with values
            !slotsWithData.has(slotKey) ||
            // OR if the app is no longer selected
            !selectedAppIdsSet.has(slot.app_id)
          
          if (shouldDelete) {
            slotsToDeleteIds.push(slot.id)
          }
        })

        if (slotsToDeleteIds.length > 0) {
          const { error: deleteError } = await supabase
            .from("android_usage_slots")
            .delete()
            .in("id", slotsToDeleteIds)

          if (deleteError) {
            throw deleteError
          }
        }
      }

      // Update lifeDayId in state if it was just created
      if (!currentLifeDayId) {
        setCurrentLifeDayId(lifeDayId)
      }

      // Small delay to ensure database transaction is committed
      await new Promise((resolve) => setTimeout(resolve, 100))
      
      // Reload data from database to sync state
      await loadDataForDate()

      toast({
        title: "Success",
        description: "Usage data saved successfully",
      })
    } catch (error) {
      console.error("Error saving usage data:", error)

      const errorMessage =
        error instanceof Error
          ? error.message
          : typeof error === "object" && error !== null && "message" in error
            ? String(error.message)
            : "Failed to save usage data"

      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const clearData = async () => {
    if (confirm("Are you sure you want to clear all entered data for this date?")) {
      // Clear local state
      setUsageData({})
      setPhoneUnlocks(0)
      
      // Reset to default tracking apps if we had database data
      if (isDataFromDatabase) {
        try {
          const user = (await supabase.auth.getUser()).data.user
          if (user) {
            const { data: defaultApps } = await supabase
              .from("android_tracked_apps")
              .select("id")
              .eq("user_id", user.id)
              .eq("is_active", true)
              .eq("is_default_tracking", true)
            
            const defaultAppIds = new Set(defaultApps?.map((app) => app.id) || [])
            setSelectedAppIds(defaultAppIds)
          }
        } catch (error) {
          console.error("Error fetching default apps in clearData:", error)
        }
      }
      
      // Reset data flags
      setIsDataFromDatabase(false)
      setIsEditingEnabled(false)
      
      toast({
        title: "Cleared",
        description: "All data cleared for this date",
      })
    }
  }

  const copyJSON = () => {
    navigator.clipboard.writeText(generateJSON())
    toast({
      title: "Copied",
      description: "JSON copied to clipboard",
    })
  }

  // Backup functions
  const checkBackupExists = (dateISO: string): boolean => {
    try {
      const key = getBackupKey(dateISO)
      const backup = localStorage.getItem(key)
      return backup !== null
    } catch (error) {
      console.error("Error checking backup existence:", error)
      return false
    }
  }

  const getBackupData = (dateISO: string): BackupData | null => {
    try {
      const key = getBackupKey(dateISO)
      const backupStr = localStorage.getItem(key)
      if (!backupStr) return null

      const backup: BackupData = JSON.parse(backupStr)
      
      // Validate backup structure
      if (
        !backup.date ||
        !backup.dateISO ||
        !backup.usageData ||
        !Array.isArray(backup.selectedAppIds) ||
        typeof backup.phoneUnlocks !== "number" ||
        typeof backup.backupTimestamp !== "number"
      ) {
        throw new Error("Invalid backup data structure")
      }

      return backup
    } catch (error) {
      console.error("Error getting backup data:", error)
      toast({
        title: "Error",
        description: "Failed to load backup data. Backup may be corrupted.",
        variant: "destructive",
      })
      return null
    }
  }

  const backupCurrentData = () => {
    try {
      const storageDate = formatDateForStorage(selectedDate)
      const existingBackup = getBackupData(selectedDate)
      const now = Date.now()
      const isUpdate = existingBackup !== null

      const backupData: BackupData = {
        date: storageDate,
        dateISO: selectedDate,
        usageData: { ...usageData },
        selectedAppIds: Array.from(selectedAppIds),
        phoneUnlocks: phoneUnlocks,
        backupTimestamp: isUpdate ? existingBackup.backupTimestamp : now,
        lastUpdatedTimestamp: now,
        version: "1.0",
      }

      const key = getBackupKey(selectedDate)
      localStorage.setItem(key, JSON.stringify(backupData))

      // Update currentDateBackup state
      setCurrentDateBackup({
        date: storageDate,
        dateISO: selectedDate,
        backupTimestamp: backupData.backupTimestamp,
        lastUpdatedTimestamp: now,
        formattedBackupTime: formatTimestamp(backupData.backupTimestamp),
        formattedUpdateTime: formatTimestamp(now),
      })

      // Mark that data hasn't changed since backup
      setHasDataChangedSinceBackup(false)

      toast({
        title: isUpdate ? "Backup Updated" : "Backup Saved",
        description: isUpdate
          ? `Backup updated at ${formatTimestamp(now)}`
          : `Backup saved at ${formatTimestamp(now)}`,
      })
    } catch (error: any) {
      console.error("Error backing up data:", error)
      if (error.name === "QuotaExceededError" || error.code === 22) {
        toast({
          title: "Error",
          description: "Storage quota exceeded. Please delete old backups.",
          variant: "destructive",
        })
      } else {
        toast({
          title: "Error",
          description: "Failed to save backup. Please try again.",
          variant: "destructive",
        })
      }
    }
  }

  // Restore functions
  const getBackupForCurrentDate = (): BackupData | null => {
    return getBackupData(selectedDate)
  }

  const restoreFromBackup = (backupData: BackupData) => {
    try {
      // Check if current data exists and warn user
      const hasCurrentData =
        Object.keys(usageData).length > 0 ||
        phoneUnlocks > 0 ||
        selectedAppIds.size > 0

      if (hasCurrentData) {
        const confirmed = confirm(
          "This will overwrite your current data. Are you sure you want to continue?",
        )
        if (!confirmed) return
      }

      // Set flag to prevent loadDataForDate from clearing data
      isRestoringRef.current = true

      // Restore data
      // If date is different, set it first (this will trigger loadDataForDate, but we'll skip it)
      if (backupData.dateISO !== selectedDate) {
        setSelectedDate(backupData.dateISO)
      }
      
      // Restore all data immediately (React will batch these updates)
      setUsageData({ ...backupData.usageData })
      setSelectedAppIds(new Set(backupData.selectedAppIds))
      setPhoneUnlocks(backupData.phoneUnlocks)
      setIsDataFromDatabase(false)
      setIsEditingEnabled(false)
      // Reset change tracking since we just restored
      setHasDataChangedSinceBackup(false)

      toast({
        title: "Restored",
        description: `Backup from ${backupData.date} restored successfully`,
      })
    } catch (error) {
      console.error("Error restoring backup:", error)
      isRestoringRef.current = false
      toast({
        title: "Error",
        description: "Failed to restore backup. Please try again.",
        variant: "destructive",
      })
    }
  }

  // Delete backup function
  const deleteBackup = (dateISO: string) => {
    try {
      const key = getBackupKey(dateISO)
      localStorage.removeItem(key)

      // Update currentDateBackup state if deleting current date's backup
      if (dateISO === selectedDate) {
        setCurrentDateBackup(null)
      }

      toast({
        title: "Deleted",
        description: "Backup deleted successfully",
      })
    } catch (error) {
      console.error("Error deleting backup:", error)
      toast({
        title: "Error",
        description: "Failed to delete backup. Please try again.",
        variant: "destructive",
      })
    }
  }

  const totals = calculateTotals()

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Track Android Usage</h1>
        <div className="flex items-center gap-2">
          <Label htmlFor="date-picker">Date:</Label>
          <Input
            id="date-picker"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            max={getTodayDate()}
            className="w-[180px]"
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Phone Usage Metrics</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center gap-4">
            <Label htmlFor="phone-unlocks">Phone Unlocks:</Label>
            <Input
              id="phone-unlocks"
              type="number"
              disabled={isDataFromDatabase && !isEditingEnabled}
              value={phoneUnlocks === 0 ? "" : phoneUnlocks}
              onChange={(e) => {
                const value = e.target.value === "" ? 0 : Number.parseInt(e.target.value)
                if (value >= 0) setPhoneUnlocks(value)
              }}
              placeholder="0"
              className="w-32 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="text-sm text-muted-foreground">Total times phone was unlocked today</span>
          </div>

        </CardContent>
      </Card>

      {/* Data Usage Tracking Section */}
      <DataUsageSection
        selectedDate={selectedDate}
        lifeDayId={currentLifeDayId}
        allApps={allApps}
        refreshKey={dataUsageRefreshKey}
        onTrackDataUsage={async () => {
          // Ensure life_day exists before opening modal
          if (!currentLifeDayId) {
            try {
              const {
                data: { user },
              } = await supabase.auth.getUser()
              if (!user) return

              const { data: dayData } = await supabase
                .from("life_days")
                .select("id")
                .eq("user_id", user.id)
                .eq("date", selectedDate)
                .maybeSingle()

              if (dayData) {
                setCurrentLifeDayId(dayData.id)
              } else {
                // Create new day record
                const { data: newDay, error: createError } = await supabase
                  .from("life_days")
                  .insert([{ user_id: user.id, date: selectedDate, phone_unlocks: 0 }])
                  .select()
                  .single()

                if (createError) {
                  toast({
                    title: "Error",
                    description: "Failed to create day record. Please save usage data first.",
                    variant: "destructive",
                  })
                  return
                }
                setCurrentLifeDayId(newDay.id)
              }
            } catch (error) {
              console.error("Error ensuring day record:", error)
              toast({
                title: "Error",
                description: "Failed to prepare data usage tracking",
                variant: "destructive",
              })
              return
            }
          }
          setIsDataUsageModalOpen(true)
        }}
      />

      {/* Battery Tracking Section */}
      <BatterySection
        selectedDate={selectedDate}
        lifeDayId={currentLifeDayId}
        allApps={allApps}
        refreshKey={batteryRefreshKey}
        onTrackBattery={async () => {
          // Ensure life_day exists before opening modal
          if (!currentLifeDayId) {
            try {
              const {
                data: { user },
              } = await supabase.auth.getUser()
              if (!user) return

              const { data: dayData } = await supabase
                .from("life_days")
                .select("id")
                .eq("user_id", user.id)
                .eq("date", selectedDate)
                .maybeSingle()

              if (dayData) {
                setCurrentLifeDayId(dayData.id)
              } else {
                // Create new day record
                const { data: newDay, error: createError } = await supabase
                  .from("life_days")
                  .insert([{ user_id: user.id, date: selectedDate, phone_unlocks: 0 }])
                  .select()
                  .single()

                if (createError) {
                  toast({
                    title: "Error",
                    description: "Failed to create day record. Please save usage data first.",
                    variant: "destructive",
                  })
                  return
                }
                setCurrentLifeDayId(newDay.id)
              }
            } catch (error) {
              console.error("Error ensuring day record:", error)
              toast({
                title: "Error",
                description: "Failed to prepare battery tracking",
                variant: "destructive",
              })
              return
            }
          }
          setIsBatteryModalOpen(true)
        }}
      />

      {/* Weekly Storage Tracking Section */}
      <WeeklyStorageSection
        selectedDate={selectedDate}
        allApps={allApps}
        refreshKey={storageRefreshKey}
        onTrackStorage={() => {
          setIsWeeklyStorageModalOpen(true)
        }}
      />

      {/* Action Buttons Row - Between sections, aligned right */}
      <div className="flex justify-end items-center gap-3 flex-wrap">
        <TooltipProvider>
            {isDataFromDatabase && !isEditingEnabled && (
            <Tooltip>
              <TooltipTrigger asChild>
              <Button onClick={() => setIsEditingEnabled(true)} variant="outline">
                <Pencil className="mr-2 h-4 w-4" />
                Enable Edit
              </Button>
              </TooltipTrigger>
            </Tooltip>
          )}

          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <Button
                  variant="outline"
                  disabled={isDataFromDatabase && !isEditingEnabled}
                  onClick={() => handleDialogOpen(true)}
                >
              <ListFilter className="mr-2 h-4 w-4" />
              Select Apps ({selectedApps.length})
            </Button>
              </div>
            </TooltipTrigger>
            {isDataFromDatabase && !isEditingEnabled && (
              <TooltipContent>
                <p>Enable editing to select apps</p>
              </TooltipContent>
            )}
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <Button
                  onClick={handleSave}
                  disabled={isLoading || (isDataFromDatabase && !isEditingEnabled)}
                >
              <Save className="mr-2 h-4 w-4" />
              {isLoading ? "Saving..." : "Save to Database"}
            </Button>
              </div>
            </TooltipTrigger>
            {(isLoading || (isDataFromDatabase && !isEditingEnabled)) && (
              <TooltipContent>
                <p>{isLoading ? "Saving..." : "Enable editing first"}</p>
              </TooltipContent>
            )}
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <Button
                  onClick={backupCurrentData}
                  variant="outline"
                  disabled={
                    (isDataFromDatabase && !isEditingEnabled) ||
                    (currentDateBackup !== null && !hasDataChangedSinceBackup)
                  }
                >
                  <Download className="mr-2 h-4 w-4" />
                  Backup to Local
            </Button>
              </div>
            </TooltipTrigger>
            {((isDataFromDatabase && !isEditingEnabled) ||
              (currentDateBackup !== null && !hasDataChangedSinceBackup)) && (
              <TooltipContent>
                <p>
                  {isDataFromDatabase && !isEditingEnabled
                    ? "Enable editing first"
                    : "No changes to backup"}
                </p>
              </TooltipContent>
            )}
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <Button
                  onClick={() => setIsRestoreDialogOpen(true)}
                  variant="outline"
                  disabled={!currentDateBackup || (isDataFromDatabase && !isEditingEnabled)}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Restore from Backup
                </Button>
              </div>
            </TooltipTrigger>
            {(!currentDateBackup || (isDataFromDatabase && !isEditingEnabled)) && (
              <TooltipContent>
                <p>
                  {!currentDateBackup
                    ? "No backup available for this date"
                    : "Enable editing first"}
                </p>
              </TooltipContent>
            )}
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <Button
                  onClick={clearData}
                  variant="destructive"
                  disabled={isDataFromDatabase && !isEditingEnabled}
                >
              <Trash2 className="mr-2 h-4 w-4" />
              Clear Data
            </Button>
          </div>
            </TooltipTrigger>
            {isDataFromDatabase && !isEditingEnabled && (
              <TooltipContent>
                <p>Enable editing first</p>
              </TooltipContent>
            )}
          </Tooltip>

        </TooltipProvider>
      </div>

      <DataUsageModal
        open={isDataUsageModalOpen}
        onOpenChange={setIsDataUsageModalOpen}
        selectedDate={selectedDate}
        allApps={allApps}
        lifeDayId={currentLifeDayId}
        onSaveComplete={() => {
          // Refresh data usage section
          setDataUsageRefreshKey((prev) => prev + 1)
        }}
      />

      <BatteryModal
        open={isBatteryModalOpen}
        onOpenChange={setIsBatteryModalOpen}
        selectedDate={selectedDate}
        lifeDayId={currentLifeDayId}
        allApps={allApps}
        onSaveComplete={() => {
          // Refresh battery section
          setBatteryRefreshKey((prev) => prev + 1)
        }}
      />

      <WeeklyStorageModal
        open={isWeeklyStorageModalOpen}
        onOpenChange={setIsWeeklyStorageModalOpen}
        selectedDate={selectedDate}
        allApps={allApps}
        onSaveComplete={() => {
          // Refresh storage section
          setStorageRefreshKey((prev) => prev + 1)
        }}
      />

      <Dialog open={isDialogOpen} onOpenChange={handleDialogOpen}>
        <DialogContent className="max-w-[70vw] w-full max-h-[85vh]">
          <DialogHeader>
            <DialogTitle>Select Apps to Track</DialogTitle>
            <DialogDescription>Choose which apps you want to track usage for today</DialogDescription>
          </DialogHeader>
          
          {/* Search Input */}
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by app name or package name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Apps Grid - 5 columns layout (3 for other apps, 2 for default apps) */}
          <div className="overflow-y-auto max-h-[55vh] border rounded-lg p-4">
            <div className="w-full">
              {/* Column Headers */}
              <div className="grid grid-cols-5 gap-2 mb-3 pb-2 border-b">
                <div className="col-span-3">
                  <h3 className="text-xs font-semibold text-muted-foreground">Other Apps</h3>
                </div>
                <div className="col-span-2 pl-3 border-l-2 border-muted-foreground/30">
                  <h3 className="text-xs font-semibold text-muted-foreground">Default Tracking Apps</h3>
                </div>
              </div>
              
              {/* Grid Rows - 5 columns per row with small square cells */}
              <div className="space-y-2">
                {gridRows.map((row, rowIndex) => (
                  <div key={`row-${rowIndex}`} className="grid grid-cols-5 gap-2">
                    {/* Columns 1-3: Other Apps */}
                    {row.otherApps.map((app, colIndex) => {
                      if (!app) {
                        return <div key={`empty-other-${colIndex}`} className="w-full aspect-square" />
                      }
                      const isChecked = tempSelectedAppIds.has(app.id)
                      return (
                        <div
                          key={app.id}
                          className={`w-full aspect-square flex flex-col items-center justify-center gap-1 rounded-lg border p-2 hover:bg-accent cursor-pointer transition-all relative ${
                            isChecked ? "bg-accent border-primary" : "border-border"
                          }`}
                          onClick={() => handleAppToggle(app.id, !isChecked)}
                        >
                          <Checkbox
                            id={`app-checkbox-${app.id}`}
                            checked={isChecked}
                            onCheckedChange={(checked) => handleAppToggle(app.id, checked as boolean)}
                            onClick={(e) => e.stopPropagation()}
                            className="absolute top-1 right-1 h-3 w-3"
                          />
                          {app.icon_url && (
                            <img
                              src={app.icon_url || "/placeholder.svg"}
                              alt={app.app_name}
                              className="h-8 w-8 rounded object-cover flex-shrink-0"
                            />
                          )}
                          <Label
                            htmlFor={`app-checkbox-${app.id}`}
                            className="cursor-pointer text-[10px] font-medium text-center line-clamp-2 break-words w-full px-1"
                          >
                            {app.app_name}
                          </Label>
                        </div>
                      )
                    })}
                    {/* Fill remaining cells in columns 1-3 if needed */}
                    {Array.from({ length: 3 - row.otherApps.length }, (_, i) => (
                      <div key={`empty-other-fill-${i}`} className="w-full aspect-square" />
                    ))}
                    
                    {/* Columns 4-5: Default Apps with visible separator */}
                    {row.defaultApps.map((app, colIndex) => {
                      if (!app) {
                        return (
                          <div 
                            key={`empty-default-${colIndex}`} 
                            className={`w-full aspect-square ${colIndex === 0 ? "pl-3 border-l-2 border-muted-foreground/30" : ""}`}
                          />
                        )
                      }
                      const isChecked = tempSelectedAppIds.has(app.id)
                      return (
                        <div
                          key={app.id}
                          className={`w-full aspect-square flex flex-col items-center justify-center gap-1 rounded-lg border p-2 hover:bg-accent cursor-pointer transition-all relative ${
                            colIndex === 0 ? "pl-3 border-l-2 border-muted-foreground/30" : ""
                          } ${
                            isChecked ? "bg-accent border-primary" : "border-border"
                          }`}
                          onClick={() => handleAppToggle(app.id, !isChecked)}
                        >
                          <Checkbox
                            id={`app-checkbox-${app.id}`}
                            checked={isChecked}
                            onCheckedChange={(checked) => handleAppToggle(app.id, checked as boolean)}
                            onClick={(e) => e.stopPropagation()}
                            className="absolute top-1 right-1 h-3 w-3"
                          />
                          {app.icon_url && (
                            <img
                              src={app.icon_url || "/placeholder.svg"}
                              alt={app.app_name}
                              className="h-8 w-8 rounded object-cover flex-shrink-0"
                            />
                          )}
                          <Label
                            htmlFor={`app-checkbox-${app.id}`}
                            className="cursor-pointer text-[10px] font-medium text-center line-clamp-2 break-words w-full px-1"
                          >
                            {app.app_name}
                          </Label>
                        </div>
                      )
                    })}
                    {/* Fill remaining cells in columns 4-5 if needed */}
                    {Array.from({ length: 2 - row.defaultApps.length }, (_, i) => (
                      <div 
                        key={`empty-default-fill-${i}`} 
                        className={`w-full aspect-square ${i === 0 ? "pl-3 border-l-2 border-muted-foreground/30" : ""}`}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter className="flex-wrap gap-2 sm:justify-end">
            <Button variant="outline" onClick={() => setIsDialogOpen(false)} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button onClick={handleConfirmSelection} className="w-full sm:w-auto">
              OK
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showRemoveWarning} onOpenChange={setShowRemoveWarning}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Warning: Data will be lost</AlertDialogTitle>
            <AlertDialogDescription>
              You are removing an app that has filled data. This data will be permanently deleted. Are you sure you want
              to continue?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={applySelection}>Continue</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={isRestoreDialogOpen} onOpenChange={setIsRestoreDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restore from Local Backup</DialogTitle>
            <DialogDescription>
              Restore backup data for {selectedDate ? formatDateForStorage(selectedDate) : "selected date"}
            </DialogDescription>
          </DialogHeader>
          {currentDateBackup ? (
            <div className="space-y-4 py-4">
              <div className="rounded-lg border p-4 space-y-3">
                <div>
                  <div className="text-sm font-semibold mb-1">Date</div>
                  <div className="text-base">{currentDateBackup.date}</div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1">Backed up</div>
                  <div className="text-sm text-muted-foreground">{currentDateBackup.formattedBackupTime}</div>
                </div>
                {currentDateBackup.lastUpdatedTimestamp > currentDateBackup.backupTimestamp && (
                  <div>
                    <div className="text-sm font-semibold mb-1">Last updated</div>
                    <div className="text-sm text-muted-foreground">{currentDateBackup.formattedUpdateTime}</div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="py-4 text-center text-muted-foreground">
              No backup found for this date.
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsRestoreDialogOpen(false)}>
              Cancel
            </Button>
            {currentDateBackup && (
              <>
                <Button
                  variant="destructive"
                  onClick={() => {
                    const backup = getBackupForCurrentDate()
                    if (backup) {
                      deleteBackup(backup.dateISO)
                      setIsRestoreDialogOpen(false)
                    }
                  }}
                >
                  Delete
                </Button>
                <Button
                  onClick={() => {
                    const backup = getBackupForCurrentDate()
                    if (backup) {
                      restoreFromBackup(backup)
                      setIsRestoreDialogOpen(false)
                    }
                  }}
                >
                  Restore
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {selectedApps.length > 0 && (
        <Card>
          <CardContent className="p-6">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 bg-background border-r border-b p-4 text-left font-semibold min-w-[120px]">
                      App
                    </th>
                    {slots.map((slot) => (
                      <th key={slot} className="border-b border-r p-2 text-center min-w-[240px]">
                        <div className="font-semibold">Slot {slot}</div>
                        <div className="text-xs text-muted-foreground font-normal mb-2">
                          {formatSlotTime(slot)}
                        </div>
                        <div className="grid grid-cols-3 gap-1 text-xs font-normal">
                          <div>Screen Time</div>
                          <div>Notification</div>
                          <div>Launch</div>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {selectedApps.map((app) => (
                    <tr key={app.id} className="border-b">
                      <td className="sticky left-0 z-10 bg-background border-r p-4 font-medium">
                        <div className="flex items-center gap-2">
                          {app.icon_url && (
                            <img
                              src={app.icon_url || "/placeholder.svg"}
                              alt={app.app_name}
                              className="h-6 w-6 rounded object-cover"
                            />
                          )}
                          <span>{app.app_name}</span>
                        </div>
                      </td>
                      {slots.map((slot) => {
                        const slotData = usageData[app.id]?.[slot] || {
                          screen_minutes: 0,
                          opens: 0,
                          notifications: 0,
                        }
                        const screenValue = slotData.screen_minutes
                        const opensValue = slotData.opens
                        const notificationsValue = slotData.notifications

                        return (
                          <td key={slot} className="p-2 border-r">
                            <div className="grid grid-cols-3 gap-1">
                              <Input
                                key={`screen-input-${app.id}-${slot}`}
                                type="number"
                                min="0"
                                max="60"
                                name={`screen-${app.id}-${slot}`}
                                value={screenValue === 0 || screenValue === undefined || screenValue === null ? "" : String(screenValue)}
                                onChange={(e) => {
                                  updateSlotData(app.id, slot, "screen_minutes", e.target.value)
                                }}
                                onBlur={(e) => {
                                  // Ensure empty fields are set to 0 on blur
                                  if (e.target.value === "" || e.target.value === null || e.target.value === undefined) {
                                    updateSlotData(app.id, slot, "screen_minutes", "")
                                  }
                                }}
                                className="h-8 w-16 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                placeholder="0"
                                autoComplete="off"
                                disabled={isDataFromDatabase && !isEditingEnabled}
                              />
                              <Input
                                key={`notifications-input-${app.id}-${slot}`}
                                type="number"
                                min="0"
                                name={`notifications-${app.id}-${slot}`}
                                value={notificationsValue === 0 || notificationsValue === undefined || notificationsValue === null ? "" : String(notificationsValue)}
                                onChange={(e) => {
                                  updateSlotData(app.id, slot, "notifications", e.target.value)
                                }}
                                onBlur={(e) => {
                                  // Ensure empty fields are set to 0 on blur
                                  if (e.target.value === "" || e.target.value === null || e.target.value === undefined) {
                                    updateSlotData(app.id, slot, "notifications", "")
                                  }
                                }}
                                className="h-8 w-16 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                placeholder="0"
                                autoComplete="off"
                                disabled={isDataFromDatabase && !isEditingEnabled}
                              />
                              <Input
                                key={`opens-input-${app.id}-${slot}`}
                                type="number"
                                min="0"
                                name={`opens-${app.id}-${slot}`}
                                value={opensValue === 0 || opensValue === undefined || opensValue === null ? "" : String(opensValue)}
                                onChange={(e) => {
                                  updateSlotData(app.id, slot, "opens", e.target.value)
                                }}
                                onBlur={(e) => {
                                  // Ensure empty fields are set to 0 on blur
                                  if (e.target.value === "" || e.target.value === null || e.target.value === undefined) {
                                    updateSlotData(app.id, slot, "opens", "")
                                  }
                                }}
                                className="h-8 w-16 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                placeholder="0"
                                autoComplete="off"
                                disabled={isDataFromDatabase && !isEditingEnabled}
                              />
                            </div>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {selectedApps.length > 0 && Object.keys(usageData).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Per-App Totals</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {selectedApps.map((app) => {
                const appTotals = calculateAppTotals(app.id)
                return (
                  <div key={app.id} className="flex items-center justify-between border-b pb-3 last:border-0">
                    <div className="flex items-center gap-3">
                      {app.icon_url && (
                        <img
                          src={app.icon_url || "/placeholder.svg"}
                          alt={app.app_name}
                          className="h-8 w-8 rounded object-cover"
                        />
                      )}
                      <span className="font-semibold">{app.app_name}</span>
                    </div>
                    <div className="flex items-center gap-6 text-sm">
                      <div>
                        <span className="text-muted-foreground">Screen: </span>
                        <span className="font-semibold">{appTotals.totalScreen} min</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Notif: </span>
                        <span className="font-semibold">{appTotals.totalNotifications}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Launch: </span>
                        <span className="font-semibold">{appTotals.totalOpens}</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {Object.keys(usageData).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Overall Total Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-6">
              <div className="text-center">
                <div className="text-sm text-muted-foreground mb-2">Total Screen Time</div>
                <div className="text-3xl font-bold">{totals.totalScreen} min</div>
              </div>
              <div className="text-center">
                <div className="text-sm text-muted-foreground mb-2">Total Notifications</div>
                <div className="text-3xl font-bold">{totals.totalNotifications}</div>
              </div>
              <div className="text-center">
                <div className="text-sm text-muted-foreground mb-2">Total Launches</div>
                <div className="text-3xl font-bold">{totals.totalOpens}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
