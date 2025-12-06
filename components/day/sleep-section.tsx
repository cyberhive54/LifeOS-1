"use client"

import { useState, useEffect, useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Moon, CheckCircle2, Edit } from "lucide-react"
import { useGlobalModal } from "@/components/global-modal-context"

type LifeDay = {
  sleep_start: string | null
  sleep_end: string | null
  sleep_hours: number | null
  sleep_on_time: boolean | null
  wake_on_time: boolean | null
}

export function SleepSection({
  data,
  onSave,
  isSaving,
  selectedDate,
}: {
  data: LifeDay | null
  onSave: (updates: Partial<LifeDay>) => Promise<void>
  isSaving: boolean
  selectedDate: string
}) {
  const { setSaving, setSaveSuccess } = useGlobalModal()
  const [sleepStartDate, setSleepStartDate] = useState("")
  const [sleepStartHour, setSleepStartHour] = useState("")
  const [sleepStartMin, setSleepStartMin] = useState("")
  const [wakeHour, setWakeHour] = useState("")
  const [wakeMin, setWakeMin] = useState("")
  const [error, setError] = useState("")
  const [isEditing, setIsEditing] = useState(false)
  
  // Check if sleep data is already saved
  const isSaved = data?.sleep_start !== null && data?.sleep_end !== null && !isEditing

  // Safely calculate dates with validation - recalculate when selectedDate changes
  const { selectedDateStr, yesterdayStr } = useMemo(() => {
    // Ensure selectedDate is valid, default to today if not
    const validSelectedDate = selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)
      ? selectedDate
      : new Date().toISOString().split("T")[0]
    
    // Calculate yesterday's date (selected date - 1 day) using string manipulation to avoid timezone issues
    const [year, month, day] = validSelectedDate.split("-").map(Number)
    const selectedDateObj = new Date(year, month - 1, day) // month is 0-indexed
    selectedDateObj.setDate(selectedDateObj.getDate() - 1)
    
    // Format back to YYYY-MM-DD without timezone conversion
    const yesterdayYear = selectedDateObj.getFullYear()
    const yesterdayMonth = String(selectedDateObj.getMonth() + 1).padStart(2, "0")
    const yesterdayDay = String(selectedDateObj.getDate()).padStart(2, "0")
    const yesterday = `${yesterdayYear}-${yesterdayMonth}-${yesterdayDay}`
    
    return {
      selectedDateStr: validSelectedDate,
      yesterdayStr: yesterday
    }
  }, [selectedDate])

  useEffect(() => {
    if (data?.sleep_start) {
      const startDate = new Date(data.sleep_start)
      const loadedDate = startDate.toISOString().split("T")[0]
      
      // Only set if the loaded date is within allowed range (yesterday or selected date)
      if (loadedDate === selectedDateStr || loadedDate === yesterdayStr) {
        setSleepStartDate(loadedDate)
        setSleepStartHour(String(startDate.getHours()).padStart(2, "0"))
        setSleepStartMin(String(startDate.getMinutes()).padStart(2, "0"))
      } else {
        // If loaded date is outside allowed range, reset to selected date
        setSleepStartDate(selectedDateStr)
      }
    } else {
      // If no existing data, default to selected date, but leave times empty
      setSleepStartDate(selectedDateStr)
      setSleepStartHour("")
      setSleepStartMin("")
    }
    
    if (data?.sleep_end) {
      const endDate = new Date(data.sleep_end)
      setWakeHour(String(endDate.getHours()).padStart(2, "0"))
      setWakeMin(String(endDate.getMinutes()).padStart(2, "0"))
    } else {
      // If no existing data, leave times empty
      setWakeHour("")
      setWakeMin("")
    }
  }, [data, selectedDateStr, yesterdayStr])

  // Reset edit mode when data changes
  useEffect(() => {
    if (data?.sleep_start && data?.sleep_end) {
      setIsEditing(false)
    }
  }, [data?.sleep_start, data?.sleep_end])

  // Validate and reset sleepStartDate when selectedDate changes
  useEffect(() => {
    // Only validate when selectedDate changes, not when sleepStartDate changes
    if (sleepStartDate && sleepStartDate !== selectedDateStr && sleepStartDate !== yesterdayStr) {
      // Reset to selected date if current value is outside allowed range
      setSleepStartDate(selectedDateStr)
    } else if (!sleepStartDate) {
      // If empty, set to selected date
      setSleepStartDate(selectedDateStr)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDateStr, yesterdayStr])

  const calculateSleepHours = () => {
    if (!sleepStartDate || !wakeHour || !wakeMin) return 0
    const start = new Date(
      `${sleepStartDate}T${String(sleepStartHour).padStart(2, "0")}:${String(sleepStartMin).padStart(2, "0")}`,
    )
    // Wake time is always on the selected date (the day being logged)
    const end = new Date(`${selectedDateStr}T${String(wakeHour).padStart(2, "0")}:${String(wakeMin).padStart(2, "0")}`)
    
    let hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60)
    
    // If sleep and wake are on the same day but wake is before sleep, it's invalid
    if (hours < 0 && sleepStartDate === selectedDateStr) {
      return 0
    }
    
    // If sleep started yesterday and wake is today (selected date), hours should be positive
    // If it's negative, something is wrong with the dates
    if (hours < 0) {
      // This means sleep started after wake time, which shouldn't happen
      // But if sleep started yesterday, the calculation should be positive
      // So this is likely an error - return 0
      return 0
    }
    
    // Validate reasonable sleep duration (0-24 hours)
    if (hours > 24) {
      return 0
    }
    
    return Math.round(hours * 100) / 100
  }

  const handleSave = async () => {
    setError("")

    // Validate sleep start date is only yesterday or selected date
    if (sleepStartDate !== selectedDateStr && sleepStartDate !== yesterdayStr) {
      setError(`Sleep start date must be ${yesterdayStr} (yesterday) or ${selectedDateStr} (selected date)`)
      return
    }

    // Validate that sleep start time is filled
    if (!sleepStartHour || !sleepStartMin) {
      setError("Please enter sleep start time")
      return
    }

    // Validate that wake time is filled
    if (!wakeHour || !wakeMin) {
      setError("Please enter wake time")
      return
    }

    // Create date objects for time comparison
    const start = new Date(
      `${sleepStartDate}T${String(sleepStartHour).padStart(2, "0")}:${String(sleepStartMin).padStart(2, "0")}`,
    )
    const end = new Date(
      `${selectedDateStr}T${String(wakeHour).padStart(2, "0")}:${String(wakeMin).padStart(2, "0")}`,
    )

    // Validate that wake time is not before sleep start time
    if (end.getTime() <= start.getTime()) {
      setError("Wake time cannot be before or equal to sleep start time")
      return
    }

    setSaving(true)
    try {
      // start and end Date objects are already created above for validation
      const hours = calculateSleepHours()
      await onSave({
        sleep_start: start.toISOString(),
        sleep_end: end.toISOString(),
        sleep_hours: hours,
        sleep_on_time: null,
        wake_on_time: null,
      })
      setSaveSuccess(true)
      setIsEditing(false) // Exit edit mode after saving
    } catch (err) {
      setError("Failed to save sleep data")
      setSaveSuccess(false)
    } finally {
      setSaving(false)
    }
  }
  
  const handleEdit = () => {
    setIsEditing(true)
    setError("")
  }

  const sleepHours = calculateSleepHours()

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Moon className="h-5 w-5 text-primary" />
            <CardTitle>Sleep</CardTitle>
            {isSaved && (
              <Badge variant="outline" className="gap-1">
                <CheckCircle2 className="h-3 w-3 text-green-500" />
                Saved
              </Badge>
            )}
          </div>
          {sleepHours > 0 && <Badge variant="secondary">{sleepHours} hours</Badge>}
        </div>
        <CardDescription>Track your sleep schedule</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <div className="text-sm text-destructive bg-destructive/10 p-2 rounded">{error}</div>}

        <div className="space-y-2">
          <Label htmlFor="sleep-date">Sleep Start Date</Label>
          <Input
            id="sleep-date"
            type="date"
            value={sleepStartDate}
            onChange={(e) => setSleepStartDate(e.target.value)}
            max={selectedDateStr}
            min={yesterdayStr}
            disabled={isSaved}
          />
          <p className="text-xs text-muted-foreground">
            Can be {yesterdayStr} or {selectedDateStr}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Sleep Start Time</Label>
            <div className="flex gap-2">
              <Input
                type="number"
                min="0"
                max="23"
                value={sleepStartHour}
                onChange={(e) => setSleepStartHour(e.target.value)}
                placeholder="HH"
                className="w-20"
                disabled={isSaved}
              />
              <span className="flex items-center">:</span>
              <Input
                type="number"
                min="0"
                max="59"
                value={sleepStartMin}
                onChange={(e) => setSleepStartMin(e.target.value)}
                placeholder="MM"
                className="w-20"
                disabled={isSaved}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Wake Time ({selectedDateStr})</Label>
            <div className="flex gap-2">
              <Input
                type="number"
                min="0"
                max="23"
                value={wakeHour}
                onChange={(e) => setWakeHour(e.target.value)}
                placeholder="HH"
                className="w-20"
                disabled={isSaved}
              />
              <span className="flex items-center">:</span>
              <Input
                type="number"
                min="0"
                max="59"
                value={wakeMin}
                onChange={(e) => setWakeMin(e.target.value)}
                placeholder="MM"
                className="w-20"
                disabled={isSaved}
              />
            </div>
            <p className="text-xs text-muted-foreground">Fixed for {selectedDateStr}</p>
          </div>
        </div>

        {isSaved ? (
          <Button onClick={handleEdit} variant="outline" className="w-full">
            <Edit className="mr-2 h-4 w-4" />
            Edit Sleep Data
          </Button>
        ) : (
          <Button onClick={handleSave} disabled={isSaving} className="w-full">
            {isSaving ? "Saving..." : "Save Sleep Data"}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
