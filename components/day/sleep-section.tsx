"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Moon } from "lucide-react"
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
  const [sleepStartHour, setSleepStartHour] = useState("22")
  const [sleepStartMin, setSleepStartMin] = useState("00")
  const [wakeHour, setWakeHour] = useState("06")
  const [wakeMin, setWakeMin] = useState("00")
  const [error, setError] = useState("")

  const selectedDateObj = new Date(selectedDate)
  const yesterdayDate = new Date(selectedDateObj.getTime() - 24 * 60 * 60 * 1000)
  const selectedDateStr = selectedDate
  const yesterdayStr = yesterdayDate.toISOString().split("T")[0]

  useEffect(() => {
    if (data?.sleep_start) {
      const startDate = new Date(data.sleep_start)
      setSleepStartDate(startDate.toISOString().split("T")[0])
      setSleepStartHour(String(startDate.getHours()).padStart(2, "0"))
      setSleepStartMin(String(startDate.getMinutes()).padStart(2, "0"))
    }
    if (data?.sleep_end) {
      const endDate = new Date(data.sleep_end)
      setWakeHour(String(endDate.getHours()).padStart(2, "0"))
      setWakeMin(String(endDate.getMinutes()).padStart(2, "0"))
    }
  }, [data])

  const calculateSleepHours = () => {
    if (!sleepStartDate || !wakeHour || !wakeMin) return 0
    const start = new Date(
      `${sleepStartDate}T${String(sleepStartHour).padStart(2, "0")}:${String(sleepStartMin).padStart(2, "0")}`,
    )
    const end = new Date(`${selectedDateStr}T${String(wakeHour).padStart(2, "0")}:${String(wakeMin).padStart(2, "0")}`)
    return Math.round(((end.getTime() - start.getTime()) / (1000 * 60 * 60)) * 100) / 100
  }

  const handleSave = async () => {
    setError("")

    if (sleepStartDate !== selectedDateStr && sleepStartDate !== yesterdayStr) {
      setError(`Sleep start date must be ${selectedDate} or ${yesterdayStr}`)
      return
    }

    const sleepStartMinutes = Number.parseInt(sleepStartHour) * 60 + Number.parseInt(sleepStartMin)
    const wakeMinutes = Number.parseInt(wakeHour) * 60 + Number.parseInt(wakeMin)

    if (sleepStartDate === selectedDateStr && sleepStartMinutes >= wakeMinutes) {
      setError("Sleep time cannot be after wake time on the same day")
      return
    }

    setSaving(true)
    try {
      const start = new Date(
        `${sleepStartDate}T${String(sleepStartHour).padStart(2, "0")}:${String(sleepStartMin).padStart(2, "0")}`,
      )
      const end = new Date(
        `${selectedDateStr}T${String(wakeHour).padStart(2, "0")}:${String(wakeMin).padStart(2, "0")}`,
      )

      const hours = calculateSleepHours()
      await onSave({
        sleep_start: start.toISOString(),
        sleep_end: end.toISOString(),
        sleep_hours: hours,
        sleep_on_time: null,
        wake_on_time: null,
      })
      setSaveSuccess(true)
    } catch (err) {
      setError("Failed to save sleep data")
      setSaveSuccess(false)
    } finally {
      setSaving(false)
    }
  }

  const sleepHours = calculateSleepHours()

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Moon className="h-5 w-5 text-primary" />
            <CardTitle>Sleep</CardTitle>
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
              />
            </div>
            <p className="text-xs text-muted-foreground">Fixed for {selectedDateStr}</p>
          </div>
        </div>

        <Button onClick={handleSave} disabled={isSaving} className="w-full">
          {isSaving ? "Saving..." : "Save Sleep Data"}
        </Button>
      </CardContent>
    </Card>
  )
}
