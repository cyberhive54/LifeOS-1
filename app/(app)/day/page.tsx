"use client"

import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Skeleton } from "@/components/ui/skeleton"
import { Calendar } from "lucide-react"
import { SleepSection } from "@/components/day/sleep-section"
import { BrushSection } from "@/components/day/brush-section"
import { NoFapSection } from "@/components/day/no-fap-section"
import { StudySection } from "@/components/day/study-section"
import { MealsSection } from "@/components/day/meals-section"
import { ExerciseSection } from "@/components/day/exercise-section"
import { BathSection } from "@/components/day/bath-section"
import { MissingDataModal } from "@/components/day/missing-data-modal"
import { checkMissingDataAlert, getModalStatus } from "@/lib/missing-data-checker"

type LifeDay = {
  id: string
  date: string
  sleep_start: string | null
  sleep_end: string | null
  sleep_hours: number | null
  sleep_on_time: boolean | null
  wake_on_time: boolean | null
  brush_morning_done: boolean
  brush_morning_time: string | null
  brush_morning_on_time: boolean | null
  brush_night_done: boolean
  brush_night_time: string | null
  brush_night_on_time: boolean | null
  no_fap_success: boolean | null
  study_minutes: number
  exercise_total_minutes: number
  bath_total_minutes: number
}

export default function DayPage() {
  const searchParams = useSearchParams()
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split("T")[0])
  const [lifeDayData, setLifeDayData] = useState<LifeDay | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [activeTab, setActiveTab] = useState("basics")
  const [highlightedSection, setHighlightedSection] = useState<string | null>(null)
  const [missingDataAlert, setMissingDataAlert] = useState<any>(null)
  const [showMissingModal, setShowMissingModal] = useState(false)
  const { toast } = useToast()
  const supabase = createClient()

  useEffect(() => {
    const dateParam = searchParams.get("date")
    const tabParam = searchParams.get("tab")
    const sectionParam = searchParams.get("section")

    if (dateParam && dateParam !== "today" && dateParam !== "default") {
      setSelectedDate(dateParam)
    }

    if (tabParam) {
      setActiveTab(tabParam)
    }

    if (sectionParam) {
      setHighlightedSection(sectionParam)
      // Scroll to section after a small delay
      setTimeout(() => scrollToSection(sectionParam), 500)
    }
  }, [searchParams])

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(`section-${sectionId}`)
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" })
      element.classList.add("animate-pulse")
      setTimeout(() => {
        element.classList.remove("animate-pulse")
      }, 2000)
    }
  }

  useEffect(() => {
    loadLifeDayData()
    checkAndShowMissingDataModal()
  }, [selectedDate])

  const checkAndShowMissingDataModal = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const alert = await checkMissingDataAlert(user.id)

      if (alert) {
        const status = getModalStatus(alert.date)
        if (!status.skipped) {
          setMissingDataAlert(alert)
          setShowMissingModal(true)
        }
      }
    } catch (error) {
      console.error("[v0] Error checking missing data:", error)
    }
  }

  const loadLifeDayData = async () => {
    setIsLoading(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from("life_days")
        .select("*")
        .eq("user_id", user.id)
        .eq("date", selectedDate)
        .single()

      if (error && error.code !== "PGRST116") {
        throw error
      }

      setLifeDayData(data || null)
    } catch (error) {
      console.error("[v0] Error loading life day:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load day data",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const saveLifeDay = async (updates: Partial<LifeDay>) => {
    setIsSaving(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      if (lifeDayData?.id) {
        // Update existing
        const { error } = await supabase
          .from("life_days")
          .update({ ...updates, updated_at: new Date().toISOString() })
          .eq("id", lifeDayData.id)

        if (error) throw error
      } else {
        // Insert new
        const { data, error } = await supabase
          .from("life_days")
          .insert({
            user_id: user.id,
            date: selectedDate,
            ...updates,
          })
          .select()
          .single()

        if (error) throw error
        setLifeDayData(data)
      }

      toast({
        title: "Saved",
        description: "Your data has been saved successfully",
      })

      await loadLifeDayData()
    } catch (error) {
      console.error("[v0] Error saving life day:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to save data",
      })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="container mx-auto max-w-4xl p-4 md:p-6 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Daily Log</h1>
          <p className="text-muted-foreground">Track your physical habits and activities</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          <Calendar className="h-5 w-5 text-muted-foreground" />
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="basics">Basics</TabsTrigger>
            <TabsTrigger value="meals">Meals</TabsTrigger>
            <TabsTrigger value="activities">Activities</TabsTrigger>
          </TabsList>

          <TabsContent value="basics" className="space-y-4">
            <div id="section-sleep">
              <SleepSection data={lifeDayData} onSave={saveLifeDay} isSaving={isSaving} />
            </div>
            <div id="section-brush">
              <BrushSection data={lifeDayData} onSave={saveLifeDay} isSaving={isSaving} sleepData={lifeDayData} />
            </div>
            <NoFapSection data={lifeDayData} onSave={saveLifeDay} isSaving={isSaving} />
            <StudySection data={lifeDayData} onSave={saveLifeDay} isSaving={isSaving} />
          </TabsContent>

          <TabsContent value="meals" className="space-y-4">
            <div id="section-meals">
              <MealsSection lifeDayId={lifeDayData?.id} date={selectedDate} sleepData={lifeDayData} />
            </div>
          </TabsContent>

          <TabsContent value="activities" className="space-y-4">
            <div id="section-exercise">
              <ExerciseSection lifeDayId={lifeDayData?.id} date={selectedDate} sleepData={lifeDayData} />
            </div>
            <div id="section-bath">
              <BathSection lifeDayId={lifeDayData?.id} date={selectedDate} sleepData={lifeDayData} />
            </div>
          </TabsContent>
        </Tabs>
      )}

      <MissingDataModal alert={missingDataAlert} isOpen={showMissingModal} onClose={() => setShowMissingModal(false)} />
    </div>
  )
}
