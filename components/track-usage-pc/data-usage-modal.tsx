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
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { Loader2, Calendar, Search } from "lucide-react"
import { format } from "date-fns"

interface PCApp {
  id: string
  app_name: string
  icon_url: string | null
  is_default_tracking: boolean
}

interface DataUsageEntry {
  appId: string
  wifiValue: string
  wifiUnit: "MB" | "GB"
}

interface DataUsageModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedDate: string
  allApps: PCApp[]
  lifeDayId: string | null
  onSaveComplete?: () => void
}

export function PCDataUsageModal({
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

  const sortedApps = [...allApps].sort((a, b) => {
    if (a.is_default_tracking && !b.is_default_tracking) return -1
    if (!a.is_default_tracking && b.is_default_tracking) return 1
    return a.app_name.localeCompare(b.app_name)
  })

  const filteredApps = sortedApps.filter((app) =>
    app.app_name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  useEffect(() => {
    if (open && lifeDayId) {
      loadExistingDataUsage()
    } else if (open && !lifeDayId) {
      setDataUsage(new Map())
    }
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
        .from("pc_data_usage")
        .select("id, app_id, app_name, wifi_mb")
        .eq("life_day_id", lifeDayId)
        .eq("user_id", user.id)

      if (error) throw error

      const usageMap = new Map<string, DataUsageEntry>()

      data?.forEach((entry) => {
        if (!entry.app_id) return

        const wifiMB = entry.wifi_mb || 0

        usageMap.set(entry.app_id, {
          appId: entry.app_id,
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
        wifiValue: "",
        wifiUnit: "MB",
      }
    )
  }

  const updateDataUsage = (appId: string, field: "wifiValue" | "wifiUnit", value: string) => {
    const entry = getDataUsageEntry(appId)
    const updated = { ...entry, [field]: value }
    setDataUsage(new Map(dataUsage.set(appId, updated)))
  }

  const convertToMB = (value: string, unit: "MB" | "GB"): number => {
    const numValue = parseFloat(value) || 0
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
        wifi_mb: number
      }> = []

      dataUsage.forEach((entry, appId) => {
        const wifiMB = convertToMB(entry.wifiValue, entry.wifiUnit)
        const totalMB = wifiMB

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
            wifi_mb: Number(wifiMB.toFixed(2)),
          })
        }
      })

      const { data: existingEntries, error: fetchError } = await supabase
        .from("pc_data_usage")
        .select("id, app_id, app_name")
        .eq("life_day_id", lifeDayId)
        .eq("user_id", user.id)

      if (fetchError) {
        console.error("Error fetching existing entries:", fetchError)
        throw fetchError
      }

      const savedAppIds = new Set(entriesToSave.map((e) => e.app_id))
      const savedAppNames = new Set(entriesToSave.map((e) => e.app_name))

      const toDeleteIds = existingEntries
        ?.filter(
          (entry) =>
            (entry.app_id && !savedAppIds.has(entry.app_id)) ||
            (!entry.app_id && entry.app_name && !savedAppNames.has(entry.app_name)),
        )
        .map((entry) => entry.id) || []

      if (toDeleteIds.length > 0) {
        const { error: deleteError } = await supabase
          .from("pc_data_usage")
          .delete()
          .in("id", toDeleteIds)

        if (deleteError) {
          console.error("Error deleting old entries:", deleteError)
          throw deleteError
        }
      }

      if (entriesToSave.length > 0) {
        const { error: upsertError } = await supabase
          .from("pc_data_usage")
          .upsert(entriesToSave, {
            onConflict: "life_day_id,app_id",
          })

        if (upsertError) {
          console.error("Error upserting entries:", upsertError)
          throw upsertError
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
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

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
      <DialogContent className="!max-w-[90vw] w-[90vw] max-h-[95vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <DialogTitle className="text-xl">Track Wi-Fi Data Usage</DialogTitle>
              <DialogDescription>Enter Wi-Fi data usage per app for this day</DialogDescription>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">{formatDisplayDate(selectedDate)}</span>
            </div>
          </div>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <div className="space-y-4 py-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search apps..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="border rounded-lg overflow-hidden">
              <div className="overflow-y-auto max-h-[500px]">
                <div className="space-y-2 p-2">
                  {filteredApps.length === 0 ? (
                    <div className="text-center py-8 text-sm text-muted-foreground">No apps found</div>
                  ) : (
                    filteredApps.map((app) => {
                      const entry = getDataUsageEntry(app.id)
                      return (
                        <div
                          key={app.id}
                          className="flex items-center gap-4 p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                        >
                          {app.icon_url && (
                            <img
                              src={app.icon_url}
                              alt={app.app_name}
                              className="h-8 w-8 rounded object-cover flex-shrink-0"
                            />
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-sm truncate">{app.app_name}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              value={entry.wifiValue}
                              onChange={(e) => updateDataUsage(app.id, "wifiValue", e.target.value)}
                              placeholder="0"
                              className="w-24"
                            />
                            <Select
                              value={entry.wifiUnit}
                              onValueChange={(value: "MB" | "GB") => updateDataUsage(app.id, "wifiUnit", value)}
                            >
                              <SelectTrigger className="w-20">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="MB">MB</SelectItem>
                                <SelectItem value="GB">GB</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            </div>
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
