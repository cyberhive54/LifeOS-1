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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Utensils, Plus, Trash2, CheckCircle2, Edit } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { validateMealTime, isAfterWakeUp, isDuringSleep } from "@/lib/daily-log-validation"

type TimeBlock = {
  id: string
  label: string
  start_time: string | null
  end_time: string | null
  duration_minutes: number | null
  on_time: boolean | null
}

type SleepData = {
  sleep_start: string | null
  sleep_end: string | null
}

export function MealsSection({
  lifeDayId,
  date,
  sleepData,
}: {
  lifeDayId?: string
  date: string
  sleepData: SleepData | null
}) {
  const [meals, setMeals] = useState<TimeBlock[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [mealType, setMealType] = useState("breakfast")
  const [startTime, setStartTime] = useState("")
  const [endTime, setEndTime] = useState("")
  const [error, setError] = useState("")
  const [editingMealId, setEditingMealId] = useState<string | null>(null)
  const { toast } = useToast()
  const supabase = createClient()

  useEffect(() => {
    if (lifeDayId) {
      loadMeals()
    } else {
      setIsLoading(false)
    }
  }, [lifeDayId])

  const loadMeals = async () => {
    if (!lifeDayId) return

    try {
      const { data, error } = await supabase
        .from("time_blocks")
        .select("*")
        .eq("life_day_id", lifeDayId)
        .eq("type", "meal")
        .order("start_time")

      if (error) throw error
      setMeals(data || [])
    } catch (error) {
      console.error("[v0] Error loading meals:", error)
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
        .in("type", ["exercise", "bath"])

      if (error) throw error
      return data || []
    } catch (error) {
      console.error("[v0] Error loading time blocks:", error)
      return []
    }
  }

  const addMeal = async () => {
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

        const validation = validateMealTime(startDateTime, endDateTime, mealType, sleepData, existingBlocks)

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
        // Validate only start time against wake time (for breakfast/brunch)
        const startDateTime = `${date}T${startTime}:00`
        if ((mealType === "breakfast" || mealType === "brunch") && !isAfterWakeUp(startDateTime, sleepData)) {
          const errorMsg = `${mealType.charAt(0).toUpperCase() + mealType.slice(1)} must be after wake up time`
          setError(errorMsg)
          toast({
            variant: "destructive",
            title: "Validation Error",
            description: errorMsg,
          })
          return
        }
        // Check if during sleep
        if (isDuringSleep(startDateTime, sleepData)) {
          const errorMsg = "Meal time cannot be during sleep period"
          setError(errorMsg)
          toast({
            variant: "destructive",
            title: "Validation Error",
            description: errorMsg,
          })
          return
        }
      } else if (endTime) {
        // Validate only end time against wake time (for breakfast/brunch)
        const endDateTime = `${date}T${endTime}:00`
        if ((mealType === "breakfast" || mealType === "brunch") && !isAfterWakeUp(endDateTime, sleepData)) {
          const errorMsg = `${mealType.charAt(0).toUpperCase() + mealType.slice(1)} must be after wake up time`
          setError(errorMsg)
          toast({
            variant: "destructive",
            title: "Validation Error",
            description: errorMsg,
          })
          return
        }
        // Check if during sleep
        const { isDuringSleep } = await import("@/lib/daily-log-validation")
        if (isDuringSleep(endDateTime, sleepData)) {
          const errorMsg = "Meal time cannot be during sleep period"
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
        type: "meal",
        label: mealType,
        start_time: startDateTime,
        end_time: endDateTime,
      })

      if (error) throw error

      toast({ title: "Meal added", description: "Successfully added meal" })
      setIsDialogOpen(false)
      setStartTime("")
      setEndTime("")
      setError("")
      await loadMeals()
    } catch (error) {
      console.error("[v0] Error adding meal:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to add meal" })
    }
  }

  const handleEditMeal = (meal: TimeBlock) => {
    setEditingMealId(meal.id)
    setMealType(meal.label)
    
    // Extract time from ISO string and convert to IST, then format as HH:MM
    if (meal.start_time) {
      const startDate = new Date(meal.start_time)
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
    
    if (meal.end_time) {
      const endDate = new Date(meal.end_time)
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

  const updateMeal = async () => {
    setError("") // Clear previous errors
    
    if (!lifeDayId || !editingMealId) {
      const errorMsg = "Please save basic data first"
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

        const validation = validateMealTime(startDateTime, endDateTime, mealType, sleepData, existingBlocks)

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
        // Validate only start time against wake time (for breakfast/brunch)
        const startDateTime = `${date}T${startTime}:00`
        if ((mealType === "breakfast" || mealType === "brunch") && !isAfterWakeUp(startDateTime, sleepData)) {
          const errorMsg = `${mealType.charAt(0).toUpperCase() + mealType.slice(1)} must be after wake up time`
          setError(errorMsg)
          toast({
            variant: "destructive",
            title: "Validation Error",
            description: errorMsg,
          })
          return
        }
        // Check if during sleep
        if (isDuringSleep(startDateTime, sleepData)) {
          const errorMsg = "Meal time cannot be during sleep period"
          setError(errorMsg)
          toast({
            variant: "destructive",
            title: "Validation Error",
            description: errorMsg,
          })
          return
        }
      } else if (endTime) {
        // Validate only end time against wake time (for breakfast/brunch)
        const endDateTime = `${date}T${endTime}:00`
        if ((mealType === "breakfast" || mealType === "brunch") && !isAfterWakeUp(endDateTime, sleepData)) {
          const errorMsg = `${mealType.charAt(0).toUpperCase() + mealType.slice(1)} must be after wake up time`
          setError(errorMsg)
          toast({
            variant: "destructive",
            title: "Validation Error",
            description: errorMsg,
          })
          return
        }
        // Check if during sleep
        const { isDuringSleep } = await import("@/lib/daily-log-validation")
        if (isDuringSleep(endDateTime, sleepData)) {
          const errorMsg = "Meal time cannot be during sleep period"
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
          label: mealType,
          start_time: startDateTime,
          end_time: endDateTime,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingMealId)

      if (error) throw error

      toast({ title: "Meal updated", description: "Successfully updated meal" })
      setIsDialogOpen(false)
      setMealType("breakfast")
      setStartTime("")
      setEndTime("")
      setError("")
      setEditingMealId(null)
      await loadMeals()
    } catch (error) {
      console.error("[v0] Error updating meal:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to update meal" })
    }
  }

  const deleteMeal = async (id: string) => {
    try {
      const { error } = await supabase.from("time_blocks").delete().eq("id", id)
      if (error) throw error

      toast({ title: "Deleted", description: "Meal deleted successfully" })
      await loadMeals()
    } catch (error) {
      console.error("[v0] Error deleting meal:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to delete meal" })
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Utensils className="h-5 w-5 text-primary" />
            <CardTitle>Meals</CardTitle>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            setIsDialogOpen(open)
            if (!open) {
              setError("")
              setMealType("breakfast")
              setStartTime("")
              setEndTime("")
              setEditingMealId(null)
            }
          }}>
            <DialogTrigger asChild>
              <Button size="sm" disabled={!lifeDayId}>
                <Plus className="mr-2 h-4 w-4" />
                Add Meal
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingMealId ? "Edit Meal" : "Add Meal"}</DialogTitle>
                <DialogDescription>{editingMealId ? "Update your meal record" : "Record when you ate"}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                {error && (
                  <div className="text-sm text-destructive bg-destructive/10 p-2 rounded">
                    {error}
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Meal Type</Label>
                  <Select value={mealType} onValueChange={(value) => {
                    setMealType(value)
                    setError("") // Clear error when user changes meal type
                  }}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="breakfast">Breakfast</SelectItem>
                      <SelectItem value="brunch">Brunch</SelectItem>
                      <SelectItem value="lunch">Lunch</SelectItem>
                      <SelectItem value="dinner">Dinner</SelectItem>
                      <SelectItem value="snack">Snack</SelectItem>
                    </SelectContent>
                  </Select>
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
                <Button onClick={editingMealId ? updateMeal : addMeal}>
                  {editingMealId ? "Update Meal" : "Add Meal"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <CardDescription>Track your eating schedule</CardDescription>
      </CardHeader>
      <CardContent>
        {!lifeDayId ? (
          <p className="text-sm text-muted-foreground">Save basic data first to add meals</p>
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : meals.length === 0 ? (
          <p className="text-sm text-muted-foreground">No meals recorded yet</p>
        ) : (
          <div className="space-y-2">
            {meals.map((meal) => (
              <div key={meal.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium capitalize">{meal.label}</span>
                    {meal.duration_minutes && (
                      <Badge variant="secondary">{meal.duration_minutes} min</Badge>
                    )}
                    <Badge variant="outline" className="gap-1">
                      <CheckCircle2 className="h-3 w-3 text-green-500" />
                      Saved
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {meal.start_time && meal.end_time ? (
                      <>
                        {new Date(meal.start_time).toLocaleTimeString("en-IN", { 
                          hour: "2-digit", 
                          minute: "2-digit",
                          timeZone: "Asia/Kolkata"
                        })} -{" "}
                        {new Date(meal.end_time).toLocaleTimeString("en-IN", { 
                          hour: "2-digit", 
                          minute: "2-digit",
                          timeZone: "Asia/Kolkata"
                        })}
                      </>
                    ) : meal.start_time ? (
                      `Started: ${new Date(meal.start_time).toLocaleTimeString("en-IN", { 
                        hour: "2-digit", 
                        minute: "2-digit",
                        timeZone: "Asia/Kolkata"
                      })}`
                    ) : meal.end_time ? (
                      `Ended: ${new Date(meal.end_time).toLocaleTimeString("en-IN", { 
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
                  <Button variant="ghost" size="icon" onClick={() => handleEditMeal(meal)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => deleteMeal(meal.id)}>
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
