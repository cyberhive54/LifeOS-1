"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { BookOpen, CheckCircle2, Edit } from "lucide-react"
import { Badge } from "@/components/ui/badge"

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
  const [isEditing, setIsEditing] = useState(false)
  
  // Check if study data is already saved
  const isSaved = data?.study_minutes !== undefined && data?.study_minutes !== null && !isEditing

  useEffect(() => {
    if (data?.study_minutes !== undefined) {
      setMinutes(data.study_minutes.toString())
    }
  }, [data])
  
  // Reset edit mode when data changes
  useEffect(() => {
    if (data?.study_minutes !== undefined && data?.study_minutes !== null) {
      setIsEditing(false)
    }
  }, [data?.study_minutes])

  const handleSave = async () => {
    await onSave({
      study_minutes: Number.parseInt(minutes) || 0,
    })
    setIsEditing(false) // Exit edit mode after saving
  }
  
  const handleEdit = () => {
    setIsEditing(true)
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            <CardTitle>Study Time</CardTitle>
            {isSaved && (
              <Badge variant="outline" className="gap-1">
                <CheckCircle2 className="h-3 w-3 text-green-500" />
                Saved
              </Badge>
            )}
          </div>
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
            disabled={isSaved}
          />
        </div>
        {isSaved ? (
          <Button onClick={handleEdit} variant="outline" className="w-full">
            <Edit className="mr-2 h-4 w-4" />
            Edit Study Time
          </Button>
        ) : (
          <Button onClick={handleSave} disabled={isSaving} className="w-full">
            {isSaving ? "Saving..." : "Save Study Time"}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
