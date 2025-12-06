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
import { Moon, Plus, Trash2, CheckCircle2, Edit } from "lucide-react"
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
  more_sleep_sessions_done?: boolean
}

export function MoreSleepSessionsSection({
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
  const [moreSleepSessions, setMoreSleepSessions] = useState<TimeBlock[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [startTime, setStartTime] = useState("")
  const [duration, setDuration] = useState("")
  const [moreSleepSessionsDone, setMoreSleepSessionsDone] = useState(false)
  const [error, setError] = useState("")
  const [editingMoreSleepId, setEditingMoreSleepId] = useState<string | null>(null)
  const { toast } = useToast()
  const supabase = createClient()

  // Load more_sleep_sessions_done from data
  useEffect(() => {
    if (data?.more_sleep_sessions_done !== undefined) {
      setMoreSleepSessionsDone(data.more_sleep_sessions_done)
    }
  }, [data?.more_sleep_sessions_done])

  useEffect(() => {
    if (lifeDayId) {
      loadMoreSleepSessions()
    } else {
      setIsLoading(false)
    }
  }, [lifeDayId])

  const loadMoreSleepSessions = async () => {
    if (!lifeDayId) return

    try {
      const { data, error } = await supabase
        .from("time_blocks")
        .select("*")
        .eq("life_day_id", lifeDayId)
        .eq("type", "more_sleep")
        .order("start_time", { ascending: true, nullsFirst: false })

      if (error) throw error
      setMoreSleepSessions(data || [])
    } catch (error) {
      console.error("[v0] Error loading more sleep sessions:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleMoreSleepSessionsDoneChange = async (checked: boolean) => {
    setMoreSleepSessionsDone(checked)
    // Save the boolean to life_days table
    await onSave({ more_sleep_sessions_done: checked })
  }

  const addMoreSleepSession = async () => {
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
        const errorMsg = "Sleep session start time cannot be during main sleep period"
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
        const errorMsg = "Sleep session start time must be after wake up time"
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
        type: "more_sleep",
        label: "More Sleep Session",
        start_time: startDateTime,
        end_time: endDateTime,
        notes: notesValue,
      })

      if (error) throw error

      toast({ title: "Sleep session added", description: "Successfully added sleep session" })
      setIsDialogOpen(false)
      setStartTime("")
      setDuration("")
      setError("")
      await loadMoreSleepSessions()
    } catch (error) {
      console.error("[v0] Error adding sleep session:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to add sleep session" })
    }
  }

  const handleEditMoreSleep = (session: TimeBlock) => {
    setEditingMoreSleepId(session.id)

    // Extract time from ISO string and convert to IST, then format as HH:MM
    if (session.start_time) {
      const startDate = new Date(session.start_time)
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
    if (session.notes && session.notes.includes("Duration:")) {
      const durationMatch = session.notes.match(/Duration:\s*(\d+)/)
      if (durationMatch) {
        setDuration(durationMatch[1])
      } else {
        setDuration("")
      }
    } else if (session.duration_minutes) {
      setDuration(session.duration_minutes.toString())
    } else {
      setDuration("")
    }

    setIsDialogOpen(true)
  }

  const updateMoreSleepSession = async () => {
    setError("") // Clear previous errors

    if (!lifeDayId || !editingMoreSleepId) {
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
        const errorMsg = "Sleep session start time cannot be during main sleep period"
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
        const errorMsg = "Sleep session start time must be after wake up time"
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
        .eq("id", editingMoreSleepId)

      if (error) throw error

      toast({ title: "Sleep session updated", description: "Successfully updated sleep session" })
      setIsDialogOpen(false)
      setStartTime("")
      setDuration("")
      setError("")
      setEditingMoreSleepId(null)
      await loadMoreSleepSessions()
    } catch (error) {
      console.error("[v0] Error updating sleep session:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to update sleep session" })
    }
  }

  const deleteMoreSleepSession = async (id: string) => {
    try {
      const { error } = await supabase.from("time_blocks").delete().eq("id", id)
      if (error) throw error

      toast({ title: "Deleted", description: "Sleep session deleted successfully" })
      await loadMoreSleepSessions()
    } catch (error) {
      console.error("[v0] Error deleting sleep session:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to delete sleep session" })
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Moon className="h-5 w-5 text-primary" />
            <CardTitle>More Sleep Sessions</CardTitle>
          </div>
          <Dialog
            open={isDialogOpen}
            onOpenChange={(open) => {
              setIsDialogOpen(open)
              if (!open) {
                setError("")
                setStartTime("")
                setDuration("")
                setEditingMoreSleepId(null)
              }
            }}
          >
            <DialogTrigger asChild>
              <Button size="sm" disabled={!lifeDayId || !moreSleepSessionsDone}>
                <Plus className="mr-2 h-4 w-4" />
                Add
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingMoreSleepId ? "Edit Sleep Session" : "Add Sleep Session"}</DialogTitle>
                <DialogDescription>
                  {editingMoreSleepId ? "Update your sleep session" : "Record additional sleep sessions"}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                {error && (
                  <div className="text-sm text-destructive bg-destructive/10 p-2 rounded">{error}</div>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="more-sleep-start-time">Start Time (Optional)</Label>
                    <Input
                      id="more-sleep-start-time"
                      type="time"
                      value={startTime}
                      onChange={(e) => {
                        setStartTime(e.target.value)
                        setError("") // Clear error when user changes time
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="more-sleep-duration">Duration (minutes, Optional)</Label>
                    <Input
                      id="more-sleep-duration"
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
                <Button onClick={editingMoreSleepId ? updateMoreSleepSession : addMoreSleepSession}>
                  {editingMoreSleepId ? "Update Session" : "Add Session"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <CardDescription>Track additional sleep sessions other than the main night sleep</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border border-border p-4">
          <div className="space-y-1">
            <Label htmlFor="more-sleep-sessions-done" className="text-base">
              Did you take more sleep sessions other than the one tight night sleep?
            </Label>
            <p className="text-sm text-muted-foreground">Mark as done to add sleep sessions</p>
          </div>
          <Switch
            id="more-sleep-sessions-done"
            checked={moreSleepSessionsDone}
            onCheckedChange={handleMoreSleepSessionsDoneChange}
            disabled={!lifeDayId}
          />
        </div>

        {!lifeDayId ? (
          <p className="text-sm text-muted-foreground">Save basic data first to add sleep sessions</p>
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : moreSleepSessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No sleep sessions recorded yet</p>
        ) : (
          <div className="space-y-2">
            {moreSleepSessions.map((session) => (
              <div key={session.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium capitalize">More Sleep Session</span>
                    {session.duration_minutes && (
                      <Badge variant="secondary">{session.duration_minutes} min</Badge>
                    )}
                    {session.notes && session.notes.includes("Duration:") && (
                      <Badge variant="secondary">{session.notes.match(/Duration:\s*(\d+)/)?.[1]} min</Badge>
                    )}
                    <Badge variant="outline" className="gap-1">
                      <CheckCircle2 className="h-3 w-3 text-green-500" />
                      Saved
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {session.start_time ? (
                      <>
                        Started:{" "}
                        {new Date(session.start_time).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "Asia/Kolkata",
                        })}
                        {session.end_time && (
                          <>
                            {" "}
                            -{" "}
                            {new Date(session.end_time).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                              timeZone: "Asia/Kolkata",
                            })}
                          </>
                        )}
                      </>
                    ) : session.notes && session.notes.includes("Duration:") ? (
                      `Duration: ${session.notes.match(/Duration:\s*(\d+)/)?.[1]} minutes`
                    ) : (
                      "Time not specified"
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="icon" onClick={() => handleEditMoreSleep(session)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => deleteMoreSleepSession(session.id)}>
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

