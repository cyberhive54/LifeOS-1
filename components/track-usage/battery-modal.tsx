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
import { Loader2, Calendar, Plus, X, ChevronLeft, ChevronRight, Search, List, Trash2, Pencil, Check } from "lucide-react"
import { format } from "date-fns"

interface App {
  id: string
  app_name: string
  icon_url: string | null
}

interface BatterySlotApp {
  id?: string
  app_id: string
  app_name?: string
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

interface CustomSystem {
  id: string
  system_name: string
  is_global: boolean
  slot_index: number | null
}

interface BatteryModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedDate: string
  lifeDayId: string | null
  allApps: App[]
  onSaveComplete?: () => void
}

// Predefined systems
const PREDEFINED_SYSTEMS = [
  "screen",
  "network",
  "CPU",
  "Camera",
  "wifi",
  "gps",
  "bluetooth",
  "hotspot",
]

// Get slot hour (even hours: 0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22)
const getSlotHour = (slotIndex: number): number => {
  return slotIndex * 2
}

// Format slot time (2-hour slots: 0-11)
const formatSlotTime = (slotIndex: number): string => {
  const startHour = slotIndex * 2
  const endHour = (slotIndex + 1) * 2 === 24 ? 0 : (slotIndex + 1) * 2
  
  const formatHour = (hour: number): string => {
    if (hour === 0) return "12 AM"
    if (hour === 12) return "12 PM"
    if (hour < 12) return `${hour} AM`
    return `${hour - 12} PM`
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
  const [activeSlot, setActiveSlot] = useState(0)
  const [appSearchQuery, setAppSearchQuery] = useState("")
  const [showAppListModal, setShowAppListModal] = useState(false)
  const [showSystemsModal, setShowSystemsModal] = useState(false)
  const [customSystems, setCustomSystems] = useState<CustomSystem[]>([])
  const [newSystemName, setNewSystemName] = useState("")
  const [newSystemIsGlobal, setNewSystemIsGlobal] = useState(false)
  const [editingSystemId, setEditingSystemId] = useState<string | null>(null)
  const [editingSystemName, setEditingSystemName] = useState("")
  const appSearchRef = useRef<HTMLDivElement>(null)
  const tabsScrollRef = useRef<HTMLDivElement>(null)
  const supabase = createBrowserClient()
  const { toast } = useToast()

  // Initialize all 12 slots with predefined systems
  useEffect(() => {
    if (open) {
      const slots = new Map<number, BatterySlotData>()
      for (let i = 0; i < 12; i++) {
        // Initialize with predefined systems
        const predefinedSystems: BatterySlotSystem[] = PREDEFINED_SYSTEMS.map(systemName => ({
          system_name: systemName,
          battery_consumption_percent: "",
          total_time_minutes: "",
        }))
        
        slots.set(i, {
          slot_index: i,
          screen_time_minutes: "",
          apps: [],
          systems: predefinedSystems,
        })
      }
      setBatterySlots(slots)
      setActiveSlot(0)
      setAppSearchQuery("")
      loadCustomSystems()
    }
  }, [open])

  // Load existing battery slots when modal opens
  useEffect(() => {
    if (open && lifeDayId) {
      loadExistingBatterySlots()
    }
  }, [open, lifeDayId, selectedDate])

  const loadCustomSystems = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from("custom_battery_systems")
        .select("id, system_name, is_global, slot_index")
        .eq("user_id", user.id)

      if (error) throw error
      setCustomSystems(data || [])
    } catch (error) {
      console.error("Error loading custom systems:", error)
    }
  }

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
      // Initialize all slots with predefined systems
      for (let i = 0; i < 12; i++) {
        const predefinedSystems: BatterySlotSystem[] = PREDEFINED_SYSTEMS.map(systemName => ({
          system_name: systemName,
          battery_consumption_percent: "",
          total_time_minutes: "",
        }))
        
        slots.set(i, {
          slot_index: i,
          screen_time_minutes: "",
          apps: [],
          systems: predefinedSystems,
        })
      }

      // Populate with existing slot data, but merge with predefined systems
      slotsData?.forEach((slot) => {
        const existingSlot = slots.get(slot.slot_index)
        if (existingSlot) {
          existingSlot.screen_time_minutes = slot.screen_time_minutes?.toString() || ""
        }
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
              const appInfo = allApps.find(a => a.id === app.app_id)
              slot.apps.push({
                id: app.id,
                app_id: app.app_id,
                app_name: appInfo?.app_name || app.app_name,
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
              // Find if this system already exists (from predefined) and update it, or add it
              const existingSystemIndex = slot.systems.findIndex(s => s.system_name === sys.system_name)
              if (existingSystemIndex >= 0) {
                // Update existing predefined system with data
                slot.systems[existingSystemIndex] = {
                  id: sys.id,
                  system_name: sys.system_name,
                  battery_consumption_percent: sys.battery_consumption_percent?.toString() || "",
                  total_time_minutes: sys.total_time_minutes?.toString() || "",
                }
              } else {
                // Add custom system
              slot.systems.push({
                id: sys.id,
                system_name: sys.system_name,
                battery_consumption_percent: sys.battery_consumption_percent?.toString() || "",
                total_time_minutes: sys.total_time_minutes?.toString() || "",
              })
              }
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

  const addAppToSlot = (slotIndex: number, appId: string) => {
    const slot = batterySlots.get(slotIndex)
    if (!slot) return
    
    // Check if app already exists in this slot
    if (slot.apps.some(a => a.app_id === appId)) {
      return
    }

    const app = allApps.find(a => a.id === appId)
    if (!app) return

    slot.apps.push({
      app_id: appId,
      app_name: app.app_name,
      battery_consumption_percent: "",
      background_minutes: "",
    })
    setBatterySlots(new Map(batterySlots.set(slotIndex, { ...slot })))
    setAppSearchQuery("")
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

  const getAvailableSystems = (slotIndex: number): string[] => {
    const slot = batterySlots.get(slotIndex)
    const usedSystems = new Set(slot?.systems.map(s => s.system_name) || [])
    
    const available: string[] = []
    
    // Add predefined systems
    PREDEFINED_SYSTEMS.forEach(sys => {
      if (!usedSystems.has(sys)) {
        available.push(sys)
      }
    })
    
    // Add global custom systems
    customSystems
      .filter(cs => cs.is_global && !usedSystems.has(cs.system_name))
      .forEach(cs => available.push(cs.system_name))
    
    // Add slot-specific custom systems
    customSystems
      .filter(cs => !cs.is_global && cs.slot_index === slotIndex && !usedSystems.has(cs.system_name))
      .forEach(cs => available.push(cs.system_name))
    
    return available
  }

  const addSystemToSlot = (slotIndex: number, systemName: string, event?: React.MouseEvent) => {
    if (event) {
      event.stopPropagation()
    }
    const slot = batterySlots.get(slotIndex)
    if (!slot) return
    
    if (slot.systems.some(s => s.system_name === systemName)) {
      return
    }

      slot.systems.push({
      system_name: systemName,
        battery_consumption_percent: "",
        total_time_minutes: "",
      })
      setBatterySlots(new Map(batterySlots.set(slotIndex, { ...slot })))
    // Don't close modal - keep it open
  }

  const removeSystemFromSlot = (slotIndex: number, systemIndex: number, event?: React.MouseEvent) => {
    if (event) {
      event.stopPropagation()
    }
    const slot = batterySlots.get(slotIndex)
    if (!slot) return
    slot.systems.splice(systemIndex, 1)
    setBatterySlots(new Map(batterySlots.set(slotIndex, { ...slot })))
    // Don't close modal - keep it open
  }

  const updateSlotSystem = (slotIndex: number, systemIndex: number, field: keyof BatterySlotSystem, value: string) => {
    const slot = batterySlots.get(slotIndex)
    if (!slot) return
    slot.systems[systemIndex] = { ...slot.systems[systemIndex], [field]: value }
    setBatterySlots(new Map(batterySlots.set(slotIndex, { ...slot })))
  }

  const handleAddCustomSystem = async () => {
    if (!newSystemName.trim()) {
      toast({
        title: "Error",
        description: "System name cannot be empty",
        variant: "destructive",
      })
      return
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { error } = await supabase
        .from("custom_battery_systems")
        .insert({
          user_id: user.id,
          system_name: newSystemName.trim(),
          is_global: newSystemIsGlobal,
          slot_index: newSystemIsGlobal ? null : activeSlot,
        })

      if (error) throw error

      await loadCustomSystems()
      
      if (newSystemIsGlobal) {
        toast({
          title: "Success",
          description: "Custom system added globally",
        })
      } else {
        addSystemToSlot(activeSlot, newSystemName.trim())
        toast({
          title: "Success",
          description: "Custom system added to this slot",
        })
      }

      setNewSystemName("")
      setNewSystemIsGlobal(false)
    } catch (error: any) {
      console.error("Error adding custom system:", error)
      toast({
        title: "Error",
        description: error?.message || "Failed to add custom system",
        variant: "destructive",
      })
    }
  }

  const handleEditSystemName = (systemIndex: number, currentName: string) => {
    // For predefined systems, we'll edit the display name in the slot
    // For custom systems, we'll edit the actual system name
    const slot = batterySlots.get(activeSlot)
    if (!slot) return
    
    const system = slot.systems[systemIndex]
    const customSystem = customSystems.find(cs => cs.system_name === system.system_name)
    
    if (customSystem) {
      // Edit custom system name
      setEditingSystemId(customSystem.id)
      setEditingSystemName(currentName)
    } else {
      // For predefined systems, create a temporary edit state
      setEditingSystemId(`predefined-${systemIndex}`)
      setEditingSystemName(currentName)
    }
  }

  const handleEditCustomSystem = (systemId: string, currentName: string) => {
    setEditingSystemId(systemId)
    setEditingSystemName(currentName)
  }

  const handleUpdateSystemName = async () => {
    if (!editingSystemName.trim() || !editingSystemId) {
      toast({
        title: "Error",
        description: "System name cannot be empty",
        variant: "destructive",
      })
      return
    }

    const slot = batterySlots.get(activeSlot)
    if (!slot) return

    // Check if it's a predefined system (temporary edit) or custom system
    if (editingSystemId.startsWith('predefined-')) {
      // For predefined systems, just update the display name in this slot
      const systemIndex = parseInt(editingSystemId.replace('predefined-', ''))
      if (systemIndex >= 0 && slot.systems[systemIndex]) {
        slot.systems[systemIndex].system_name = editingSystemName.trim()
        setBatterySlots(new Map(batterySlots.set(activeSlot, { ...slot })))
        setEditingSystemId(null)
        setEditingSystemName("")
        toast({
          title: "Success",
          description: "System name updated for this slot",
        })
      }
    } else {
      // For custom systems, update in database
      await handleUpdateCustomSystem()
    }
  }

  const handleUpdateCustomSystem = async () => {
    if (!editingSystemName.trim() || !editingSystemId) {
      toast({
        title: "Error",
        description: "System name cannot be empty",
        variant: "destructive",
      })
      return
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { error } = await supabase
        .from("custom_battery_systems")
        .update({ system_name: editingSystemName.trim() })
        .eq("id", editingSystemId)
        .eq("user_id", user.id)

      if (error) throw error

      // Update in all slots that use this system
      const customSystem = customSystems.find(cs => cs.id === editingSystemId)
      if (customSystem) {
        for (let i = 0; i < 12; i++) {
          const slot = batterySlots.get(i)
          if (slot) {
            const systemIndex = slot.systems.findIndex(s => s.system_name === customSystem.system_name)
            if (systemIndex >= 0) {
              slot.systems[systemIndex].system_name = editingSystemName.trim()
            }
          }
        }
        setBatterySlots(new Map(batterySlots))
      }

      await loadCustomSystems()
      setEditingSystemId(null)
      setEditingSystemName("")
      
      toast({
        title: "Success",
        description: "System name updated",
      })
    } catch (error: any) {
      console.error("Error updating custom system:", error)
      toast({
        title: "Error",
        description: error?.message || "Failed to update custom system",
        variant: "destructive",
      })
    }
  }

  const handleDeleteCustomSystem = async (systemId: string, systemName: string) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { error } = await supabase
        .from("custom_battery_systems")
        .delete()
        .eq("id", systemId)
        .eq("user_id", user.id)

      if (error) throw error

      // Remove from all slots that use this system
      for (let i = 0; i < 12; i++) {
        const slot = batterySlots.get(i)
        if (slot) {
          const systemIndex = slot.systems.findIndex(s => s.system_name === systemName)
          if (systemIndex >= 0) {
            slot.systems.splice(systemIndex, 1)
          }
        }
      }
      setBatterySlots(new Map(batterySlots))
      await loadCustomSystems()
      
      toast({
        title: "Success",
        description: "Custom system deleted",
      })
    } catch (error: any) {
      console.error("Error deleting custom system:", error)
      toast({
        title: "Error",
        description: error?.message || "Failed to delete custom system",
        variant: "destructive",
      })
    }
  }

  const scrollTabs = (direction: "left" | "right") => {
    if (tabsScrollRef.current) {
      const scrollAmount = 200
      tabsScrollRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      })
    }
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
            description: `Slot ${getSlotHour(i)}: Screen time must be a valid number`,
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
              description: `Slot ${getSlotHour(i)}: App battery consumption must be between 0 and 100`,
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
              description: `Slot ${getSlotHour(i)}: System battery consumption must be between 0 and 100`,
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

  // Filter apps for search - prioritize apps starting with query, then containing it
  const filteredApps = (() => {
    if (!appSearchQuery.trim()) return allApps
    
    const query = appSearchQuery.toLowerCase()
    const startsWith: App[] = []
    const contains: App[] = []
    
    allApps.forEach((app) => {
      const appName = app.app_name.toLowerCase()
      if (appName.startsWith(query)) {
        startsWith.push(app)
      } else if (appName.includes(query)) {
        contains.push(app)
      }
    })
    
    // Sort each group alphabetically
    startsWith.sort((a, b) => a.app_name.localeCompare(b.app_name))
    contains.sort((a, b) => a.app_name.localeCompare(b.app_name))
    
    return [...startsWith, ...contains]
  })()

  // Get apps already in current slot
  const currentSlot = batterySlots.get(activeSlot)
  const currentSlotAppIds = new Set(currentSlot?.apps.map(a => a.app_id) || [])
  const availableApps = filteredApps.filter(app => !currentSlotAppIds.has(app.id))
  const appsInSlot = filteredApps.filter(app => currentSlotAppIds.has(app.id))

  // Get current slot and available systems
  const currentSlotForModal = batterySlots.get(activeSlot)
  const availableSystems = getAvailableSystems(activeSlot)

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="!max-w-[75vw] w-[75vw] max-h-[95vh] p-0 gap-0">
          {/* Header */}
          <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
                <DialogTitle className="text-xl">Track Battery Usage</DialogTitle>
                <DialogDescription className="text-sm">
                Enter battery data for 12 two-hour slots. Screen time is required for each slot.
              </DialogDescription>
            </div>
              <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">{formatDisplayDate(selectedDate)}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full"
                  onClick={() => onOpenChange(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
            </div>
          </div>
        </DialogHeader>

        {isLoading ? (
            <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
            <div className="flex flex-col flex-1 overflow-hidden">
              {/* Scrollable Slot Tabs */}
              <div className="border-b px-6 py-3">
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 flex-shrink-0"
                    onClick={() => scrollTabs("left")}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <div
                    ref={tabsScrollRef}
                    className="flex gap-2 overflow-x-auto flex-1 [&::-webkit-scrollbar]:hidden"
                    style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                  >
            {Array.from({ length: 12 }, (_, i) => {
                      const slotHour = getSlotHour(i)
                      const timeRange = formatSlotTime(i)
                      const isActive = activeSlot === i
                      return (
                        <button
                          key={i}
                          onClick={() => setActiveSlot(i)}
                          className={`px-3 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
                            isActive
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground hover:bg-muted/80"
                          }`}
                        >
                          Slot {slotHour}
                          <div className="text-xs mt-0.5 opacity-90">({timeRange})</div>
                        </button>
                      )
                    })}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 flex-shrink-0"
                    onClick={() => scrollTabs("right")}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Slot Content */}
              <div className="flex-1 overflow-y-auto px-6 py-4">
                {(() => {
                  const slot = batterySlots.get(activeSlot) || {
                    slot_index: activeSlot,
                screen_time_minutes: "",
                apps: [],
                systems: [],
              }
                  const slotHour = getSlotHour(activeSlot)
                  const timeRange = formatSlotTime(activeSlot)

              return (
                    <div className="space-y-4">
                      {/* Slot Header and Screen Time */}
                      <div className="space-y-3">
                        <h3 className="text-lg font-semibold">
                          Slot {slotHour} [{timeRange}]
                        </h3>
                        <div className="flex flex-wrap items-end gap-3">
                          <div className="flex-1 min-w-[200px]">
                            <Label htmlFor={`screen-${activeSlot}`} className="text-sm">
                              Total Screen Time (minutes)
                            </Label>
                      <Input
                              id={`screen-${activeSlot}`}
                        type="number"
                        min="0"
                        value={slot.screen_time_minutes}
                              onChange={(e) => updateSlotScreenTime(activeSlot, e.target.value)}
                        className="mt-1"
                        placeholder="0"
                      />
                    </div>
                          <div className="relative flex-1 min-w-[200px]" ref={appSearchRef}>
                            <Label className="text-sm mb-1 block">App Search input box</Label>
                            <div className="relative">
                              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                              <Input
                                type="text"
                                placeholder="Search apps..."
                                value={appSearchQuery}
                                onChange={(e) => setAppSearchQuery(e.target.value)}
                                className="pl-9 pr-20"
                              />
                              <div className="absolute right-2 top-1/2 transform -translate-y-1/2 flex gap-1">
                                {appSearchQuery && availableApps.length > 0 && (
                        <Button
                          type="button"
                          size="sm"
                                    variant="ghost"
                                    className="h-7 px-2"
                                    onClick={() => {
                                      const firstApp = availableApps[0]
                                      if (firstApp) addAppToSlot(activeSlot, firstApp.id)
                                    }}
                        >
                                    <Plus className="h-3 w-3 mr-1" />
                                    Add
                                  </Button>
                                )}
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2"
                                  onClick={() => setShowAppListModal(true)}
                                >
                                  <List className="h-3 w-3" />
                        </Button>
                      </div>
                            </div>
                            {/* Search Results Overlay */}
                            {appSearchQuery && availableApps.length > 0 && (
                              <div className="absolute z-50 w-full mt-1 bg-background border rounded-lg shadow-lg max-h-60 overflow-y-auto">
                                {availableApps.slice(0, 5).map((app) => (
                                  <div
                                    key={app.id}
                                    className="flex items-center justify-between p-2 hover:bg-muted cursor-pointer border-b last:border-0"
                                    onClick={() => addAppToSlot(activeSlot, app.id)}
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
                                        addAppToSlot(activeSlot, app.id)
                                      }}
                                    >
                                      <Plus className="h-3 w-3" />
                                    </Button>
                                  </div>
                                ))}
                              </div>
                            )}
                            {/* Show apps already in slot with remove option */}
                            {appSearchQuery && appsInSlot.length > 0 && (
                              <div className="absolute z-50 w-full mt-1 bg-background border rounded-lg shadow-lg max-h-60 overflow-y-auto">
                                {appsInSlot.map((app) => {
                                  const appIndex = slot.apps.findIndex(a => a.app_id === app.id)
                                  return (
                                    <div
                                      key={app.id}
                                      className="flex items-center justify-between p-2 hover:bg-muted border-b last:border-0"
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
                                        className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                                        onClick={() => {
                                          if (appIndex >= 0) removeAppFromSlot(activeSlot, appIndex)
                                        }}
                            >
                                        <X className="h-3 w-3" />
                            </Button>
                          </div>
                                  )
                                })}
                              </div>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setShowSystemsModal(true)}
                            className="mt-6"
                          >
                            <Plus className="h-4 w-4 mr-2" />
                            + Add Systems
                          </Button>
                        </div>
                      </div>

                      {/* Two Tables Side by Side */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {/* Apps Table */}
                        <div className="border rounded-lg overflow-hidden flex flex-col" style={{ height: '400px' }}>
                          <div className="bg-muted/50 px-4 py-2 border-b flex-shrink-0">
                            <h4 className="font-semibold text-sm">Apps battery Consumption</h4>
                          </div>
                          <div className="overflow-y-auto flex-1" style={{ minHeight: 0 }}>
                            <table className="w-full border-collapse text-sm">
                              <thead className="bg-muted/30 sticky top-0">
                                <tr>
                                  <th className="p-2 text-left text-xs font-semibold border-b">Apps</th>
                                  <th className="p-2 text-center text-xs font-semibold border-b w-24">Battery %</th>
                                  <th className="p-2 text-center text-xs font-semibold border-b w-32">Screen Time (background)</th>
                                </tr>
                              </thead>
                              <tbody>
                                {slot.apps.length === 0 ? (
                                  <tr>
                                    <td colSpan={3} className="p-8 text-center text-sm text-muted-foreground">
                                      No apps added. Use search to add apps.
                                    </td>
                                  </tr>
                                ) : (
                                  slot.apps.map((app, appIndex) => {
                                    const appInfo = allApps.find(a => a.id === app.app_id)
                                    return (
                                      <tr key={appIndex} className="border-b hover:bg-muted/20">
                                        <td className="p-2">
                                          <div className="flex items-center gap-2">
                                            {appInfo?.icon_url && (
                                              <img
                                                src={appInfo.icon_url}
                                                alt={appInfo.app_name}
                                                className="h-4 w-4 rounded object-cover flex-shrink-0"
                                              />
                                            )}
                                            <span className="text-xs font-medium truncate">{appInfo?.app_name || app.app_name || `App ${appIndex + 1}`}</span>
                                          </div>
                                        </td>
                                        <td className="p-2">
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                max="100"
                                value={app.battery_consumption_percent}
                                            onChange={(e) => updateSlotApp(activeSlot, appIndex, "battery_consumption_percent", e.target.value)}
                                placeholder="0.00"
                                            className="h-7 text-center text-xs"
                              />
                                        </td>
                                        <td className="p-2">
                                          <div className="flex items-center gap-1">
                              <Input
                                type="number"
                                min="0"
                                value={app.background_minutes}
                                              onChange={(e) => updateSlotApp(activeSlot, appIndex, "background_minutes", e.target.value)}
                                placeholder="0"
                                              className="h-7 text-center text-xs flex-1"
                                            />
                            <Button
                              type="button"
                              variant="ghost"
                                              size="icon"
                                              className="h-7 w-7"
                                              onClick={() => removeAppFromSlot(activeSlot, appIndex)}
                            >
                                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                                        </td>
                                      </tr>
                                    )
                                  })
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Systems Table */}
                        <div className="border rounded-lg overflow-hidden flex flex-col" style={{ height: '400px' }}>
                          <div className="bg-muted/50 px-4 py-2 border-b flex-shrink-0">
                            <h4 className="font-semibold text-sm">Systems battery Consumption</h4>
                          </div>
                          <div className="overflow-y-auto flex-1" style={{ minHeight: 0 }}>
                            <table className="w-full border-collapse text-sm">
                              <thead className="bg-muted/30 sticky top-0">
                                <tr>
                                  <th className="p-2 text-left text-xs font-semibold border-b">Systems</th>
                                  <th className="p-2 text-center text-xs font-semibold border-b w-24">Battery %</th>
                                  <th className="p-2 text-center text-xs font-semibold border-b w-32">Screen Time (background)</th>
                                </tr>
                              </thead>
                              <tbody>
                                {slot.systems.length === 0 ? (
                                  <tr>
                                    <td colSpan={3} className="p-8 text-center text-sm text-muted-foreground">
                                      No systems available.
                                    </td>
                                  </tr>
                                ) : (
                                  slot.systems.map((system, systemIndex) => (
                                    <tr key={systemIndex} className="border-b hover:bg-muted/20">
                                      <td className="p-2">
                                        <span className="text-xs font-medium">{system.system_name}</span>
                                      </td>
                                      <td className="p-2">
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                max="100"
                                value={system.battery_consumption_percent}
                                          onChange={(e) => updateSlotSystem(activeSlot, systemIndex, "battery_consumption_percent", e.target.value)}
                                placeholder="0.00"
                                          className="h-7 text-center text-xs"
                              />
                                      </td>
                                      <td className="p-2">
                                        <div className="flex items-center gap-1">
                              <Input
                                type="number"
                                min="0"
                                value={system.total_time_minutes}
                                            onChange={(e) => updateSlotSystem(activeSlot, systemIndex, "total_time_minutes", e.target.value)}
                                placeholder="0"
                                            className="h-7 text-center text-xs flex-1"
                                          />
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="h-7 w-7"
                                            onClick={(e) => {
                                              e.stopPropagation()
                                              removeSystemFromSlot(activeSlot, systemIndex, e)
                                            }}
                                          >
                                            <X className="h-3 w-3" />
                                          </Button>
                            </div>
                                      </td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                    </div>
                  </div>
              )
                })()}
              </div>
            </div>
        )}

          {/* Footer */}
          <DialogFooter className="px-6 py-4 border-t">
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

      {/* App List Modal */}
      <Dialog open={showAppListModal} onOpenChange={setShowAppListModal}>
        <DialogContent className="max-w-2xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>All Apps</DialogTitle>
            <DialogDescription>
              Select apps to add to Slot {getSlotHour(activeSlot)}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search apps..."
                value={appSearchQuery}
                onChange={(e) => setAppSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="border rounded-lg overflow-hidden max-h-[400px] overflow-y-auto">
              <table className="w-full">
                <thead className="bg-muted/50 sticky top-0">
                  <tr>
                    <th className="p-3 text-left text-xs font-semibold">App Name</th>
                    <th className="p-3 text-right text-xs font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredApps.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="p-8 text-center text-sm text-muted-foreground">
                        {appSearchQuery ? "No apps found" : "Start typing to search for apps"}
                      </td>
                    </tr>
                  ) : (
                    filteredApps.map((app) => {
                      const isInSlot = currentSlotAppIds.has(app.id)
                      return (
                        <tr key={app.id} className="border-b hover:bg-muted/20">
                          <td className="p-3">
                            <div className="flex items-center gap-2">
                              {app.icon_url && (
                                <img
                                  src={app.icon_url}
                                  alt={app.app_name}
                                  className="h-6 w-6 rounded object-cover"
                                />
                              )}
                              <span className="text-sm font-medium">{app.app_name}</span>
                            </div>
                          </td>
                          <td className="p-3 text-right">
                            {isInSlot ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="text-destructive hover:text-destructive"
                                onClick={() => {
                                  const currentSlot = batterySlots.get(activeSlot)
                                  const appIndex = currentSlot?.apps.findIndex((a: BatterySlotApp) => a.app_id === app.id)
                                  if (appIndex !== undefined && appIndex >= 0) {
                                    removeAppFromSlot(activeSlot, appIndex)
                                  }
                                }}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => addAppToSlot(activeSlot, app.id)}
                              >
                                <Plus className="h-4 w-4 mr-1" />
                                Add
                              </Button>
                            )}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAppListModal(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Systems Management Modal */}
      <Dialog open={showSystemsModal} onOpenChange={setShowSystemsModal}>
        <DialogContent className="max-w-3xl max-h-[85vh]">
          <DialogHeader>
            <DialogTitle>System Management</DialogTitle>
            <DialogDescription>
              Manage systems for Slot {getSlotHour(activeSlot)}. Edit, delete custom systems, or add new ones.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 overflow-y-auto max-h-[60vh]">
            {/* Systems Currently in Slot */}
            <div>
              <Label className="text-sm font-semibold mb-2 block">Systems in Slot</Label>
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-muted/50 sticky top-0">
                    <tr>
                      <th className="p-2 text-left text-xs font-semibold">System Name</th>
                      <th className="p-2 text-center text-xs font-semibold">Type</th>
                      <th className="p-2 text-right text-xs font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentSlotForModal?.systems.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="p-4 text-center text-sm text-muted-foreground">
                          No systems in this slot
                        </td>
                      </tr>
                    ) : (
                      currentSlotForModal?.systems.map((system, systemIndex) => {
                        const isPredefined = PREDEFINED_SYSTEMS.includes(system.system_name)
                        const customSystem = customSystems.find(cs => cs.system_name === system.system_name)
                        const isEditing = editingSystemId === customSystem?.id || editingSystemId === `predefined-${systemIndex}`
                        
                        return (
                          <tr key={systemIndex} className="border-b hover:bg-muted/20">
                            <td className="p-2">
                              {isEditing ? (
                                <Input
                                  type="text"
                                  value={editingSystemName}
                                  onChange={(e) => setEditingSystemName(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      handleUpdateSystemName()
                                    } else if (e.key === "Escape") {
                                      setEditingSystemId(null)
                                      setEditingSystemName("")
                                    }
                                  }}
                                  className="h-7 text-sm"
                                  autoFocus
                                />
                              ) : (
                                <span className="text-sm">{system.system_name}</span>
                              )}
                            </td>
                            <td className="p-2 text-center">
                              <span className="text-xs text-muted-foreground">
                                {isPredefined ? "Predefined" : customSystem?.is_global ? "Global Custom" : "Slot Custom"}
                              </span>
                            </td>
                            <td className="p-2 text-right">
                              <div className="flex items-center justify-end gap-1">
                                {isEditing ? (
                                  <>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      className="h-7 w-7 p-0"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        handleUpdateSystemName()
                                      }}
                                    >
                                      <Check className="h-3 w-3 text-green-600" />
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      className="h-7 w-7 p-0"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        setEditingSystemId(null)
                                        setEditingSystemName("")
                                      }}
                                    >
                                      <X className="h-3 w-3" />
                                    </Button>
                                  </>
                                ) : (
                                  <>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      className="h-7 w-7 p-0"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        handleEditSystemName(systemIndex, system.system_name)
                                      }}
                                    >
                                      <Pencil className="h-3 w-3" />
                                    </Button>
                                    {!isPredefined && customSystem && (
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          if (confirm(`Delete "${system.system_name}"? This will remove it from all slots.`)) {
                                            handleDeleteCustomSystem(customSystem.id, system.system_name)
                                          }
                                        }}
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </Button>
                                    )}
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        removeSystemFromSlot(activeSlot, systemIndex, e)
                                      }}
                                    >
                                      <X className="h-3 w-3" />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Available Systems to Add */}
            {availableSystems.length > 0 && (
              <div>
                <Label className="text-sm font-semibold mb-2 block">Available Systems to Add</Label>
                <div className="border rounded-lg overflow-hidden max-h-[200px] overflow-y-auto">
                  <table className="w-full">
                    <thead className="bg-muted/50 sticky top-0">
                      <tr>
                        <th className="p-2 text-left text-xs font-semibold">System Name</th>
                        <th className="p-2 text-center text-xs font-semibold">Type</th>
                        <th className="p-2 text-right text-xs font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {availableSystems.map((systemName) => {
                        const isPredefined = PREDEFINED_SYSTEMS.includes(systemName)
                        const customSystem = customSystems.find(cs => cs.system_name === systemName)
                        return (
                          <tr key={systemName} className="border-b hover:bg-muted/20">
                            <td className="p-2">
                              <span className="text-sm">{systemName}</span>
                            </td>
                            <td className="p-2 text-center">
                              <span className="text-xs text-muted-foreground">
                                {isPredefined ? "Predefined" : customSystem?.is_global ? "Global Custom" : "Slot Custom"}
                              </span>
                            </td>
                            <td className="p-2 text-right">
                              <Button
                                type="button"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  addSystemToSlot(activeSlot, systemName, e)
                                }}
                              >
                                <Plus className="h-4 w-4 mr-1" />
                                Add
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

            {/* Add Custom System */}
            <div className="border-t pt-4">
              <Label className="text-sm font-semibold mb-2 block">Add Custom System</Label>
              <div className="space-y-3">
                <Input
                  type="text"
                  placeholder="Enter system name..."
                  value={newSystemName}
                  onChange={(e) => setNewSystemName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newSystemName.trim()) {
                      handleAddCustomSystem()
                    }
                  }}
                />
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={!newSystemIsGlobal}
                      onChange={() => setNewSystemIsGlobal(false)}
                      className="cursor-pointer"
                    />
                    <span className="text-sm">For this slot only</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={newSystemIsGlobal}
                      onChange={() => setNewSystemIsGlobal(true)}
                      className="cursor-pointer"
                    />
                    <span className="text-sm">Global (all slots)</span>
                  </label>
                </div>
                <Button
                  type="button"
                  onClick={handleAddCustomSystem}
                  disabled={!newSystemName.trim()}
                  className="w-full"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Custom System
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowSystemsModal(false)
              setEditingSystemId(null)
              setEditingSystemName("")
            }}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
