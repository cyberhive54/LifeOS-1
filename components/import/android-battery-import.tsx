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

type BatteryData = {
  date: string
  slots: {
    index: number
    battery_start: number
    battery_end: number
    battery_drop: number
    screen_on_minutes: number
    top_apps: {
      app_name: string
      screen_minutes: number
      background_minutes: number
      battery_percent: number
    }[]
  }[]
}

export function AndroidBatteryImport() {
  const [jsonInput, setJsonInput] = useState("")
  const [isValidating, setIsValidating] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [validationResult, setValidationResult] = useState<{
    valid: boolean
    data?: BatteryData
    error?: string
    summary?: string
  } | null>(null)
  const { toast } = useToast()
  const supabase = createClient()

  const validateJSON = () => {
    setIsValidating(true)
    try {
      const data = JSON.parse(jsonInput) as BatteryData

      if (!data.date || !data.slots || !Array.isArray(data.slots)) {
        throw new Error("Invalid format: Missing date or slots array")
      }

      const summary = `Date: ${data.date} | Slots: ${data.slots.length} | Total apps: ${data.slots.reduce((sum, slot) => sum + slot.top_apps.length, 0)}`

      setValidationResult({ valid: true, data, summary })
      toast({
        title: "Valid JSON",
        description: "Battery data is valid and ready to import",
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

      // Get or create life_day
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
          .insert({ user_id: user.id, date: importData.date })
          .select()
          .single()

        if (dayError) throw dayError
        lifeDayId = newDay.id
      }

      // Import battery slots
      for (const slot of importData.slots) {
        const { data: batterySlot, error: slotError } = await supabase
          .from("android_battery_slots")
          .upsert(
            {
              user_id: user.id,
              life_day_id: lifeDayId,
              slot_index: slot.index,
              battery_start_percent: slot.battery_start,
              battery_end_percent: slot.battery_end,
              battery_drop_percent: slot.battery_drop,
              screen_on_minutes: slot.screen_on_minutes,
            },
            {
              onConflict: "life_day_id,slot_index",
            },
          )
          .select()
          .single()

        if (slotError) throw slotError

        // Import top apps for this slot
        for (const app of slot.top_apps) {
          await supabase.from("battery_slot_apps").upsert({
            user_id: user.id,
            battery_slot_id: batterySlot.id,
            app_name: app.app_name,
            screen_minutes: app.screen_minutes,
            background_minutes: app.background_minutes,
            battery_percent_used: app.battery_percent,
          })
        }
      }

      toast({
        title: "Import successful",
        description: `Imported ${importData.slots.length} battery slots`,
      })

      setJsonInput("")
      setValidationResult(null)
    } catch (error) {
      console.error("[v0] Import error:", error)
      toast({
        variant: "destructive",
        title: "Import failed",
        description: error instanceof Error ? error.message : "Failed to import battery data",
      })
    } finally {
      setIsImporting(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Battery Import</CardTitle>
          <CardDescription>Import Android battery data with 12 x 2-hour slots and top consuming apps</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="battery-json">JSON Data</Label>
            <Textarea
              id="battery-json"
              placeholder='{"date": "2025-01-01", "slots": [...]}'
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
                  <h4 className="font-semibold mb-1">Understanding Battery Slots</h4>
                  <p className="text-muted-foreground">
                    Battery data is tracked in <strong>12 two-hour slots</strong> (index 0-11), where each slot
                    represents a 2-hour period.
                  </p>
                  <ul className="list-disc list-inside mt-2 space-y-1 text-muted-foreground ml-2">
                    <li>
                      <strong>Slot 0:</strong> 00:00-02:00 (midnight to 2 AM)
                    </li>
                    <li>
                      <strong>Slot 1:</strong> 02:00-04:00 (2 AM to 4 AM)
                    </li>
                    <li>
                      <strong>Slot 4:</strong> 08:00-10:00 (8 AM to 10 AM)
                    </li>
                    <li>
                      <strong>Slot 6:</strong> 12:00-14:00 (noon to 2 PM)
                    </li>
                    <li>
                      <strong>Slot 11:</strong> 22:00-00:00 (10 PM to midnight)
                    </li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-1">Battery Slot Fields</h4>
                  <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-2">
                    <li>
                      <strong>battery_start:</strong> Battery percentage at the start of this 2-hour slot (0-100)
                    </li>
                    <li>
                      <strong>battery_end:</strong> Battery percentage at the end of this slot (0-100)
                    </li>
                    <li>
                      <strong>battery_drop:</strong> How much battery was consumed during this slot (start - end)
                    </li>
                    <li>
                      <strong>screen_on_minutes:</strong> Total minutes the screen was on during this slot
                    </li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-1">Top Battery Consuming Apps</h4>
                  <p className="text-muted-foreground">
                    Each slot can include <strong>5-6 top apps</strong> that consumed the most battery during that
                    2-hour period.
                  </p>
                  <ul className="list-disc list-inside mt-2 space-y-1 text-muted-foreground ml-2">
                    <li>
                      <strong>app_name:</strong> Name of the app (e.g., "Chrome", "YouTube")
                    </li>
                    <li>
                      <strong>screen_minutes:</strong> Minutes this app was on screen during the slot
                    </li>
                    <li>
                      <strong>background_minutes:</strong> Minutes this app ran in background
                    </li>
                    <li>
                      <strong>battery_percent:</strong> Percentage of battery this app consumed (0-100)
                    </li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-1">Adding Multiple Slots</h4>
                  <p className="text-muted-foreground">
                    The <code className="bg-muted px-1 rounded">slots</code> array should contain up to 12 entries (one
                    for each 2-hour period). Only include slots where battery data is available.
                  </p>
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>

          <pre className="overflow-x-auto rounded-lg bg-muted p-4 text-xs">
            {`{
  "date": "2025-01-15",
  "slots": [
    {
      "index": 0,
      "battery_start": 100,
      "battery_end": 95,
      "battery_drop": 5,
      "screen_on_minutes": 45,
      "top_apps": [
        {
          "app_name": "Chrome",
          "screen_minutes": 30,
          "background_minutes": 5,
          "battery_percent": 2.5
        },
        {
          "app_name": "YouTube",
          "screen_minutes": 15,
          "background_minutes": 0,
          "battery_percent": 1.8
        }
      ]
    },
    {
      "index": 4,
      "battery_start": 95,
      "battery_end": 82,
      "battery_drop": 13,
      "screen_on_minutes": 95,
      "top_apps": [
        {
          "app_name": "Instagram",
          "screen_minutes": 40,
          "background_minutes": 10,
          "battery_percent": 5.5
        },
        {
          "app_name": "WhatsApp",
          "screen_minutes": 25,
          "background_minutes": 30,
          "battery_percent": 3.2
        },
        {
          "app_name": "Chrome",
          "screen_minutes": 30,
          "background_minutes": 0,
          "battery_percent": 2.8
        }
      ]
    }
  ]
}`}
          </pre>
        </CardContent>
      </Card>
    </div>
  )
}
