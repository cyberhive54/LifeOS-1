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
import { Switch } from "@/components/ui/switch"
import { Home, Plus, Trash2, CheckCircle2, Edit } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { isAfterWakeUp, isDuringSleep } from "@/lib/daily-log-validation"

type TimeBlock = {
  id: string
  label: string
  start_time: string | null
  end_time: string | null
  duration_minutes: number | null
  notes: string | null
}

type SleepData = {
  sleep_start: string | null
  sleep_end: string | null
}

type LifeDay = {
  id?: string
  bathroom_morning_done?: boolean
}

export function BathroomSection({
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
  const [bathroomSessions, setBathroomSessions] = useState<TimeBlock[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [startTime, setStartTime] = useState("")
  const [duration, setDuration] = useState("")
  const [bathroomDone, setBathroomDone] = useState(false)
  const [error, setError] = useState("")
  const [editingBathroomId, setEditingBathroomId] = useState<string | null>(null)
  const { toast } = useToast()
  const supabase = createClient()

  // Load bathroom_morning_done from data
  useEffect(() => {
    if (data?.bathroom_morning_done !== undefined) {
      setBathroomDone(data.bathroom_morning_done)
    }
  }, [data?.bathroom_morning_done])

  useEffect(() => {
    if (lifeDayId) {
      loadBathroomSessions()
    } else {
      setIsLoading(false)
    }
  }, [lifeDayId])

  const loadBathroomSessions = async () => {
    if (!lifeDayId) return

    try {
      const { data, error } = await supabase
        .from("time_blocks")
        .select("*")
        .eq("life_day_id", lifeDayId)
        .eq("type", "bathroom")
        .order("start_time", { ascending: true, nullsFirst: false })

      if (error) throw error
      setBathroomSessions(data || [])
    } catch (error) {
      console.error("[v0] Error loading bathroom sessions:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleBathroomDoneChange = async (checked: boolean) => {
    setBathroomDone(checked)
    // Save the boolean to life_days table
    await onSave({ bathroom_morning_done: checked })
  }

  const addBathroomSession = async () => {
    setError("") // Clear previous errors

    if (!lifeDayId) {
      const errorMsg = "Please save basic data first"
      setError(errorMsg)
      toast({
        variant: "destructive",
        title: "Missing data",
        description: errorMsg,
      })
      return
    }

    // Validate start time if provided
    if (sleepData && startTime) {
      const startDateTime = `${date}T${startTime}:00`

      // Check if during sleep
      if (isDuringSleep(startDateTime, sleepData)) {
        const errorMsg = "Bathroom start time cannot be during sleep period"
        setError(errorMsg)
        toast({
          variant: "destructive",
          title: "Validation Error",
          description: errorMsg,
        })
        return
      }

      // Must be after wake up time
      if (!isAfterWakeUp(startDateTime, sleepData)) {
        const errorMsg = "Bathroom start time must be after wake up time"
        setError(errorMsg)
        toast({
          variant: "destructive",
          title: "Validation Error",
          description: errorMsg,
        })
        return
      }
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const startDateTime = startTime ? `${date}T${startTime}:00` : null
      // If we have start_time and duration, calculate end_time
      // If only duration, store it in notes
      let endDateTime: string | null = null
      let notesValue: string | null = null

      if (startTime && duration) {
        const start = new Date(startDateTime!)
        const durationMinutes = Number.parseInt(duration) || 0
        const end = new Date(start.getTime() + durationMinutes * 60 * 1000)
        endDateTime = end.toISOString()
      } else if (duration && !startTime) {
        // Store duration in notes if no start time
        notesValue = `Duration: ${duration} minutes`
      }

      const { error } = await supabase.from("time_blocks").insert({
        user_id: user.id,
        life_day_id: lifeDayId,
        type: "bathroom",
        label: "Morning Bathroom",
        start_time: startDateTime,
        end_time: endDateTime,
        notes: notesValue,
      })

      if (error) throw error

      toast({ title: "Bathroom session added", description: "Successfully added bathroom session" })
      setIsDialogOpen(false)
      setStartTime("")
      setDuration("")
      setError("")
      await loadBathroomSessions()
    } catch (error) {
      console.error("[v0] Error adding bathroom session:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to add bathroom session" })
    }
  }

  const handleEditBathroom = (bathroom: TimeBlock) => {
    setEditingBathroomId(bathroom.id)

    // Extract time from ISO string and convert to IST, then format as HH:MM
    if (bathroom.start_time) {
      const startDate = new Date(bathroom.start_time)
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

    // Extract duration from notes or calculate from start/end times
    if (bathroom.notes && bathroom.notes.includes("Duration:")) {
      const durationMatch = bathroom.notes.match(/Duration:\s*(\d+)/)
      if (durationMatch) {
        setDuration(durationMatch[1])
      } else {
        setDuration("")
      }
    } else if (bathroom.duration_minutes) {
      setDuration(bathroom.duration_minutes.toString())
    } else {
      setDuration("")
    }

    setIsDialogOpen(true)
  }

  const updateBathroomSession = async () => {
    setError("") // Clear previous errors

    if (!lifeDayId || !editingBathroomId) {
      const errorMsg = "Please save basic data first"
      setError(errorMsg)
      toast({
        variant: "destructive",
        title: "Missing data",
        description: errorMsg,
      })
      return
    }

    // Validate start time if provided
    if (sleepData && startTime) {
      const startDateTime = `${date}T${startTime}:00`

      // Check if during sleep
      if (isDuringSleep(startDateTime, sleepData)) {
        const errorMsg = "Bathroom start time cannot be during sleep period"
        setError(errorMsg)
        toast({
          variant: "destructive",
          title: "Validation Error",
          description: errorMsg,
        })
        return
      }

      // Must be after wake up time
      if (!isAfterWakeUp(startDateTime, sleepData)) {
        const errorMsg = "Bathroom start time must be after wake up time"
        setError(errorMsg)
        toast({
          variant: "destructive",
          title: "Validation Error",
          description: errorMsg,
        })
        return
      }
    }

    try {
      const startDateTime = startTime ? `${date}T${startTime}:00` : null
      // If we have start_time and duration, calculate end_time
      // If only duration, store it in notes
      let endDateTime: string | null = null
      let notesValue: string | null = null

      if (startTime && duration) {
        const start = new Date(startDateTime!)
        const durationMinutes = Number.parseInt(duration) || 0
        const end = new Date(start.getTime() + durationMinutes * 60 * 1000)
        endDateTime = end.toISOString()
      } else if (duration && !startTime) {
        // Store duration in notes if no start time
        notesValue = `Duration: ${duration} minutes`
      }

      const { error } = await supabase
        .from("time_blocks")
        .update({
          start_time: startDateTime,
          end_time: endDateTime,
          notes: notesValue,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingBathroomId)

      if (error) throw error

      toast({ title: "Bathroom session updated", description: "Successfully updated bathroom session" })
      setIsDialogOpen(false)
      setStartTime("")
      setDuration("")
      setError("")
      setEditingBathroomId(null)
      await loadBathroomSessions()
    } catch (error) {
      console.error("[v0] Error updating bathroom session:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to update bathroom session" })
    }
  }

  const deleteBathroomSession = async (id: string) => {
    try {
      const { error } = await supabase.from("time_blocks").delete().eq("id", id)
      if (error) throw error

      toast({ title: "Deleted", description: "Bathroom session deleted successfully" })
      await loadBathroomSessions()
    } catch (error) {
      console.error("[v0] Error deleting bathroom session:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to delete bathroom session" })
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Home className="h-5 w-5 text-primary" />
            <CardTitle>Morning Bathroom</CardTitle>
          </div>
          <Dialog
            open={isDialogOpen}
            onOpenChange={(open) => {
              setIsDialogOpen(open)
              if (!open) {
                setError("")
                setStartTime("")
                setDuration("")
                setEditingBathroomId(null)
              }
            }}
          >
            <DialogTrigger asChild>
              <Button size="sm" disabled={!lifeDayId || !bathroomDone}>
                <Plus className="mr-2 h-4 w-4" />
                Add
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingBathroomId ? "Edit Bathroom Session" : "Add Bathroom Session"}</DialogTitle>
                <DialogDescription>
                  {editingBathroomId ? "Update your bathroom session" : "Record your morning bathroom activity"}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                {error && (
                  <div className="text-sm text-destructive bg-destructive/10 p-2 rounded">{error}</div>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="bathroom-start-time">Start Time (Optional)</Label>
                    <Input
                      id="bathroom-start-time"
                      type="time"
                      value={startTime}
                      onChange={(e) => {
                        setStartTime(e.target.value)
                        setError("") // Clear error when user changes time
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="bathroom-duration">Duration (minutes, Optional)</Label>
                    <Input
                      id="bathroom-duration"
                      type="number"
                      min="0"
                      placeholder="e.g. 15"
                      value={duration}
                      onChange={(e) => {
                        setDuration(e.target.value)
                        setError("") // Clear error when user changes duration
                      }}
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  You can provide start time only, duration only, or both. Start time must be after wake up time.
                </p>
              </div>
              <DialogFooter>
                <Button onClick={editingBathroomId ? updateBathroomSession : addBathroomSession}>
                  {editingBathroomId ? "Update Session" : "Add Session"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <CardDescription>Track your morning bathroom routine</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border border-border p-4">
          <div className="space-y-1">
            <Label htmlFor="bathroom-done" className="text-base">
              Did you use the bathroom this morning?
            </Label>
            <p className="text-sm text-muted-foreground">Mark as done to add bathroom sessions</p>
          </div>
          <Switch
            id="bathroom-done"
            checked={bathroomDone}
            onCheckedChange={handleBathroomDoneChange}
            disabled={!lifeDayId}
          />
        </div>

        {!lifeDayId ? (
          <p className="text-sm text-muted-foreground">Save basic data first to add bathroom sessions</p>
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : bathroomSessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No bathroom sessions recorded yet</p>
        ) : (
          <div className="space-y-2">
            {bathroomSessions.map((bathroom) => (
              <div key={bathroom.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium capitalize">Morning Bathroom</span>
                    {bathroom.duration_minutes && (
                      <Badge variant="secondary">{bathroom.duration_minutes} min</Badge>
                    )}
                    {bathroom.notes && bathroom.notes.includes("Duration:") && (
                      <Badge variant="secondary">{bathroom.notes.match(/Duration:\s*(\d+)/)?.[1]} min</Badge>
                    )}
                    <Badge variant="outline" className="gap-1">
                      <CheckCircle2 className="h-3 w-3 text-green-500" />
                      Saved
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {bathroom.start_time ? (
                      <>
                        Started:{" "}
                        {new Date(bathroom.start_time).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "Asia/Kolkata",
                        })}
                        {bathroom.end_time && (
                          <>
                            {" "}
                            -{" "}
                            {new Date(bathroom.end_time).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                              timeZone: "Asia/Kolkata",
                            })}
                          </>
                        )}
                      </>
                    ) : bathroom.notes && bathroom.notes.includes("Duration:") ? (
                      `Duration: ${bathroom.notes.match(/Duration:\s*(\d+)/)?.[1]} minutes`
                    ) : (
                      "Time not specified"
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="icon" onClick={() => handleEditBathroom(bathroom)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => deleteBathroomSession(bathroom.id)}>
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

