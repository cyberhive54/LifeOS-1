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
import { Droplets, Plus, Trash2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { validateBathTime } from "@/lib/daily-log-validation"

type TimeBlock = {
  id: string
  label: string
  start_time: string
  end_time: string
  duration_minutes: number
}

type SleepData = {
  sleep_start: string | null
  sleep_end: string | null
}

export function BathSection({
  lifeDayId,
  date,
  sleepData,
}: {
  lifeDayId?: string
  date: string
  sleepData: SleepData | null
}) {
  const [baths, setBaths] = useState<TimeBlock[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [bathType, setBathType] = useState("")
  const [startTime, setStartTime] = useState("")
  const [endTime, setEndTime] = useState("")
  const { toast } = useToast()
  const supabase = createClient()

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

  const addBath = async () => {
    if (!lifeDayId || !bathType || !startTime || !endTime) {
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

      const validation = validateBathTime(startDateTime, endDateTime, sleepData, existingBlocks)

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
      await loadBaths()
    } catch (error) {
      console.error("[v0] Error adding bath:", error)
      toast({ variant: "destructive", title: "Error", description: "Failed to add bath" })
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

  const totalMinutes = baths.reduce((sum, b) => sum + b.duration_minutes, 0)

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Droplets className="h-5 w-5 text-primary" />
            <CardTitle>Bath / Shower</CardTitle>
            {totalMinutes > 0 && <Badge variant="secondary">{totalMinutes} min total</Badge>}
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" disabled={!lifeDayId}>
                <Plus className="mr-2 h-4 w-4" />
                Add
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Bath/Shower</DialogTitle>
                <DialogDescription>Record your hygiene routine</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Input
                    placeholder="e.g. shower, bath, cold shower"
                    value={bathType}
                    onChange={(e) => setBathType(e.target.value)}
                  />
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
                <Button onClick={addBath}>Add Bath</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <CardDescription>Track your hygiene routine</CardDescription>
      </CardHeader>
      <CardContent>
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
                    <Badge variant="secondary">{bath.duration_minutes} min</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {new Date(bath.start_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} -{" "}
                    {new Date(bath.end_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                <Button variant="ghost" size="icon" onClick={() => deleteBath(bath.id)}>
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
