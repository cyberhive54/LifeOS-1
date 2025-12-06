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
import { ChefHat, Plus, Trash2, CheckCircle2, Edit } from "lucide-react"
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
  cooking_done?: boolean
}

export function CookingSection({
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
  const [cookingSessions, setCookingSessions] = useState<TimeBlock[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [cookingName, setCookingName] = useState("")
  const [startTime, setStartTime] = useState("")
  const [duration, setDuration] = useState("")
  const [cookingDone, setCookingDone] = useState(false)
  const [error, setError] = useState("")
  const [editingCookingId, setEditingCookingId] = useState<string | null>(null)
  const { toast } = useToast()
  const supabase = createClient()

  // Load cooking_done from data
  useEffect(() => {
    if (data?.cooking_done !== undefined) {
      setCookingDone(data.cooking_done)
    }
  }, [data?.cooking_done])

  useEffect(() => {
    if (lifeDayId) {
      loadCookingSessions()
    } else {
      setIsLoading(false)
    }
  }, [lifeDayId])

  const loadCookingSessions = async () => {
    if (!lifeDayId) return

    try {
      const { data, error } = await supabase
        .from("time_blocks")
        .select("*")
        .eq("life_day_id", lifeDayId)
        .eq("type", "cooking")
        .order("start_time", { ascending: true, nullsFirst: false })

      if (error) throw error
      setCookingSessions(data || [])
    } catch (error) {
      console.error("[v0] Error loading cooking sessions:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleCookingDoneChange = async (checked: boolean) => {
    setCookingDone(checked)
    // Save the boolean to life_days table
    await onSave({ cooking_done: checked })
  }

  const addCookingSession = async () => {
    setError("") // Clear previous errors

    if (!lifeDayId || !cookingName) {
      const errorMsg = "Please fill in cooking name"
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
        const errorMsg = "Cooking start time cannot be during sleep period"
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
        const errorMsg = "Cooking start time must be after wake up time"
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
        type: "cooking",
        label: cookingName,
        start_time: startDateTime,
        end_time: endDateTime,
        notes: notesValue,
      })

      if (error) throw error

      toast({ title: "Cooking session added", description: "Successfully added cooking session" })
      setIsDialogOpen(false)
      setCookingName("")
      setStartTime("")
      setDuration("")
      setError("")
      await loadCookingSessions()
    } catch (error) {
      console.error("[v0] Error adding cooking session:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to add cooking session" })
    }
  }

  const handleEditCooking = (cooking: TimeBlock) => {
    setEditingCookingId(cooking.id)
    setCookingName(cooking.label)

    // Extract time from ISO string and convert to IST, then format as HH:MM
    if (cooking.start_time) {
      const startDate = new Date(cooking.start_time)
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
    if (cooking.notes && cooking.notes.includes("Duration:")) {
      const durationMatch = cooking.notes.match(/Duration:\s*(\d+)/)
      if (durationMatch) {
        setDuration(durationMatch[1])
      } else {
        setDuration("")
      }
    } else if (cooking.duration_minutes) {
      setDuration(cooking.duration_minutes.toString())
    } else {
      setDuration("")
    }

    setIsDialogOpen(true)
  }

  const updateCookingSession = async () => {
    setError("") // Clear previous errors

    if (!lifeDayId || !cookingName || !editingCookingId) {
      const errorMsg = "Please fill in cooking name"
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
        const errorMsg = "Cooking start time cannot be during sleep period"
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
        const errorMsg = "Cooking start time must be after wake up time"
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
          label: cookingName,
          start_time: startDateTime,
          end_time: endDateTime,
          notes: notesValue,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingCookingId)

      if (error) throw error

      toast({ title: "Cooking session updated", description: "Successfully updated cooking session" })
      setIsDialogOpen(false)
      setCookingName("")
      setStartTime("")
      setDuration("")
      setError("")
      setEditingCookingId(null)
      await loadCookingSessions()
    } catch (error) {
      console.error("[v0] Error updating cooking session:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to update cooking session" })
    }
  }

  const deleteCookingSession = async (id: string) => {
    try {
      const { error } = await supabase.from("time_blocks").delete().eq("id", id)
      if (error) throw error

      toast({ title: "Deleted", description: "Cooking session deleted successfully" })
      await loadCookingSessions()
    } catch (error) {
      console.error("[v0] Error deleting cooking session:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to delete cooking session" })
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ChefHat className="h-5 w-5 text-primary" />
            <CardTitle>Cooking</CardTitle>
          </div>
          <Dialog
            open={isDialogOpen}
            onOpenChange={(open) => {
              setIsDialogOpen(open)
              if (!open) {
                setError("")
                setCookingName("")
                setStartTime("")
                setDuration("")
                setEditingCookingId(null)
              }
            }}
          >
            <DialogTrigger asChild>
              <Button size="sm" disabled={!lifeDayId || !cookingDone}>
                <Plus className="mr-2 h-4 w-4" />
                Add
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingCookingId ? "Edit Cooking Session" : "Add Cooking Session"}</DialogTitle>
                <DialogDescription>
                  {editingCookingId ? "Update your cooking session" : "Record your cooking activity"}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                {error && (
                  <div className="text-sm text-destructive bg-destructive/10 p-2 rounded">{error}</div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="cooking-name">Name *</Label>
                  <Input
                    id="cooking-name"
                    placeholder="e.g. Breakfast prep, Dinner cooking"
                    value={cookingName}
                    onChange={(e) => {
                      setCookingName(e.target.value)
                      setError("") // Clear error when user types
                    }}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="cooking-start-time">Start Time (Optional)</Label>
                    <Input
                      id="cooking-start-time"
                      type="time"
                      value={startTime}
                      onChange={(e) => {
                        setStartTime(e.target.value)
                        setError("") // Clear error when user changes time
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="cooking-duration">Duration (minutes, Optional)</Label>
                    <Input
                      id="cooking-duration"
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
                <Button onClick={editingCookingId ? updateCookingSession : addCookingSession}>
                  {editingCookingId ? "Update Session" : "Add Session"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <CardDescription>Track your cooking activities</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border border-border p-4">
          <div className="space-y-1">
            <Label htmlFor="cooking-done" className="text-base">
              Did you cook today?
            </Label>
            <p className="text-sm text-muted-foreground">Mark as done to add cooking sessions</p>
          </div>
          <Switch
            id="cooking-done"
            checked={cookingDone}
            onCheckedChange={handleCookingDoneChange}
            disabled={!lifeDayId}
          />
        </div>

        {!lifeDayId ? (
          <p className="text-sm text-muted-foreground">Save basic data first to add cooking sessions</p>
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : cookingSessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No cooking sessions recorded yet</p>
        ) : (
          <div className="space-y-2">
            {cookingSessions.map((cooking) => (
              <div key={cooking.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium capitalize">{cooking.label}</span>
                    {cooking.duration_minutes && (
                      <Badge variant="secondary">{cooking.duration_minutes} min</Badge>
                    )}
                    {cooking.notes && cooking.notes.includes("Duration:") && (
                      <Badge variant="secondary">{cooking.notes.match(/Duration:\s*(\d+)/)?.[1]} min</Badge>
                    )}
                    <Badge variant="outline" className="gap-1">
                      <CheckCircle2 className="h-3 w-3 text-green-500" />
                      Saved
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {cooking.start_time ? (
                      <>
                        Started:{" "}
                        {new Date(cooking.start_time).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "Asia/Kolkata",
                        })}
                        {cooking.end_time && (
                          <>
                            {" "}
                            -{" "}
                            {new Date(cooking.end_time).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                              timeZone: "Asia/Kolkata",
                            })}
                          </>
                        )}
                      </>
                    ) : cooking.notes && cooking.notes.includes("Duration:") ? (
                      `Duration: ${cooking.notes.match(/Duration:\s*(\d+)/)?.[1]} minutes`
                    ) : (
                      "Time not specified"
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="icon" onClick={() => handleEditCooking(cooking)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => deleteCookingSession(cooking.id)}>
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

