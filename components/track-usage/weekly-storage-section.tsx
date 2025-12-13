"use client"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Loader2, HardDrive } from "lucide-react"

interface WeeklyStorageEntry {
  id: string
  week_end_date: string
  used_storage_gb: number
  created_at: string
}

interface WeeklyStorageSectionProps {
  selectedDate: string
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

// Get storage color based on usage
const getStorageColor = (gb: number): string => {
  if (gb >= 100) {
    return "text-red-600 dark:text-red-400" // Very high
  } else if (gb >= 64) {
    return "text-orange-600 dark:text-orange-400" // High
  } else if (gb >= 32) {
    return "text-yellow-600 dark:text-yellow-400" // Medium
  } else {
    return "text-green-600 dark:text-green-400" // Low
  }
}

export function WeeklyStorageSection({ selectedDate, refreshKey = 0, onTrackStorage }: WeeklyStorageSectionProps) {
  const [weeklyStorage, setWeeklyStorage] = useState<WeeklyStorageEntry | null>(null)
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

        const { data, error } = await supabase
          .from("android_weekly_storage")
          .select("id, week_end_date, used_storage_gb, created_at")
          .eq("user_id", user.id)
          .eq("week_end_date", weekEndDate)
          .maybeSingle()

        if (error) {
          console.error("Error fetching weekly storage:", error)
          setIsLoading(false)
          return
        }

        setWeeklyStorage(data as WeeklyStorageEntry | null)
      } catch (error) {
        console.error("Error fetching weekly storage:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchWeeklyStorage()
  }, [selectedDate, refreshKey, supabase])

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
        {/* Storage Info */}
        <div className="text-center p-6 rounded-lg border bg-muted/30">
          <div className="text-sm text-muted-foreground mb-2">
            Week: {formatDate(weekStartStr)} - {formatDate(weekEndDate)}
          </div>
          <div className={`text-4xl font-bold ${getStorageColor(weeklyStorage.used_storage_gb)}`}>
            {weeklyStorage.used_storage_gb.toFixed(2)} GB
          </div>
          <div className="text-sm text-muted-foreground mt-2">
            Storage used as of {formatDate(weeklyStorage.week_end_date)}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

