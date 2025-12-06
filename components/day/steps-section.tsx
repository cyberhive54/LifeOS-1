"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Footprints, CheckCircle2, Edit } from "lucide-react"
import { Badge } from "@/components/ui/badge"

type LifeDay = {
  steps: number
}

export function StepsSection({
  data,
  onSave,
  isSaving,
}: {
  data: LifeDay | null
  onSave: (updates: Partial<LifeDay>) => Promise<void>
  isSaving: boolean
}) {
  const [steps, setSteps] = useState("0")
  const [isEditing, setIsEditing] = useState(false)
  
  // Check if steps data is already saved
  const isSaved = data?.steps !== undefined && data?.steps !== null && !isEditing

  useEffect(() => {
    if (data?.steps !== undefined) {
      setSteps(data.steps.toString())
    }
  }, [data])
  
  // Reset edit mode when data changes
  useEffect(() => {
    if (data?.steps !== undefined && data?.steps !== null) {
      setIsEditing(false)
    }
  }, [data?.steps])

  const handleSave = async () => {
    await onSave({
      steps: Number.parseInt(steps) || 0,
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
            <Footprints className="h-5 w-5 text-primary" />
            <CardTitle>Steps</CardTitle>
            {isSaved && (
              <Badge variant="outline" className="gap-1">
                <CheckCircle2 className="h-3 w-3 text-green-500" />
                Saved
              </Badge>
            )}
          </div>
        </div>
        <CardDescription>Today's walking steps</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="steps">Steps</Label>
          <Input
            id="steps"
            type="number"
            min="0"
            value={steps}
            onChange={(e) => setSteps(e.target.value)}
            placeholder="0"
            disabled={isSaved}
          />
        </div>
        {isSaved ? (
          <Button onClick={handleEdit} variant="outline" className="w-full">
            <Edit className="mr-2 h-4 w-4" />
            Edit Steps
          </Button>
        ) : (
          <Button onClick={handleSave} disabled={isSaving} className="w-full">
            {isSaving ? "Saving..." : "Save Steps"}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

