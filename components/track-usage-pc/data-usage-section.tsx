"use client"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Loader2, Wifi } from "lucide-react"

interface DataUsageEntry {
  app_id: string | null
  app_name: string
  wifi_mb: number
  total_data_mb: number
  icon_url?: string | null
}

interface DataUsageSectionProps {
  selectedDate: string
  lifeDayId: string | null
  allApps: Array<{
    id: string
    app_name: string
    icon_url: string | null
  }>
  refreshKey?: number
  onTrackDataUsage?: () => void
}

const getDataColor = (dataMB: number): string => {
  const dataGB = dataMB / 1024

  if (dataGB >= 5) {
    return "text-red-700 dark:text-red-500"
  } else if (dataGB >= 2) {
    return "text-red-600 dark:text-red-400"
  } else if (dataGB >= 1) {
    return "text-orange-600 dark:text-orange-400"
  } else if (dataGB >= 0.5) {
    return "text-yellow-600 dark:text-yellow-400"
  } else {
    return "text-green-600 dark:text-green-400"
  }
}

const formatData = (mb: number): string => {
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2)} GB`
  }
  return `${mb.toFixed(2)} MB`
}

export function PCDataUsageSection({
  selectedDate,
  lifeDayId,
  allApps,
  refreshKey = 0,
  onTrackDataUsage,
}: DataUsageSectionProps) {
  const [dataUsage, setDataUsage] = useState<DataUsageEntry[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const supabase = createBrowserClient()

  useEffect(() => {
    if (!lifeDayId) {
      setDataUsage([])
      return
    }

    const fetchDataUsage = async () => {
      setIsLoading(true)
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (!user) {
          setIsLoading(false)
          return
        }

        const { data, error } = await supabase
          .from("pc_data_usage")
          .select("app_id, app_name, wifi_mb, total_data_mb")
          .eq("user_id", user.id)
          .eq("life_day_id", lifeDayId)
          .order("total_data_mb", { ascending: false })

        if (error) {
          console.error("Error fetching data usage:", error)
          setIsLoading(false)
          return
        }

        const enrichedData = (data || []).map((entry) => {
          const app = allApps.find((a) => a.id === entry.app_id)
          return {
            ...entry,
            icon_url: app?.icon_url || null,
          }
        })

        setDataUsage(enrichedData as DataUsageEntry[])
      } catch (error) {
        console.error("Error fetching data usage:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchDataUsage()
  }, [lifeDayId, selectedDate, allApps, refreshKey, supabase])

  const totalWiFi = dataUsage.reduce((sum, entry) => sum + Number(entry.wifi_mb || 0), 0)
  const totalData = totalWiFi

  const top3Apps = dataUsage.slice(0, 3)

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Wi-Fi Data Usage</CardTitle>
            {onTrackDataUsage && (
              <Button onClick={onTrackDataUsage} variant="outline" size="sm">
                <Wifi className="mr-2 h-4 w-4" />
                Track Data Usage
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

  if (!lifeDayId) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Wi-Fi Data Usage</CardTitle>
            {onTrackDataUsage && (
              <Button onClick={onTrackDataUsage} variant="outline" size="sm">
                <Wifi className="mr-2 h-4 w-4" />
                Track Data Usage
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            Save usage data first to track Wi-Fi data usage
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Wi-Fi Data Usage</CardTitle>
          {onTrackDataUsage && (
            <Button onClick={onTrackDataUsage} variant="outline" size="sm">
              <Wifi className="mr-2 h-4 w-4" />
              Track Data Usage
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {dataUsage.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            No data usage tracked for this date. Click "Track Data Usage" to get started.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg border bg-muted/30 text-center">
                <div className="text-xs text-muted-foreground mb-1">Total Wi-Fi</div>
                <div className={`text-2xl font-bold ${getDataColor(totalData)}`}>{formatData(totalData)}</div>
              </div>
              <div className="p-4 rounded-lg border bg-muted/30 text-center">
                <div className="text-xs text-muted-foreground mb-1">Apps Tracked</div>
                <div className="text-2xl font-bold">{dataUsage.length}</div>
              </div>
            </div>

            {top3Apps.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold">Top Apps</h3>
                <div className="space-y-2">
                  {top3Apps.map((entry, index) => (
                    <div
                      key={entry.app_id || index}
                      className="flex items-center justify-between p-3 rounded-lg border bg-muted/20"
                    >
                      <div className="flex items-center gap-2">
                        {entry.icon_url && (
                          <img
                            src={entry.icon_url}
                            alt={entry.app_name}
                            className="h-5 w-5 rounded object-cover"
                          />
                        )}
                        <span className="text-sm font-medium">{entry.app_name}</span>
                      </div>
                      <span className={`text-sm font-semibold ${getDataColor(entry.total_data_mb)}`}>
                        {formatData(entry.total_data_mb)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
