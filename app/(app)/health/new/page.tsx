"use client"

import { useState, useEffect, Suspense } from "react"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"
import { useRouter, useSearchParams } from "next/navigation"
import { getTodayDate } from "@/lib/missing-data-checker"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Loader2 } from "lucide-react"

function NewHealthEpisodePageContent() {
  const searchParams = useSearchParams()
  const [name, setName] = useState("")
  const [startDate, setStartDate] = useState(() => {
    const dateParam = searchParams.get("start_date")
    return dateParam || getTodayDate()
  })
  const [endDate, setEndDate] = useState("")
  const [severity, setSeverity] = useState("5")
  const [medications, setMedications] = useState("")
  const [possibleCause, setPossibleCause] = useState("")
  const [notes, setNotes] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [nameError, setNameError] = useState<string>("")
  const [startDateError, setStartDateError] = useState<string>("")
  const { toast } = useToast()
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    const dateParam = searchParams.get("start_date")
    if (dateParam) {
      setStartDate(dateParam)
    }
  }, [searchParams])

  const handleSave = async () => {
    // Reset errors
    setNameError("")
    setStartDateError("")

    let hasError = false

    // Validate name
    if (!name || name.trim() === "") {
      setNameError("Please provide an episode name or condition")
      hasError = true
    }

    // Validate start date
    if (!startDate) {
      setStartDateError("Please select a start date")
      hasError = true
    }

    if (hasError) {
      toast({
        variant: "destructive",
        title: "Missing information",
        description: "Please fill in all required fields",
      })
      return
    }

    setIsSaving(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const { error } = await supabase.from("disease_episodes").insert({
        user_id: user.id,
        name,
        start_date: startDate,
        end_date: endDate || null,
        severity: Number.parseInt(severity),
        medications: medications || null,
        possible_cause: possibleCause || null,
        notes: notes || null,
      })

      if (error) throw error

      toast({
        title: "Episode saved",
        description: "Health episode has been recorded successfully",
      })

      router.push("/health")
    } catch (error) {
      console.error("[v0] Error saving episode:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to save health episode",
      })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="container mx-auto max-w-4xl p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">New Health Episode</h1>
        <p className="text-muted-foreground">Record a disease or medical episode</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Episode Details</CardTitle>
          <CardDescription>Basic information about this health issue</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Episode Name / Condition</Label>
            <Input
              id="name"
              placeholder="e.g., Cold, Migraine, Fever"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setNameError("")
              }}
              className={nameError ? "border-destructive" : ""}
            />
            {nameError && (
              <p className="text-xs text-destructive">{nameError}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="start-date">Start Date</Label>
              <Input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value)
                  setStartDateError("")
                }}
                className={startDateError ? "border-destructive" : ""}
              />
              {startDateError && (
                <p className="text-xs text-destructive">{startDateError}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="end-date">End Date (optional)</Label>
              <Input id="end-date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              <p className="text-xs text-muted-foreground">Leave empty if still ongoing</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="severity">Severity (1-10)</Label>
            <div className="flex items-center gap-4">
              <Input
                id="severity"
                type="range"
                min="1"
                max="10"
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="flex-1"
              />
              <Badge variant="secondary" className="min-w-12 justify-center">
                {severity}/10
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Medical Details</CardTitle>
          <CardDescription>Additional information (all optional)</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="medications">Medications</Label>
            <Textarea
              id="medications"
              placeholder="List any medications taken for this condition"
              value={medications}
              onChange={(e) => setMedications(e.target.value)}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="cause">Possible Cause</Label>
            <Textarea
              id="cause"
              placeholder="What might have caused this? (e.g., stress, weather change, exposure)"
              value={possibleCause}
              onChange={(e) => setPossibleCause(e.target.value)}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Additional Notes</Label>
            <Textarea
              id="notes"
              placeholder="Any other relevant information about symptoms, progression, etc."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-4">
        <Button variant="outline" className="flex-1 bg-transparent" onClick={() => router.back()} disabled={isSaving}>
          Cancel
        </Button>
        <Button className="flex-1" onClick={handleSave} disabled={isSaving}>
          {isSaving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            "Save Episode"
          )}
        </Button>
      </div>
    </div>
  )
}

export default function NewHealthEpisodePage() {
  return (
    <Suspense fallback={
      <div className="container mx-auto max-w-4xl p-4 md:p-6 space-y-6">
        <div className="space-y-4">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    }>
      <NewHealthEpisodePageContent />
    </Suspense>
  )
}
