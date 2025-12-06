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
import { Dumbbell, Plus, Trash2, CheckCircle2, Edit } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { validateExerciseTime, isAfterWakeUp } from "@/lib/daily-log-validation"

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
  exercise_done?: boolean
}

export function ExerciseSection({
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
  const [exercises, setExercises] = useState<TimeBlock[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [exerciseType, setExerciseType] = useState("")
  const [startTime, setStartTime] = useState("")
  const [endTime, setEndTime] = useState("")
  const [exerciseDone, setExerciseDone] = useState(false)
  const [error, setError] = useState("")
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null)
  const { toast } = useToast()
  const supabase = createClient()
  
  // Load exercise_done from data
  useEffect(() => {
    if (data?.exercise_done !== undefined) {
      setExerciseDone(data.exercise_done)
    }
  }, [data?.exercise_done])

  useEffect(() => {
    if (lifeDayId) {
      loadExercises()
    } else {
      setIsLoading(false)
    }
  }, [lifeDayId])

  const loadExercises = async () => {
    if (!lifeDayId) return

    try {
      const { data, error } = await supabase
        .from("time_blocks")
        .select("*")
        .eq("life_day_id", lifeDayId)
        .eq("type", "exercise")
        .order("start_time")

      if (error) throw error
      setExercises(data || [])
    } catch (error) {
      console.error("[v0] Error loading exercises:", error)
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
        .in("type", ["meal", "bath"])

      if (error) throw error
      return data || []
    } catch (error) {
      console.error("[v0] Error loading time blocks:", error)
      return []
    }
  }

  const handleExerciseDoneChange = async (checked: boolean) => {
    setExerciseDone(checked)
    // Save the boolean to life_days table
    await onSave({ exercise_done: checked })
  }

  const addExercise = async () => {
    setError("") // Clear previous errors
    
    if (!lifeDayId || !exerciseType) {
      const errorMsg = "Please fill in exercise type"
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

        const validation = validateExerciseTime(startDateTime, endDateTime, sleepData, existingBlocks)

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
          const errorMsg = "Exercise start time must be after wake up time"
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
          const errorMsg = "Exercise end time must be after wake up time"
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
        type: "exercise",
        label: exerciseType,
        start_time: startDateTime,
        end_time: endDateTime,
      })

      if (error) throw error

      toast({ title: "Exercise added", description: "Successfully added exercise session" })
      setIsDialogOpen(false)
      setExerciseType("")
      setStartTime("")
      setEndTime("")
      setError("")
      await loadExercises()
    } catch (error) {
      console.error("[v0] Error adding exercise:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to add exercise" })
    }
  }

  const handleEditExercise = (exercise: TimeBlock) => {
    setEditingExerciseId(exercise.id)
    setExerciseType(exercise.label)
    
    // Extract time from ISO string and convert to IST, then format as HH:MM
    if (exercise.start_time) {
      const startDate = new Date(exercise.start_time)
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
    
    if (exercise.end_time) {
      const endDate = new Date(exercise.end_time)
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

  const updateExercise = async () => {
    setError("") // Clear previous errors
    
    if (!lifeDayId || !exerciseType || !editingExerciseId) {
      const errorMsg = "Please fill in exercise type"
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

        const validation = validateExerciseTime(startDateTime, endDateTime, sleepData, existingBlocks)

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
          const errorMsg = "Exercise start time must be after wake up time"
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
          const errorMsg = "Exercise end time must be after wake up time"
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
          label: exerciseType,
          start_time: startDateTime,
          end_time: endDateTime,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingExerciseId)

      if (error) throw error

      toast({ title: "Exercise updated", description: "Successfully updated exercise session" })
      setIsDialogOpen(false)
      setExerciseType("")
      setStartTime("")
      setEndTime("")
      setError("")
      setEditingExerciseId(null)
      await loadExercises()
    } catch (error) {
      console.error("[v0] Error updating exercise:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to update exercise" })
    }
  }

  const deleteExercise = async (id: string) => {
    try {
      const { error } = await supabase.from("time_blocks").delete().eq("id", id)
      if (error) throw error

      toast({ title: "Deleted", description: "Exercise deleted successfully" })
      await loadExercises()
    } catch (error) {
      console.error("[v0] Error deleting exercise:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to delete exercise" })
    }
  }

  const totalMinutes = exercises.reduce((sum, ex) => sum + (ex.duration_minutes || 0), 0)

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Dumbbell className="h-5 w-5 text-primary" />
            <CardTitle>Exercise</CardTitle>
            {totalMinutes > 0 && <Badge variant="secondary">{totalMinutes} min total</Badge>}
          </div>
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            setIsDialogOpen(open)
            if (!open) {
              setError("")
              setExerciseType("")
              setStartTime("")
              setEndTime("")
              setEditingExerciseId(null)
            }
          }}>
            <DialogTrigger asChild>
              <Button size="sm" disabled={!lifeDayId || !exerciseDone}>
                <Plus className="mr-2 h-4 w-4" />
                Add
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingExerciseId ? "Edit Exercise" : "Add Exercise"}</DialogTitle>
                <DialogDescription>{editingExerciseId ? "Update your workout session" : "Record your workout session"}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                {error && (
                  <div className="text-sm text-destructive bg-destructive/10 p-2 rounded">
                    {error}
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Exercise Type</Label>
                  <Input
                    placeholder="e.g. gym, running, yoga"
                    value={exerciseType}
                    onChange={(e) => {
                      setExerciseType(e.target.value)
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
                <Button onClick={editingExerciseId ? updateExercise : addExercise}>
                  {editingExerciseId ? "Update Exercise" : "Add Exercise"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <CardDescription>Track your physical activity</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border border-border p-4">
          <div className="space-y-1">
            <Label htmlFor="exercise-done" className="text-base">
              Did you exercise today?
            </Label>
            <p className="text-sm text-muted-foreground">Mark as done to add exercise sessions</p>
          </div>
          <Switch 
            id="exercise-done" 
            checked={exerciseDone} 
            onCheckedChange={handleExerciseDoneChange}
            disabled={!lifeDayId}
          />
        </div>
        
        {!lifeDayId ? (
          <p className="text-sm text-muted-foreground">Save basic data first to add exercises</p>
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : exercises.length === 0 ? (
          <p className="text-sm text-muted-foreground">No exercises recorded yet</p>
        ) : (
          <div className="space-y-2">
            {exercises.map((exercise) => (
              <div key={exercise.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium capitalize">{exercise.label}</span>
                    {exercise.duration_minutes && (
                      <Badge variant="secondary">{exercise.duration_minutes} min</Badge>
                    )}
                    <Badge variant="outline" className="gap-1">
                      <CheckCircle2 className="h-3 w-3 text-green-500" />
                      Saved
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {exercise.start_time && exercise.end_time ? (
                      <>
                        {new Date(exercise.start_time).toLocaleTimeString("en-IN", { 
                          hour: "2-digit", 
                          minute: "2-digit",
                          timeZone: "Asia/Kolkata"
                        })} -{" "}
                        {new Date(exercise.end_time).toLocaleTimeString("en-IN", { 
                          hour: "2-digit", 
                          minute: "2-digit",
                          timeZone: "Asia/Kolkata"
                        })}
                      </>
                    ) : exercise.start_time ? (
                      `Started: ${new Date(exercise.start_time).toLocaleTimeString("en-IN", { 
                        hour: "2-digit", 
                        minute: "2-digit",
                        timeZone: "Asia/Kolkata"
                      })}`
                    ) : exercise.end_time ? (
                      `Ended: ${new Date(exercise.end_time).toLocaleTimeString("en-IN", { 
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
                  <Button variant="ghost" size="icon" onClick={() => handleEditExercise(exercise)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => deleteExercise(exercise.id)}>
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
