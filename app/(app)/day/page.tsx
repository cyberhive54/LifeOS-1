"use client"

import { useEffect, useState, Suspense, useMemo, useCallback, useRef } from "react"
import { useSearchParams, useRouter, usePathname } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Skeleton } from "@/components/ui/skeleton"
import { Calendar } from "lucide-react"
import { getTodayDate } from "@/lib/missing-data-checker"
import { DEFAULT_DAY_PAGE_CONFIG } from "@/lib/day-page-config"
import { renderSection } from "@/lib/day-section-components"
import { formatDateToUrl, parseDateFromUrl } from "@/lib/url-date-utils"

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
  exercise_done?: boolean
  bath_done?: boolean
  cooking_done?: boolean
  steps?: number
  weight_measured?: boolean
  weight_kg?: number | null
  laundry_done?: boolean
  earning?: number
  spending?: number
  bathroom_morning_done?: boolean
  meditation_done?: boolean
  no_porn_watch_done?: boolean
  no_fap_done?: boolean
  work_done?: boolean
  more_sleep_sessions_done?: boolean
}

function DayPageContent() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDate())
  const [lifeDayData, setLifeDayData] = useState<LifeDay | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  // Get default tab from config (first tab)
  const defaultTab = DEFAULT_DAY_PAGE_CONFIG.tabs[0]?.id || "basics"
  const [activeTab, setActiveTab] = useState(defaultTab)
  
  // Memoize config for performance
  const pageConfig = useMemo(() => DEFAULT_DAY_PAGE_CONFIG, [])
  const [highlightedSection, setHighlightedSection] = useState<string | null>(null)
  const { toast } = useToast()
  const supabase = createClient()
  const isUpdatingFromURL = useRef(false)

  // Update URL when date, tab, or section changes
  const updateURL = useCallback((updates: { date?: string; tab?: string; section?: string | null }) => {
    if (isUpdatingFromURL.current) return // Don't update URL if we're reading from it
    
    const params = new URLSearchParams(searchParams.toString())
    
    if (updates.date !== undefined) {
      if (updates.date) {
        const urlDate = formatDateToUrl(updates.date)
        if (urlDate) {
          params.set("date", urlDate)
        } else {
          params.delete("date")
        }
      } else {
        params.delete("date")
      }
    }
    
    if (updates.tab !== undefined) {
      if (updates.tab && updates.tab !== defaultTab) {
        params.set("tab", updates.tab)
      } else {
        params.delete("tab")
      }
    }
    
    if (updates.section !== undefined) {
      if (updates.section) {
        params.set("section", updates.section)
      } else {
        params.delete("section")
      }
    }
    
    const newURL = params.toString() ? `${pathname}?${params.toString()}` : pathname
    router.replace(newURL, { scroll: false })
  }, [searchParams, pathname, router, defaultTab])

  // Read URL params on mount and when URL changes
  useEffect(() => {
    isUpdatingFromURL.current = true
    
    const dateParam = searchParams.get("date")
    const tabParam = searchParams.get("tab")
    const sectionParam = searchParams.get("section")

    // Parse date from URL (supports DD-MM-YYYY format)
    if (dateParam && dateParam !== "today" && dateParam !== "default") {
      const parsedDate = parseDateFromUrl(dateParam)
      if (parsedDate) {
        // Always update date from URL, even if we're already on /day page
        // This ensures date changes when Fill Data is clicked from modal
        setSelectedDate(parsedDate)
      } else {
        // Invalid date format - use today as fallback
        setSelectedDate(getTodayDate())
      }
    } else if (!dateParam) {
      // No date param - use today as default
      const today = getTodayDate()
      setSelectedDate(today)
    }

    if (tabParam) {
      setActiveTab((prevTab) => tabParam !== prevTab ? tabParam : prevTab)
    }

    if (sectionParam) {
      setHighlightedSection((prevSection) => {
        if (sectionParam !== prevSection) {
          // Scroll to section after a delay to ensure tab content is rendered
          // If tab is also changing, wait longer for tab content to render
          const delay = tabParam ? 800 : 500
          setTimeout(() => scrollToSection(sectionParam), delay)
          return sectionParam
        }
        return prevSection
      })
    }
    
    // Reset flag after a short delay
    setTimeout(() => {
      isUpdatingFromURL.current = false
    }, 100)
  }, [searchParams])

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(`section-${sectionId}`)
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" })
      element.classList.add("animate-pulse-green")
      setTimeout(() => {
        element.classList.remove("animate-pulse-green")
      }, 3000)
    }
  }

  useEffect(() => {
    loadLifeDayData()
  }, [selectedDate])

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
            onChange={(e) => {
              const newDate = e.target.value
              setSelectedDate(newDate)
              updateURL({ date: newDate })
            }}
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
        <Tabs 
          value={activeTab} 
          onValueChange={(value) => {
            setActiveTab(value)
            updateURL({ tab: value })
          }} 
          className="space-y-4"
        >
          <TabsList 
            className="grid w-full" 
            style={{ gridTemplateColumns: `repeat(${pageConfig.tabs.length}, minmax(0, 1fr))` }}
          >
            {pageConfig.tabs.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {pageConfig.tabs.map((tab) => (
            <TabsContent key={tab.id} value={tab.id} className="space-y-4">
              {tab.sectionIds.map((sectionId) => {
                const sectionElement = renderSection(sectionId, {
                  lifeDayId: lifeDayData?.id,
                  date: selectedDate,
                  sleepData: lifeDayData,
                  data: lifeDayData,
                  onSave: saveLifeDay,
                  isSaving: isSaving,
                  selectedDate: selectedDate,
                })

                return (
                  <div key={sectionId} id={`section-${sectionId}`}>
                    {sectionElement}
            </div>
                )
              })}
          </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  )
}

export default function DayPage() {
  return (
    <Suspense fallback={
      <div className="container mx-auto max-w-4xl p-4 md:p-6 space-y-6">
        <div className="space-y-4">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    }>
      <DayPageContent />
    </Suspense>
  )
}
