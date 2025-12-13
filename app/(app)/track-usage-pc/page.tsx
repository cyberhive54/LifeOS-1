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
} from "@/components/ui/dialog"
import { Save, Pencil, ListFilter, Trash2, Search, Download, Upload } from "lucide-react"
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
import { PCDataUsageSection } from "@/components/track-usage-pc/data-usage-section"
import { PCDataUsageModal } from "@/components/track-usage-pc/data-usage-modal"
import { PCWeeklyStorageSection } from "@/components/track-usage-pc/weekly-storage-section"
import { PCWeeklyStorageModal } from "@/components/track-usage-pc/weekly-storage-modal"

interface PCApp {
  id: string
  app_name: string
  package_name: string | null
  category: string | null
  icon_url: string | null
  is_default_tracking: boolean
  is_active: boolean
}

interface SlotData {
  sessions: number
  use_time: number
}

interface UsageData {
  [appId: string]: {
    [slot: number]: SlotData
  }
}

interface BackupData {
  date: string
  dateISO: string
  usageData: UsageData
  selectedAppIds: string[]
  backupTimestamp: number
  lastUpdatedTimestamp: number
  version: string
}

interface BackupMetadata {
  date: string
  dateISO: string
  backupTimestamp: number
  lastUpdatedTimestamp: number
  formattedBackupTime: string
  formattedUpdateTime: string
}

export default function TrackUsagePCPage() {
  const [selectedDate, setSelectedDate] = useState(getTodayDate())
  const [allApps, setAllApps] = useState<PCApp[]>([])
  const [selectedAppIds, setSelectedAppIds] = useState<Set<string>>(new Set())
  const [tempSelectedAppIds, setTempSelectedAppIds] = useState<Set<string>>(new Set())
  const [usageData, setUsageData] = useState<UsageData>({})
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
  const [isWeeklyStorageModalOpen, setIsWeeklyStorageModalOpen] = useState(false)
  const [currentLifeDayId, setCurrentLifeDayId] = useState<string | null>(null)
  const [dataUsageRefreshKey, setDataUsageRefreshKey] = useState(0)
  const [storageRefreshKey, setStorageRefreshKey] = useState(0)
  const isRestoringRef = useRef(false)
  const { toast } = useToast()
  const supabase = createBrowserClient()

  const slots = Array.from({ length: 24 }, (_, i) => i)

  const selectedApps = allApps.filter((app) => selectedAppIds.has(app.id))

  const formatDateForStorage = (dateISO: string): string => {
    const [year, month, day] = dateISO.split("-")
    return `${day}-${month}-${year}`
  }

  const getBackupKey = (dateISO: string): string => {
    const storageDate = formatDateForStorage(dateISO)
    return `lifeos-pc-usage-backup-${storageDate}`
  }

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
  }, [selectedDate])

  useEffect(() => {
    if (isEditingEnabled) {
      setHasDataChangedSinceBackup(true)
    }
  }, [usageData, selectedAppIds, isEditingEnabled])

  const loadDataForDate = async () => {
    if (isRestoringRef.current) {
      isRestoringRef.current = false
      return
    }

    setIsChangingDate(true)
    setIsLoading(true)

    setUsageData({})
    setIsDataFromDatabase(false)
    setIsEditingEnabled(false)
    setCurrentLifeDayId(null)

    try {
      const user = (await supabase.auth.getUser()).data.user
      if (!user) {
        return
      }

      const fetchDefaultAppIds = async () => {
        const { data: defaultApps, error: defaultError } = await supabase
          .from("pc_apps")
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
          .from("pc_usage_slots")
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
        const appHasData = new Map<string, boolean>()
        let hasActualData = false

        usageSlotsData?.forEach((slot) => {
          const appId = slot.app_id
          const sessions = slot.sessions || 0
          const useTime = slot.use_time || 0

          const slotHasData = sessions > 0 || useTime > 0

          if (slotHasData) {
            hasActualData = true
            appHasData.set(appId, true)
            loadedAppIds.add(appId)
          }

          if (!loadedUsageData[appId]) {
            loadedUsageData[appId] = {}
          }

          loadedUsageData[appId][slot.slot_index] = {
            sessions: sessions,
            use_time: useTime,
          }
        })

        const filteredUsageData: UsageData = {}
        loadedAppIds.forEach((appId) => {
          if (appHasData.get(appId)) {
            filteredUsageData[appId] = loadedUsageData[appId]
          }
        })

        if (loadedAppIds.size === 0 || !hasActualData) {
          const defaultAppIds = await fetchDefaultAppIds()
          setSelectedAppIds(defaultAppIds)
          setUsageData({})
          setIsDataFromDatabase(false)
          setIsEditingEnabled(false)
        } else {
          setSelectedAppIds(loadedAppIds)
          setUsageData(filteredUsageData)
          setIsDataFromDatabase(true)
          setIsEditingEnabled(false)
        }

        setCurrentLifeDayId(dayData.id)
      } else {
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
            .from("pc_apps")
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
        .from("pc_apps")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .order("app_name")

      if (error) throw error

      const apps = data || []
      const defaultTrackingApps = apps.filter((app) => app.is_default_tracking)

      setAllApps(apps)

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
            (slot) => slot.sessions > 0 || slot.use_time > 0,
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
      setSearchQuery("")
    }
    setIsDialogOpen(open)
  }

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

  const updateSlotData = (appId: string, slot: number, field: keyof SlotData, value: string) => {
    if (value === "" || value === null || value === undefined || value.trim() === "") {
      setUsageData((prev) => {
        const updatedData = { ...prev }

        if (!updatedData[appId]) {
          updatedData[appId] = {}
        }

        if (!updatedData[appId][slot]) {
          updatedData[appId][slot] = { sessions: 0, use_time: 0 }
        }

        updatedData[appId][slot] = {
          ...updatedData[appId][slot],
          [field]: 0,
        }

        const slotData = updatedData[appId][slot]
        if (slotData.sessions === 0 && slotData.use_time === 0) {
          delete updatedData[appId][slot]

          if (Object.keys(updatedData[appId]).length === 0) {
            delete updatedData[appId]
          }
        }

        return updatedData
      })
      return
    }

    const numValue = Number.parseInt(value)

    if (isNaN(numValue)) return
    if (numValue < 0) return
    if (field === "use_time" && numValue > 60) return
    if (field === "sessions" && !Number.isInteger(Number.parseFloat(value))) return

    setUsageData((prev) => {
      const updatedData = {
        ...prev,
        [appId]: {
          ...prev[appId],
          [slot]: {
            ...(prev[appId]?.[slot] || { sessions: 0, use_time: 0 }),
            [field]: numValue,
          },
        },
      }

      return updatedData
    })
  }

  const calculateTotals = () => {
    let totalSessions = 0
    let totalUseTime = 0

    Object.values(usageData).forEach((appData) => {
      Object.values(appData).forEach((slotData) => {
        totalSessions += slotData.sessions || 0
        totalUseTime += slotData.use_time || 0
      })
    })

    return { totalSessions, totalUseTime }
  }

  const calculateAppTotals = (appId: string) => {
    let totalSessions = 0
    let totalUseTime = 0

    if (usageData[appId]) {
      Object.values(usageData[appId]).forEach((slotData) => {
        totalSessions += slotData.sessions || 0
        totalUseTime += slotData.use_time || 0
      })
    }

    return { totalSessions, totalUseTime }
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
          .insert([{ user_id: user.id, date: selectedDate }])
          .select()
          .single()

        if (createError) {
          throw createError
        }
        lifeDayId = newDay.id
      } else {
        lifeDayId = dayData.id
      }

      const { data: existingSlots } = await supabase
        .from("pc_usage_slots")
        .select("id, app_id, slot_index")
        .eq("life_day_id", lifeDayId)

      const slotsWithData = new Set<string>()

      let totalPCMinutes = 0

      for (const appId of Object.keys(usageData)) {
        const app = allApps.find((a) => a.id === appId)
        if (!app) {
          throw new Error(`App with id ${appId} not found`)
        }

        for (const slotIndex of Object.keys(usageData[appId])) {
          const slotData = usageData[appId][Number.parseInt(slotIndex)]
          const slot = Number.parseInt(slotIndex)
          const slotKey = `${appId}-${slot}`

          const hasData = (slotData.sessions || 0) > 0 || (slotData.use_time || 0) > 0

          if (hasData) {
            slotsWithData.add(slotKey)
            totalPCMinutes += slotData.use_time || 0

            const upsertPayload = {
              user_id: user.id,
              life_day_id: lifeDayId,
              app_id: appId,
              app_name: app.app_name,
              slot_index: slot,
              sessions: slotData.sessions,
              use_time: slotData.use_time,
            }

            const { error: upsertError } = await supabase
              .from("pc_usage_slots")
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

      // Update pc_total_minutes in life_days
      await supabase
        .from("life_days")
        .update({ pc_total_minutes: totalPCMinutes })
        .eq("id", lifeDayId)

      if (existingSlots && existingSlots.length > 0) {
        const slotsToDeleteIds: string[] = []
        const selectedAppIdsSet = new Set(selectedAppIds)

        existingSlots.forEach((slot) => {
          const slotKey = `${slot.app_id}-${slot.slot_index}`
          const shouldDelete =
            !slotsWithData.has(slotKey) || !selectedAppIdsSet.has(slot.app_id)

          if (shouldDelete) {
            slotsToDeleteIds.push(slot.id)
          }
        })

        if (slotsToDeleteIds.length > 0) {
          const { error: deleteError } = await supabase
            .from("pc_usage_slots")
            .delete()
            .in("id", slotsToDeleteIds)

          if (deleteError) {
            throw deleteError
          }
        }
      }

      if (!currentLifeDayId) {
        setCurrentLifeDayId(lifeDayId)
      }

      await new Promise((resolve) => setTimeout(resolve, 100))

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
      setUsageData({})

      if (isDataFromDatabase) {
        try {
          const user = (await supabase.auth.getUser()).data.user
          if (user) {
            const { data: defaultApps } = await supabase
              .from("pc_apps")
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

      setIsDataFromDatabase(false)
      setIsEditingEnabled(false)

      toast({
        title: "Cleared",
        description: "All data cleared for this date",
      })
    }
  }

  const getBackupData = (dateISO: string): BackupData | null => {
    try {
      const key = getBackupKey(dateISO)
      const backupStr = localStorage.getItem(key)
      if (!backupStr) return null

      const backup: BackupData = JSON.parse(backupStr)

      if (
        !backup.date ||
        !backup.dateISO ||
        !backup.usageData ||
        !Array.isArray(backup.selectedAppIds) ||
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
        backupTimestamp: isUpdate ? existingBackup.backupTimestamp : now,
        lastUpdatedTimestamp: now,
        version: "1.0",
      }

      const key = getBackupKey(selectedDate)
      localStorage.setItem(key, JSON.stringify(backupData))

      setCurrentDateBackup({
        date: storageDate,
        dateISO: selectedDate,
        backupTimestamp: backupData.backupTimestamp,
        lastUpdatedTimestamp: now,
        formattedBackupTime: formatTimestamp(backupData.backupTimestamp),
        formattedUpdateTime: formatTimestamp(now),
      })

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

  const restoreFromBackup = (backupData: BackupData) => {
    try {
      const hasCurrentData = Object.keys(usageData).length > 0 || selectedAppIds.size > 0

      if (hasCurrentData) {
        const confirmed = confirm(
          "This will overwrite your current data. Are you sure you want to continue?",
        )
        if (!confirmed) return
      }

      isRestoringRef.current = true

      if (backupData.dateISO !== selectedDate) {
        setSelectedDate(backupData.dateISO)
      }

      setUsageData({ ...backupData.usageData })
      setSelectedAppIds(new Set(backupData.selectedAppIds))
      setIsDataFromDatabase(false)
      setIsEditingEnabled(false)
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

  const deleteBackup = (dateISO: string) => {
    try {
      const key = getBackupKey(dateISO)
      localStorage.removeItem(key)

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
        <h1 className="text-3xl font-bold">Track PC Usage</h1>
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

      {/* Data Usage Tracking Section */}
      <PCDataUsageSection
        selectedDate={selectedDate}
        lifeDayId={currentLifeDayId}
        allApps={allApps}
        refreshKey={dataUsageRefreshKey}
        onTrackDataUsage={async () => {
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
                const { data: newDay, error: createError } = await supabase
                  .from("life_days")
                  .insert([{ user_id: user.id, date: selectedDate }])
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

      {/* Weekly Storage Tracking Section */}
      <PCWeeklyStorageSection
        selectedDate={selectedDate}
        refreshKey={storageRefreshKey}
        onTrackStorage={() => {
          setIsWeeklyStorageModalOpen(true)
        }}
      />

      <PCDataUsageModal
        open={isDataUsageModalOpen}
        onOpenChange={setIsDataUsageModalOpen}
        selectedDate={selectedDate}
        allApps={allApps}
        lifeDayId={currentLifeDayId}
        onSaveComplete={() => {
          setDataUsageRefreshKey((prev) => prev + 1)
        }}
      />

      <PCWeeklyStorageModal
        open={isWeeklyStorageModalOpen}
        onOpenChange={setIsWeeklyStorageModalOpen}
        selectedDate={selectedDate}
        onSaveComplete={() => {
          setStorageRefreshKey((prev) => prev + 1)
        }}
      />

      {/* Action Buttons Row */}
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
                <Button onClick={handleSave} disabled={isLoading || (isDataFromDatabase && !isEditingEnabled)}>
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

      {/* Restore Dialog */}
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
            <div className="py-4 text-center text-muted-foreground">No backup found for this date.</div>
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
                    const backup = getBackupData(selectedDate)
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
                    const backup = getBackupData(selectedDate)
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

      {/* Select Apps Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={handleDialogOpen}>
        <DialogContent className="max-w-[70vw] w-full max-h-[85vh]">
          <DialogHeader>
            <DialogTitle>Select Apps to Track</DialogTitle>
            <DialogDescription>Choose which apps you want to track usage for today</DialogDescription>
          </DialogHeader>

          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by app name or package name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="overflow-y-auto max-h-[55vh] border rounded-lg p-4">
            <div className="space-y-2">
              {filteredAndSortedApps.map((app) => {
                const isChecked = tempSelectedAppIds.has(app.id)
                return (
                  <div
                    key={app.id}
                    className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                      isChecked ? "bg-accent border-primary" : "border-border"
                    }`}
                    onClick={() => handleAppToggle(app.id, !isChecked)}
                  >
                    <Checkbox
                      id={`app-checkbox-${app.id}`}
                      checked={isChecked}
                      onCheckedChange={(checked) => handleAppToggle(app.id, checked as boolean)}
                      onClick={(e) => e.stopPropagation()}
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
                      className="cursor-pointer font-medium flex-1"
                    >
                      {app.app_name}
                    </Label>
                  </div>
                )
              })}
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

      {/* Usage Table */}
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
                        <div className="grid grid-cols-2 gap-1 text-xs font-normal">
                          <div>Sessions</div>
                          <div>Use Time</div>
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
                          sessions: 0,
                          use_time: 0,
                        }
                        const sessionsValue = slotData.sessions
                        const useTimeValue = slotData.use_time

                        return (
                          <td key={slot} className="p-2 border-r">
                            <div className="grid grid-cols-2 gap-1">
                              <Input
                                key={`sessions-input-${app.id}-${slot}`}
                                type="number"
                                min="0"
                                name={`sessions-${app.id}-${slot}`}
                                value={sessionsValue === 0 || sessionsValue === undefined || sessionsValue === null ? "" : String(sessionsValue)}
                                onChange={(e) => {
                                  updateSlotData(app.id, slot, "sessions", e.target.value)
                                }}
                                onBlur={(e) => {
                                  if (e.target.value === "" || e.target.value === null || e.target.value === undefined) {
                                    updateSlotData(app.id, slot, "sessions", "")
                                  }
                                }}
                                className="h-8 w-16 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                placeholder="0"
                                autoComplete="off"
                                disabled={isDataFromDatabase && !isEditingEnabled}
                              />
                              <Input
                                key={`use-time-input-${app.id}-${slot}`}
                                type="number"
                                min="0"
                                max="60"
                                name={`use-time-${app.id}-${slot}`}
                                value={useTimeValue === 0 || useTimeValue === undefined || useTimeValue === null ? "" : String(useTimeValue)}
                                onChange={(e) => {
                                  updateSlotData(app.id, slot, "use_time", e.target.value)
                                }}
                                onBlur={(e) => {
                                  if (e.target.value === "" || e.target.value === null || e.target.value === undefined) {
                                    updateSlotData(app.id, slot, "use_time", "")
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

      {/* Per-App Totals */}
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
                        <span className="text-muted-foreground">Sessions: </span>
                        <span className="font-semibold">{appTotals.totalSessions}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Use Time: </span>
                        <span className="font-semibold">{appTotals.totalUseTime} min</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Overall Total Summary */}
      {Object.keys(usageData).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Overall Total Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-6">
              <div className="text-center">
                <div className="text-sm text-muted-foreground mb-2">Total Sessions</div>
                <div className="text-3xl font-bold">{totals.totalSessions}</div>
              </div>
              <div className="text-center">
                <div className="text-sm text-muted-foreground mb-2">Total Use Time</div>
                <div className="text-3xl font-bold">{totals.totalUseTime} min</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
