"use client"

import { useState, useEffect, useRef } from "react"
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
import { useToast } from "@/hooks/use-toast"
import { Loader2, Calendar, Plus, X, Search, Trash2 } from "lucide-react"
import { format } from "date-fns"

interface App {
  id: string
  app_name: string
  icon_url: string | null
}

interface WeeklyStorageModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedDate: string
  allApps: App[]
  onSaveComplete?: () => void
}

interface CategoryData {
  category_name: string
  storage_gb: string
}

interface TopAppData {
  app_id: string
  app_name?: string
  storage_gb: string
  rank: number
}

// Get week end date (Sunday) for a given date
const getWeekEndDate = (dateStr: string): string => {
  const date = new Date(dateStr + "T00:00:00")
  const day = date.getDay() // 0 = Sunday, 6 = Saturday
  const diff = day === 0 ? 0 : 7 - day // Days to add to get to Sunday
  const weekEnd = new Date(date)
  weekEnd.setDate(date.getDate() + diff)
  return weekEnd.toISOString().split("T")[0]
}

const CATEGORIES = ["Downloads", "Videos", "Images", "Audio", "Documents", "Apps"]
const MAX_TOP_APPS = 15

export function WeeklyStorageModal({
  open,
  onOpenChange,
  selectedDate,
  allApps,
  onSaveComplete,
}: WeeklyStorageModalProps) {
  const [systemStorageGb, setSystemStorageGb] = useState("")
  const [freeSpaceGb, setFreeSpaceGb] = useState("")
  const [usedStorageGb, setUsedStorageGb] = useState("")
  const [categories, setCategories] = useState<CategoryData[]>([])
  const [topApps, setTopApps] = useState<TopAppData[]>([])
  const [appSearchQuery, setAppSearchQuery] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const supabase = createBrowserClient()
  const { toast } = useToast()

  const weekEndDate = getWeekEndDate(selectedDate)
  const weekStartDate = new Date(weekEndDate)
  weekStartDate.setDate(weekStartDate.getDate() - 6)
  const weekStartStr = weekStartDate.toISOString().split("T")[0]

  // Initialize categories
  useEffect(() => {
    if (open && categories.length === 0) {
      setCategories(
        CATEGORIES.map((cat) => ({
          category_name: cat,
          storage_gb: "",
        }))
      )
    }
  }, [open, categories.length])

  // Load existing weekly storage when modal opens
  useEffect(() => {
    if (open) {
      loadExistingStorage()
    } else {
      // Reset state when modal closes
      setSystemStorageGb("")
      setFreeSpaceGb("")
      setUsedStorageGb("")
      setCategories(
        CATEGORIES.map((cat) => ({
          category_name: cat,
          storage_gb: "",
        }))
      )
      setTopApps([])
      setAppSearchQuery("")
    }
  }, [open, selectedDate])

  const loadExistingStorage = async () => {
    setIsLoading(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      // Fetch weekly storage
      const { data: storageData, error: storageError } = await supabase
        .from("android_weekly_storage")
        .select("id, system_storage_gb, free_space_gb, used_storage_gb")
        .eq("user_id", user.id)
        .eq("week_end_date", weekEndDate)
        .maybeSingle()

      if (storageError) throw storageError

      if (storageData) {
        setSystemStorageGb(storageData.system_storage_gb?.toString() || "")
        setFreeSpaceGb(storageData.free_space_gb?.toString() || "")
        setUsedStorageGb(storageData.used_storage_gb?.toString() || "")

        // Fetch categories
        const { data: categoriesData, error: categoriesError } = await supabase
          .from("weekly_storage_categories")
          .select("category_name, storage_gb")
          .eq("week_storage_id", storageData.id)

        if (!categoriesError && categoriesData) {
          const categoryMap = new Map(
            categoriesData.map((c) => [c.category_name, c.storage_gb.toString()])
          )
          setCategories(
            CATEGORIES.map((cat) => ({
              category_name: cat,
              storage_gb: categoryMap.get(cat) || "",
            }))
          )
        }

        // Fetch top apps
        const { data: topAppsData, error: topAppsError } = await supabase
          .from("weekly_storage_top_apps")
          .select("app_id, storage_gb, rank")
          .eq("week_storage_id", storageData.id)
          .order("rank", { ascending: true })

        if (!topAppsError && topAppsData) {
          const appsWithNames = topAppsData.map((app) => {
            const appInfo = allApps.find((a) => a.id === app.app_id)
            return {
              app_id: app.app_id,
              app_name: appInfo?.app_name,
              storage_gb: app.storage_gb.toString(),
              rank: app.rank,
            }
          })
          setTopApps(appsWithNames)
        }
      } else {
        // Initialize empty state
        setCategories(
          CATEGORIES.map((cat) => ({
            category_name: cat,
            storage_gb: "",
          }))
        )
        setTopApps([])
      }
    } catch (error) {
      console.error("Error loading weekly storage:", error)
      toast({
        title: "Error",
        description: "Failed to load existing storage data",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const updateCategory = (categoryName: string, value: string) => {
    setCategories(
      categories.map((cat) =>
        cat.category_name === categoryName ? { ...cat, storage_gb: value } : cat
      )
    )
  }

  const addTopApp = (appId: string) => {
    if (topApps.length >= MAX_TOP_APPS) {
      toast({
        title: "Maximum apps reached",
        description: `You can only track up to ${MAX_TOP_APPS} apps`,
        variant: "default",
      })
      return
    }

    if (topApps.some((app) => app.app_id === appId)) {
      toast({
        title: "App already added",
        description: "This app is already in the list",
        variant: "default",
      })
      return
    }

    const app = allApps.find((a) => a.id === appId)
    if (!app) return

    const newRank = topApps.length + 1
    setTopApps([
      ...topApps,
      {
        app_id: appId,
        app_name: app.app_name,
        storage_gb: "",
        rank: newRank,
      },
    ])
    setAppSearchQuery("")
  }

  const removeTopApp = (index: number) => {
    const removed = topApps[index]
    const updated = topApps.filter((_, i) => i !== index)
    // Re-rank remaining apps
    const reRanked = updated.map((app, i) => ({
      ...app,
      rank: i + 1,
    }))
    setTopApps(reRanked)
  }

  const updateTopApp = (index: number, field: "storage_gb", value: string) => {
    const updated = [...topApps]
    updated[index] = { ...updated[index], [field]: value }
    setTopApps(updated)
  }

  // Filter apps for search
  const filteredApps = allApps.filter((app) =>
    app.app_name.toLowerCase().includes(appSearchQuery.toLowerCase())
  )

  const topAppIds = new Set(topApps.map((app) => app.app_id))
  const availableApps = filteredApps.filter((app) => !topAppIds.has(app.id))

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      // Validate system storage
      const systemStorage = parseFloat(systemStorageGb)
      if (isNaN(systemStorage) || systemStorage <= 0) {
        toast({
          title: "Validation Error",
          description: "System storage must be a positive number",
          variant: "destructive",
        })
        setIsSaving(false)
        return
      }

      // Validate free space
      const freeSpace = parseFloat(freeSpaceGb)
      if (isNaN(freeSpace) || freeSpace < 0) {
        toast({
          title: "Validation Error",
          description: "Free space must be a non-negative number",
          variant: "destructive",
        })
        setIsSaving(false)
        return
      }

      // Validate used storage
      const usedStorage = parseFloat(usedStorageGb)
      if (isNaN(usedStorage) || usedStorage < 0) {
        toast({
          title: "Validation Error",
          description: "Used storage must be a non-negative number",
          variant: "destructive",
        })
        setIsSaving(false)
        return
      }

      // Validate categories
      for (const category of categories) {
        if (category.storage_gb) {
          const catStorage = parseFloat(category.storage_gb)
          if (isNaN(catStorage) || catStorage < 0) {
            toast({
              title: "Validation Error",
              description: `${category.category_name} storage must be a non-negative number`,
              variant: "destructive",
            })
            setIsSaving(false)
            return
          }
        }
      }

      // Validate top apps
      for (const app of topApps) {
        if (!app.storage_gb) {
          toast({
            title: "Validation Error",
            description: `Please enter storage for ${app.app_name || "app"}`,
            variant: "destructive",
          })
          setIsSaving(false)
          return
        }
        const appStorage = parseFloat(app.storage_gb)
        if (isNaN(appStorage) || appStorage < 0) {
          toast({
            title: "Validation Error",
            description: `Storage for ${app.app_name || "app"} must be a non-negative number`,
            variant: "destructive",
          })
          setIsSaving(false)
          return
        }
      }

      // Upsert weekly storage
      const { data: storageData, error: storageError } = await supabase
        .from("android_weekly_storage")
        .upsert(
          {
            user_id: user.id,
            week_end_date: weekEndDate,
            system_storage_gb: Number(systemStorage.toFixed(2)),
            free_space_gb: Number(freeSpace.toFixed(2)),
            used_storage_gb: Number(usedStorage.toFixed(2)),
          },
          {
            onConflict: "user_id,week_end_date",
          }
        )
        .select("id")
        .single()

      if (storageError) throw storageError

      const weekStorageId = storageData.id

      // Delete existing categories and top apps
      await supabase.from("weekly_storage_categories").delete().eq("week_storage_id", weekStorageId)
      await supabase.from("weekly_storage_top_apps").delete().eq("week_storage_id", weekStorageId)

      // Insert categories
      const categoriesToInsert = categories
        .filter((cat) => cat.storage_gb)
        .map((cat) => ({
          user_id: user.id,
          week_storage_id: weekStorageId,
          category_name: cat.category_name,
          storage_gb: Number(parseFloat(cat.storage_gb).toFixed(2)),
        }))

      if (categoriesToInsert.length > 0) {
        const { error: categoriesError } = await supabase
          .from("weekly_storage_categories")
          .insert(categoriesToInsert)

        if (categoriesError) throw categoriesError
      }

      // Insert top apps
      const topAppsToInsert = topApps.map((app) => ({
        user_id: user.id,
        week_storage_id: weekStorageId,
        app_id: app.app_id,
        storage_gb: Number(parseFloat(app.storage_gb).toFixed(2)),
        rank: app.rank,
      }))

      if (topAppsToInsert.length > 0) {
        const { error: topAppsError } = await supabase
          .from("weekly_storage_top_apps")
          .insert(topAppsToInsert)

        if (topAppsError) throw topAppsError
      }

      toast({
        title: "Success",
        description: `Storage data saved for week ending ${format(new Date(weekEndDate + "T00:00:00"), "MMM d, yyyy")}`,
      })

      onSaveComplete?.()
      onOpenChange(false)
    } catch (error: any) {
      console.error("Error saving storage data:", error)
      const errorMessage = error?.message || error?.details || "Failed to save storage data"
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  // Format date for display
  const formatDisplayDate = (dateStr: string): string => {
    try {
      const date = new Date(dateStr + "T00:00:00")
      return format(date, "MMM d, yyyy")
    } catch {
      return dateStr
    }
  }

  // Calculate used storage from system and free
  const calculateUsedStorage = () => {
    const system = parseFloat(systemStorageGb) || 0
    const free = parseFloat(freeSpaceGb) || 0
    const used = system - free
    if (used > 0 && !usedStorageGb) {
      setUsedStorageGb(used.toFixed(2))
    }
  }

  useEffect(() => {
    if (systemStorageGb && freeSpaceGb) {
      calculateUsedStorage()
    }
  }, [systemStorageGb, freeSpaceGb])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!max-w-[90vw] w-[90vw] max-h-[95vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <DialogTitle className="text-xl">Track Weekly Storage</DialogTitle>
              <DialogDescription>
                Enter storage information for this week. System storage and free space are required.
              </DialogDescription>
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
            {/* Week Period */}
            <div className="p-4 rounded-lg border bg-muted/30">
              <div className="text-sm text-muted-foreground mb-1">Week Period</div>
              <div className="font-medium">
                {formatDisplayDate(weekStartStr)} - {formatDisplayDate(weekEndDate)}
              </div>
            </div>

            {/* System Storage and Free Space */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="system-storage">System Storage (GB) *</Label>
                <Input
                  id="system-storage"
                  type="number"
                  step="0.01"
                  min="0"
                  value={systemStorageGb}
                  onChange={(e) => setSystemStorageGb(e.target.value)}
                  placeholder="0.00"
                />
                <p className="text-xs text-muted-foreground">Total phone storage capacity</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="free-space">Free Space (GB) *</Label>
                <Input
                  id="free-space"
                  type="number"
                  step="0.01"
                  min="0"
                  value={freeSpaceGb}
                  onChange={(e) => setFreeSpaceGb(e.target.value)}
                  placeholder="0.00"
                />
                <p className="text-xs text-muted-foreground">Available free space</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="used-storage">Used Storage (GB) *</Label>
                <Input
                  id="used-storage"
                  type="number"
                  step="0.01"
                  min="0"
                  value={usedStorageGb}
                  onChange={(e) => setUsedStorageGb(e.target.value)}
                  placeholder="0.00"
                />
                <p className="text-xs text-muted-foreground">Total used storage</p>
              </div>
            </div>

            {/* Storage Categories */}
            <div className="space-y-4">
              <Label className="text-base font-semibold">Storage by Category (GB)</Label>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {categories.map((category) => (
                  <div key={category.category_name} className="space-y-2">
                    <Label htmlFor={`category-${category.category_name}`}>
                      {category.category_name}
                    </Label>
                    <Input
                      id={`category-${category.category_name}`}
                      type="number"
                      step="0.01"
                      min="0"
                      value={category.storage_gb}
                      onChange={(e) => updateCategory(category.category_name, e.target.value)}
                      placeholder="0.00"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Top Apps */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">
                  Top Apps Storage (up to {MAX_TOP_APPS})
                </Label>
                {topApps.length < MAX_TOP_APPS && (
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
                            onClick={() => addTopApp(app.id)}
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
                                addTopApp(app.id)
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

              {topApps.length === 0 ? (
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
                        {topApps.map((app, index) => {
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
                                  onChange={(e) => updateTopApp(index, "storage_gb", e.target.value)}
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
                                  onClick={() => removeTopApp(index)}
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
  )
}
