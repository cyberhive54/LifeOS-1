"use client"

import { useState, useEffect } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"
import { Loader2, Calendar, Search } from "lucide-react"
import { format } from "date-fns"

interface App {
  id: string
  app_name: string
  package_name: string | null
  category: string
  icon_url: string | null
  is_default_tracking: boolean
  is_active: boolean
}

interface DataUsageEntry {
  appId: string
  mobileValue: string
  mobileUnit: "MB" | "GB"
  wifiValue: string
  wifiUnit: "MB" | "GB"
}

interface DataUsageModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedDate: string
  allApps: App[]
  lifeDayId: string | null
  onSaveComplete?: () => void
}

export function DataUsageModal({
  open,
  onOpenChange,
  selectedDate,
  allApps,
  lifeDayId,
  onSaveComplete,
}: DataUsageModalProps) {
  const [dataUsage, setDataUsage] = useState<Map<string, DataUsageEntry>>(new Map())
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const supabase = createBrowserClient()
  const { toast } = useToast()

  // Sort apps: default tracking apps first, then others A-Z
  const sortedApps = [...allApps].sort((a, b) => {
    if (a.is_default_tracking && !b.is_default_tracking) return -1
    if (!a.is_default_tracking && b.is_default_tracking) return 1
    return a.app_name.localeCompare(b.app_name)
  })

  // Filter apps based on search query
  const filteredApps = sortedApps.filter((app) =>
    app.app_name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // Load existing data usage when modal opens or date/lifeDayId changes
  useEffect(() => {
    if (open && lifeDayId) {
      loadExistingDataUsage()
    } else if (open && !lifeDayId) {
      // Reset if no lifeDayId
      setDataUsage(new Map())
    }
    // Reset search when modal closes
    if (!open) {
      setSearchQuery("")
    }
  }, [open, lifeDayId, selectedDate])

  const loadExistingDataUsage = async () => {
    if (!lifeDayId) return

    setIsLoading(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from("android_data_usage")
        .select("id, app_id, app_name, wifi_mb, mobile_mb")
        .eq("life_day_id", lifeDayId)
        .eq("user_id", user.id)

      if (error) throw error

      const usageMap = new Map<string, DataUsageEntry>()

      data?.forEach((entry) => {
        // Use app_id if available, otherwise skip (old data without app_id)
        if (!entry.app_id) return

        const mobileMB = entry.mobile_mb || 0
        const wifiMB = entry.wifi_mb || 0

        // Convert to appropriate unit (if >= 1 GB, show in GB, else MB)
        usageMap.set(entry.app_id, {
          appId: entry.app_id,
          mobileValue: mobileMB >= 1024 ? (mobileMB / 1024).toFixed(2) : mobileMB.toString(),
          mobileUnit: mobileMB >= 1024 ? "GB" : "MB",
          wifiValue: wifiMB >= 1024 ? (wifiMB / 1024).toFixed(2) : wifiMB.toString(),
          wifiUnit: wifiMB >= 1024 ? "GB" : "MB",
        })
      })

      setDataUsage(usageMap)
    } catch (error) {
      console.error("Error loading data usage:", error)
      toast({
        title: "Error",
        description: "Failed to load existing data usage",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const getDataUsageEntry = (appId: string): DataUsageEntry => {
    return (
      dataUsage.get(appId) || {
        appId,
        mobileValue: "",
        mobileUnit: "MB",
        wifiValue: "",
        wifiUnit: "MB",
      }
    )
  }

  const updateDataUsage = (
    appId: string,
    field: "mobileValue" | "mobileUnit" | "wifiValue" | "wifiUnit",
    value: string,
  ) => {
    const entry = getDataUsageEntry(appId)
    const updated = { ...entry, [field]: value }

    // If value is cleared, reset to empty string
    if ((field === "mobileValue" || field === "wifiValue") && value === "") {
      updated[field] = ""
    }

    setDataUsage(new Map(dataUsage.set(appId, updated)))
  }

  const convertToMB = (value: string, unit: "MB" | "GB"): number => {
    const numValue = parseFloat(value)
    if (isNaN(numValue) || numValue < 0) return 0
    return unit === "GB" ? numValue * 1024 : numValue
  }

  const handleSave = async () => {
    if (!lifeDayId) {
      toast({
        title: "Error",
        description: "Day record not found. Please save usage data first.",
        variant: "destructive",
      })
      return
    }

    setIsSaving(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const entriesToSave: Array<{
        user_id: string
        life_day_id: string
        app_id: string
        app_name: string
        mobile_mb: number
        wifi_mb: number
      }> = []

      // Process all entries - save any app with data (mobile or wifi > 0)
      dataUsage.forEach((entry, appId) => {
        const mobileMB = convertToMB(entry.mobileValue, entry.mobileUnit)
        const wifiMB = convertToMB(entry.wifiValue, entry.wifiUnit)
        const totalMB = mobileMB + wifiMB

        // Save if there's any data usage (total > 0)
        if (totalMB > 0) {
          const app = allApps.find((a) => a.id === appId)
          if (!app) {
            console.warn(`App with ID ${appId} not found in allApps, skipping`)
            return
          }
          if (!appId) {
            console.warn(`App ${app.app_name} has no ID, skipping`)
            return
          }
          entriesToSave.push({
            user_id: user.id,
            life_day_id: lifeDayId,
            app_id: appId,
            app_name: app.app_name,
            mobile_mb: Number(mobileMB.toFixed(2)),
            wifi_mb: Number(wifiMB.toFixed(2)),
          })
        }
      })

      // Get existing entries to delete ones that are now cleared (total = 0)
      const { data: existingEntries, error: fetchError } = await supabase
        .from("android_data_usage")
        .select("id, app_id, app_name")
        .eq("life_day_id", lifeDayId)
        .eq("user_id", user.id)

      if (fetchError) {
        console.error("Error fetching existing entries:", fetchError)
        throw fetchError
      }

      // Handle both app_id and app_name matches for backward compatibility
      const savedAppIds = new Set(entriesToSave.map((e) => e.app_id))
      const savedAppNames = new Set(entriesToSave.map((e) => e.app_name))
      
      const toDeleteIds = existingEntries
        ?.filter((e) => {
          // Delete if app_id doesn't match OR app_name doesn't match (for old entries without app_id)
          return (e.app_id && !savedAppIds.has(e.app_id)) || 
                 (!e.app_id && e.app_name && !savedAppNames.has(e.app_name))
        })
        .map((e) => e.id) || []

      // Delete entries that are no longer valid (cleared to 0)
      if (toDeleteIds.length > 0) {
        const { error: deleteError } = await supabase
          .from("android_data_usage")
          .delete()
          .in("id", toDeleteIds)

        if (deleteError) throw deleteError
      }

      // Delete old entries with null app_id that match by app_name (migration cleanup)
      if (existingEntries && entriesToSave.length > 0) {
        const entriesToSaveNames = new Set(entriesToSave.map((e) => e.app_name))
        const oldEntriesToDelete = existingEntries
          ?.filter((e) => !e.app_id && e.app_name && entriesToSaveNames.has(e.app_name))
          .map((e) => e.id) || []
        
        if (oldEntriesToDelete.length > 0) {
          const { error: oldDeleteError } = await supabase
            .from("android_data_usage")
            .delete()
            .in("id", oldEntriesToDelete)

          if (oldDeleteError) {
            console.error("Error deleting old entries:", oldDeleteError)
            throw oldDeleteError
          }
        }
      }

      // Upsert new/updated entries
      if (entriesToSave.length > 0) {
        console.log(`Attempting to upsert ${entriesToSave.length} entries`)
        const { data, error: upsertError } = await supabase
          .from("android_data_usage")
          .upsert(entriesToSave, {
            onConflict: "life_day_id,app_id",
          })

        if (upsertError) {
          console.error("Upsert error details:", {
            message: upsertError.message,
            details: upsertError.details,
            hint: upsertError.hint,
            code: upsertError.code,
            entriesCount: entriesToSave.length,
            firstEntry: entriesToSave[0],
          })
          throw new Error(upsertError.message || `Failed to save: ${upsertError.code || "Unknown error"}`)
        }
      }

      toast({
        title: "Success",
        description: `Data usage saved for ${entriesToSave.length} app(s)`,
      })

      onSaveComplete?.()
      onOpenChange(false)
    } catch (error: any) {
      console.error("Error saving data usage:", error)
      const errorMessage = error?.message || error?.details || "Failed to save data usage"
      const errorHint = error?.hint ? ` Hint: ${error.hint}` : ""
      toast({
        title: "Error",
        description: `${errorMessage}${errorHint}`,
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  // Format date for display (e.g., "Apr 1, 2025")
  const formatDisplayDate = (dateStr: string): string => {
    try {
      const date = new Date(dateStr + "T00:00:00")
      return format(date, "MMM d, yyyy")
    } catch {
      return dateStr
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!max-w-[70vw] w-[70vw] max-h-[85vh]">
        <DialogHeader>
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <DialogTitle>Track Data Usage</DialogTitle>
              <DialogDescription>
                Enter data usage for apps. Leave fields empty for apps with no data usage.
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2 pr-8">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">{formatDisplayDate(selectedDate)}</span>
            </div>
          </div>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <div className="overflow-y-auto max-h-[55vh] border rounded-lg overflow-x-hidden">
            <table className="w-full border-collapse table-fixed">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="p-3 text-left font-semibold w-[48%]">Apps</th>
                  <th className="p-3 text-center font-semibold w-[26%]">Mobile Data</th>
                  <th className="p-3 text-center font-semibold w-[26%]">WiFi</th>
                </tr>
                <tr className="border-b bg-muted/30">
                  <td className="p-2" colSpan={3}>
                    <div className="relative">
                      <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        type="text"
                        placeholder="Search apps..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pr-9"
                      />
                    </div>
                  </td>
                </tr>
              </thead>
              <tbody>
                {filteredApps.map((app) => {
                  const entry = getDataUsageEntry(app.id)

                  return (
                    <tr key={app.id} className="border-b hover:bg-muted/30">
                      <td className="p-3 w-[48%]">
                        <div className="flex items-center gap-2">
                          {app.icon_url && (
                            <img
                              src={app.icon_url}
                              alt={app.app_name}
                              className="h-6 w-6 rounded object-cover flex-shrink-0"
                            />
                          )}
                          <span className="font-medium truncate">{app.app_name}</span>
                          {app.is_default_tracking && (
                            <span className="text-xs text-muted-foreground flex-shrink-0">(Default)</span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 w-[26%]">
                        <div className="flex items-center justify-center gap-2">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            value={entry.mobileValue}
                            onChange={(e) => updateDataUsage(app.id, "mobileValue", e.target.value)}
                            className="w-24 h-8 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            placeholder="0"
                          />
                          <div className="flex border rounded-md overflow-hidden">
                            <Button
                              type="button"
                              variant={entry.mobileUnit === "MB" ? "default" : "ghost"}
                              size="sm"
                              className="h-8 px-3 rounded-none border-0"
                              onClick={() => updateDataUsage(app.id, "mobileUnit", "MB")}
                            >
                              MB
                            </Button>
                            <Button
                              type="button"
                              variant={entry.mobileUnit === "GB" ? "default" : "ghost"}
                              size="sm"
                              className="h-8 px-3 rounded-none border-0 border-l"
                              onClick={() => updateDataUsage(app.id, "mobileUnit", "GB")}
                            >
                              GB
                            </Button>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 w-[26%]">
                        <div className="flex items-center justify-center gap-2">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            value={entry.wifiValue}
                            onChange={(e) => updateDataUsage(app.id, "wifiValue", e.target.value)}
                            className="w-24 h-8 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            placeholder="0"
                          />
                          <div className="flex border rounded-md overflow-hidden">
                            <Button
                              type="button"
                              variant={entry.wifiUnit === "MB" ? "default" : "ghost"}
                              size="sm"
                              className="h-8 px-3 rounded-none border-0"
                              onClick={() => updateDataUsage(app.id, "wifiUnit", "MB")}
                            >
                              MB
                            </Button>
                            <Button
                              type="button"
                              variant={entry.wifiUnit === "GB" ? "default" : "ghost"}
                              size="sm"
                              className="h-8 px-3 rounded-none border-0 border-l"
                              onClick={() => updateDataUsage(app.id, "wifiUnit", "GB")}
                            >
                              GB
                            </Button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving || isLoading || !lifeDayId}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save to Database"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
