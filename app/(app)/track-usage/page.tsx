"use client"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Settings, Save, Pencil, ListFilter, Eye, Trash2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { Checkbox } from "@/components/ui/checkbox"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

interface App {
  id: string // Database uses 'id' as primary key, not 'app_id'
  app_name: string
  package_name: string
  category: string
  icon_url: string | null
  is_default_tracking: boolean
  is_active: boolean
}

interface SlotData {
  screen_minutes: number
  opens: number
  notifications: number
}

interface UsageData {
  [appId: string]: {
    [slot: number]: SlotData
  }
}

export default function TrackUsagePage() {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0])
  const [allApps, setAllApps] = useState<App[]>([])
  const [selectedAppIds, setSelectedAppIds] = useState<Set<string>>(new Set())
  const [tempSelectedAppIds, setTempSelectedAppIds] = useState<Set<string>>(new Set())
  const [usageData, setUsageData] = useState<UsageData>({})
  const [phoneUnlocks, setPhoneUnlocks] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [isDataFromDatabase, setIsDataFromDatabase] = useState(false)
  const [isEditingEnabled, setIsEditingEnabled] = useState(false)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [appToRemove, setAppToRemove] = useState<string | null>(null)
  const [showRemoveWarning, setShowRemoveWarning] = useState(false)
  const [isChangingDate, setIsChangingDate] = useState(false)
  const { toast } = useToast()
  const supabase = createBrowserClient()

  const slots = Array.from({ length: 24 }, (_, i) => i)

  const selectedApps = allApps.filter((app) => selectedAppIds.has(app.id))

  useEffect(() => {
    fetchApps()
  }, [])

  useEffect(() => {
    loadDataForDate()
  }, [selectedDate])

  const loadDataForDate = async () => {
    setIsChangingDate(true)
    setIsLoading(true)

    setUsageData({})
    setPhoneUnlocks(0)
    setIsDataFromDatabase(false)
    setIsEditingEnabled(false)

    try {
      const user = (await supabase.auth.getUser()).data.user
      if (!user) return

      const { data: dayData, error: dayError } = await supabase
        .from("life_days")
        .select("*")
        .eq("user_id", user.id)
        .eq("date", selectedDate)
        .single()

      if (dayError && dayError.code !== "PGRST116") {
        console.error("Error fetching day data:", dayError)
        const defaultAppIds = allApps.filter((app) => app.is_default_tracking).map((app) => app.id)
        setSelectedAppIds(new Set(defaultAppIds))
        return
      }

      if (dayData) {
        const { data: usageSlotsData, error: usageError } = await supabase
          .from("android_usage_slots")
          .select("*")
          .eq("life_day_id", dayData.id)

        if (usageError) {
          console.error("Error fetching usage slots:", usageError)
          const defaultAppIds = allApps.filter((app) => app.is_default_tracking).map((app) => app.id)
          setSelectedAppIds(new Set(defaultAppIds))
          return
        }

        const loadedUsageData: UsageData = {}
        const loadedAppIds = new Set<string>()

        usageSlotsData?.forEach((slot) => {
          const appId = slot.app_id
          loadedAppIds.add(appId)

          if (!loadedUsageData[appId]) {
            loadedUsageData[appId] = {}
          }

          loadedUsageData[appId][slot.slot_index] = {
            screen_minutes: slot.screen_minutes || 0,
            opens: slot.opens || 0,
            notifications: slot.notifications || 0,
          }
        })

        setSelectedAppIds(loadedAppIds)
        setUsageData(loadedUsageData)
        setPhoneUnlocks(dayData.phone_unlocks || 0)
        setIsDataFromDatabase(true)
        setIsEditingEnabled(false)
      } else {
        const defaultAppIds = allApps.filter((app) => app.is_default_tracking).map((app) => app.id)
        setSelectedAppIds(new Set(defaultAppIds))
      }
    } catch (error) {
      console.error("Error in loadDataForDate:", error)
      const defaultAppIds = allApps.filter((app) => app.is_default_tracking).map((app) => app.id)
      setSelectedAppIds(new Set(defaultAppIds))
    } finally {
      setIsLoading(false)
      setIsChangingDate(false)
    }
  }

  const fetchApps = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from("android_tracked_apps")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .order("app_name")

      if (error) throw error

      setAllApps(data || [])

      const defaultAppIds = (data || []).filter((app) => app.is_default_tracking).map((app) => app.id)
      setSelectedAppIds(new Set(defaultAppIds))
    } catch (error) {
      console.error("Error fetching apps:", error)
      toast({
        title: "Error",
        description: "Failed to load apps",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleAppToggle = (appId: string, checked: boolean) => {
    setTempSelectedAppIds((prev) => {
      const newSet = new Set(prev)
      if (checked) {
        newSet.add(appId)
      } else {
        newSet.delete(appId)
      }
      return newSet
    })
  }

  const handleConfirmSelection = () => {
    const removed: string[] = []
    selectedAppIds.forEach((appId) => {
      if (!tempSelectedAppIds.has(appId)) {
        if (usageData[appId]) {
          const hasData = Object.values(usageData[appId]).some(
            (slot) => slot.screen_minutes > 0 || slot.opens > 0 || slot.notifications > 0,
          )
          if (hasData) {
            removed.push(appId)
          }
        }
      }
    })

    if (removed.length > 0) {
      setAppToRemove(removed[0])
      setShowRemoveWarning(true)
    } else {
      applySelection()
    }
  }

  const applySelection = () => {
    setSelectedAppIds(new Set(tempSelectedAppIds))
    setUsageData((prevData) => {
      const newData = { ...prevData }
      Object.keys(newData).forEach((appId) => {
        if (!tempSelectedAppIds.has(appId)) {
          delete newData[appId]
        }
      })
      return newData
    })
    setIsDialogOpen(false)
    setShowRemoveWarning(false)
  }

  const handleDialogOpen = (open: boolean) => {
    if (open) {
      setTempSelectedAppIds(new Set(selectedAppIds))
    }
    setIsDialogOpen(open)
  }

  const updateSlotData = (appId: string, slot: number, field: keyof SlotData, value: string) => {
    const numValue = value === "" ? 0 : Number.parseInt(value)

    if (isNaN(numValue)) return
    if (field === "screen_minutes" && (numValue < 0 || numValue > 60)) return
    if ((field === "opens" || field === "notifications") && numValue < 0) return
    if ((field === "opens" || field === "notifications") && !Number.isInteger(Number.parseFloat(value)) && value !== "")
      return

    setUsageData((prev) => {
      const updatedData = {
        ...prev,
        [appId]: {
          ...prev[appId],
          [slot]: {
            ...(prev[appId]?.[slot] || { screen_minutes: 0, opens: 0, notifications: 0 }),
            [field]: numValue,
          },
        },
      }

      return updatedData
    })
  }

  const calculateTotals = () => {
    let totalScreen = 0
    let totalOpens = 0
    let totalNotifications = 0

    Object.values(usageData).forEach((appData) => {
      Object.values(appData).forEach((slotData) => {
        totalScreen += slotData.screen_minutes || 0
        totalOpens += slotData.opens || 0
        totalNotifications += slotData.notifications || 0
      })
    })

    return { totalScreen, totalOpens, totalNotifications }
  }

  const calculateAppTotals = (appId: string) => {
    let totalScreen = 0
    let totalOpens = 0
    let totalNotifications = 0

    if (usageData[appId]) {
      Object.values(usageData[appId]).forEach((slotData) => {
        totalScreen += slotData.screen_minutes || 0
        totalOpens += slotData.opens || 0
        totalNotifications += slotData.notifications || 0
      })
    }

    return { totalScreen, totalOpens, totalNotifications }
  }

  const generateJSON = () => {
    const appList = selectedApps.map((app) => ({
      app_name: app.app_name,
      package_name: app.package_name,
      category: app.category,
      slots: slots.map((slot) => {
        const slotData = usageData[app.id]?.[slot]
        return {
          slot_index: slot,
          screen_minutes: slotData?.screen_minutes || 0,
          opens: slotData?.opens || 0,
          notifications: slotData?.notifications || 0,
        }
      }),
    }))

    return JSON.stringify(
      {
        date: selectedDate,
        phone_unlocks: phoneUnlocks,
        apps: appList,
      },
      null,
      2,
    )
  }

  const handleSave = async () => {
    setIsLoading(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const { data: dayData, error: dayError } = await supabase
        .from("life_days")
        .select("id")
        .eq("user_id", user.id)
        .eq("date", selectedDate)
        .maybeSingle()

      let lifeDayId: string

      if (dayError || !dayData) {
        const { data: newDay, error: createError } = await supabase
          .from("life_days")
          .insert([{ user_id: user.id, date: selectedDate, phone_unlocks: phoneUnlocks }])
          .select()
          .single()

        if (createError) throw createError
        lifeDayId = newDay.id
      } else {
        lifeDayId = dayData.id
        const { error: updateError } = await supabase
          .from("life_days")
          .update({ phone_unlocks: phoneUnlocks })
          .eq("id", lifeDayId)

        if (updateError) throw updateError
      }

      for (const appId of Object.keys(usageData)) {
        for (const slotIndex of Object.keys(usageData[appId])) {
          const slotData = usageData[appId][Number.parseInt(slotIndex)]

          const { error: upsertError } = await supabase.from("android_usage_slots").upsert(
            {
              user_id: user.id,
              life_day_id: lifeDayId,
              app_id: appId,
              slot_index: Number.parseInt(slotIndex),
              screen_minutes: slotData.screen_minutes,
              opens: slotData.opens,
              notifications: slotData.notifications,
            },
            { onConflict: "life_day_id,app_id,slot_index" },
          )

          if (upsertError) throw upsertError
        }
      }

      setIsDataFromDatabase(true)
      setIsEditingEnabled(false)

      toast({
        title: "Success",
        description: "Usage data saved successfully",
      })
    } catch (error) {
      console.error("Error saving usage data:", error)
      toast({
        title: "Error",
        description: "Failed to save usage data",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const clearData = () => {
    if (confirm("Are you sure you want to clear all entered data for this date?")) {
      setUsageData({})
      setPhoneUnlocks(0)
      toast({
        title: "Cleared",
        description: "All data cleared for this date",
      })
    }
  }

  const copyJSON = () => {
    navigator.clipboard.writeText(generateJSON())
    toast({
      title: "Copied",
      description: "JSON copied to clipboard",
    })
  }

  const totals = calculateTotals()

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Track Android Usage</h1>
        <div className="flex items-center gap-2">
          <Label htmlFor="date-picker">Date:</Label>
          <Input
            id="date-picker"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            max={new Date().toISOString().split("T")[0]}
            className="w-[180px]"
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Phone Usage Metrics</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center gap-4">
            <Label htmlFor="phone-unlocks">Phone Unlocks:</Label>
            <Input
              id="phone-unlocks"
              type="number"
              disabled={isDataFromDatabase && !isEditingEnabled}
              value={phoneUnlocks === 0 ? "" : phoneUnlocks}
              onChange={(e) => {
                const value = e.target.value === "" ? 0 : Number.parseInt(e.target.value)
                if (value >= 0) setPhoneUnlocks(value)
              }}
              placeholder="0"
              className="w-32 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="text-sm text-muted-foreground">Total times phone was unlocked today</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isDataFromDatabase && !isEditingEnabled && (
              <Button onClick={() => setIsEditingEnabled(true)} variant="outline">
                <Pencil className="mr-2 h-4 w-4" />
                Enable Edit
              </Button>
            )}
            <Button onClick={() => handleDialogOpen(true)} variant="outline">
              <ListFilter className="mr-2 h-4 w-4" />
              Select Apps ({selectedApps.length})
            </Button>
            <Button onClick={handleSave} disabled={isLoading}>
              <Save className="mr-2 h-4 w-4" />
              {isLoading ? "Saving..." : "Save to Database"}
            </Button>
            <Button onClick={copyJSON} variant="outline">
              <Eye className="mr-2 h-4 w-4" />
              Show JSON
            </Button>
            <Button onClick={clearData} variant="destructive">
              <Trash2 className="mr-2 h-4 w-4" />
              Clear Data
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={handleDialogOpen}>
        <DialogTrigger asChild>
          <Button variant="outline">
            <Settings className="mr-2 h-4 w-4" />
            Select Apps ({selectedApps.length})
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Select Apps to Track</DialogTitle>
            <DialogDescription>Choose which apps you want to track usage for today</DialogDescription>
          </DialogHeader>
          <div className="max-h-[400px] space-y-3 overflow-y-auto py-4">
            {allApps.map((app) => {
              const isChecked = tempSelectedAppIds.has(app.id)

              return (
                <div key={app.id} className="flex items-center space-x-3 rounded-lg border p-3">
                  <Checkbox
                    id={`app-checkbox-${app.id}`}
                    checked={isChecked}
                    onCheckedChange={(checked) => handleAppToggle(app.id, checked as boolean)}
                  />
                  <Label
                    htmlFor={`app-checkbox-${app.id}`}
                    className="flex flex-1 cursor-pointer items-center space-x-3"
                  >
                    {app.icon_url && (
                      <img
                        src={app.icon_url || "/placeholder.svg"}
                        alt={app.app_name}
                        className="h-8 w-8 rounded-lg object-cover"
                      />
                    )}
                    <div className="flex-1">
                      <div className="font-medium">{app.app_name}</div>
                      {app.category && <div className="text-xs text-muted-foreground">{app.category}</div>}
                    </div>
                  </Label>
                </div>
              )
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleConfirmSelection}>OK</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showRemoveWarning} onOpenChange={setShowRemoveWarning}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Warning: Data will be lost</AlertDialogTitle>
            <AlertDialogDescription>
              You are removing an app that has filled data. This data will be permanently deleted. Are you sure you want
              to continue?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={applySelection}>Continue</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {selectedApps.length > 0 && (
        <Card>
          <CardContent className="p-6">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 bg-background border-r border-b p-4 text-left font-semibold min-w-[120px]">
                      App
                    </th>
                    {slots.map((slot) => (
                      <th key={slot} className="border-b border-r p-2 text-center min-w-[240px]">
                        <div className="font-semibold">Slot {slot}</div>
                        <div className="text-xs text-muted-foreground font-normal mb-2">
                          {`${slot.toString().padStart(2, "0")}:00/${((slot + 1) % 24).toString().padStart(2, "0")}:00`}
                        </div>
                        <div className="grid grid-cols-3 gap-1 text-xs font-normal">
                          <div>Screen Time</div>
                          <div>Notification</div>
                          <div>Launch</div>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {selectedApps.map((app) => (
                    <tr key={app.id} className="border-b">
                      <td className="sticky left-0 z-10 bg-background border-r p-4 font-medium">
                        <div className="flex items-center gap-2">
                          {app.icon_url && (
                            <img
                              src={app.icon_url || "/placeholder.svg"}
                              alt={app.app_name}
                              className="h-6 w-6 rounded object-cover"
                            />
                          )}
                          <span>{app.app_name}</span>
                        </div>
                      </td>
                      {slots.map((slot) => {
                        const slotData = usageData[app.id]?.[slot] || {
                          screen_minutes: 0,
                          opens: 0,
                          notifications: 0,
                        }
                        const screenValue = slotData.screen_minutes
                        const opensValue = slotData.opens
                        const notificationsValue = slotData.notifications

                        return (
                          <td key={slot} className="p-2 border-r">
                            <div className="grid grid-cols-3 gap-1">
                              <Input
                                key={`screen-input-${app.id}-${slot}`}
                                type="number"
                                min="0"
                                max="60"
                                name={`screen-${app.id}-${slot}`}
                                value={screenValue === 0 ? "" : screenValue}
                                onChange={(e) => {
                                  const value = e.target.value === "" ? 0 : Number.parseInt(e.target.value)
                                  updateSlotData(app.id, slot, "screen_minutes", value)
                                }}
                                className="h-8 w-16 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                placeholder="0"
                                autoComplete="off"
                                disabled={isDataFromDatabase && !isEditingEnabled}
                              />
                              <Input
                                key={`notifications-input-${app.id}-${slot}`}
                                type="number"
                                min="0"
                                name={`notifications-${app.id}-${slot}`}
                                value={notificationsValue === 0 ? "" : notificationsValue}
                                onChange={(e) => {
                                  const value = e.target.value === "" ? 0 : Number.parseInt(e.target.value)
                                  updateSlotData(app.id, slot, "notifications", value)
                                }}
                                className="h-8 w-16 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                placeholder="0"
                                autoComplete="off"
                                disabled={isDataFromDatabase && !isEditingEnabled}
                              />
                              <Input
                                key={`opens-input-${app.id}-${slot}`}
                                type="number"
                                min="0"
                                name={`opens-${app.id}-${slot}`}
                                value={opensValue === 0 ? "" : opensValue}
                                onChange={(e) => {
                                  const value = e.target.value === "" ? 0 : Number.parseInt(e.target.value)
                                  updateSlotData(app.id, slot, "opens", value)
                                }}
                                className="h-8 w-16 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                placeholder="0"
                                autoComplete="off"
                                disabled={isDataFromDatabase && !isEditingEnabled}
                              />
                            </div>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {selectedApps.length > 0 && Object.keys(usageData).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Per-App Totals</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {selectedApps.map((app) => {
                const appTotals = calculateAppTotals(app.id)
                return (
                  <div key={app.id} className="flex items-center justify-between border-b pb-3 last:border-0">
                    <div className="flex items-center gap-3">
                      {app.icon_url && (
                        <img
                          src={app.icon_url || "/placeholder.svg"}
                          alt={app.app_name}
                          className="h-8 w-8 rounded object-cover"
                        />
                      )}
                      <span className="font-semibold">{app.app_name}</span>
                    </div>
                    <div className="flex items-center gap-6 text-sm">
                      <div>
                        <span className="text-muted-foreground">Screen: </span>
                        <span className="font-semibold">{appTotals.totalScreen} min</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Notif: </span>
                        <span className="font-semibold">{appTotals.totalNotifications}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Launch: </span>
                        <span className="font-semibold">{appTotals.totalOpens}</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {Object.keys(usageData).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Overall Total Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-6">
              <div className="text-center">
                <div className="text-sm text-muted-foreground mb-2">Total Screen Time</div>
                <div className="text-3xl font-bold">{totals.totalScreen} min</div>
              </div>
              <div className="text-center">
                <div className="text-sm text-muted-foreground mb-2">Total Notifications</div>
                <div className="text-3xl font-bold">{totals.totalNotifications}</div>
              </div>
              <div className="text-center">
                <div className="text-sm text-muted-foreground mb-2">Total Launches</div>
                <div className="text-3xl font-bold">{totals.totalOpens}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
