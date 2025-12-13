"use client"

import { useState, useEffect } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { Loader2, Calendar } from "lucide-react"
import { format } from "date-fns"

interface WeeklyStorageModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedDate: string
  onSaveComplete?: () => void
}

// Get week end date (Sunday) for a given date
const getWeekEndDate = (dateStr: string): string => {
  const date = new Date(dateStr + "T00:00:00")
  const day = date.getDay() // 0 = Sunday, 6 = Saturday
  const diff = day === 0 ? 0 : 7 - day // Days to add to get to Sunday
  const weekEnd = new Date(date)
  weekEnd.setDate(date.getDate() + diff)
  return weekEnd.toISOString().split("T")[0]
}

export function WeeklyStorageModal({
  open,
  onOpenChange,
  selectedDate,
  onSaveComplete,
}: WeeklyStorageModalProps) {
  const [usedStorageGb, setUsedStorageGb] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const supabase = createBrowserClient()
  const { toast } = useToast()

  const weekEndDate = getWeekEndDate(selectedDate)
  const weekStartDate = new Date(weekEndDate)
  weekStartDate.setDate(weekStartDate.getDate() - 6)
  const weekStartStr = weekStartDate.toISOString().split("T")[0]

  // Load existing weekly storage when modal opens
  useEffect(() => {
    if (open) {
      loadExistingStorage()
    } else {
      setUsedStorageGb("")
    }
  }, [open, selectedDate])

  const loadExistingStorage = async () => {
    setIsLoading(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from("android_weekly_storage")
        .select("used_storage_gb")
        .eq("user_id", user.id)
        .eq("week_end_date", weekEndDate)
        .maybeSingle()

      if (error) throw error

      if (data) {
        setUsedStorageGb(data.used_storage_gb.toString())
      } else {
        setUsedStorageGb("")
      }
    } catch (error) {
      console.error("Error loading weekly storage:", error)
      toast({
        title: "Error",
        description: "Failed to load existing storage data",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const storageGb = parseFloat(usedStorageGb)

      // Validate input
      if (isNaN(storageGb) || storageGb < 0) {
        toast({
          title: "Validation Error",
          description: "Storage must be a positive number",
          variant: "destructive",
        })
        setIsSaving(false)
        return
      }

      const { error: upsertError } = await supabase
        .from("android_weekly_storage")
        .upsert(
          {
            user_id: user.id,
            week_end_date: weekEndDate,
            used_storage_gb: Number(storageGb.toFixed(2)),
          },
          {
            onConflict: "user_id,week_end_date",
          },
        )

      if (upsertError) {
        console.error("Upsert error details:", upsertError)
        throw new Error(upsertError.message || `Failed to save: ${upsertError.code || "Unknown error"}`)
      }

      toast({
        title: "Success",
        description: `Storage data saved for week ending ${format(new Date(weekEndDate + "T00:00:00"), "MMM d, yyyy")}`,
      })

      onSaveComplete?.()
      onOpenChange(false)
    } catch (error: any) {
      console.error("Error saving storage data:", error)
      const errorMessage = error?.message || error?.details || "Failed to save storage data"
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  // Format date for display
  const formatDisplayDate = (dateStr: string): string => {
    try {
      const date = new Date(dateStr + "T00:00:00")
      return format(date, "MMM d, yyyy")
    } catch {
      return dateStr
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!max-w-[500px]">
        <DialogHeader>
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <DialogTitle>Track Weekly Storage</DialogTitle>
              <DialogDescription>
                Enter the total storage used for this week (in GB).
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2 pr-8">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">{formatDisplayDate(selectedDate)}</span>
            </div>
          </div>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <div className="space-y-4 py-4">
            <div className="p-4 rounded-lg border bg-muted/30">
              <div className="text-sm text-muted-foreground mb-1">Week Period</div>
              <div className="font-medium">
                {formatDisplayDate(weekStartStr)} - {formatDisplayDate(weekEndDate)}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="storage-gb">Used Storage (GB)</Label>
              <Input
                id="storage-gb"
                type="number"
                step="0.01"
                min="0"
                value={usedStorageGb}
                onChange={(e) => setUsedStorageGb(e.target.value)}
                placeholder="0.00"
                className="text-lg"
              />
              <p className="text-xs text-muted-foreground">
                Enter the total storage used on your device in gigabytes (GB)
              </p>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving || isLoading}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save to Database"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

