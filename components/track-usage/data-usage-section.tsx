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
  mobile_mb: number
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

// Color coding function
const getDataColor = (dataMB: number): string => {
  const dataGB = dataMB / 1024

  if (dataGB >= 5) {
    return "text-red-700 dark:text-red-500" // Extreme red
  } else if (dataGB >= 2) {
    return "text-red-600 dark:text-red-400" // Red/light red
  } else if (dataGB >= 1) {
    return "text-orange-600 dark:text-orange-400" // Orange
  } else if (dataGB >= 0.5) {
    return "text-yellow-600 dark:text-yellow-400" // Yellow
  } else {
    return "text-green-600 dark:text-green-400" // Green
  }
}

// Format data for display
const formatData = (mb: number): string => {
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2)} GB`
  }
  return `${mb.toFixed(2)} MB`
}

export function DataUsageSection({ selectedDate, lifeDayId, allApps, refreshKey = 0, onTrackDataUsage }: DataUsageSectionProps) {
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
          .from("android_data_usage")
          .select("app_id, app_name, wifi_mb, mobile_mb, total_data_mb")
          .eq("user_id", user.id)
          .eq("life_day_id", lifeDayId)
          .order("total_data_mb", { ascending: false })

        if (error) {
          console.error("Error fetching data usage:", error)
          setIsLoading(false)
          return
        }

        // Enrich with app icons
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

  // Calculate totals
  const totalWiFi = dataUsage.reduce((sum, entry) => sum + Number(entry.wifi_mb || 0), 0)
  const totalMobile = dataUsage.reduce((sum, entry) => sum + Number(entry.mobile_mb || 0), 0)
  const totalData = totalWiFi + totalMobile

  // Get top 3 apps
  const top3Apps = dataUsage.slice(0, 3)

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Data Usage Tracking</CardTitle>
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

  if (dataUsage.length === 0) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Data Usage Tracking</CardTitle>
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
            No data usage tracked for this date. Click "Track Data Usage" to get started.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Data Usage Tracking</CardTitle>
          {onTrackDataUsage && (
            <Button onClick={onTrackDataUsage} variant="outline" size="sm">
              <Wifi className="mr-2 h-4 w-4" />
              Track Data Usage
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Total Consumption */}
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center p-4 rounded-lg border bg-muted/30">
            <div className="text-sm text-muted-foreground mb-2">Total WiFi</div>
            <div className={`text-2xl font-bold ${getDataColor(totalWiFi)}`}>
              {formatData(totalWiFi)}
            </div>
          </div>
          <div className="text-center p-4 rounded-lg border bg-muted/30">
            <div className="text-sm text-muted-foreground mb-2">Total Mobile Data</div>
            <div className={`text-2xl font-bold ${getDataColor(totalMobile)}`}>
              {formatData(totalMobile)}
            </div>
          </div>
          <div className="text-center p-4 rounded-lg border bg-muted/30">
            <div className="text-sm text-muted-foreground mb-2">Total Consumption</div>
            <div className={`text-2xl font-bold ${getDataColor(totalData)}`}>
              {formatData(totalData)}
            </div>
          </div>
        </div>

        {/* Top 3 Apps */}
        {top3Apps.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold mb-3 text-muted-foreground">Top 3 Apps by Data Consumption</h3>
            <div className="space-y-3">
              {top3Apps.map((app, index) => {
                const totalAppData = Number(app.total_data_mb || 0)
                return (
                  <div
                    key={app.app_id || app.app_name || index}
                    className="flex items-center justify-between p-3 rounded-lg border bg-muted/20"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-sm font-bold text-primary">
                        {index + 1}
                      </div>
                      {app.icon_url && (
                        <img
                          src={app.icon_url}
                          alt={app.app_name}
                          className="h-8 w-8 rounded object-cover"
                        />
                      )}
                      <span className="font-medium">{app.app_name}</span>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <div>
                        <span className="text-muted-foreground">WiFi: </span>
                        <span className={`font-semibold ${getDataColor(Number(app.wifi_mb || 0))}`}>
                          {formatData(Number(app.wifi_mb || 0))}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Mobile: </span>
                        <span className={`font-semibold ${getDataColor(Number(app.mobile_mb || 0))}`}>
                          {formatData(Number(app.mobile_mb || 0))}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Total: </span>
                        <span className={`font-bold text-lg ${getDataColor(totalAppData)}`}>
                          {formatData(totalAppData)}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

