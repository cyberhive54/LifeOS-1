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
import { Loader2, Calendar, Plus, X, Search, Trash2, Settings, HardDrive } from "lucide-react"
import { format } from "date-fns"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PCWeeklyStorageDiskManagementModal } from "./disk-management-modal"

interface PCApp {
  id: string
  app_name: string
  icon_url: string | null
}

interface WeeklyStorageModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedDate: string
  onSaveComplete?: () => void
}

interface Disk {
  id: string
  disk_letter: string
  disk_name: string
  disk_type: "os" | "data"
  is_active: boolean
}

interface DiskCategory {
  id: string
  disk_id: string
  category_name: string
  display_order: number
}

interface DiskStorageEntry {
  disk_id: string
  total_storage_gb: string
  storage_left_gb: string
  categories: Map<string, string> // category_name -> storage_gb
  topApps: Array<{ app_id: string; app_name: string; storage_gb: string; rank: number }>
}

const getWeekEndDate = (dateStr: string): string => {
  const date = new Date(dateStr + "T00:00:00")
  const day = date.getDay()
  const diff = day === 0 ? 0 : 7 - day
  const weekEnd = new Date(date)
  weekEnd.setDate(date.getDate() + diff)
  return weekEnd.toISOString().split("T")[0]
}

// OS Disk fixed categories
const OS_DISK_CATEGORIES = [
  "System & reserves",
  "Desktop",
  "Downloads",
  "Documents",
  "Pictures",
  "Music",
  "Videos",
  "Temporary Files",
  "Other Profiles",
  "Others",
]

const MAX_TOP_APPS = 15

export function PCWeeklyStorageModal({
  open,
  onOpenChange,
  selectedDate,
  onSaveComplete,
}: WeeklyStorageModalProps) {
  const [disks, setDisks] = useState<Disk[]>([])
  const [diskCategories, setDiskCategories] = useState<Map<string, DiskCategory[]>>(new Map())
  const [diskStorageEntries, setDiskStorageEntries] = useState<Map<string, DiskStorageEntry>>(new Map())
  const [selectedDiskId, setSelectedDiskId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [showDiskManagement, setShowDiskManagement] = useState(false)
  const [allApps, setAllApps] = useState<PCApp[]>([])
  const [appSearchQuery, setAppSearchQuery] = useState("")
  const supabase = createBrowserClient()
  const { toast } = useToast()

  const weekEndDate = getWeekEndDate(selectedDate)
  const weekStartDate = new Date(weekEndDate)
  weekStartDate.setDate(weekStartDate.getDate() - 6)
  const weekStartStr = weekStartDate.toISOString().split("T")[0]

  useEffect(() => {
    if (open) {
      loadApps()
      loadDisks().then((loadedDisks) => {
        loadExistingStorage(loadedDisks)
      })
    } else {
      setDisks([])
      setDiskCategories(new Map())
      setDiskStorageEntries(new Map())
      setSelectedDiskId(null)
      setAppSearchQuery("")
    }
  }, [open, selectedDate])

  const loadApps = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from("pc_apps")
        .select("id, app_name, icon_url")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .order("app_name")

      if (error) throw error
      setAllApps(data || [])
    } catch (error) {
      console.error("Error loading apps:", error)
    }
  }

  const loadDisks = async (): Promise<Disk[]> => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return []

      const { data: disksData, error: disksError } = await supabase
        .from("pc_disks")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .order("disk_letter")

      if (disksError) throw disksError

      let finalDisks = disksData || []

      // Initialize default disks if none exist
      if (finalDisks.length === 0) {
        const defaultDisks = [
          { disk_letter: "C", disk_name: "OS", disk_type: "os" as const },
          { disk_letter: "D", disk_name: "Data", disk_type: "data" as const },
        ]

        const { data: newDisks, error: insertError } = await supabase
          .from("pc_disks")
          .insert(
            defaultDisks.map((d) => ({
              user_id: user.id,
              ...d,
              is_active: true,
            })),
          )
          .select()

        if (insertError) throw insertError
        finalDisks = newDisks || []
      }

      setDisks(finalDisks)

      // Load categories for each disk
      const categoriesMap = new Map<string, DiskCategory[]>()
      for (const disk of finalDisks) {
        if (disk.disk_type === "data") {
          const { data: categoriesData, error: categoriesError } = await supabase
            .from("pc_disk_categories")
            .select("*")
            .eq("disk_id", disk.id)
            .order("display_order")

          if (!categoriesError && categoriesData && categoriesData.length > 0) {
            categoriesMap.set(disk.id, categoriesData)
          } else if (!categoriesError && (!categoriesData || categoriesData.length === 0)) {
            // Initialize default categories for data disks if none exist
            const defaultCategories = ["Root", "Web Series", "Movies", "Music videos", "Audios", "Others"]
            const { data: newCategories, error: insertCatError } = await supabase
              .from("pc_disk_categories")
              .insert(
                defaultCategories.map((cat, idx) => ({
                  user_id: user.id,
                  disk_id: disk.id,
                  category_name: cat,
                  display_order: idx,
                })),
              )
              .select()

            if (!insertCatError && newCategories) {
              categoriesMap.set(disk.id, newCategories)
            }
          }
        }
      }
      setDiskCategories(categoriesMap)

      // Set first disk as selected
      if (finalDisks.length > 0) {
        setSelectedDiskId(finalDisks[0].id)
      }

      return finalDisks
    } catch (error) {
      console.error("Error loading disks:", error)
      toast({
        title: "Error",
        description: "Failed to load disks",
        variant: "destructive",
      })
      return []
    }
  }

  const loadExistingStorage = async (loadedDisks?: Disk[]) => {
    const disksToUse = loadedDisks || disks
    if (!open || disksToUse.length === 0) return

    setIsLoading(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const weekEndDate = getWeekEndDate(selectedDate)

      const { data: storageData, error: storageError } = await supabase
        .from("pc_weekly_storage")
        .select("id")
        .eq("user_id", user.id)
        .eq("week_end_date", weekEndDate)
        .maybeSingle()

      if (storageError) throw storageError

      if (!storageData) {
        setIsLoading(false)
        return
      }

      const weekStorageId = storageData.id

      // Load disk storage entries
      const { data: entriesData, error: entriesError } = await supabase
        .from("pc_disk_storage_entries")
        .select("id, disk_id, total_storage_gb, storage_left_gb")
        .eq("week_storage_id", weekStorageId)

      if (entriesError) throw entriesError

      const entriesMap = new Map<string, DiskStorageEntry>()

      for (const entry of entriesData || []) {
        // Load categories
        const { data: categoryData, error: catError } = await supabase
          .from("pc_disk_category_storage")
          .select("category_name, storage_gb")
          .eq("disk_storage_entry_id", entry.id)

        const categories = new Map<string, string>()
        if (!catError && categoryData) {
          categoryData.forEach((cat) => {
            categories.set(cat.category_name, cat.storage_gb.toString())
          })
        }

        // Load top apps (only for OS disk)
        const disk = disksToUse.find((d) => d.id === entry.disk_id)
        let topApps: Array<{ app_id: string; app_name: string; storage_gb: string; rank: number }> = []
        if (disk?.disk_type === "os") {
          const { data: topAppsData, error: topAppsError } = await supabase
            .from("pc_top_apps_storage")
            .select("app_id, app_name, storage_gb, rank")
            .eq("disk_storage_entry_id", entry.id)
            .order("rank")

          if (!topAppsError && topAppsData) {
            topApps = topAppsData.map((app) => ({
              app_id: app.app_id,
              app_name: app.app_name,
              storage_gb: app.storage_gb.toString(),
              rank: app.rank,
            }))
          }
        }

        entriesMap.set(entry.disk_id, {
          disk_id: entry.disk_id,
          total_storage_gb: entry.total_storage_gb.toString(),
          storage_left_gb: entry.storage_left_gb.toString(),
          categories,
          topApps,
        })
      }

      setDiskStorageEntries(entriesMap)
    } catch (error) {
      console.error("Error loading existing storage:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const updateDiskStorage = (diskId: string, field: "total_storage_gb" | "storage_left_gb", value: string) => {
    const entry = diskStorageEntries.get(diskId) || {
      disk_id: diskId,
      total_storage_gb: "",
      storage_left_gb: "",
      categories: new Map(),
      topApps: [],
    }

    setDiskStorageEntries(new Map(diskStorageEntries.set(diskId, { ...entry, [field]: value })))
  }

  const updateCategoryStorage = (diskId: string, categoryName: string, value: string) => {
    const entry = diskStorageEntries.get(diskId) || {
      disk_id: diskId,
      total_storage_gb: "",
      storage_left_gb: "",
      categories: new Map(),
      topApps: [],
    }

    const categories = new Map(entry.categories)
    categories.set(categoryName, value)
    setDiskStorageEntries(new Map(diskStorageEntries.set(diskId, { ...entry, categories })))
  }

  const addTopApp = (diskId: string, appId: string) => {
    const entry = diskStorageEntries.get(diskId)
    if (!entry) return

    if (entry.topApps.length >= MAX_TOP_APPS) {
      toast({
        title: "Maximum apps reached",
        description: `You can only track up to ${MAX_TOP_APPS} apps`,
      })
      return
    }

    if (entry.topApps.some((app) => app.app_id === appId)) {
      toast({
        title: "App already added",
        description: "This app is already in the list",
      })
      return
    }

    const app = allApps.find((a) => a.id === appId)
    if (!app) return

    const newRank = entry.topApps.length + 1
    const topApps = [...entry.topApps, { app_id: appId, app_name: app.app_name, storage_gb: "", rank: newRank }]

    setDiskStorageEntries(new Map(diskStorageEntries.set(diskId, { ...entry, topApps })))
    setAppSearchQuery("")
  }

  const removeTopApp = (diskId: string, index: number) => {
    const entry = diskStorageEntries.get(diskId)
    if (!entry) return

    const topApps = entry.topApps.filter((_, i) => i !== index).map((app, i) => ({ ...app, rank: i + 1 }))
    setDiskStorageEntries(new Map(diskStorageEntries.set(diskId, { ...entry, topApps })))
  }

  const updateTopAppStorage = (diskId: string, index: number, value: string) => {
    const entry = diskStorageEntries.get(diskId)
    if (!entry) return

    const topApps = [...entry.topApps]
    topApps[index] = { ...topApps[index], storage_gb: value }
    setDiskStorageEntries(new Map(diskStorageEntries.set(diskId, { ...entry, topApps })))
  }

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const weekEndDate = getWeekEndDate(selectedDate)

      // Upsert weekly storage
      const { data: storageData, error: storageError } = await supabase
        .from("pc_weekly_storage")
        .upsert(
          {
            user_id: user.id,
            week_end_date: weekEndDate,
          },
          {
            onConflict: "user_id,week_end_date",
          },
        )
        .select("id")
        .single()

      if (storageError) throw storageError

      const weekStorageId = storageData.id

      // Save disk storage entries
      for (const [diskId, entry] of diskStorageEntries.entries()) {
        const totalStorage = parseFloat(entry.total_storage_gb)
        const storageLeft = parseFloat(entry.storage_left_gb)

        if (isNaN(totalStorage) || isNaN(storageLeft) || totalStorage <= 0 || storageLeft < 0) {
          continue
        }

        // Upsert disk storage entry
        const { data: diskEntryData, error: diskEntryError } = await supabase
          .from("pc_disk_storage_entries")
          .upsert(
            {
              user_id: user.id,
              week_storage_id: weekStorageId,
              disk_id: diskId,
              total_storage_gb: Number(totalStorage.toFixed(2)),
              storage_left_gb: Number(storageLeft.toFixed(2)),
            },
            {
              onConflict: "week_storage_id,disk_id",
            },
          )
          .select("id")
          .single()

        if (diskEntryError) throw diskEntryError

        const diskEntryId = diskEntryData.id

        // Delete existing category storage
        await supabase.from("pc_disk_category_storage").delete().eq("disk_storage_entry_id", diskEntryId)

        // Insert category storage
        const categoriesToInsert = Array.from(entry.categories.entries())
          .filter(([_, value]) => value && parseFloat(value) > 0)
          .map(([categoryName, value]) => ({
            user_id: user.id,
            disk_storage_entry_id: diskEntryId,
            category_name: categoryName,
            storage_gb: Number(parseFloat(value).toFixed(2)),
          }))

        if (categoriesToInsert.length > 0) {
          const { error: catError } = await supabase.from("pc_disk_category_storage").insert(categoriesToInsert)
          if (catError) throw catError
        }

        // Handle top apps (only for OS disk)
        const disk = disks.find((d) => d.id === diskId)
        if (disk?.disk_type === "os") {
          // Delete existing top apps
          await supabase.from("pc_top_apps_storage").delete().eq("disk_storage_entry_id", diskEntryId)

          // Insert top apps
          const topAppsToInsert = entry.topApps
            .filter((app) => app.storage_gb && parseFloat(app.storage_gb) > 0)
            .map((app) => ({
              user_id: user.id,
              disk_storage_entry_id: diskEntryId,
              app_id: app.app_id,
              app_name: app.app_name,
              storage_gb: Number(parseFloat(app.storage_gb).toFixed(2)),
              rank: app.rank,
            }))

          if (topAppsToInsert.length > 0) {
            const { error: topAppsError } = await supabase.from("pc_top_apps_storage").insert(topAppsToInsert)
            if (topAppsError) throw topAppsError
          }
        }
      }

      toast({
        title: "Success",
        description: `Storage data saved for week ending ${format(new Date(weekEndDate + "T00:00:00"), "MMM d, yyyy")}`,
      })

      onSaveComplete?.()
      onOpenChange(false)
    } catch (error: any) {
      console.error("Error saving storage data:", error)
      toast({
        title: "Error",
        description: error?.message || "Failed to save storage data",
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

  const selectedDisk = disks.find((d) => d.id === selectedDiskId)
  const selectedEntry = selectedDiskId ? diskStorageEntries.get(selectedDiskId) : null
  const selectedDiskCategories =
    selectedDisk?.disk_type === "os"
      ? OS_DISK_CATEGORIES.map((cat) => ({ category_name: cat }))
      : diskCategories.get(selectedDiskId || "") || []

  const filteredApps = allApps.filter((app) =>
    app.app_name.toLowerCase().includes(appSearchQuery.toLowerCase())
  )
  const topAppIds = new Set(selectedEntry?.topApps.map((app) => app.app_id) || [])
  const availableApps = filteredApps.filter((app) => !topAppIds.has(app.id))

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="!max-w-[95vw] w-[95vw] max-h-[95vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <DialogTitle className="text-xl">Track Weekly Storage</DialogTitle>
                <DialogDescription>Enter storage information for this week</DialogDescription>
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
            <div className="space-y-6 py-4">
              <div className="p-4 rounded-lg border bg-muted/30">
                <div className="text-sm text-muted-foreground mb-1">Week Period</div>
                <div className="font-medium">
                  {formatDisplayDate(weekStartStr)} - {formatDisplayDate(weekEndDate)}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Disks</Label>
                <Button onClick={() => setShowDiskManagement(true)} variant="outline" size="sm">
                  <Settings className="mr-2 h-4 w-4" />
                  Manage Disks
                </Button>
              </div>

              {disks.length === 0 ? (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  No disks configured. Click "Manage Disks" to add disks.
                </div>
              ) : (
                <Tabs value={selectedDiskId || undefined} onValueChange={setSelectedDiskId}>
                  <TabsList className="grid w-full grid-cols-2">
                    {disks.map((disk) => (
                      <TabsTrigger key={disk.id} value={disk.id}>
                        {disk.disk_letter}: {disk.disk_name}
                      </TabsTrigger>
                    ))}
                  </TabsList>

                  {disks.map((disk) => {
                    const entry = diskStorageEntries.get(disk.id) || {
                      disk_id: disk.id,
                      total_storage_gb: "",
                      storage_left_gb: "",
                      categories: new Map(),
                      topApps: [],
                    }

                    const categories =
                      disk.disk_type === "os"
                        ? OS_DISK_CATEGORIES.map((cat) => ({ category_name: cat }))
                        : diskCategories.get(disk.id) || []

                    return (
                      <TabsContent key={disk.id} value={disk.id} className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Total Storage (GB) *</Label>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              value={entry.total_storage_gb}
                              onChange={(e) => updateDiskStorage(disk.id, "total_storage_gb", e.target.value)}
                              placeholder="0.00"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Storage Left (GB) *</Label>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              value={entry.storage_left_gb}
                              onChange={(e) => updateDiskStorage(disk.id, "storage_left_gb", e.target.value)}
                              placeholder="0.00"
                            />
                          </div>
                        </div>

                        <div className="space-y-4">
                          <Label className="text-base font-semibold">Storage by Category (GB)</Label>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {categories.map((category) => {
                              const categoryName =
                                typeof category === "string" ? category : category.category_name
                              const categoryValue = entry.categories.get(categoryName) || ""
                              return (
                                <div key={categoryName} className="space-y-2">
                                  <Label>{categoryName}</Label>
                                  <Input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={categoryValue}
                                    onChange={(e) => updateCategoryStorage(disk.id, categoryName, e.target.value)}
                                    placeholder="0.00"
                                  />
                                </div>
                              )
                            })}
                          </div>
                        </div>

                        {disk.disk_type === "os" && (
                          <div className="space-y-4">
                            <div className="flex items-center justify-between">
                              <Label className="text-base font-semibold">
                                Top Apps Storage (up to {MAX_TOP_APPS})
                              </Label>
                              {entry.topApps.length < MAX_TOP_APPS && (
                                <div className="relative flex-1 max-w-xs">
                                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                  <Input
                                    type="text"
                                    placeholder="Search apps to add..."
                                    value={appSearchQuery}
                                    onChange={(e) => setAppSearchQuery(e.target.value)}
                                    className="pl-9"
                                  />
                                  {appSearchQuery && availableApps.length > 0 && (
                                    <div className="absolute z-50 w-full mt-1 bg-background border rounded-lg shadow-lg max-h-60 overflow-y-auto">
                                      {availableApps.slice(0, 10).map((app) => (
                                        <div
                                          key={app.id}
                                          className="flex items-center justify-between p-2 hover:bg-muted cursor-pointer border-b last:border-0"
                                          onClick={() => addTopApp(disk.id, app.id)}
                                        >
                                          <div className="flex items-center gap-2">
                                            {app.icon_url && (
                                              <img
                                                src={app.icon_url}
                                                alt={app.app_name}
                                                className="h-5 w-5 rounded object-cover"
                                              />
                                            )}
                                            <span className="text-sm">{app.app_name}</span>
                                          </div>
                                          <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            className="h-6 w-6 p-0"
                                            onClick={(e) => {
                                              e.stopPropagation()
                                              addTopApp(disk.id, app.id)
                                            }}
                                          >
                                            <Plus className="h-3 w-3" />
                                          </Button>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>

                            {entry.topApps.length === 0 ? (
                              <div className="text-center py-8 text-sm text-muted-foreground border rounded-lg">
                                No apps added. Search and add apps above.
                              </div>
                            ) : (
                              <div className="border rounded-lg overflow-hidden">
                                <div className="overflow-y-auto max-h-[400px]">
                                  <table className="w-full border-collapse text-sm">
                                    <thead className="bg-muted/50 sticky top-0">
                                      <tr>
                                        <th className="p-2 text-left text-xs font-semibold border-b">Rank</th>
                                        <th className="p-2 text-left text-xs font-semibold border-b">App</th>
                                        <th className="p-2 text-center text-xs font-semibold border-b">Storage (GB)</th>
                                        <th className="p-2 text-center text-xs font-semibold border-b">Action</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {entry.topApps.map((app, index) => {
                                        const appInfo = allApps.find((a) => a.id === app.app_id)
                                        return (
                                          <tr key={app.app_id} className="border-b hover:bg-muted/20">
                                            <td className="p-2">
                                              <span className="text-xs font-medium">#{app.rank}</span>
                                            </td>
                                            <td className="p-2">
                                              <div className="flex items-center gap-2">
                                                {appInfo?.icon_url && (
                                                  <img
                                                    src={appInfo.icon_url}
                                                    alt={appInfo.app_name}
                                                    className="h-5 w-5 rounded object-cover flex-shrink-0"
                                                  />
                                                )}
                                                <span className="text-xs font-medium truncate">
                                                  {appInfo?.app_name || app.app_name || "Unknown App"}
                                                </span>
                                              </div>
                                            </td>
                                            <td className="p-2">
                                              <Input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                value={app.storage_gb}
                                                onChange={(e) => updateTopAppStorage(disk.id, index, e.target.value)}
                                                placeholder="0.00"
                                                className="h-7 text-center text-xs w-24"
                                              />
                                            </td>
                                            <td className="p-2 text-center">
                                              <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="h-7 w-7"
                                                onClick={() => removeTopApp(disk.id, index)}
                                              >
                                                <X className="h-3 w-3" />
                                              </Button>
                                            </td>
                                          </tr>
                                        )
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </TabsContent>
                    )
                  })}
                </Tabs>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={isSaving || isLoading}>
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

      <PCWeeklyStorageDiskManagementModal
        open={showDiskManagement}
        onOpenChange={setShowDiskManagement}
        onDisksUpdated={loadDisks}
      />
    </>
  )
}
