"use client"

import { useState } from "react"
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
import { AlertCircle, X } from "lucide-react"
import { useGlobalModal } from "@/components/global-modal-context"

export function GlobalMissingDataModal() {
  const router = useRouter()
  const { modal, setMini, setSaving, setSaveSuccess, closeModal } = useGlobalModal()
  const [remindMinutes, setRemindMinutes] = useState("30")

  const currentField = modal.missingFields[modal.currentFieldIndex]

  const handleFillData = () => {
    if (!currentField) return

    const params = new URLSearchParams()
    params.append("tab", currentField.tab)
    if (currentField.section) {
      params.append("section", currentField.section)
    }
    params.append("date", modal.currentDate)

    setMini(true)
    router.push(`/day?${params.toString()}`)
  }

  const handleRemindLater = () => {
    const remindTime = Date.now() + Number.parseInt(remindMinutes) * 60000
    localStorage.setItem(`remind_${modal.currentDate}`, remindTime.toString())
    closeModal()
  }

  const handleSkip = () => {
    localStorage.setItem(`skip_${modal.currentDate}`, "true")
    closeModal()
  }

  if (modal.isMini) {
    return (
      <div className="fixed top-4 right-4 z-50 bg-card border border-border rounded-lg shadow-lg p-3 max-w-xs">
        <div className="flex items-center gap-2">
          <div className="flex-1">
            <p className="text-sm font-medium">
              {modal.isSaving ? "Saving..." : modal.saveSuccess ? "Saved!" : ""} {currentField?.label}
            </p>
            <p className="text-xs text-muted-foreground">{modal.currentDate}</p>
          </div>
          {modal.isSaving && (
            <div className="animate-spin h-4 w-4 border-2 border-primary border-t-transparent rounded-full" />
          )}
          {modal.saveSuccess && <div className="h-4 w-4 bg-green-500 rounded-full" />}
          <button onClick={closeModal} className="ml-2 text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    )
  }

  if (!modal.isOpen || !currentField) return null

  return (
    <AlertDialog open={modal.isOpen} onOpenChange={closeModal}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="flex items-start gap-2">
            <AlertCircle className="h-5 w-5 text-amber-500 mt-1 flex-shrink-0" />
            <div>
              <AlertDialogTitle className="text-lg">Fill {currentField.label} Data</AlertDialogTitle>
              <AlertDialogDescription className="mt-1">
                Please fill the {currentField.label.toLowerCase()} data for {modal.currentDate} to continue tracking
                your life.
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border border-border p-3 bg-muted">
            <p className="text-sm font-medium">
              Progress: {modal.currentFieldIndex + 1} of {modal.missingFields.length}
            </p>
            <div className="mt-2 w-full bg-border rounded-full h-2">
              <div
                className="bg-primary h-2 rounded-full transition-all"
                style={{ width: `${((modal.currentFieldIndex + 1) / modal.missingFields.length) * 100}%` }}
              />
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
          <Button onClick={handleFillData} className="w-full sm:w-auto">
            Fill Data
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
