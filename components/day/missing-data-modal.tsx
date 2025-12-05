"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { AlertCircle } from "lucide-react"
import { type MissingDataAlert, setModalStatus } from "@/lib/missing-data-checker"

interface MissingDataModalProps {
  alert: MissingDataAlert | null
  isOpen: boolean
  onClose: () => void
}

export function MissingDataModal({ alert, isOpen, onClose }: MissingDataModalProps) {
  const router = useRouter()
  const [remindMinutes, setRemindMinutes] = useState("30")

  if (!alert) return null

  const fieldLabels: Record<string, { label: string; tab: string; section?: string }> = {
    sleep: { label: "Sleep", tab: "basics", section: "sleep" },
    brush_morning: { label: "Morning Brush", tab: "basics", section: "brush" },
    brush_night: { label: "Night Brush", tab: "basics", section: "brush" },
  }

  const handleFillData = (field: string) => {
    const config = fieldLabels[field]
    const params = new URLSearchParams()
    params.append("tab", config.tab)
    if (config.section) {
      params.append("section", config.section)
    }
    params.append("date", alert.date)

    router.push(`/day?${params.toString()}`)
    onClose()
  }

  const handleRemindLater = () => {
    setModalStatus(alert.date, "remind", Number.parseInt(remindMinutes))
    onClose()
  }

  const handleSkip = () => {
    setModalStatus(alert.date, "skip")
    onClose()
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={onClose}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="flex items-start gap-2">
            <AlertCircle className="h-5 w-5 text-amber-500 mt-1 flex-shrink-0" />
            <div>
              <AlertDialogTitle className="text-lg">
                {alert.type === "yesterday" ? "Yesterday's Data Incomplete" : "Today's Data Incomplete"}
              </AlertDialogTitle>
              <AlertDialogDescription className="mt-1">
                {alert.type === "yesterday"
                  ? `Daily log data for ${alert.displayDate} was not filled. Please complete it to continue your life tracking.`
                  : `Please fill today's essential data to continue your life tracking.`}
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>

        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium mb-2">Missing Data:</p>
            <div className="space-y-2">
              {alert.missingFields.map((field) => (
                <div key={field} className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{fieldLabels[field]?.label || field}</Badge>
                  </div>
                  <Button size="sm" variant="default" onClick={() => handleFillData(field)}>
                    Fill Data
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 rounded-lg bg-muted p-3">
            <p className="text-sm font-medium">Remind me later in:</p>
            <Select value={remindMinutes} onValueChange={setRemindMinutes}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="15">15 minutes</SelectItem>
                <SelectItem value="30">30 minutes</SelectItem>
                <SelectItem value="60">1 hour</SelectItem>
                <SelectItem value="240">4 hours</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <AlertDialogFooter className="gap-2 flex-col sm:flex-row">
          <Button variant="outline" onClick={handleSkip} className="w-full sm:w-auto bg-transparent">
            Skip
          </Button>
          <Button variant="outline" onClick={handleRemindLater} className="w-full sm:w-auto bg-transparent">
            Remind Later
          </Button>
          <AlertDialogCancel className="sm:col-start-2">Close</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
