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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { Loader2, Calendar, Plus, Trash2 } from "lucide-react"
import { format } from "date-fns"

interface App {
  id: string
  app_name: string
  icon_url: string | null
}

interface BatterySlotApp {
  id?: string
  app_id: string
  battery_consumption_percent: string
  background_minutes: string
}

interface BatterySlotSystem {
  id?: string
  system_name: string
  battery_consumption_percent: string
  total_time_minutes: string
}

interface BatterySlotData {
  slot_index: number
  screen_time_minutes: string
  apps: BatterySlotApp[]
  systems: BatterySlotSystem[]
}

interface BatteryModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedDate: string
  lifeDayId: string | null
  allApps: App[]
  onSaveComplete?: () => void
}

const SYSTEM_OPTIONS = [
  "CPU",
  "screen",
  "Mobile networks",
  "voice calls",
  "Wifi",
  "bluetooth",
  "GPS",
  "Camera",
  "hotspot tethering",
]

// Format slot time (2-hour slots: 0-11)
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

export function BatteryModal({
  open,
  onOpenChange,
  selectedDate,
  lifeDayId,
  allApps,
  onSaveComplete,
}: BatteryModalProps) {
  const [batterySlots, setBatterySlots] = useState<Map<number, BatterySlotData>>(new Map())
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [activeTab, setActiveTab] = useState("0")
  const supabase = createBrowserClient()
  const { toast } = useToast()

  // Initialize all 12 slots
  useEffect(() => {
    if (open) {
      const slots = new Map<number, BatterySlotData>()
      for (let i = 0; i < 12; i++) {
        slots.set(i, {
          slot_index: i,
          screen_time_minutes: "",
          apps: [],
          systems: [],
        })
      }
      setBatterySlots(slots)
      setActiveTab("0")
    }
  }, [open])

  // Load existing battery slots when modal opens
  useEffect(() => {
    if (open && lifeDayId) {
      loadExistingBatterySlots()
    }
  }, [open, lifeDayId, selectedDate])

  const loadExistingBatterySlots = async () => {
    if (!lifeDayId) return

    setIsLoading(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      // Fetch battery slots
      const { data: slotsData, error: slotsError } = await supabase
        .from("android_battery_slots")
        .select("id, slot_index, screen_time_minutes")
        .eq("life_day_id", lifeDayId)
        .eq("user_id", user.id)

      if (slotsError) throw slotsError

      const slots = new Map<number, BatterySlotData>()
      // Initialize all slots
      for (let i = 0; i < 12; i++) {
        slots.set(i, {
          slot_index: i,
          screen_time_minutes: "",
          apps: [],
          systems: [],
        })
      }

      // Populate with existing slot data
      slotsData?.forEach((slot) => {
        slots.set(slot.slot_index, {
          slot_index: slot.slot_index,
          screen_time_minutes: slot.screen_time_minutes?.toString() || "",
          apps: [],
          systems: [],
        })
      })

      // Fetch apps for all slots
      if (slotsData && slotsData.length > 0) {
        const slotIds = slotsData.map(s => s.id)
        const { data: appsData, error: appsError } = await supabase
          .from("battery_slot_apps")
          .select("id, battery_slot_id, app_id, app_name, battery_consumption_percent, background_minutes")
          .in("battery_slot_id", slotIds)

        if (!appsError && appsData) {
          appsData.forEach((app) => {
            const slot = Array.from(slots.values()).find(s => {
              const slotData = slotsData.find(sd => sd.id === app.battery_slot_id)
              return slotData && s.slot_index === slotData.slot_index
            })
            if (slot && app.app_id) {
              slot.apps.push({
                id: app.id,
                app_id: app.app_id,
                battery_consumption_percent: app.battery_consumption_percent?.toString() || "",
                background_minutes: app.background_minutes?.toString() || "",
              })
            }
          })
        }

        // Fetch systems for all slots
        const { data: systemsData, error: systemsError } = await supabase
          .from("battery_slot_systems")
          .select("id, battery_slot_id, system_name, battery_consumption_percent, total_time_minutes")
          .in("battery_slot_id", slotIds)

        if (!systemsError && systemsData) {
          systemsData.forEach((sys) => {
            const slot = Array.from(slots.values()).find(s => {
              const slotData = slotsData.find(sd => sd.id === sys.battery_slot_id)
              return slotData && s.slot_index === slotData.slot_index
            })
            if (slot) {
              slot.systems.push({
                id: sys.id,
                system_name: sys.system_name,
                battery_consumption_percent: sys.battery_consumption_percent?.toString() || "",
                total_time_minutes: sys.total_time_minutes?.toString() || "",
              })
            }
          })
        }
      }

      setBatterySlots(slots)
    } catch (error) {
      console.error("Error loading battery slots:", error)
      toast({
        title: "Error",
        description: "Failed to load existing battery data",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const updateSlotScreenTime = (slotIndex: number, value: string) => {
    const slot = batterySlots.get(slotIndex) || {
      slot_index: slotIndex,
      screen_time_minutes: "",
      apps: [],
      systems: [],
    }
    setBatterySlots(new Map(batterySlots.set(slotIndex, { ...slot, screen_time_minutes: value })))
  }

  const addAppToSlot = (slotIndex: number) => {
    const slot = batterySlots.get(slotIndex)
    if (!slot) return
    slot.apps.push({
      app_id: "",
      battery_consumption_percent: "",
      background_minutes: "",
    })
    setBatterySlots(new Map(batterySlots.set(slotIndex, { ...slot })))
  }

  const removeAppFromSlot = (slotIndex: number, appIndex: number) => {
    const slot = batterySlots.get(slotIndex)
    if (!slot) return
    slot.apps.splice(appIndex, 1)
    setBatterySlots(new Map(batterySlots.set(slotIndex, { ...slot })))
  }

  const updateSlotApp = (slotIndex: number, appIndex: number, field: keyof BatterySlotApp, value: string) => {
    const slot = batterySlots.get(slotIndex)
    if (!slot) return
    slot.apps[appIndex] = { ...slot.apps[appIndex], [field]: value }
    setBatterySlots(new Map(batterySlots.set(slotIndex, { ...slot })))
  }

  const addSystemToSlot = (slotIndex: number) => {
    const slot = batterySlots.get(slotIndex)
    if (!slot) return
    // Find unused systems
    const usedSystems = new Set(slot.systems.map(s => s.system_name))
    const availableSystem = SYSTEM_OPTIONS.find(s => !usedSystems.has(s))
    if (availableSystem) {
      slot.systems.push({
        system_name: availableSystem,
        battery_consumption_percent: "",
        total_time_minutes: "",
      })
      setBatterySlots(new Map(batterySlots.set(slotIndex, { ...slot })))
    } else {
      toast({
        title: "All systems added",
        description: "All available systems have been added to this slot",
        variant: "default",
      })
    }
  }

  const removeSystemFromSlot = (slotIndex: number, systemIndex: number) => {
    const slot = batterySlots.get(slotIndex)
    if (!slot) return
    slot.systems.splice(systemIndex, 1)
    setBatterySlots(new Map(batterySlots.set(slotIndex, { ...slot })))
  }

  const updateSlotSystem = (slotIndex: number, systemIndex: number, field: keyof BatterySlotSystem, value: string) => {
    const slot = batterySlots.get(slotIndex)
    if (!slot) return
    slot.systems[systemIndex] = { ...slot.systems[systemIndex], [field]: value }
    setBatterySlots(new Map(batterySlots.set(slotIndex, { ...slot })))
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

      // Validate and prepare slots to save
      const slotsToSave: Array<{
        user_id: string
        life_day_id: string
        slot_index: number
        screen_time_minutes: number
      }> = []

      const appsToSave: Array<{
        id?: string
        user_id: string
        battery_slot_id: string
        app_id: string
        battery_consumption_percent: number
        background_minutes: number | null
      }> = []

      const systemsToSave: Array<{
        id?: string
        user_id: string
        battery_slot_id: string
        system_name: string
        battery_consumption_percent: number
        total_time_minutes: number | null
      }> = []

      // Process all 12 slots
      for (let i = 0; i < 12; i++) {
        const slot = batterySlots.get(i)
        if (!slot) continue

        const screenTime = parseInt(slot.screen_time_minutes)
        if (isNaN(screenTime) || screenTime < 0) {
          toast({
            title: "Validation Error",
            description: `Slot ${i}: Screen time must be a valid number`,
            variant: "destructive",
          })
          setIsSaving(false)
          return
        }

        // Save slot if it has screen time
        if (screenTime > 0) {
          slotsToSave.push({
            user_id: user.id,
            life_day_id: lifeDayId,
            slot_index: i,
            screen_time_minutes: screenTime,
          })
        }
      }

      // Upsert slots first to get their IDs
      const slotIdMap = new Map<number, string>()
      if (slotsToSave.length > 0) {
        const { data: savedSlots, error: slotsError } = await supabase
          .from("android_battery_slots")
          .upsert(slotsToSave, {
            onConflict: "life_day_id,slot_index",
          })
          .select("id, slot_index")

        if (slotsError) throw slotsError

        savedSlots?.forEach((slot) => {
          slotIdMap.set(slot.slot_index, slot.id)
        })
      }

      // Get existing slot IDs to handle deletions
      const { data: existingSlots } = await supabase
        .from("android_battery_slots")
        .select("id, slot_index")
        .eq("life_day_id", lifeDayId)
        .eq("user_id", user.id)

      const savedSlotIndices = new Set(slotsToSave.map(s => s.slot_index))
      const slotsToDelete = existingSlots?.filter(s => !savedSlotIndices.has(s.slot_index)) || []

      // Process apps and systems for saved slots
      for (let i = 0; i < 12; i++) {
        const slot = batterySlots.get(i)
        if (!slot) continue

        const slotId = slotIdMap.get(i)
        if (!slotId) continue

        // Process apps
        for (const app of slot.apps) {
          if (!app.app_id || !app.battery_consumption_percent) continue

          const consumption = parseFloat(app.battery_consumption_percent)
          if (isNaN(consumption) || consumption < 0 || consumption > 100) {
            toast({
              title: "Validation Error",
              description: `Slot ${i}: App battery consumption must be between 0 and 100`,
              variant: "destructive",
            })
            setIsSaving(false)
            return
          }

          appsToSave.push({
            id: app.id,
            user_id: user.id,
            battery_slot_id: slotId,
            app_id: app.app_id,
            battery_consumption_percent: consumption,
            background_minutes: app.background_minutes ? parseInt(app.background_minutes) : null,
          })
        }

        // Process systems
        for (const system of slot.systems) {
          if (!system.system_name || !system.battery_consumption_percent) continue

          const consumption = parseFloat(system.battery_consumption_percent)
          if (isNaN(consumption) || consumption < 0 || consumption > 100) {
            toast({
              title: "Validation Error",
              description: `Slot ${i}: System battery consumption must be between 0 and 100`,
              variant: "destructive",
            })
            setIsSaving(false)
            return
          }

          systemsToSave.push({
            id: system.id,
            user_id: user.id,
            battery_slot_id: slotId,
            system_name: system.system_name,
            battery_consumption_percent: consumption,
            total_time_minutes: system.total_time_minutes ? parseInt(system.total_time_minutes) : null,
          })
        }
      }

      // Delete slots that are now empty
      if (slotsToDelete.length > 0) {
        const slotIdsToDelete = slotsToDelete.map(s => s.id)
        
        // Delete related apps and systems first
        await supabase.from("battery_slot_apps").delete().in("battery_slot_id", slotIdsToDelete)
        await supabase.from("battery_slot_systems").delete().in("battery_slot_id", slotIdsToDelete)
        
        // Delete slots
        await supabase.from("android_battery_slots").delete().in("id", slotIdsToDelete)
      }

      // Get existing apps and systems to handle deletions
      if (slotIdMap.size > 0) {
        const allSlotIds = Array.from(slotIdMap.values())
        
        // Delete apps that are no longer in the data
        const { data: existingApps } = await supabase
          .from("battery_slot_apps")
          .select("id, battery_slot_id, app_id")
          .in("battery_slot_id", allSlotIds)

        const savedAppKeys = new Set(appsToSave.map(a => `${a.battery_slot_id}-${a.app_id}`))
        const appsToDelete = existingApps?.filter(a => 
          !savedAppKeys.has(`${a.battery_slot_id}-${a.app_id}`)
        ).map(a => a.id) || []

        if (appsToDelete.length > 0) {
          await supabase.from("battery_slot_apps").delete().in("id", appsToDelete)
        }

        // Delete systems that are no longer in the data
        const { data: existingSystems } = await supabase
          .from("battery_slot_systems")
          .select("id, battery_slot_id, system_name")
          .in("battery_slot_id", allSlotIds)

        const savedSystemKeys = new Set(systemsToSave.map(s => `${s.battery_slot_id}-${s.system_name}`))
        const systemsToDelete = existingSystems?.filter(s => 
          !savedSystemKeys.has(`${s.battery_slot_id}-${s.system_name}`)
        ).map(s => s.id) || []

        if (systemsToDelete.length > 0) {
          await supabase.from("battery_slot_systems").delete().in("id", systemsToDelete)
        }
      }

      // Upsert apps
      if (appsToSave.length > 0) {
        const appsToUpsert = appsToSave.map(({ id, ...app }) => app)
        const { error: appsError } = await supabase
          .from("battery_slot_apps")
          .upsert(appsToUpsert, {
            onConflict: "battery_slot_id,app_id",
          })

        if (appsError) throw appsError
      }

      // Upsert systems
      if (systemsToSave.length > 0) {
        const systemsToUpsert = systemsToSave.map(({ id, ...system }) => system)
        const { error: systemsError } = await supabase
          .from("battery_slot_systems")
          .upsert(systemsToUpsert, {
            onConflict: "battery_slot_id,system_name",
          })

        if (systemsError) throw systemsError
      }

      toast({
        title: "Success",
        description: `Battery data saved for ${slotsToSave.length} slot(s)`,
      })

      onSaveComplete?.()
      onOpenChange(false)
    } catch (error: any) {
      console.error("Error saving battery data:", error)
      const errorMessage = error?.message || error?.details || "Failed to save battery data"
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!max-w-[90vw] w-[90vw] max-h-[90vh]">
        <DialogHeader>
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <DialogTitle>Track Battery Usage</DialogTitle>
              <DialogDescription>
                Enter battery data for 12 two-hour slots. Screen time is required for each slot.
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2 pr-8">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">{formatDisplayDate(selectedDate)}</span>
            </div>
          </div>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-6 max-h-12 overflow-y-auto">
              {Array.from({ length: 12 }, (_, i) => (
                <TabsTrigger key={i} value={i.toString()} className="text-xs">
                  Slot {i}
                </TabsTrigger>
              ))}
            </TabsList>

            {Array.from({ length: 12 }, (_, i) => {
              const slot = batterySlots.get(i) || {
                slot_index: i,
                screen_time_minutes: "",
                apps: [],
                systems: [],
              }

              return (
                <TabsContent key={i} value={i.toString()} className="space-y-4 mt-4">
                  <div className="border rounded-lg p-4 space-y-4">
                    <div className="font-semibold">
                      Slot {i} ({formatSlotTime(i)})
                    </div>

                    {/* Screen Time */}
                    <div>
                      <Label htmlFor={`screen-${i}`}>Screen Time (minutes) *</Label>
                      <Input
                        id={`screen-${i}`}
                        type="number"
                        min="0"
                        value={slot.screen_time_minutes}
                        onChange={(e) => updateSlotScreenTime(i, e.target.value)}
                        className="mt-1"
                        placeholder="0"
                      />
                    </div>

                    {/* Apps Section */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label>Apps Battery Consumption</Label>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => addAppToSlot(i)}
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          Add App
                        </Button>
                      </div>
                      {slot.apps.map((app, appIndex) => (
                        <div key={appIndex} className="border rounded p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <Label className="text-sm">App {appIndex + 1}</Label>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeAppFromSlot(i, appIndex)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                          <Select
                            value={app.app_id}
                            onValueChange={(value) => updateSlotApp(i, appIndex, "app_id", value)}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select app" />
                            </SelectTrigger>
                            <SelectContent>
                              {allApps.map((appOption) => (
                                <SelectItem key={appOption.id} value={appOption.id}>
                                  {appOption.app_name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <Label className="text-xs">Battery % *</Label>
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                max="100"
                                value={app.battery_consumption_percent}
                                onChange={(e) => updateSlotApp(i, appIndex, "battery_consumption_percent", e.target.value)}
                                placeholder="0.00"
                              />
                            </div>
                            <div>
                              <Label className="text-xs">Background Time (min)</Label>
                              <Input
                                type="number"
                                min="0"
                                value={app.background_minutes}
                                onChange={(e) => updateSlotApp(i, appIndex, "background_minutes", e.target.value)}
                                placeholder="0"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Systems Section */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label>System Battery Consumption</Label>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => addSystemToSlot(i)}
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          Add System
                        </Button>
                      </div>
                      {slot.systems.map((system, systemIndex) => (
                        <div key={systemIndex} className="border rounded p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <Label className="text-sm">{system.system_name}</Label>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeSystemFromSlot(i, systemIndex)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <Label className="text-xs">Battery % *</Label>
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                max="100"
                                value={system.battery_consumption_percent}
                                onChange={(e) => updateSlotSystem(i, systemIndex, "battery_consumption_percent", e.target.value)}
                                placeholder="0.00"
                              />
                            </div>
                            <div>
                              <Label className="text-xs">Total Time (min)</Label>
                              <Input
                                type="number"
                                min="0"
                                value={system.total_time_minutes}
                                onChange={(e) => updateSlotSystem(i, systemIndex, "total_time_minutes", e.target.value)}
                                placeholder="0"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </TabsContent>
              )
            })}
          </Tabs>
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
