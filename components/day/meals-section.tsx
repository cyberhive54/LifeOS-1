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
import { Utensils, Plus, Trash2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { validateMealTime } from "@/lib/daily-log-validation"

type TimeBlock = {
  id: string
  label: string
  start_time: string
  end_time: string
  duration_minutes: number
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
    if (!lifeDayId || !startTime || !endTime) {
      toast({
        variant: "destructive",
        title: "Missing data",
        description: "Please fill in all fields",
      })
      return
    }

    // Validate with sleep data
    if (sleepData) {
      const startDateTime = `${date}T${startTime}:00`
      const endDateTime = `${date}T${endTime}:00`

      const existingBlocks = await loadAllTimeBlocks()

      const validation = validateMealTime(startDateTime, endDateTime, mealType, sleepData, existingBlocks)

      if (!validation.isValid) {
        toast({
          variant: "destructive",
          title: "Validation Error",
          description: validation.message,
        })
        return
      }
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const startDateTime = `${date}T${startTime}:00`
      const endDateTime = `${date}T${endTime}:00`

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
      await loadMeals()
    } catch (error) {
      console.error("[v0] Error adding meal:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to add meal" })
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
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" disabled={!lifeDayId}>
                <Plus className="mr-2 h-4 w-4" />
                Add Meal
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Meal</DialogTitle>
                <DialogDescription>Record when you ate</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Meal Type</Label>
                  <Select value={mealType} onValueChange={setMealType}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="breakfast">Breakfast</SelectItem>
                      <SelectItem value="lunch">Lunch</SelectItem>
                      <SelectItem value="dinner">Dinner</SelectItem>
                      <SelectItem value="snack">Snack</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Start Time</Label>
                    <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>End Time</Label>
                    <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button onClick={addMeal}>Add Meal</Button>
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
                    <Badge variant="secondary">{meal.duration_minutes} min</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {new Date(meal.start_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} -{" "}
                    {new Date(meal.end_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                <Button variant="ghost" size="icon" onClick={() => deleteMeal(meal.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
