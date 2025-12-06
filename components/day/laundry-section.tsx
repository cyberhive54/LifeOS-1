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
import { Shirt, Plus, Trash2, CheckCircle2, Edit } from "lucide-react"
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
  laundry_done?: boolean
}

export function LaundrySection({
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
  const [laundrySessions, setLaundrySessions] = useState<TimeBlock[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [startTime, setStartTime] = useState("")
  const [duration, setDuration] = useState("")
  const [laundryDone, setLaundryDone] = useState(false)
  const [error, setError] = useState("")
  const [editingLaundryId, setEditingLaundryId] = useState<string | null>(null)
  const { toast } = useToast()
  const supabase = createClient()

  // Load laundry_done from data
  useEffect(() => {
    if (data?.laundry_done !== undefined) {
      setLaundryDone(data.laundry_done)
    }
  }, [data?.laundry_done])

  useEffect(() => {
    if (lifeDayId) {
      loadLaundrySessions()
    } else {
      setIsLoading(false)
    }
  }, [lifeDayId])

  const loadLaundrySessions = async () => {
    if (!lifeDayId) return

    try {
      const { data, error } = await supabase
        .from("time_blocks")
        .select("*")
        .eq("life_day_id", lifeDayId)
        .eq("type", "laundry")
        .order("start_time", { ascending: true, nullsFirst: false })

      if (error) throw error
      setLaundrySessions(data || [])
    } catch (error) {
      console.error("[v0] Error loading laundry sessions:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleLaundryDoneChange = async (checked: boolean) => {
    setLaundryDone(checked)
    // Save the boolean to life_days table
    await onSave({ laundry_done: checked })
  }

  const addLaundrySession = async () => {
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
        const errorMsg = "Laundry start time cannot be during sleep period"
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
        const errorMsg = "Laundry start time must be after wake up time"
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
        type: "laundry",
        label: "Laundry",
        start_time: startDateTime,
        end_time: endDateTime,
        notes: notesValue,
      })

      if (error) throw error

      toast({ title: "Laundry session added", description: "Successfully added laundry session" })
      setIsDialogOpen(false)
      setStartTime("")
      setDuration("")
      setError("")
      await loadLaundrySessions()
    } catch (error) {
      console.error("[v0] Error adding laundry session:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to add laundry session" })
    }
  }

  const handleEditLaundry = (laundry: TimeBlock) => {
    setEditingLaundryId(laundry.id)

    // Extract time from ISO string and convert to IST, then format as HH:MM
    if (laundry.start_time) {
      const startDate = new Date(laundry.start_time)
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
    if (laundry.notes && laundry.notes.includes("Duration:")) {
      const durationMatch = laundry.notes.match(/Duration:\s*(\d+)/)
      if (durationMatch) {
        setDuration(durationMatch[1])
      } else {
        setDuration("")
      }
    } else if (laundry.duration_minutes) {
      setDuration(laundry.duration_minutes.toString())
    } else {
      setDuration("")
    }

    setIsDialogOpen(true)
  }

  const updateLaundrySession = async () => {
    setError("") // Clear previous errors

    if (!lifeDayId || !editingLaundryId) {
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
        const errorMsg = "Laundry start time cannot be during sleep period"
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
        const errorMsg = "Laundry start time must be after wake up time"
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
        .eq("id", editingLaundryId)

      if (error) throw error

      toast({ title: "Laundry session updated", description: "Successfully updated laundry session" })
      setIsDialogOpen(false)
      setStartTime("")
      setDuration("")
      setError("")
      setEditingLaundryId(null)
      await loadLaundrySessions()
    } catch (error) {
      console.error("[v0] Error updating laundry session:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to update laundry session" })
    }
  }

  const deleteLaundrySession = async (id: string) => {
    try {
      const { error } = await supabase.from("time_blocks").delete().eq("id", id)
      if (error) throw error

      toast({ title: "Deleted", description: "Laundry session deleted successfully" })
      await loadLaundrySessions()
    } catch (error) {
      console.error("[v0] Error deleting laundry session:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to delete laundry session" })
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shirt className="h-5 w-5 text-primary" />
            <CardTitle>Laundry</CardTitle>
          </div>
          <Dialog
            open={isDialogOpen}
            onOpenChange={(open) => {
              setIsDialogOpen(open)
              if (!open) {
                setError("")
                setStartTime("")
                setDuration("")
                setEditingLaundryId(null)
              }
            }}
          >
            <DialogTrigger asChild>
              <Button size="sm" disabled={!lifeDayId || !laundryDone}>
                <Plus className="mr-2 h-4 w-4" />
                Add
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingLaundryId ? "Edit Laundry Session" : "Add Laundry Session"}</DialogTitle>
                <DialogDescription>
                  {editingLaundryId ? "Update your laundry session" : "Record your laundry activity"}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                {error && (
                  <div className="text-sm text-destructive bg-destructive/10 p-2 rounded">{error}</div>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="laundry-start-time">Start Time (Optional)</Label>
                    <Input
                      id="laundry-start-time"
                      type="time"
                      value={startTime}
                      onChange={(e) => {
                        setStartTime(e.target.value)
                        setError("") // Clear error when user changes time
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="laundry-duration">Duration (minutes, Optional)</Label>
                    <Input
                      id="laundry-duration"
                      type="number"
                      min="0"
                      placeholder="e.g. 30"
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
                <Button onClick={editingLaundryId ? updateLaundrySession : addLaundrySession}>
                  {editingLaundryId ? "Update Session" : "Add Session"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <CardDescription>Track your laundry activities</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border border-border p-4">
          <div className="space-y-1">
            <Label htmlFor="laundry-done" className="text-base">
              Did you do laundry today?
            </Label>
            <p className="text-sm text-muted-foreground">Mark as done to add laundry sessions</p>
          </div>
          <Switch
            id="laundry-done"
            checked={laundryDone}
            onCheckedChange={handleLaundryDoneChange}
            disabled={!lifeDayId}
          />
        </div>

        {!lifeDayId ? (
          <p className="text-sm text-muted-foreground">Save basic data first to add laundry sessions</p>
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : laundrySessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No laundry sessions recorded yet</p>
        ) : (
          <div className="space-y-2">
            {laundrySessions.map((laundry) => (
              <div key={laundry.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium capitalize">Laundry</span>
                    {laundry.duration_minutes && (
                      <Badge variant="secondary">{laundry.duration_minutes} min</Badge>
                    )}
                    {laundry.notes && laundry.notes.includes("Duration:") && (
                      <Badge variant="secondary">{laundry.notes.match(/Duration:\s*(\d+)/)?.[1]} min</Badge>
                    )}
                    <Badge variant="outline" className="gap-1">
                      <CheckCircle2 className="h-3 w-3 text-green-500" />
                      Saved
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {laundry.start_time ? (
                      <>
                        Started:{" "}
                        {new Date(laundry.start_time).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "Asia/Kolkata",
                        })}
                        {laundry.end_time && (
                          <>
                            {" "}
                            -{" "}
                            {new Date(laundry.end_time).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                              timeZone: "Asia/Kolkata",
                            })}
                          </>
                        )}
                      </>
                    ) : laundry.notes && laundry.notes.includes("Duration:") ? (
                      `Duration: ${laundry.notes.match(/Duration:\s*(\d+)/)?.[1]} minutes`
                    ) : (
                      "Time not specified"
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="icon" onClick={() => handleEditLaundry(laundry)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => deleteLaundrySession(laundry.id)}>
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

