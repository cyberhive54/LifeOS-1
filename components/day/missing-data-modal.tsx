"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import {
  AlertDialog,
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
import { formatDateToUrl } from "@/lib/url-date-utils"

interface MissingDataModalProps {
  alert: MissingDataAlert | null
  isOpen: boolean
  onClose: () => void
}

export function MissingDataModal({ alert, isOpen, onClose }: MissingDataModalProps) {
  const router = useRouter()
  const [remindMinutes, setRemindMinutes] = useState("30")
  const [skipCooldown, setSkipCooldown] = useState(10)
  const [canSkip, setCanSkip] = useState(false)

  // 10-second cooldown for skip button
  useEffect(() => {
    if (isOpen && alert) {
      setCanSkip(false)
      setSkipCooldown(10)
      
      const interval = setInterval(() => {
        setSkipCooldown((prev) => {
          if (prev <= 1) {
            setCanSkip(true)
            clearInterval(interval)
            return 0
          }
          return prev - 1
        })
      }, 1000)

      return () => clearInterval(interval)
    }
  }, [isOpen, alert])

  if (!alert) return null

  const fieldLabels: Record<string, { label: string; tab: string; section?: string }> = {
    sleep: { label: "Sleep", tab: "basics", section: "sleep" },
  }

  const handleFillData = (field: string) => {
    // Close modal immediately
    onClose()
    
    // Set a short skip cooldown (2 minutes) to prevent modal from reopening immediately
    // This gives user time to actually fill the data
    setModalStatus(alert.date, "skip", 2)
    
    const config = fieldLabels[field]
    const params = new URLSearchParams()
    params.append("tab", config.tab)
    if (config.section) {
      params.append("section", config.section)
    }
    
    // Convert date from YYYY-MM-DD to DD-MM-YYYY format for URL
    const urlDate = formatDateToUrl(alert.date)
    if (urlDate) {
      params.append("date", urlDate)
    }

    // Navigate to day page (or stay if already there)
    // Use push to ensure URL change is detected even when already on /day page
    setTimeout(() => {
      router.push(`/day?${params.toString()}`)
    }, 100)
  }

  const handleRemindLater = () => {
    setModalStatus(alert.date, "remind", Number.parseInt(remindMinutes))
    onClose()
  }

  const handleSkip = () => {
    // Set skip status with 5-minute cooldown (300 seconds)
    setModalStatus(alert.date, "skip", 5)
    onClose()
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={() => {}}>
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
          <Button 
            variant="outline" 
            onClick={handleSkip} 
            disabled={!canSkip}
            className="w-full sm:w-auto bg-transparent"
          >
            {canSkip ? "Skip" : `Skip (${skipCooldown}s)`}
          </Button>
          <Button variant="outline" onClick={handleRemindLater} className="w-full sm:w-auto bg-transparent">
            Remind Later
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
