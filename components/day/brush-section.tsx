"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Sparkles } from "lucide-react"
import { validateSleepFilled, validateMorningBrush } from "@/lib/daily-log-validation"
import { useToast } from "@/hooks/use-toast"

type LifeDay = {
  brush_morning_done: boolean
  brush_morning_time: string | null
  brush_morning_on_time: boolean | null
  brush_night_done: boolean
  brush_night_time: string | null
  brush_night_on_time: boolean | null
}

type SleepData = {
  sleep_start: string | null
  sleep_end: string | null
}

export function BrushSection({
  data,
  onSave,
  isSaving,
  sleepData,
}: {
  data: LifeDay | null
  onSave: (updates: Partial<LifeDay>) => Promise<void>
  isSaving: boolean
  sleepData: SleepData | null
}) {
  const [morningDone, setMorningDone] = useState(false)
  const [morningTime, setMorningTime] = useState("")
  const [nightDone, setNightDone] = useState(false)
  const [nightTime, setNightTime] = useState("")
  const { toast } = useToast()

  useEffect(() => {
    if (data) {
      setMorningDone(data.brush_morning_done)
      setMorningTime(data.brush_morning_time || "")
      setNightDone(data.brush_night_done)
      setNightTime(data.brush_night_time || "")
    }
  }, [data])

  const handleSave = async () => {
    // Validate sleep is filled
    if (sleepData) {
      const sleepCheck = validateSleepFilled(sleepData)
      if (!sleepCheck.isValid) {
        toast({
          variant: "destructive",
          title: "Validation Error",
          description: sleepCheck.message,
        })
        return
      }

      // Validate morning brush time
      if (morningDone && morningTime) {
        const timeStr = `${new Date().toISOString().split("T")[0]}T${morningTime}:00`
        const validation = validateMorningBrush(timeStr, sleepData)
        if (!validation.isValid) {
          toast({
            variant: "destructive",
            title: "Validation Error",
            description: validation.message,
          })
          return
        }
      }
    }

    await onSave({
      brush_morning_done: morningDone,
      brush_morning_time: morningTime || null,
      brush_morning_on_time: null,
      brush_night_done: nightDone,
      brush_night_time: nightTime || null,
      brush_night_on_time: null,
    })
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <CardTitle>Brush Teeth</CardTitle>
        </div>
        <CardDescription>Track your dental hygiene</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border border-border p-4">
            <div className="space-y-1">
              <Label htmlFor="morning-brush" className="text-base">
                Morning Brush
              </Label>
              <p className="text-sm text-muted-foreground">Did you brush in the morning?</p>
            </div>
            <Switch id="morning-brush" checked={morningDone} onCheckedChange={setMorningDone} />
          </div>
          {morningDone && (
            <div className="space-y-2">
              <Label htmlFor="morning-time">Morning Time</Label>
              <Input
                id="morning-time"
                type="time"
                value={morningTime}
                onChange={(e) => setMorningTime(e.target.value)}
              />
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border border-border p-4">
            <div className="space-y-1">
              <Label htmlFor="night-brush" className="text-base">
                Night Brush
              </Label>
              <p className="text-sm text-muted-foreground">Did you brush at night?</p>
            </div>
            <Switch id="night-brush" checked={nightDone} onCheckedChange={setNightDone} />
          </div>
          {nightDone && (
            <div className="space-y-2">
              <Label htmlFor="night-time">Night Time</Label>
              <Input id="night-time" type="time" value={nightTime} onChange={(e) => setNightTime(e.target.value)} />
            </div>
          )}
        </div>

        <Button onClick={handleSave} disabled={isSaving} className="w-full">
          {isSaving ? "Saving..." : "Save Brush Data"}
        </Button>
      </CardContent>
    </Card>
  )
}
