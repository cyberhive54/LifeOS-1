"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, CheckCircle2, AlertCircle, ChevronDown } from "lucide-react"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

type PCSession = {
  device: string
  device_name: string
  sessions: {
    source: string
    app_name: string
    domain?: string
    url?: string
    category: string
    start: string
    end: string
    duration_minutes: number
  }[]
}

export function PCImport() {
  const [jsonInput, setJsonInput] = useState("")
  const [isValidating, setIsValidating] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [validationResult, setValidationResult] = useState<{
    valid: boolean
    data?: PCSession
    error?: string
    summary?: string
  } | null>(null)
  const { toast } = useToast()
  const supabase = createClient()

  const validateJSON = () => {
    setIsValidating(true)
    try {
      const data = JSON.parse(jsonInput) as PCSession

      if (!data.device || !data.sessions || !Array.isArray(data.sessions)) {
        throw new Error("Invalid format: Missing device or sessions array")
      }

      // Calculate summary
      const totalMinutes = data.sessions.reduce((sum, s) => sum + s.duration_minutes, 0)
      const categories = new Set(data.sessions.map((s) => s.category))
      const summary = `Device: ${data.device_name} | Sessions: ${data.sessions.length} | Total: ${totalMinutes} min | Categories: ${categories.size}`

      setValidationResult({ valid: true, data, summary })
      toast({
        title: "Valid JSON",
        description: "PC session data is valid and ready to import",
      })
    } catch (error) {
      setValidationResult({
        valid: false,
        error: error instanceof Error ? error.message : "Invalid JSON format",
      })
      toast({
        variant: "destructive",
        title: "Invalid JSON",
        description: error instanceof Error ? error.message : "Please check your JSON format",
      })
    } finally {
      setIsValidating(false)
    }
  }

  const handleImport = async () => {
    if (!validationResult?.valid || !validationResult.data) return

    setIsImporting(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const importData = validationResult.data

      // Group sessions by date and import
      const sessionsByDate = new Map<string, typeof importData.sessions>()

      for (const session of importData.sessions) {
        const date = new Date(session.start).toISOString().split("T")[0]
        if (!sessionsByDate.has(date)) {
          sessionsByDate.set(date, [])
        }
        sessionsByDate.get(date)!.push(session)
      }

      for (const [date, sessions] of sessionsByDate.entries()) {
        // Get or create life_day
        let lifeDayId: string | undefined
        const { data: existingDay } = await supabase
          .from("life_days")
          .select("id")
          .eq("user_id", user.id)
          .eq("date", date)
          .single()

        if (existingDay) {
          lifeDayId = existingDay.id
        } else {
          const { data: newDay } = await supabase.from("life_days").insert({ user_id: user.id, date }).select().single()

          lifeDayId = newDay?.id
        }

        // Import sessions
        for (const session of sessions) {
          await supabase.from("pc_sessions").insert({
            user_id: user.id,
            life_day_id: lifeDayId,
            device_name: importData.device_name,
            source: session.source,
            app_name: session.app_name,
            domain: session.domain || null,
            url: session.url || null,
            category: session.category,
            start_time: session.start,
            end_time: session.end,
            duration_minutes: session.duration_minutes,
          })
        }

        // Update life_day with PC total
        if (lifeDayId) {
          const totalPCMinutes = sessions.reduce((sum, s) => sum + s.duration_minutes, 0)
          await supabase.from("life_days").update({ pc_total_minutes: totalPCMinutes }).eq("id", lifeDayId)
        }
      }

      toast({
        title: "Import successful",
        description: `Imported ${importData.sessions.length} PC sessions across ${sessionsByDate.size} day(s)`,
      })

      setJsonInput("")
      setValidationResult(null)
    } catch (error) {
      console.error("[v0] Import error:", error)
      toast({
        variant: "destructive",
        title: "Import failed",
        description: error instanceof Error ? error.message : "Failed to import PC data",
      })
    } finally {
      setIsImporting(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>PC Import (StayFree)</CardTitle>
          <CardDescription>
            Import PC usage sessions from StayFree export with app names, domains, and categories
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pc-json">JSON Data</Label>
            <Textarea
              id="pc-json"
              placeholder='{"device": "pc", "device_name": "Home-PC", "sessions": [...]}'
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              rows={12}
              className="font-mono text-sm"
            />
          </div>

          {validationResult && (
            <Alert variant={validationResult.valid ? "default" : "destructive"}>
              {validationResult.valid ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
              <AlertDescription>
                {validationResult.valid ? validationResult.summary : validationResult.error}
              </AlertDescription>
            </Alert>
          )}

          <div className="flex gap-2">
            <Button
              onClick={validateJSON}
              disabled={!jsonInput || isValidating}
              variant="outline"
              className="flex-1 bg-transparent"
            >
              {isValidating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Validating...
                </>
              ) : (
                "Validate JSON"
              )}
            </Button>
            <Button onClick={handleImport} disabled={!validationResult?.valid || isImporting} className="flex-1">
              {isImporting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Importing...
                </>
              ) : (
                "Import Data"
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>JSON Format Example</CardTitle>
        </CardHeader>
        <CardContent>
          <Collapsible>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" className="w-full justify-between mb-4">
                <span className="font-medium">Show Detailed Format Explanation</span>
                <ChevronDown className="h-4 w-4" />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-4">
              <div className="space-y-3 text-sm">
                <div>
                  <h4 className="font-semibold mb-1">Understanding PC Sessions</h4>
                  <p className="text-muted-foreground">
                    PC usage is tracked as <strong>individual sessions</strong>, where each session represents
                    continuous usage of an app or website.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold mb-1">Session Fields</h4>
                  <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-2">
                    <li>
                      <strong>source:</strong> Data source, typically "stayfree" for StayFree exports
                    </li>
                    <li>
                      <strong>app_name:</strong> Application name (e.g., "Chrome", "VS Code", "Spotify")
                    </li>
                    <li>
                      <strong>domain:</strong> Website domain if browser-based (e.g., "youtube.com"), null for apps
                    </li>
                    <li>
                      <strong>url:</strong> Full URL if available, null otherwise
                    </li>
                    <li>
                      <strong>category:</strong> Activity category (see below)
                    </li>
                    <li>
                      <strong>start:</strong> Session start time in ISO 8601 format
                    </li>
                    <li>
                      <strong>end:</strong> Session end time in ISO 8601 format
                    </li>
                    <li>
                      <strong>duration_minutes:</strong> Session duration in minutes
                    </li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-1">Available Categories</h4>
                  <p className="text-muted-foreground">Categorize your PC usage to track productivity vs leisure:</p>
                  <ul className="list-disc list-inside mt-2 space-y-1 text-muted-foreground ml-2">
                    <li>
                      <strong>coding:</strong> IDEs, code editors, GitHub, StackOverflow
                    </li>
                    <li>
                      <strong>study:</strong> Educational sites, online courses, documentation
                    </li>
                    <li>
                      <strong>entertainment:</strong> YouTube, Netflix, gaming, social media
                    </li>
                    <li>
                      <strong>social:</strong> Facebook, Twitter, Reddit, Discord
                    </li>
                    <li>
                      <strong>gaming:</strong> Steam, Epic Games, game applications
                    </li>
                    <li>
                      <strong>utility:</strong> File managers, system tools, email clients
                    </li>
                    <li>
                      <strong>tests:</strong> Online exams, assessment platforms
                    </li>
                    <li>
                      <strong>forms:</strong> Google Forms, surveys
                    </li>
                    <li>
                      <strong>notes:</strong> Note-taking apps like Notion, Evernote
                    </li>
                  </ul>
                  <p className="text-muted-foreground mt-2">
                    <strong>Tip:</strong> Configure category rules in Settings to automatically categorize domains and
                    apps.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold mb-1">Adding Multiple Sessions</h4>
                  <p className="text-muted-foreground">
                    The <code className="bg-muted px-1 rounded">sessions</code> array can contain any number of
                    sessions. Sessions spanning multiple days will be automatically split by date.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold mb-1">Device Information</h4>
                  <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-2">
                    <li>
                      <strong>device:</strong> Must be "pc" for desktop/laptop tracking
                    </li>
                    <li>
                      <strong>device_name:</strong> Friendly name for your device (e.g., "Work-Laptop", "Home-PC")
                    </li>
                  </ul>
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>

          <pre className="overflow-x-auto rounded-lg bg-muted p-4 text-xs">
            {`{
  "device": "pc",
  "device_name": "Home-PC",
  "sessions": [
    {
      "source": "stayfree",
      "app_name": "Chrome",
      "domain": "youtube.com",
      "url": "https://youtube.com/watch?v=abc123",
      "category": "entertainment",
      "start": "2025-01-15T09:30:00Z",
      "end": "2025-01-15T10:15:00Z",
      "duration_minutes": 45
    },
    {
      "source": "stayfree",
      "app_name": "VS Code",
      "domain": null,
      "url": null,
      "category": "coding",
      "start": "2025-01-15T10:30:00Z",
      "end": "2025-01-15T12:00:00Z",
      "duration_minutes": 90
    },
    {
      "source": "stayfree",
      "app_name": "Chrome",
      "domain": "leetcode.com",
      "url": "https://leetcode.com/problems/two-sum",
      "category": "study",
      "start": "2025-01-15T14:00:00Z",
      "end": "2025-01-15T15:30:00Z",
      "duration_minutes": 90
    },
    {
      "source": "stayfree",
      "app_name": "Spotify",
      "domain": null,
      "url": null,
      "category": "entertainment",
      "start": "2025-01-15T16:00:00Z",
      "end": "2025-01-15T17:00:00Z",
      "duration_minutes": 60
    }
  ]
}`}
          </pre>
        </CardContent>
      </Card>
    </div>
  )
}
