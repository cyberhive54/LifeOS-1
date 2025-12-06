"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Sparkles, CheckCircle2, Edit } from "lucide-react"
import { validateSleepFilled, validateMorningBrush } from "@/lib/daily-log-validation"
import { useToast } from "@/hooks/use-toast"
import { Badge } from "@/components/ui/badge"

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
  const [error, setError] = useState("")
  const [isEditing, setIsEditing] = useState(false)
  const { toast } = useToast()
  
  // Check if brush data is already saved
  const isSaved = (data?.brush_morning_done || data?.brush_night_done) && !isEditing

  useEffect(() => {
    if (data) {
      setMorningDone(data.brush_morning_done)
      setMorningTime(data.brush_morning_time || "")
      setNightDone(data.brush_night_done)
      setNightTime(data.brush_night_time || "")
    }
  }, [data])

  const handleSave = async () => {
    setError("") // Clear previous errors

    // Validate sleep is filled
    if (sleepData) {
      const sleepCheck = validateSleepFilled(sleepData)
      if (!sleepCheck.isValid) {
        setError(sleepCheck.message)
        toast({
          variant: "destructive",
          title: "Validation Error",
          description: sleepCheck.message,
        })
        return
      }

      // Validate morning brush time only if it's being changed or is new
      // Check if morning brush data has changed from saved data
      const morningBrushChanged = 
        morningDone !== data?.brush_morning_done || 
        morningTime !== (data?.brush_morning_time || "")
      
      if (morningDone && morningTime && morningBrushChanged) {
        const timeStr = `${new Date().toISOString().split("T")[0]}T${morningTime}:00`
        const validation = validateMorningBrush(timeStr, sleepData)
        if (!validation.isValid) {
          setError(validation.message)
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
    
    setIsEditing(false) // Exit edit mode after saving
  }
  
  const handleEdit = () => {
    setIsEditing(true)
    setError("")
  }
  
  // Reset edit mode when data changes
  useEffect(() => {
    if (data?.brush_morning_done || data?.brush_night_done) {
      setIsEditing(false)
    }
  }, [data?.brush_morning_done, data?.brush_night_done])

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <CardTitle>Brush Teeth</CardTitle>
            {isSaved && (
              <Badge variant="outline" className="gap-1">
                <CheckCircle2 className="h-3 w-3 text-green-500" />
                Saved
              </Badge>
            )}
          </div>
        </div>
        <CardDescription>Track your dental hygiene</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <div className="text-sm text-destructive bg-destructive/10 p-2 rounded">{error}</div>}
        
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border border-border p-4">
            <div className="space-y-1">
              <Label htmlFor="morning-brush" className="text-base">
                Morning Brush
              </Label>
              <p className="text-sm text-muted-foreground">Did you brush in the morning?</p>
            </div>
            <Switch id="morning-brush" checked={morningDone} onCheckedChange={setMorningDone} disabled={isSaved} />
          </div>
          {morningDone && (
            <div className="space-y-2">
              <Label htmlFor="morning-time">Morning Time</Label>
              <Input
                id="morning-time"
                type="time"
                value={morningTime}
                onChange={(e) => {
                  setMorningTime(e.target.value)
                  setError("") // Clear error when user changes time
                }}
                disabled={isSaved}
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
            <Switch id="night-brush" checked={nightDone} onCheckedChange={setNightDone} disabled={isSaved} />
          </div>
          {nightDone && (
            <div className="space-y-2">
              <Label htmlFor="night-time">Night Time</Label>
              <Input 
                id="night-time" 
                type="time" 
                value={nightTime} 
                onChange={(e) => setNightTime(e.target.value)} 
                disabled={isSaved}
              />
            </div>
          )}
        </div>

        {isSaved ? (
          <Button onClick={handleEdit} variant="outline" className="w-full">
            <Edit className="mr-2 h-4 w-4" />
            Edit Brush Data
          </Button>
        ) : (
          <Button onClick={handleSave} disabled={isSaving} className="w-full">
            {isSaving ? "Saving..." : "Save Brush Data"}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
