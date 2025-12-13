"use client"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Loader2, Battery } from "lucide-react"

interface BatterySlot {
  id: string
  slot_index: number
  screen_time_minutes: number
}

interface BatterySlotApp {
  id: string
  battery_slot_id: string
  app_id: string | null
  app_name: string | null
  battery_consumption_percent: number
  background_minutes: number | null
}

interface BatterySlotSystem {
  id: string
  battery_slot_id: string
  system_name: string
  battery_consumption_percent: number
  total_time_minutes: number | null
}

interface BatterySectionProps {
  selectedDate: string
  lifeDayId: string | null
  allApps: Array<{
    id: string
    app_name: string
    icon_url: string | null
  }>
  refreshKey?: number
  onTrackBattery?: () => void
}

// Format slot time (2-hour slots: 0-11)
// Slot 0: 12:00 AM - 2:00 AM
// Slot 1: 2:00 AM - 4:00 AM
// ...
// Slot 11: 10:00 PM - 12:00 AM
const formatSlotTime = (slotIndex: number): string => {
  const startHour = slotIndex * 2
  const endHour = (slotIndex + 1) * 2 === 24 ? 0 : (slotIndex + 1) * 2
  
  const formatHour = (hour: number): string => {
    if (hour === 0) return "12:00 AM"
    if (hour === 12) return "12:00 PM"
    if (hour < 12) return `${hour}:00 AM`
    return `${hour - 12}:00 PM`
  }

  if (endHour === 0) {
    return `${formatHour(startHour)} - ${formatHour(endHour)}`
  }
  return `${formatHour(startHour)} - ${formatHour(endHour)}`
}

export function BatterySection({ selectedDate, lifeDayId, allApps, refreshKey = 0, onTrackBattery }: BatterySectionProps) {
  const [batterySlots, setBatterySlots] = useState<BatterySlot[]>([])
  const [batterySlotApps, setBatterySlotApps] = useState<BatterySlotApp[]>([])
  const [batterySlotSystems, setBatterySlotSystems] = useState<BatterySlotSystem[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const supabase = createBrowserClient()

  useEffect(() => {
    if (!lifeDayId) {
      setBatterySlots([])
      setBatterySlotApps([])
      setBatterySlotSystems([])
      return
    }

    const fetchBatteryData = async () => {
      setIsLoading(true)
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (!user) {
          setIsLoading(false)
          return
        }

        // Fetch battery slots
        const { data: slotsData, error: slotsError } = await supabase
          .from("android_battery_slots")
          .select("id, slot_index, screen_time_minutes")
          .eq("user_id", user.id)
          .eq("life_day_id", lifeDayId)
          .order("slot_index", { ascending: true })

        if (slotsError) {
          console.error("Error fetching battery slots:", slotsError)
          setIsLoading(false)
          return
        }

        setBatterySlots((slotsData || []) as BatterySlot[])

        // Fetch battery slot apps
        if (slotsData && slotsData.length > 0) {
          const slotIds = slotsData.map(s => s.id)
          const { data: appsData, error: appsError } = await supabase
            .from("battery_slot_apps")
            .select("id, battery_slot_id, app_id, app_name, battery_consumption_percent, background_minutes")
            .in("battery_slot_id", slotIds)

          if (appsError) {
            console.error("Error fetching battery slot apps:", appsError)
          } else {
            setBatterySlotApps((appsData || []) as BatterySlotApp[])
          }

          // Fetch battery slot systems
          const { data: systemsData, error: systemsError } = await supabase
            .from("battery_slot_systems")
            .select("id, battery_slot_id, system_name, battery_consumption_percent, total_time_minutes")
            .in("battery_slot_id", slotIds)

          if (systemsError) {
            console.error("Error fetching battery slot systems:", systemsError)
          } else {
            setBatterySlotSystems((systemsData || []) as BatterySlotSystem[])
          }
        }
      } catch (error) {
        console.error("Error fetching battery data:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchBatteryData()
  }, [lifeDayId, selectedDate, refreshKey, supabase])

  // Calculate totals
  const totalScreenMinutes = batterySlots.reduce((sum, slot) => sum + (slot.screen_time_minutes || 0), 0)
  const totalAppConsumption = batterySlotApps.reduce((sum, app) => sum + Number(app.battery_consumption_percent || 0), 0)
  const totalSystemConsumption = batterySlotSystems.reduce((sum, sys) => sum + Number(sys.battery_consumption_percent || 0), 0)
  const slotsWithData = batterySlots.length

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Battery Tracking</CardTitle>
            {onTrackBattery && (
              <Button onClick={onTrackBattery} variant="outline" size="sm">
                <Battery className="mr-2 h-4 w-4" />
                Track Battery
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

  if (slotsWithData === 0) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Battery Tracking</CardTitle>
            {onTrackBattery && (
              <Button onClick={onTrackBattery} variant="outline" size="sm">
                <Battery className="mr-2 h-4 w-4" />
                Track Battery
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            No battery data tracked for this date. Click "Track Battery" to get started.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Battery Tracking</CardTitle>
          {onTrackBattery && (
            <Button onClick={onTrackBattery} variant="outline" size="sm">
              <Battery className="mr-2 h-4 w-4" />
              Track Battery
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-4 gap-4">
          <div className="text-center p-4 rounded-lg border bg-muted/30">
            <div className="text-sm text-muted-foreground mb-2">Total Screen Time</div>
            <div className="text-2xl font-bold">
              {totalScreenMinutes} min
            </div>
          </div>
          <div className="text-center p-4 rounded-lg border bg-muted/30">
            <div className="text-sm text-muted-foreground mb-2">App Consumption</div>
            <div className="text-2xl font-bold">
              {totalAppConsumption.toFixed(1)}%
            </div>
          </div>
          <div className="text-center p-4 rounded-lg border bg-muted/30">
            <div className="text-sm text-muted-foreground mb-2">System Consumption</div>
            <div className="text-2xl font-bold">
              {totalSystemConsumption.toFixed(1)}%
            </div>
          </div>
          <div className="text-center p-4 rounded-lg border bg-muted/30">
            <div className="text-sm text-muted-foreground mb-2">Slots Tracked</div>
            <div className="text-2xl font-bold">
              {slotsWithData}/12
            </div>
          </div>
        </div>

        {/* Battery Slots Grid */}
        <div>
          <h3 className="text-sm font-semibold mb-3 text-muted-foreground">Battery Slots (2-hour intervals)</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {Array.from({ length: 12 }, (_, i) => {
              const slot = batterySlots.find(s => s.slot_index === i)
              const slotApps = batterySlotApps.filter(app => app.battery_slot_id === slot?.id)
              const slotSystems = batterySlotSystems.filter(sys => sys.battery_slot_id === slot?.id)

              return (
                <div
                  key={i}
                  className={`p-3 rounded-lg border ${
                    slot ? "bg-muted/20" : "bg-muted/5 border-dashed"
                  }`}
                >
                  <div className="text-xs font-semibold mb-2 text-muted-foreground">
                    Slot {i} ({formatSlotTime(i)})
                  </div>
                  {slot ? (
                    <div className="space-y-2 text-xs">
                      <div>
                        <span className="text-muted-foreground">Screen: </span>
                        <span className="font-medium">{slot.screen_time_minutes} min</span>
                      </div>
                      {slotApps.length > 0 && (
                        <div>
                          <span className="text-muted-foreground">Apps: </span>
                          <span className="font-medium">{slotApps.length}</span>
                        </div>
                      )}
                      {slotSystems.length > 0 && (
                        <div>
                          <span className="text-muted-foreground">Systems: </span>
                          <span className="font-medium">{slotSystems.length}</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground">No data</div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
