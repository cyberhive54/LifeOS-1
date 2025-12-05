"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { BookOpen } from "lucide-react"

type LifeDay = {
  study_minutes: number
}

export function StudySection({
  data,
  onSave,
  isSaving,
}: {
  data: LifeDay | null
  onSave: (updates: Partial<LifeDay>) => Promise<void>
  isSaving: boolean
}) {
  const [minutes, setMinutes] = useState("0")

  useEffect(() => {
    if (data?.study_minutes !== undefined) {
      setMinutes(data.study_minutes.toString())
    }
  }, [data])

  const handleSave = async () => {
    await onSave({
      study_minutes: Number.parseInt(minutes) || 0,
    })
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-primary" />
          <CardTitle>Study Time</CardTitle>
        </div>
        <CardDescription>Total minutes spent studying today</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="study-minutes">Minutes</Label>
          <Input
            id="study-minutes"
            type="number"
            min="0"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            placeholder="0"
          />
        </div>
        <Button onClick={handleSave} disabled={isSaving} className="w-full">
          {isSaving ? "Saving..." : "Save Study Time"}
        </Button>
      </CardContent>
    </Card>
  )
}
