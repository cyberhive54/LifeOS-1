"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { DollarSign, CheckCircle2, Edit } from "lucide-react"
import { Badge } from "@/components/ui/badge"

type LifeDay = {
  earning: number
  spending: number
}

export function FinanceSection({
  data,
  onSave,
  isSaving,
}: {
  data: LifeDay | null
  onSave: (updates: Partial<LifeDay>) => Promise<void>
  isSaving: boolean
}) {
  const [earning, setEarning] = useState("0")
  const [spending, setSpending] = useState("0")
  const [isEditing, setIsEditing] = useState(false)
  
  // Check if finance data is already saved
  const isSaved = 
    (data?.earning !== undefined && data?.earning !== null) ||
    (data?.spending !== undefined && data?.spending !== null)
  const isFullySaved = isSaved && !isEditing

  useEffect(() => {
    if (data?.earning !== undefined) {
      setEarning(data.earning.toString())
    }
    if (data?.spending !== undefined) {
      setSpending(data.spending.toString())
    }
  }, [data])
  
  // Reset edit mode when data changes
  useEffect(() => {
    if (isSaved) {
      setIsEditing(false)
    }
  }, [data?.earning, data?.spending])

  const handleSave = async () => {
    await onSave({
      earning: Number.parseFloat(earning) || 0,
      spending: Number.parseFloat(spending) || 0,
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
            <DollarSign className="h-5 w-5 text-primary" />
            <CardTitle>Finance</CardTitle>
            {isFullySaved && (
              <Badge variant="outline" className="gap-1">
                <CheckCircle2 className="h-3 w-3 text-green-500" />
                Saved
              </Badge>
            )}
          </div>
        </div>
        <CardDescription>Track your daily earnings and spending</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="earning">Earning</Label>
            <Input
              id="earning"
              type="number"
              min="0"
              step="0.01"
              value={earning}
              onChange={(e) => setEarning(e.target.value)}
              placeholder="0.00"
              disabled={isFullySaved}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="spending">Spending</Label>
            <Input
              id="spending"
              type="number"
              min="0"
              step="0.01"
              value={spending}
              onChange={(e) => setSpending(e.target.value)}
              placeholder="0.00"
              disabled={isFullySaved}
            />
          </div>
        </div>
        {isFullySaved ? (
          <Button onClick={handleEdit} variant="outline" className="w-full">
            <Edit className="mr-2 h-4 w-4" />
            Edit Finance
          </Button>
        ) : (
          <Button onClick={handleSave} disabled={isSaving} className="w-full">
            {isSaving ? "Saving..." : "Save Finance"}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

