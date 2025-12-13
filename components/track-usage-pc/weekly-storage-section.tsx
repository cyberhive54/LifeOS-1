"use client"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Loader2, HardDrive } from "lucide-react"

interface WeeklyStorageSectionProps {
  selectedDate: string
  refreshKey?: number
  onTrackStorage?: () => void
}

const getWeekEndDate = (dateStr: string): string => {
  const date = new Date(dateStr + "T00:00:00")
  const day = date.getDay()
  const diff = day === 0 ? 0 : 7 - day
  const weekEnd = new Date(date)
  weekEnd.setDate(date.getDate() + diff)
  return weekEnd.toISOString().split("T")[0]
}

const formatDate = (dateStr: string): string => {
  const date = new Date(dateStr + "T00:00:00")
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

export function PCWeeklyStorageSection({
  selectedDate,
  refreshKey = 0,
  onTrackStorage,
}: WeeklyStorageSectionProps) {
  const [hasData, setHasData] = useState(false)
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
          .from("pc_weekly_storage")
          .select("id")
          .eq("user_id", user.id)
          .eq("week_end_date", weekEndDate)
          .maybeSingle()

        if (storageError) {
          console.error("Error fetching weekly storage:", storageError)
          setIsLoading(false)
          return
        }

        setHasData(!!storageData)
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
        <div className="text-sm text-muted-foreground text-center">
          Week: {formatDate(weekStartStr)} - {formatDate(weekEndDate)}
        </div>
        {hasData ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Storage data tracked for this week. Click "Track Storage" to edit.
          </p>
        ) : (
          <p className="text-sm text-muted-foreground text-center py-4">
            No storage data tracked for this week. Click "Track Storage" to get started.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
