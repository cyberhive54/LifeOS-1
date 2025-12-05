"use client"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { useToast } from "@/hooks/use-toast"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"

type TimeWindows = {
  sleep_target_start: string | null
  sleep_target_wake: string | null
  breakfast_window_start: string | null
  breakfast_window_end: string | null
  lunch_window_start: string | null
  lunch_window_end: string | null
  dinner_window_start: string | null
  dinner_window_end: string | null
  morning_brush_before: string | null
  night_brush_after: string | null
  exercise_window_1_start: string | null
  exercise_window_1_end: string | null
  exercise_window_2_start: string | null
  exercise_window_2_end: string | null
}

type DigitalSettings = {
  slot_alignment: string
  default_wake_time: string | null
}

type LifeScoreWeights = {
  sleep_weight: number
  digital_weight: number
  physical_weight: number
  study_weight: number
  mood_weight: number
  health_weight: number
}

type UserSettings = {
  timeWindows: TimeWindows
  digitalSettings: DigitalSettings
  lifeScoreWeights: LifeScoreWeights
}

const DEFAULT_SETTINGS: UserSettings = {
  timeWindows: {
    sleep_target_start: null,
    sleep_target_wake: null,
    breakfast_window_start: null,
    breakfast_window_end: null,
    lunch_window_start: null,
    lunch_window_end: null,
    dinner_window_start: null,
    dinner_window_end: null,
    morning_brush_before: null,
    night_brush_after: null,
    exercise_window_1_start: null,
    exercise_window_1_end: null,
    exercise_window_2_start: null,
    exercise_window_2_end: null,
  },
  digitalSettings: {
    slot_alignment: "wake-based",
    default_wake_time: "07:00:00",
  },
  lifeScoreWeights: {
    sleep_weight: 20,
    digital_weight: 25,
    physical_weight: 20,
    study_weight: 15,
    mood_weight: 10,
    health_weight: 10,
  },
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<UserSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()
  const supabase = createBrowserClient()

  useEffect(() => {
    fetchSettings()
  }, [])

  async function fetchSettings() {
    try {
      setLoading(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        toast({
          title: "Authentication Required",
          description: "Please log in to access settings",
          variant: "destructive",
        })
        return
      }

      // Fetch from all three settings tables
      const [timeWindowsRes, digitalSettingsRes, lifeScoreWeightsRes] = await Promise.all([
        supabase.from("time_windows").select("*").eq("user_id", user.id).single(),
        supabase.from("digital_settings").select("*").eq("user_id", user.id).single(),
        supabase.from("life_score_weights").select("*").eq("user_id", user.id).single(),
      ])

      // Handle each table's data or use defaults
      const timeWindows =
        timeWindowsRes.error && timeWindowsRes.error.code === "PGRST116"
          ? DEFAULT_SETTINGS.timeWindows
          : (timeWindowsRes.data as TimeWindows)

      const digitalSettings =
        digitalSettingsRes.error && digitalSettingsRes.error.code === "PGRST116"
          ? DEFAULT_SETTINGS.digitalSettings
          : (digitalSettingsRes.data as DigitalSettings)

      const lifeScoreWeights =
        lifeScoreWeightsRes.error && lifeScoreWeightsRes.error.code === "PGRST116"
          ? DEFAULT_SETTINGS.lifeScoreWeights
          : (lifeScoreWeightsRes.data as LifeScoreWeights)

      // Check for actual errors (not just missing rows)
      if (timeWindowsRes.error && timeWindowsRes.error.code !== "PGRST116") {
        throw timeWindowsRes.error
      }
      if (digitalSettingsRes.error && digitalSettingsRes.error.code !== "PGRST116") {
        throw digitalSettingsRes.error
      }
      if (lifeScoreWeightsRes.error && lifeScoreWeightsRes.error.code !== "PGRST116") {
        throw lifeScoreWeightsRes.error
      }

      setSettings({
        timeWindows,
        digitalSettings,
        lifeScoreWeights,
      })
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  async function saveTimeWindows(updates: Partial<TimeWindows>) {
    try {
      setSaving(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const { error } = await supabase.from("time_windows").upsert(
        {
          user_id: user.id,
          ...settings?.timeWindows,
          ...updates,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      )

      if (error) throw error

      setSettings({
        ...settings!,
        timeWindows: { ...settings!.timeWindows, ...updates },
      })

      toast({
        title: "Success",
        description: "Time windows saved successfully",
      })
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  async function saveDigitalSettings(updates: Partial<DigitalSettings>) {
    try {
      setSaving(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const { error } = await supabase.from("digital_settings").upsert(
        {
          user_id: user.id,
          ...settings?.digitalSettings,
          ...updates,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      )

      if (error) throw error

      setSettings({
        ...settings!,
        digitalSettings: { ...settings!.digitalSettings, ...updates },
      })

      toast({
        title: "Success",
        description: "Digital settings saved successfully",
      })
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  async function saveLifeScoreWeights(updates: Partial<LifeScoreWeights>) {
    try {
      setSaving(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const { error } = await supabase.from("life_score_weights").upsert(
        {
          user_id: user.id,
          ...settings?.lifeScoreWeights,
          ...updates,
          last_updated: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      )

      if (error) throw error

      setSettings({
        ...settings!,
        lifeScoreWeights: { ...settings!.lifeScoreWeights, ...updates },
      })

      toast({
        title: "Success",
        description: "Life score weights saved successfully",
      })
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto p-4 md:p-6">
        <div className="text-center text-muted-foreground">Loading settings...</div>
      </div>
    )
  }

  if (!settings) {
    return (
      <div className="container mx-auto p-4 md:p-6">
        <div className="text-center text-muted-foreground">Failed to load settings</div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Customize your LifeOS experience</p>
      </div>

      <Tabs defaultValue="time-windows" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="time-windows">Time Windows</TabsTrigger>
          <TabsTrigger value="digital">Digital Tracking</TabsTrigger>
          <TabsTrigger value="life-score">Life Score</TabsTrigger>
        </TabsList>

        <TabsContent value="time-windows" className="space-y-4">
          <TimeWindowsSettings settings={settings.timeWindows} onSave={saveTimeWindows} saving={saving} />
        </TabsContent>

        <TabsContent value="digital" className="space-y-4">
          <DigitalSettingsTab settings={settings.digitalSettings} onSave={saveDigitalSettings} saving={saving} />
        </TabsContent>

        <TabsContent value="life-score" className="space-y-4">
          <LifeScoreSettings settings={settings.lifeScoreWeights} onSave={saveLifeScoreWeights} saving={saving} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function TimeWindowsSettings({
  settings,
  onSave,
  saving,
}: {
  settings: TimeWindows
  onSave: (updates: Partial<TimeWindows>) => Promise<void>
  saving: boolean
}) {
  const [formData, setFormData] = useState({
    sleep_target_start: settings.sleep_target_start || "",
    sleep_target_wake: settings.sleep_target_wake || "",
    breakfast_window_start: settings.breakfast_window_start || "",
    breakfast_window_end: settings.breakfast_window_end || "",
    lunch_window_start: settings.lunch_window_start || "",
    lunch_window_end: settings.lunch_window_end || "",
    dinner_window_start: settings.dinner_window_start || "",
    dinner_window_end: settings.dinner_window_end || "",
    morning_brush_before: settings.morning_brush_before || "",
    night_brush_after: settings.night_brush_after || "",
    exercise_window_1_start: settings.exercise_window_1_start || "",
    exercise_window_1_end: settings.exercise_window_1_end || "",
    exercise_window_2_start: settings.exercise_window_2_start || "",
    exercise_window_2_end: settings.exercise_window_2_end || "",
  })

  function handleSave() {
    onSave(formData)
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Sleep Windows</CardTitle>
          <CardDescription>Define your target sleep and wake times</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="sleep_start">Target Sleep Start Time</Label>
              <Input
                id="sleep_start"
                type="time"
                value={formData.sleep_target_start}
                onChange={(e) => setFormData({ ...formData, sleep_target_start: e.target.value })}
                disabled={saving}
              />
              <p className="text-sm text-muted-foreground">Sleep before this time to be "on time"</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sleep_wake">Target Wake Time</Label>
              <Input
                id="sleep_wake"
                type="time"
                value={formData.sleep_target_wake}
                onChange={(e) => setFormData({ ...formData, sleep_target_wake: e.target.value })}
                disabled={saving}
              />
              <p className="text-sm text-muted-foreground">Wake before this time to be "on time"</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Meal Windows</CardTitle>
          <CardDescription>Define time ranges for each meal to track discipline</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Breakfast Start</Label>
                <Input
                  type="time"
                  value={formData.breakfast_window_start}
                  onChange={(e) => setFormData({ ...formData, breakfast_window_start: e.target.value })}
                  disabled={saving}
                />
              </div>
              <div className="space-y-2">
                <Label>Breakfast End</Label>
                <Input
                  type="time"
                  value={formData.breakfast_window_end}
                  onChange={(e) => setFormData({ ...formData, breakfast_window_end: e.target.value })}
                  disabled={saving}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Lunch Start</Label>
                <Input
                  type="time"
                  value={formData.lunch_window_start}
                  onChange={(e) => setFormData({ ...formData, lunch_window_start: e.target.value })}
                  disabled={saving}
                />
              </div>
              <div className="space-y-2">
                <Label>Lunch End</Label>
                <Input
                  type="time"
                  value={formData.lunch_window_end}
                  onChange={(e) => setFormData({ ...formData, lunch_window_end: e.target.value })}
                  disabled={saving}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Dinner Start</Label>
                <Input
                  type="time"
                  value={formData.dinner_window_start}
                  onChange={(e) => setFormData({ ...formData, dinner_window_start: e.target.value })}
                  disabled={saving}
                />
              </div>
              <div className="space-y-2">
                <Label>Dinner End</Label>
                <Input
                  type="time"
                  value={formData.dinner_window_end}
                  onChange={(e) => setFormData({ ...formData, dinner_window_end: e.target.value })}
                  disabled={saving}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Brush & Exercise Windows</CardTitle>
          <CardDescription>Set deadlines and valid time ranges</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Morning Brush Deadline</Label>
              <Input
                type="time"
                value={formData.morning_brush_before}
                onChange={(e) => setFormData({ ...formData, morning_brush_before: e.target.value })}
                disabled={saving}
              />
              <p className="text-sm text-muted-foreground">Latest time for "on time" morning brush</p>
            </div>
            <div className="space-y-2">
              <Label>Night Brush Earliest</Label>
              <Input
                type="time"
                value={formData.night_brush_after}
                onChange={(e) => setFormData({ ...formData, night_brush_after: e.target.value })}
                disabled={saving}
              />
              <p className="text-sm text-muted-foreground">Earliest time for "on time" night brush</p>
            </div>
          </div>

          <Separator />

          <div>
            <Label className="mb-2 block">Exercise Windows (optional two ranges)</Label>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm">Window 1 Start</Label>
                  <Input
                    type="time"
                    value={formData.exercise_window_1_start}
                    onChange={(e) => setFormData({ ...formData, exercise_window_1_start: e.target.value })}
                    disabled={saving}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm">Window 1 End</Label>
                  <Input
                    type="time"
                    value={formData.exercise_window_1_end}
                    onChange={(e) => setFormData({ ...formData, exercise_window_1_end: e.target.value })}
                    disabled={saving}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm">Window 2 Start (optional)</Label>
                  <Input
                    type="time"
                    value={formData.exercise_window_2_start}
                    onChange={(e) => setFormData({ ...formData, exercise_window_2_start: e.target.value })}
                    disabled={saving}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm">Window 2 End (optional)</Label>
                  <Input
                    type="time"
                    value={formData.exercise_window_2_end}
                    onChange={(e) => setFormData({ ...formData, exercise_window_2_end: e.target.value })}
                    disabled={saving}
                  />
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? "Saving..." : "Save Time Windows"}
        </Button>
      </div>
    </>
  )
}

function DigitalSettingsTab({
  settings,
  onSave,
  saving,
}: {
  settings: DigitalSettings
  onSave: (updates: Partial<DigitalSettings>) => Promise<void>
  saving: boolean
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Digital Tracking Settings</CardTitle>
        <CardDescription>Configure Android and PC tracking options</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="slot_mode">Android Slot Alignment</Label>
          <Select
            value={settings.slot_alignment}
            onValueChange={(value) => onSave({ slot_alignment: value })}
            disabled={saving}
          >
            <SelectTrigger id="slot_mode">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="wake-based">Wake-based (Mode B)</SelectItem>
              <SelectItem value="fixed">Fixed Midnight (Mode A)</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-sm text-muted-foreground">How to calculate the 24-hour time slots for Android usage</p>
        </div>

        {settings.slot_alignment === "wake-based" && (
          <div className="space-y-2">
            <Label htmlFor="default_wake">Default Wake Time (for calculations)</Label>
            <Input
              id="default_wake"
              type="time"
              value={settings.default_wake_time || "07:00"}
              onChange={(e) => onSave({ default_wake_time: e.target.value })}
              disabled={saving}
            />
            <p className="text-sm text-muted-foreground">Used when actual wake time is not logged</p>
          </div>
        )}

        <Separator />

        <div>
          <h3 className="font-medium mb-2">PC Category Rules</h3>
          <p className="text-sm text-muted-foreground mb-4">Manage app/domain → category mappings for PC sessions</p>
          <p className="text-sm text-muted-foreground">
            Category rules management coming soon. Default categories: coding, study, entertainment, social, gaming,
            utility, tests, forms, notes
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

function LifeScoreSettings({
  settings,
  onSave,
  saving,
}: {
  settings: LifeScoreWeights
  onSave: (updates: Partial<LifeScoreWeights>) => Promise<void>
  saving: boolean
}) {
  const [weights, setWeights] = useState({
    sleep_weight: settings.sleep_weight,
    digital_weight: settings.digital_weight,
    physical_weight: settings.physical_weight,
    study_weight: settings.study_weight,
    mood_weight: settings.mood_weight,
    health_weight: settings.health_weight,
  })

  const total = Object.values(weights).reduce((sum, w) => sum + w, 0)
  const isValid = Math.abs(total - 100) < 0.01

  function handleSave() {
    if (!isValid) {
      return
    }
    onSave(weights)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Life Score Weights</CardTitle>
        <CardDescription>Customize how different aspects contribute to your overall life score</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <WeightSlider
            label="Sleep Quality"
            value={weights.sleep_weight}
            onChange={(value) => setWeights({ ...weights, sleep_weight: value })}
            disabled={saving}
          />
          <WeightSlider
            label="Digital Balance"
            value={weights.digital_weight}
            onChange={(value) => setWeights({ ...weights, digital_weight: value })}
            disabled={saving}
          />
          <WeightSlider
            label="Physical Activity"
            value={weights.physical_weight}
            onChange={(value) => setWeights({ ...weights, physical_weight: value })}
            disabled={saving}
          />
          <WeightSlider
            label="Study & Productivity"
            value={weights.study_weight}
            onChange={(value) => setWeights({ ...weights, study_weight: value })}
            disabled={saving}
          />
          <WeightSlider
            label="Mood & Mental Health"
            value={weights.mood_weight}
            onChange={(value) => setWeights({ ...weights, mood_weight: value })}
            disabled={saving}
          />
          <WeightSlider
            label="Health Episodes"
            value={weights.health_weight}
            onChange={(value) => setWeights({ ...weights, health_weight: value })}
            disabled={saving}
          />
        </div>

        <Separator />

        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-sm font-medium">Total Weight</p>
            <p className="text-xs text-muted-foreground">Must equal 100%</p>
          </div>
          <Badge variant={isValid ? "default" : "destructive"}>{total.toFixed(1)}%</Badge>
        </div>

        <Button onClick={handleSave} disabled={saving || !isValid} className="w-full">
          {saving ? "Saving..." : "Save Life Score Weights"}
        </Button>
      </CardContent>
    </Card>
  )
}

function WeightSlider({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  disabled: boolean
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        <span className="text-sm font-medium">{value}%</span>
      </div>
      <Slider
        value={[value]}
        onValueChange={([v]) => onChange(v)}
        min={0}
        max={50}
        step={1}
        disabled={disabled}
        className="w-full"
      />
    </div>
  )
}
