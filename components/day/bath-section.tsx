"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Droplets, Plus, Trash2, CheckCircle2, Edit } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { validateBathTime, isAfterWakeUp } from "@/lib/daily-log-validation"

type TimeBlock = {
  id: string
  label: string
  start_time: string | null
  end_time: string | null
  duration_minutes: number | null
}

type SleepData = {
  sleep_start: string | null
  sleep_end: string | null
}

type LifeDay = {
  id?: string
  bath_done?: boolean
}

export function BathSection({
  lifeDayId,
  date,
  sleepData,
  data,
  onSave,
}: {
  lifeDayId?: string
  date: string
  sleepData: SleepData | null
  data: LifeDay | null
  onSave: (updates: Partial<LifeDay>) => Promise<void>
}) {
  const [baths, setBaths] = useState<TimeBlock[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [bathType, setBathType] = useState("")
  const [startTime, setStartTime] = useState("")
  const [endTime, setEndTime] = useState("")
  const [bathDone, setBathDone] = useState(false)
  const [error, setError] = useState("")
  const [editingBathId, setEditingBathId] = useState<string | null>(null)
  const { toast } = useToast()
  const supabase = createClient()
  
  // Load bath_done from data
  useEffect(() => {
    if (data?.bath_done !== undefined) {
      setBathDone(data.bath_done)
    }
  }, [data?.bath_done])

  useEffect(() => {
    if (lifeDayId) {
      loadBaths()
    } else {
      setIsLoading(false)
    }
  }, [lifeDayId])

  const loadBaths = async () => {
    if (!lifeDayId) return

    try {
      const { data, error } = await supabase
        .from("time_blocks")
        .select("*")
        .eq("life_day_id", lifeDayId)
        .eq("type", "bath")
        .order("start_time")

      if (error) throw error
      setBaths(data || [])
    } catch (error) {
      console.error("[v0] Error loading baths:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const loadAllTimeBlocks = async () => {
    if (!lifeDayId) return []

    try {
      const { data, error } = await supabase
        .from("time_blocks")
        .select("*")
        .eq("life_day_id", lifeDayId)
        .in("type", ["meal", "exercise"])

      if (error) throw error
      return data || []
    } catch (error) {
      console.error("[v0] Error loading time blocks:", error)
      return []
    }
  }

  const handleBathDoneChange = async (checked: boolean) => {
    setBathDone(checked)
    // Save the boolean to life_days table
    await onSave({ bath_done: checked })
  }

  const addBath = async () => {
    setError("") // Clear previous errors
    
    if (!lifeDayId || !bathType) {
      const errorMsg = "Please fill in bath type"
      setError(errorMsg)
      toast({
        variant: "destructive",
        title: "Missing data",
        description: errorMsg,
      })
      return
    }

    // At least one time must be provided
    if (!startTime && !endTime) {
      const errorMsg = "Please provide at least start time or end time"
      setError(errorMsg)
      toast({
        variant: "destructive",
        title: "Missing data",
        description: errorMsg,
      })
      return
    }

    // Validate with sleep data if times are provided
    if (sleepData) {
      // If both times provided, validate the range
      if (startTime && endTime) {
        const startDateTime = `${date}T${startTime}:00`
        const endDateTime = `${date}T${endTime}:00`

        const existingBlocks = await loadAllTimeBlocks()

        const validation = validateBathTime(startDateTime, endDateTime, sleepData, existingBlocks)

        if (!validation.isValid) {
          setError(validation.message)
          toast({
            variant: "destructive",
            title: "Validation Error",
            description: validation.message,
          })
          return
        }
      } else if (startTime) {
        // Validate only start time against wake time
        const startDateTime = `${date}T${startTime}:00`
        if (!isAfterWakeUp(startDateTime, sleepData)) {
          const errorMsg = "Bath start time must be after wake up time"
          setError(errorMsg)
          toast({
            variant: "destructive",
            title: "Validation Error",
            description: errorMsg,
          })
          return
        }
      } else if (endTime) {
        // Validate only end time against wake time
        const endDateTime = `${date}T${endTime}:00`
        if (!isAfterWakeUp(endDateTime, sleepData)) {
          const errorMsg = "Bath end time must be after wake up time"
          setError(errorMsg)
          toast({
            variant: "destructive",
            title: "Validation Error",
            description: errorMsg,
          })
          return
        }
      }
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const startDateTime = startTime ? `${date}T${startTime}:00` : null
      const endDateTime = endTime ? `${date}T${endTime}:00` : null

      const { error } = await supabase.from("time_blocks").insert({
        user_id: user.id,
        life_day_id: lifeDayId,
        type: "bath",
        label: bathType,
        start_time: startDateTime,
        end_time: endDateTime,
      })

      if (error) throw error

      toast({ title: "Bath added", description: "Successfully added bath session" })
      setIsDialogOpen(false)
      setBathType("")
      setStartTime("")
      setEndTime("")
      setError("")
      await loadBaths()
    } catch (error) {
      console.error("[v0] Error adding bath:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to add bath" })
    }
  }

  const handleEditBath = (bath: TimeBlock) => {
    setEditingBathId(bath.id)
    setBathType(bath.label)
    
    // Extract time from ISO string and convert to IST, then format as HH:MM
    if (bath.start_time) {
      const startDate = new Date(bath.start_time)
      // Format time in IST timezone
      const formatter = new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
      const parts = formatter.formatToParts(startDate)
      const hours = parts.find(p => p.type === "hour")?.value || "00"
      const minutes = parts.find(p => p.type === "minute")?.value || "00"
      setStartTime(`${hours}:${minutes}`)
    } else {
      setStartTime("")
    }
    
    if (bath.end_time) {
      const endDate = new Date(bath.end_time)
      // Format time in IST timezone
      const formatter = new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
      const parts = formatter.formatToParts(endDate)
      const hours = parts.find(p => p.type === "hour")?.value || "00"
      const minutes = parts.find(p => p.type === "minute")?.value || "00"
      setEndTime(`${hours}:${minutes}`)
    } else {
      setEndTime("")
    }
    
    setIsDialogOpen(true)
  }

  const updateBath = async () => {
    setError("") // Clear previous errors
    
    if (!lifeDayId || !bathType || !editingBathId) {
      const errorMsg = "Please fill in bath type"
      setError(errorMsg)
      toast({
        variant: "destructive",
        title: "Missing data",
        description: errorMsg,
      })
      return
    }

    // At least one time must be provided
    if (!startTime && !endTime) {
      const errorMsg = "Please provide at least start time or end time"
      setError(errorMsg)
      toast({
        variant: "destructive",
        title: "Missing data",
        description: errorMsg,
      })
      return
    }

    // Validate with sleep data if times are provided
    if (sleepData) {
      // If both times provided, validate the range
      if (startTime && endTime) {
        const startDateTime = `${date}T${startTime}:00`
        const endDateTime = `${date}T${endTime}:00`

        const existingBlocks = await loadAllTimeBlocks()

        const validation = validateBathTime(startDateTime, endDateTime, sleepData, existingBlocks)

        if (!validation.isValid) {
          setError(validation.message)
          toast({
            variant: "destructive",
            title: "Validation Error",
            description: validation.message,
          })
          return
        }
      } else if (startTime) {
        // Validate only start time against wake time
        const startDateTime = `${date}T${startTime}:00`
        if (!isAfterWakeUp(startDateTime, sleepData)) {
          const errorMsg = "Bath start time must be after wake up time"
          setError(errorMsg)
          toast({
            variant: "destructive",
            title: "Validation Error",
            description: errorMsg,
          })
          return
        }
      } else if (endTime) {
        // Validate only end time against wake time
        const endDateTime = `${date}T${endTime}:00`
        if (!isAfterWakeUp(endDateTime, sleepData)) {
          const errorMsg = "Bath end time must be after wake up time"
          setError(errorMsg)
          toast({
            variant: "destructive",
            title: "Validation Error",
            description: errorMsg,
          })
          return
        }
      }
    }

    try {
      const startDateTime = startTime ? `${date}T${startTime}:00` : null
      const endDateTime = endTime ? `${date}T${endTime}:00` : null

      const { error } = await supabase
        .from("time_blocks")
        .update({
          label: bathType,
          start_time: startDateTime,
          end_time: endDateTime,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingBathId)

      if (error) throw error

      toast({ title: "Bath updated", description: "Successfully updated bath session" })
      setIsDialogOpen(false)
      setBathType("")
      setStartTime("")
      setEndTime("")
      setError("")
      setEditingBathId(null)
      await loadBaths()
    } catch (error) {
      console.error("[v0] Error updating bath:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to update bath" })
    }
  }

  const deleteBath = async (id: string) => {
    try {
      const { error } = await supabase.from("time_blocks").delete().eq("id", id)
      if (error) throw error

      toast({ title: "Deleted", description: "Bath deleted successfully" })
      await loadBaths()
    } catch (error) {
      console.error("[v0] Error deleting bath:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to delete bath" })
    }
  }

  const totalMinutes = baths.reduce((sum, b) => sum + (b.duration_minutes || 0), 0)

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Droplets className="h-5 w-5 text-primary" />
            <CardTitle>Bath / Shower</CardTitle>
            {totalMinutes > 0 && <Badge variant="secondary">{totalMinutes} min total</Badge>}
          </div>
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            setIsDialogOpen(open)
            if (!open) {
              setError("")
              setBathType("")
              setStartTime("")
              setEndTime("")
              setEditingBathId(null)
            }
          }}>
            <DialogTrigger asChild>
              <Button size="sm" disabled={!lifeDayId || !bathDone}>
                <Plus className="mr-2 h-4 w-4" />
                Add
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingBathId ? "Edit Bath/Shower" : "Add Bath/Shower"}</DialogTitle>
                <DialogDescription>{editingBathId ? "Update your hygiene routine" : "Record your hygiene routine"}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                {error && (
                  <div className="text-sm text-destructive bg-destructive/10 p-2 rounded">
                    {error}
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Input
                    placeholder="e.g. shower, bath, cold shower"
                    value={bathType}
                    onChange={(e) => {
                      setBathType(e.target.value)
                      setError("") // Clear error when user types
                    }}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Start Time (Optional)</Label>
                    <Input 
                      type="time" 
                      value={startTime} 
                      onChange={(e) => {
                        setStartTime(e.target.value)
                        setError("") // Clear error when user changes time
                      }} 
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>End Time (Optional)</Label>
                    <Input 
                      type="time" 
                      value={endTime} 
                      onChange={(e) => {
                        setEndTime(e.target.value)
                        setError("") // Clear error when user changes time
                      }} 
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  You can provide start time only, end time only, or both
                </p>
              </div>
              <DialogFooter>
                <Button onClick={editingBathId ? updateBath : addBath}>
                  {editingBathId ? "Update Bath" : "Add Bath"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <CardDescription>Track your hygiene routine</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border border-border p-4">
          <div className="space-y-1">
            <Label htmlFor="bath-done" className="text-base">
              Did you take a bath/shower today?
            </Label>
            <p className="text-sm text-muted-foreground">Mark as done to add bath sessions</p>
          </div>
          <Switch 
            id="bath-done" 
            checked={bathDone} 
            onCheckedChange={handleBathDoneChange}
            disabled={!lifeDayId}
          />
        </div>
        
        {!lifeDayId ? (
          <p className="text-sm text-muted-foreground">Save basic data first to add bath sessions</p>
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : baths.length === 0 ? (
          <p className="text-sm text-muted-foreground">No bath sessions recorded yet</p>
        ) : (
          <div className="space-y-2">
            {baths.map((bath) => (
              <div key={bath.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium capitalize">{bath.label}</span>
                    {bath.duration_minutes && (
                      <Badge variant="secondary">{bath.duration_minutes} min</Badge>
                    )}
                    <Badge variant="outline" className="gap-1">
                      <CheckCircle2 className="h-3 w-3 text-green-500" />
                      Saved
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {bath.start_time && bath.end_time ? (
                      <>
                        {new Date(bath.start_time).toLocaleTimeString("en-IN", { 
                          hour: "2-digit", 
                          minute: "2-digit",
                          timeZone: "Asia/Kolkata"
                        })} -{" "}
                        {new Date(bath.end_time).toLocaleTimeString("en-IN", { 
                          hour: "2-digit", 
                          minute: "2-digit",
                          timeZone: "Asia/Kolkata"
                        })}
                      </>
                    ) : bath.start_time ? (
                      `Started: ${new Date(bath.start_time).toLocaleTimeString("en-IN", { 
                        hour: "2-digit", 
                        minute: "2-digit",
                        timeZone: "Asia/Kolkata"
                      })}`
                    ) : bath.end_time ? (
                      `Ended: ${new Date(bath.end_time).toLocaleTimeString("en-IN", { 
                        hour: "2-digit", 
                        minute: "2-digit",
                        timeZone: "Asia/Kolkata"
                      })}`
                    ) : (
                      "Time not specified"
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="icon" onClick={() => handleEditBath(bath)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => deleteBath(bath.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
