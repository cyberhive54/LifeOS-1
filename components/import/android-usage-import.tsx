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

type AndroidUsageData = {
  date: string
  apps: {
    name: string
    slots: {
      index: number
      screen_minutes: number
      opens: number
      notifications: number
    }[]
    total_screen_minutes: number
    total_opens: number
    total_notifications: number
    data_usage?: {
      wifi_mb: number
      mobile_mb: number
    }
  }[]
}

export function AndroidUsageImport() {
  const [jsonInput, setJsonInput] = useState("")
  const [isValidating, setIsValidating] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [validationResult, setValidationResult] = useState<{
    valid: boolean
    data?: AndroidUsageData
    error?: string
    summary?: string
  } | null>(null)
  const { toast } = useToast()
  const supabase = createClient()

  const validateJSON = () => {
    setIsValidating(true)
    try {
      const data = JSON.parse(jsonInput) as AndroidUsageData

      // Validate structure
      if (!data.date || !data.apps || !Array.isArray(data.apps)) {
        throw new Error("Invalid format: Missing date or apps array")
      }

      // Generate summary
      const summary = `Date: ${data.date} | Apps: ${data.apps.length} | Total slots: ${data.apps.reduce((sum, app) => sum + app.slots.length, 0)}`

      setValidationResult({
        valid: true,
        data,
        summary,
      })

      toast({
        title: "Valid JSON",
        description: "Data structure is valid and ready to import",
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

      // Create or get life_day
      let lifeDayId: string
      const { data: existingDay } = await supabase
        .from("life_days")
        .select("id")
        .eq("user_id", user.id)
        .eq("date", importData.date)
        .single()

      if (existingDay) {
        lifeDayId = existingDay.id
      } else {
        const { data: newDay, error: dayError } = await supabase
          .from("life_days")
          .insert({
            user_id: user.id,
            date: importData.date,
          })
          .select()
          .single()

        if (dayError) throw dayError
        lifeDayId = newDay.id
      }

      // Import apps and data
      for (const app of importData.apps) {
        // Get or create tracked app and obtain its app_id
        let appId: string
        
        // Check if app is already tracked
        const { data: trackedApp } = await supabase
          .from("android_tracked_apps")
          .select("id")
          .eq("user_id", user.id)
          .eq("app_name", app.name)
          .single()

        if (trackedApp) {
          appId = trackedApp.id
        } else {
          // Create new tracked app and get its id
          const { data: newApp, error: insertError } = await supabase
            .from("android_tracked_apps")
            .insert({
              user_id: user.id,
              app_name: app.name,
            })
            .select("id")
            .single()

          if (insertError) {
            console.error(`[v0] Error creating tracked app ${app.name}:`, insertError)
            throw new Error(`Failed to create tracked app: ${app.name}`)
          }

          if (!newApp) {
            throw new Error(`Failed to retrieve app_id for: ${app.name}`)
          }

          appId = newApp.id
        }

        // Import slots using app_id
        for (const slot of app.slots) {
          const { error: slotError } = await supabase.from("android_usage_slots").upsert(
            {
              user_id: user.id,
              life_day_id: lifeDayId,
              app_id: appId,
              slot_index: slot.index,
              screen_minutes: slot.screen_minutes,
              opens: slot.opens,
              notifications: slot.notifications,
            },
            {
              onConflict: "life_day_id,app_id,slot_index",
            },
          )

          if (slotError) {
            console.error(`[v0] Error importing slot for ${app.name}:`, slotError)
            throw slotError
          }
        }

        // Import daily totals using app_id
        const { error: totalsError } = await supabase.from("android_daily_totals").upsert(
          {
            user_id: user.id,
            life_day_id: lifeDayId,
            app_id: appId,
            raw_screen_minutes: app.total_screen_minutes,
            raw_opens: app.total_opens,
            raw_notifications: app.total_notifications,
            adjusted_screen_minutes: app.total_screen_minutes,
            adjusted_opens: app.total_opens,
            adjusted_notifications: app.total_notifications,
          },
          {
            onConflict: "life_day_id,app_id",
          },
        )

        if (totalsError) {
          console.error(`[v0] Error importing daily totals for ${app.name}:`, totalsError)
          throw totalsError
        }

        // Import data usage if present using app_id
        if (app.data_usage) {
          const { error: dataError } = await supabase.from("android_data_usage").upsert(
            {
              user_id: user.id,
              life_day_id: lifeDayId,
              app_id: appId,
              wifi_mb: app.data_usage.wifi_mb,
              mobile_mb: app.data_usage.mobile_mb,
            },
            {
              onConflict: "life_day_id,app_id",
            },
          )

          if (dataError) {
            console.error(`[v0] Error importing data usage for ${app.name}:`, dataError)
            throw dataError
          }
        }
      }

      // Update life_day with android totals
      const totalAndroidMinutes = importData.apps.reduce((sum, app) => sum + app.total_screen_minutes, 0)
      await supabase.from("life_days").update({ android_total_minutes: totalAndroidMinutes }).eq("id", lifeDayId)

      toast({
        title: "Import successful",
        description: `Imported data for ${importData.apps.length} apps`,
      })

      setJsonInput("")
      setValidationResult(null)
    } catch (error) {
      console.error("[v0] Import error:", error)
      toast({
        variant: "destructive",
        title: "Import failed",
        description: error instanceof Error ? error.message : "Failed to import data",
      })
    } finally {
      setIsImporting(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Android Usage Import</CardTitle>
          <CardDescription>
            Import Android app usage data including screen time, opens, and notifications
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="android-json">JSON Data</Label>
            <Textarea
              id="android-json"
              placeholder='{"date": "2025-01-01", "apps": [...]}'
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
                  <h4 className="font-semibold mb-1">Understanding Slots and Indexes</h4>
                  <p className="text-muted-foreground">
                    Android usage is tracked in <strong>24 hourly slots</strong> (index 0-23), where each slot
                    represents one hour of the day.
                  </p>
                  <ul className="list-disc list-inside mt-2 space-y-1 text-muted-foreground ml-2">
                    <li>
                      <strong>Slot 0:</strong> 00:00-01:00 (midnight to 1 AM)
                    </li>
                    <li>
                      <strong>Slot 1:</strong> 01:00-02:00 (1 AM to 2 AM)
                    </li>
                    <li>
                      <strong>Slot 8:</strong> 08:00-09:00 (8 AM to 9 AM)
                    </li>
                    <li>
                      <strong>Slot 12:</strong> 12:00-13:00 (noon to 1 PM)
                    </li>
                    <li>
                      <strong>Slot 23:</strong> 23:00-00:00 (11 PM to midnight)
                    </li>
                  </ul>
                  <p className="text-muted-foreground mt-2">
                    <strong>Note:</strong> Slots can be wake-based (relative to when you wake up) or fixed
                    midnight-based. Configure this in Settings.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold mb-1">Adding Multiple Apps</h4>
                  <p className="text-muted-foreground">
                    The <code className="bg-muted px-1 rounded">apps</code> array can contain 15-20 tracked apps. Each
                    app object includes:
                  </p>
                  <ul className="list-disc list-inside mt-2 space-y-1 text-muted-foreground ml-2">
                    <li>
                      <strong>name:</strong> App name (e.g., "Chrome", "YouTube", "WhatsApp")
                    </li>
                    <li>
                      <strong>slots:</strong> Array of slot objects for each hour the app was used
                    </li>
                    <li>
                      <strong>total_screen_minutes:</strong> Sum of all screen time across all slots
                    </li>
                    <li>
                      <strong>total_opens:</strong> Total number of times app was opened
                    </li>
                    <li>
                      <strong>total_notifications:</strong> Total notifications received
                    </li>
                    <li>
                      <strong>data_usage:</strong> Optional WiFi and mobile data usage in MB
                    </li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-1">The "OTHERS" App</h4>
                  <p className="text-muted-foreground">
                    Create an app entry with <code className="bg-muted px-1 rounded">name: "OTHERS"</code> to track all
                    apps that aren't individually tracked. This helps capture total phone usage.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold mb-1">Field Explanations</h4>
                  <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-2">
                    <li>
                      <strong>screen_minutes:</strong> Minutes the app was actively on screen during this slot
                    </li>
                    <li>
                      <strong>opens:</strong> Number of times the app was opened during this slot
                    </li>
                    <li>
                      <strong>notifications:</strong> Number of notifications received during this slot
                    </li>
                    <li>
                      <strong>wifi_mb:</strong> Data used via WiFi in megabytes
                    </li>
                    <li>
                      <strong>mobile_mb:</strong> Data used via mobile network in megabytes
                    </li>
                  </ul>
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>

          <pre className="overflow-x-auto rounded-lg bg-muted p-4 text-xs">
            {`{
  "date": "2025-01-15",
  "apps": [
    {
      "name": "Chrome",
      "slots": [
        { "index": 0, "screen_minutes": 15, "opens": 3, "notifications": 0 },
        { "index": 8, "screen_minutes": 45, "opens": 12, "notifications": 2 },
        { "index": 14, "screen_minutes": 30, "opens": 8, "notifications": 1 }
      ],
      "total_screen_minutes": 120,
      "total_opens": 25,
      "total_notifications": 5,
      "data_usage": {
        "wifi_mb": 150.5,
        "mobile_mb": 25.3
      }
    },
    {
      "name": "YouTube",
      "slots": [
        { "index": 19, "screen_minutes": 60, "opens": 5, "notifications": 10 },
        { "index": 20, "screen_minutes": 45, "opens": 3, "notifications": 5 }
      ],
      "total_screen_minutes": 105,
      "total_opens": 8,
      "total_notifications": 15,
      "data_usage": {
        "wifi_mb": 520.8,
        "mobile_mb": 0
      }
    },
    {
      "name": "OTHERS",
      "slots": [
        { "index": 0, "screen_minutes": 5, "opens": 10, "notifications": 15 },
        { "index": 12, "screen_minutes": 20, "opens": 15, "notifications": 25 }
      ],
      "total_screen_minutes": 45,
      "total_opens": 50,
      "total_notifications": 100,
      "data_usage": {
        "wifi_mb": 25.0,
        "mobile_mb": 10.0
      }
    }
  ]
}`}
          </pre>
        </CardContent>
      </Card>
    </div>
  )
}
