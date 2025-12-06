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
import { Scale, Plus, CheckCircle2, Edit, Trash2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"

type LifeDay = {
  id?: string
  weight_measured?: boolean
  weight_kg?: number | null
}

export function WeightSection({
  lifeDayId,
  data,
  onSave,
}: {
  lifeDayId?: string
  data: LifeDay | null
  onSave: (updates: Partial<LifeDay>) => Promise<void>
}) {
  const [weightMeasured, setWeightMeasured] = useState(false)
  const [weightKg, setWeightKg] = useState<string>("")
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const { toast } = useToast()
  const supabase = createClient()

  // Load weight_measured and weight_kg from data
  useEffect(() => {
    if (data?.weight_measured !== undefined) {
      setWeightMeasured(data.weight_measured)
    }
    if (data?.weight_kg !== undefined && data?.weight_kg !== null) {
      setWeightKg(data.weight_kg.toString())
    } else {
      setWeightKg("")
    }
  }, [data?.weight_measured, data?.weight_kg])

  const handleWeightMeasuredChange = async (checked: boolean) => {
    setWeightMeasured(checked)
    if (!checked) {
      // If unchecked, clear weight value
      setWeightKg("")
      await onSave({ weight_measured: false, weight_kg: null })
    } else {
      // If checked, just save the boolean
      await onSave({ weight_measured: true })
    }
  }

  const handleSaveWeight = async () => {
    if (!weightKg || Number.parseFloat(weightKg) <= 0) {
      toast({
        variant: "destructive",
        title: "Invalid weight",
        description: "Please enter a valid weight value",
      })
      return
    }

    try {
      await onSave({
        weight_measured: true,
        weight_kg: Number.parseFloat(weightKg),
      })
      toast({
        title: "Weight saved",
        description: "Successfully saved weight measurement",
      })
      setIsDialogOpen(false)
      setIsEditing(false)
    } catch (error) {
      console.error("[v0] Error saving weight:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to save weight",
      })
    }
  }

  const handleEdit = () => {
    setIsEditing(true)
    setIsDialogOpen(true)
  }

  const handleDelete = async () => {
    try {
      await onSave({
        weight_measured: false,
        weight_kg: null,
      })
      toast({
        title: "Weight deleted",
        description: "Successfully removed weight measurement",
      })
      setIsDialogOpen(false)
      setIsEditing(false)
    } catch (error) {
      console.error("[v0] Error deleting weight:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to delete weight",
      })
    }
  }

  const isSaved = weightMeasured && weightKg && !isEditing

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-primary" />
            <CardTitle>Weight</CardTitle>
            {isSaved && (
              <Badge variant="outline" className="gap-1">
                <CheckCircle2 className="h-3 w-3 text-green-500" />
                Saved
              </Badge>
            )}
          </div>
          <Dialog
            open={isDialogOpen}
            onOpenChange={(open) => {
              setIsDialogOpen(open)
              if (!open) {
                setIsEditing(false)
                if (data?.weight_kg) {
                  setWeightKg(data.weight_kg.toString())
                } else {
                  setWeightKg("")
                }
              }
            }}
          >
            <DialogTrigger asChild>
              <Button size="sm" disabled={!lifeDayId || !weightMeasured}>
                <Plus className="mr-2 h-4 w-4" />
                {isSaved ? "Edit" : "Add"}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{isEditing ? "Edit Weight" : "Add Weight"}</DialogTitle>
                <DialogDescription>
                  {isEditing ? "Update your weight measurement" : "Record your weight measurement"}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="weight-kg">Weight (kg) *</Label>
                  <Input
                    id="weight-kg"
                    type="number"
                    min="0"
                    step="0.1"
                    placeholder="e.g. 70.5"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                  />
                </div>
              </div>
              <DialogFooter>
                {isEditing && (
                  <Button variant="destructive" onClick={handleDelete}>
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </Button>
                )}
                <Button onClick={handleSaveWeight}>
                  {isEditing ? "Update Weight" : "Save Weight"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <CardDescription>Track your daily weight</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border border-border p-4">
          <div className="space-y-1">
            <Label htmlFor="weight-measured" className="text-base">
              Did you measure your weight today?
            </Label>
            <p className="text-sm text-muted-foreground">Mark as done to add weight record</p>
          </div>
          <Switch
            id="weight-measured"
            checked={weightMeasured}
            onCheckedChange={handleWeightMeasuredChange}
            disabled={!lifeDayId}
          />
        </div>

        {!lifeDayId ? (
          <p className="text-sm text-muted-foreground">Save basic data first to add weight</p>
        ) : isSaved ? (
          <div className="rounded-lg border border-border p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Weight: {weightKg} kg</p>
              </div>
              <Button variant="ghost" size="icon" onClick={handleEdit}>
                <Edit className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ) : weightMeasured ? (
          <p className="text-sm text-muted-foreground">Click Add to record your weight</p>
        ) : null}
      </CardContent>
    </Card>
  )
}

