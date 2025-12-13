"use client"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Loader2, HardDrive } from "lucide-react"

interface WeeklyStorageEntry {
  id: string
  week_end_date: string
  system_storage_gb: number | null
  free_space_gb: number | null
  used_storage_gb: number
  created_at: string
}

interface CategoryEntry {
  category_name: string
  storage_gb: number
}

interface TopAppEntry {
  app_id: string
  app_name: string | null
  storage_gb: number
  rank: number
  icon_url: string | null
}

interface WeeklyStorageSectionProps {
  selectedDate: string
  allApps: Array<{
    id: string
    app_name: string
    icon_url: string | null
  }>
  refreshKey?: number
  onTrackStorage?: () => void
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

// Format date for display
const formatDate = (dateStr: string): string => {
  const date = new Date(dateStr + "T00:00:00")
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

// Format storage for display
const formatStorage = (gb: number | null): string => {
  if (gb === null || gb === undefined) return "N/A"
  return `${gb.toFixed(2)} GB`
}

// Get storage color based on usage percentage
const getStorageColor = (used: number, total: number | null): string => {
  if (!total || total === 0) return "text-muted-foreground"
  const percentage = (used / total) * 100
  if (percentage >= 90) {
    return "text-red-600 dark:text-red-400" // Very high
  } else if (percentage >= 75) {
    return "text-orange-600 dark:text-orange-400" // High
  } else if (percentage >= 50) {
    return "text-yellow-600 dark:text-yellow-400" // Medium
  } else {
    return "text-green-600 dark:text-green-400" // Low
  }
}

export function WeeklyStorageSection({
  selectedDate,
  allApps,
  refreshKey = 0,
  onTrackStorage,
}: WeeklyStorageSectionProps) {
  const [weeklyStorage, setWeeklyStorage] = useState<WeeklyStorageEntry | null>(null)
  const [categories, setCategories] = useState<CategoryEntry[]>([])
  const [topApps, setTopApps] = useState<TopAppEntry[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const supabase = createBrowserClient()

  useEffect(() => {
    const fetchWeeklyStorage = async () => {
      setIsLoading(true)
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (!user) {
          setIsLoading(false)
          return
        }

        const weekEndDate = getWeekEndDate(selectedDate)

        const { data: storageData, error: storageError } = await supabase
          .from("android_weekly_storage")
          .select("id, week_end_date, system_storage_gb, free_space_gb, used_storage_gb, created_at")
          .eq("user_id", user.id)
          .eq("week_end_date", weekEndDate)
          .maybeSingle()

        if (storageError) {
          console.error("Error fetching weekly storage:", storageError)
          setIsLoading(false)
          return
        }

        setWeeklyStorage(storageData as WeeklyStorageEntry | null)

        if (storageData) {
          // Fetch categories
          const { data: categoriesData, error: categoriesError } = await supabase
            .from("weekly_storage_categories")
            .select("category_name, storage_gb")
            .eq("week_storage_id", storageData.id)
            .order("category_name", { ascending: true })

          if (!categoriesError && categoriesData) {
            setCategories(categoriesData as CategoryEntry[])
          }

          // Fetch top apps
          const { data: topAppsData, error: topAppsError } = await supabase
            .from("weekly_storage_top_apps")
            .select("app_id, storage_gb, rank")
            .eq("week_storage_id", storageData.id)
            .order("rank", { ascending: true })

          if (!topAppsError && topAppsData) {
            // Enrich with app names and icons
            const enrichedTopApps = topAppsData.map((app) => {
              const appInfo = allApps.find((a) => a.id === app.app_id)
              return {
                app_id: app.app_id,
                app_name: appInfo?.app_name || null,
                storage_gb: app.storage_gb,
                rank: app.rank,
                icon_url: appInfo?.icon_url || null,
              }
            })
            setTopApps(enrichedTopApps)
          }
        } else {
          setCategories([])
          setTopApps([])
        }
      } catch (error) {
        console.error("Error fetching weekly storage:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchWeeklyStorage()
  }, [selectedDate, refreshKey, supabase, allApps])

  const weekEndDate = getWeekEndDate(selectedDate)
  const weekStartDate = new Date(weekEndDate)
  weekStartDate.setDate(weekStartDate.getDate() - 6)
  const weekStartStr = weekStartDate.toISOString().split("T")[0]

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Weekly Storage Tracking</CardTitle>
            {onTrackStorage && (
              <Button onClick={onTrackStorage} variant="outline" size="sm">
                <HardDrive className="mr-2 h-4 w-4" />
                Track Storage
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    )
  }

  if (!weeklyStorage) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Weekly Storage Tracking</CardTitle>
            {onTrackStorage && (
              <Button onClick={onTrackStorage} variant="outline" size="sm">
                <HardDrive className="mr-2 h-4 w-4" />
                Track Storage
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground text-center py-4">
              No storage data tracked for this week. Click "Track Storage" to get started.
            </p>
            <div className="text-xs text-muted-foreground text-center">
              Week: {formatDate(weekStartStr)} - {formatDate(weekEndDate)}
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  const systemStorage = weeklyStorage.system_storage_gb || 0
  const freeSpace = weeklyStorage.free_space_gb || 0
  const usedStorage = weeklyStorage.used_storage_gb
  const usagePercentage = systemStorage > 0 ? (usedStorage / systemStorage) * 100 : 0

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Weekly Storage Tracking</CardTitle>
          {onTrackStorage && (
            <Button onClick={onTrackStorage} variant="outline" size="sm">
              <HardDrive className="mr-2 h-4 w-4" />
              Track Storage
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Week Period */}
        <div className="text-sm text-muted-foreground text-center">
          Week: {formatDate(weekStartStr)} - {formatDate(weekEndDate)}
        </div>

        {/* System Storage Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-lg border bg-muted/30 text-center">
            <div className="text-xs text-muted-foreground mb-1">System Storage</div>
            <div className="text-2xl font-bold">{formatStorage(systemStorage)}</div>
            <div className="text-xs text-muted-foreground mt-1">Total Capacity</div>
          </div>
          <div className="p-4 rounded-lg border bg-muted/30 text-center">
            <div className="text-xs text-muted-foreground mb-1">Free Space</div>
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">
              {formatStorage(freeSpace)}
            </div>
            <div className="text-xs text-muted-foreground mt-1">Available</div>
          </div>
          <div className="p-4 rounded-lg border bg-muted/30 text-center">
            <div className="text-xs text-muted-foreground mb-1">Used Storage</div>
            <div
              className={`text-2xl font-bold ${getStorageColor(usedStorage, systemStorage)}`}
            >
              {formatStorage(usedStorage)}
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              {usagePercentage.toFixed(1)}% Used
            </div>
          </div>
        </div>

        {/* Storage by Category */}
        {categories.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Storage by Category</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {categories.map((category) => (
                <div
                  key={category.category_name}
                  className="p-3 rounded-lg border bg-muted/20 flex items-center justify-between"
                >
                  <span className="text-sm font-medium">{category.category_name}</span>
                  <span className="text-sm font-semibold">{formatStorage(category.storage_gb)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Top Apps */}
        {topApps.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Top Apps by Storage</h3>
            <div className="border rounded-lg overflow-hidden">
              <div className="overflow-y-auto max-h-[300px]">
                <table className="w-full border-collapse text-sm">
                  <thead className="bg-muted/50 sticky top-0">
                    <tr>
                      <th className="p-2 text-left text-xs font-semibold border-b">Rank</th>
                      <th className="p-2 text-left text-xs font-semibold border-b">App</th>
                      <th className="p-2 text-right text-xs font-semibold border-b">Storage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topApps.map((app) => (
                      <tr key={app.app_id} className="border-b hover:bg-muted/20">
                        <td className="p-2">
                          <span className="text-xs font-medium">#{app.rank}</span>
                        </td>
                        <td className="p-2">
                          <div className="flex items-center gap-2">
                            {app.icon_url && (
                              <img
                                src={app.icon_url}
                                alt={app.app_name || "App"}
                                className="h-5 w-5 rounded object-cover flex-shrink-0"
                              />
                            )}
                            <span className="text-xs font-medium truncate">
                              {app.app_name || "Unknown App"}
                            </span>
                          </div>
                        </td>
                        <td className="p-2 text-right">
                          <span className="text-xs font-semibold">{formatStorage(app.storage_gb)}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Summary if no categories or apps */}
        {categories.length === 0 && topApps.length === 0 && (
          <div className="text-center py-4 text-sm text-muted-foreground">
            No category or app breakdown available. Edit storage data to add details.
          </div>
        )}
      </CardContent>
    </Card>
  )
}
