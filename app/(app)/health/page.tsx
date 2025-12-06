"use client"

import { useEffect, useState, useRef, useCallback } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"
import { useRouter, useSearchParams } from "next/navigation"
import { formatDateToUrl, parseDateFromUrl } from "@/lib/url-date-utils"
import {
  getStringParam,
  getValidatedStringParam,
  getNumberParam,
  buildSearchParams,
  isValidUUID,
} from "@/lib/url-params"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import { Plus, Heart, AlertCircle, Loader2, Trash2, Calendar, Edit, FilterX } from "lucide-react"
import Link from "next/link"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { format, subDays } from "date-fns"
import { getTodayDate } from "@/lib/missing-data-checker"

type DiseaseEpisode = {
  id: string
  name: string
  start_date: string
  end_date: string | null
  severity: number
  medications: string | null
  possible_cause: string | null
  notes: string | null
  created_at: string
}

type DateRange = "week" | "month" | "all" | "custom"
type Section = "selected-date" | "history"

const VALID_SECTIONS: readonly Section[] = ["selected-date", "history"] as const
const VALID_DATE_RANGES: readonly DateRange[] = ["week", "month", "all", "custom"] as const
const VALID_MODES = ["view", "edit"] as const

// Helper function to check if an episode was active on a specific date
function isEpisodeActiveOnDate(episode: DiseaseEpisode, date: string): boolean {
  const episodeStart = new Date(episode.start_date)
  const episodeEnd = episode.end_date ? new Date(episode.end_date) : null
  const checkDate = new Date(date)

  // Episode is active if it started on or before the date
  // AND either hasn't ended or ended on or after the date
  return episodeStart <= checkDate && (!episodeEnd || episodeEnd >= checkDate)
}

export default function HealthPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDate())
  const [section, setSection] = useState<Section>("selected-date")
  const [dateRange, setDateRange] = useState<DateRange>("week")
  const [customStartDate, setCustomStartDate] = useState<string>("")
  const [customEndDate, setCustomEndDate] = useState<string>("")
  const [severityFilter, setSeverityFilter] = useState<string>("all")
  const [durationFilter, setDurationFilter] = useState<string>("all")
  const [customDurationDays, setCustomDurationDays] = useState<string>("")
  const [allEpisodes, setAllEpisodes] = useState<DiseaseEpisode[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [selectedEpisode, setSelectedEpisode] = useState<DiseaseEpisode | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const { toast } = useToast()
  const supabase = createBrowserClient()
  const urlUpdateTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const isInitialMountRef = useRef(true)
  const historySectionRef = useRef<HTMLDivElement | null>(null)

  // Update URL based on current state (debounced)
  const updateURL = useCallback(
    (updates?: Partial<{
      date: string
      section: Section
      dayFilter: DateRange
      startDate: string
      endDate: string
      severity: string
      duration: string
      customDuration: string | null
      episode: string | null
      mode: string | null
    }>) => {
      if (urlUpdateTimeoutRef.current) {
        clearTimeout(urlUpdateTimeoutRef.current)
      }

      urlUpdateTimeoutRef.current = setTimeout(() => {
        const params: Record<string, string | string[] | null | undefined> = {}

        // Base params
        const urlDate = updates?.date !== undefined ? updates.date : formatDateToUrl(selectedDate)
        if (urlDate) {
          params.date = urlDate
        }

        const urlSection = updates?.section !== undefined ? updates.section : section
        if (urlSection !== "selected-date") {
          params.section = urlSection
        }

        // History section params
        if (urlSection === "history" || section === "history") {
          const urlDayFilter = updates?.dayFilter !== undefined ? updates.dayFilter : dateRange
          if (urlDayFilter !== "week") {
            params["day-filter"] = urlDayFilter
          }

          if (urlDayFilter === "custom" || dateRange === "custom") {
            const urlStartDate = updates?.startDate !== undefined ? updates.startDate : formatDateToUrl(customStartDate)
            const urlEndDate = updates?.endDate !== undefined ? updates.endDate : formatDateToUrl(customEndDate)
            if (urlStartDate) params["start-date"] = urlStartDate
            if (urlEndDate) params["end-date"] = urlEndDate
          }

          const urlSeverity = updates?.severity !== undefined ? updates.severity : severityFilter
          if (urlSeverity !== "all") {
            params.severity = urlSeverity
          }

          const urlDuration = updates?.duration !== undefined ? updates.duration : durationFilter
          if (urlDuration !== "all") {
            params.duration = urlDuration
            if (urlDuration === "custom") {
              const urlCustomDuration = updates?.customDuration !== undefined ? updates.customDuration : customDurationDays
              if (urlCustomDuration) {
                params["custom-duration"] = urlCustomDuration
              }
            }
          }
        }

        // Episode viewing/editing
        const urlEpisode = updates?.episode !== undefined ? updates.episode : selectedEpisode?.id || null
        const urlMode = updates?.mode !== undefined ? updates.mode : (isEditing ? "edit" : null)
        if (urlEpisode) {
          params.episode = urlEpisode
          if (urlMode && urlMode !== "view") {
            params.mode = urlMode
          }
        }

        const searchParams = buildSearchParams(params)
        const newURL = searchParams.toString() ? `?${searchParams.toString()}` : ""
        router.replace(`/health${newURL}`, { scroll: false })
      }, 200)
    },
    [selectedDate, section, dateRange, customStartDate, customEndDate, severityFilter, durationFilter, customDurationDays, selectedEpisode, isEditing, router]
  )

  // Load episode by ID
  const loadEpisodeFromId = async (episodeId: string, openInEditMode: boolean = false) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from("disease_episodes")
        .select("*")
        .eq("user_id", user.id)
        .eq("id", episodeId)
        .maybeSingle()

      if (error) throw error

      if (data) {
        setSelectedEpisode(data)
        if (openInEditMode) {
          setTimeout(() => {
            setIsEditing(true)
          }, 100)
        }
      } else {
        toast({
          variant: "destructive",
          title: "Episode Not Found",
          description: "The requested health episode could not be found",
        })
        updateURL({ episode: null, mode: null })
      }
    } catch (error) {
      console.error("[v0] Error loading episode:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load health episode",
      })
      updateURL({ episode: null, mode: null })
    }
  }

  // Read URL params on mount and when URL changes
  useEffect(() => {
    const errors: string[] = []

    // Parse date
    const urlDateStr = getStringParam(searchParams, "date")
    if (urlDateStr) {
      const parsedDate = parseDateFromUrl(urlDateStr)
      if (parsedDate) {
        if (parsedDate !== selectedDate) {
          setSelectedDate(parsedDate)
        }
      } else {
        errors.push("Invalid date format, using today")
        const today = getTodayDate()
        if (today !== selectedDate) {
          setSelectedDate(today)
        }
      }
    }

    // Parse section
    const sectionResult = getValidatedStringParam(searchParams, "section", VALID_SECTIONS, "selected-date")
    if (!sectionResult.isValid && searchParams.get("section")) {
      errors.push(`Invalid section, using default`)
    }
    if (sectionResult.value !== section) {
      setSection(sectionResult.value as Section)
    }

    // Parse history section params
    if (sectionResult.value === "history" || searchParams.get("section") === "history") {
      // Day filter
      const dayFilterResult = getValidatedStringParam(searchParams, "day-filter", VALID_DATE_RANGES, "week")
      if (!dayFilterResult.isValid && searchParams.get("day-filter")) {
        errors.push(`Invalid day-filter, using default`)
      }
      if (dayFilterResult.value !== dateRange) {
        setDateRange(dayFilterResult.value as DateRange)
      }

      // Custom date range
      if (dayFilterResult.value === "custom") {
        const startDateStr = getStringParam(searchParams, "start-date")
        const endDateStr = getStringParam(searchParams, "end-date")
        
        if (startDateStr) {
          const parsedStartDate = parseDateFromUrl(startDateStr)
          if (parsedStartDate) {
            if (parsedStartDate !== customStartDate) {
              setCustomStartDate(parsedStartDate)
            }
          } else {
            errors.push("Invalid start-date format")
            if (customStartDate) setCustomStartDate("")
          }
        }
        
        if (endDateStr) {
          const parsedEndDate = parseDateFromUrl(endDateStr)
          if (parsedEndDate) {
            if (parsedEndDate !== customEndDate) {
              setCustomEndDate(parsedEndDate)
            }
          } else {
            errors.push("Invalid end-date format")
            if (customEndDate) setCustomEndDate("")
          }
        }

        // If custom but missing dates, fallback to week
        if (!startDateStr || !endDateStr) {
          errors.push("Missing required dates for custom range, using past week")
          setDateRange("week")
        }
      }

      // Severity filter
      const severityStr = getStringParam(searchParams, "severity")
      if (severityStr) {
        if (severityStr === "all") {
          if (severityFilter !== "all") setSeverityFilter("all")
        } else {
          const severityNum = parseInt(severityStr, 10)
          if (!isNaN(severityNum) && severityNum >= 1 && severityNum <= 10) {
            if (severityStr !== severityFilter) {
              setSeverityFilter(severityStr)
            }
          } else {
            errors.push("Invalid severity, must be 1-10 or 'all'")
          }
        }
      }

      // Duration filter
      const durationResult = getValidatedStringParam(
        searchParams,
        "duration",
        ["all", "1", "2", "3", "week", "month", "custom"] as readonly string[],
        "all"
      )
      if (!durationResult.isValid && searchParams.get("duration")) {
        errors.push(`Invalid duration filter, using all`)
      }
      if (durationResult.value !== durationFilter) {
        setDurationFilter(durationResult.value)
      }

      // Custom duration
      if (durationResult.value === "custom") {
        const customDurationStr = getStringParam(searchParams, "custom-duration")
        if (customDurationStr) {
          const customDurationNum = parseInt(customDurationStr, 10)
          if (!isNaN(customDurationNum) && customDurationNum > 0) {
            if (customDurationStr !== customDurationDays) {
              setCustomDurationDays(customDurationStr)
            }
          } else {
            errors.push("Invalid custom duration, must be a positive number")
            if (customDurationDays) setCustomDurationDays("")
          }
        } else if (durationResult.value === "custom") {
          errors.push("Missing custom duration days")
        }
      }
    }

    // Parse episode and mode
    const episodeId = getStringParam(searchParams, "episode")
    const mode = getValidatedStringParam(searchParams, "mode", VALID_MODES, "view").value

    if (episodeId) {
      if (!isValidUUID(episodeId)) {
        errors.push("Invalid episode ID format")
        updateURL({ episode: null, mode: null })
      } else {
        // Load episode if different from current selectedEpisode
        if (!selectedEpisode || selectedEpisode.id !== episodeId) {
          loadEpisodeFromId(episodeId, mode === "edit")
        } else if (mode === "edit" && !isEditing) {
          setIsEditing(true)
        }
      }
    }

    // Show errors if any
    if (errors.length > 0 && isInitialMountRef.current) {
      toast({
        variant: "destructive",
        title: "URL Parameter Errors",
        description: errors.join("; "),
      })
    }

    isInitialMountRef.current = false
  }, [searchParams])

  // Scroll to history section when section=history
  useEffect(() => {
    if (section === "history" && historySectionRef.current) {
      setTimeout(() => {
        historySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
      }, 100)
    }
  }, [section])

  // Sync state changes to URL
  useEffect(() => {
    if (isInitialMountRef.current) return
    updateURL()
  }, [selectedDate, section, dateRange, customStartDate, customEndDate, severityFilter, durationFilter, customDurationDays])

  // Sync selectedEpisode and isEditing changes to URL
  useEffect(() => {
    if (isInitialMountRef.current) return
    if (selectedEpisode) {
      updateURL({ episode: selectedEpisode.id, mode: isEditing ? "edit" : "view" })
    } else {
      updateURL({ episode: null, mode: null })
    }
  }, [selectedEpisode, isEditing])

  useEffect(() => {
    loadEpisodes()
  }, [])

  const loadEpisodes = async () => {
    setIsLoading(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from("disease_episodes")
        .select("*")
        .eq("user_id", user.id)
        .order("start_date", { ascending: false })

      if (error) throw error
      setAllEpisodes(data || [])
    } catch (error) {
      console.error("[v0] Error loading episodes:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load health episodes",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleSave = async () => {
    if (!selectedEpisode) return

    setIsSaving(true)
    try {
      const { error } = await supabase
        .from("disease_episodes")
        .update({
          name: selectedEpisode.name,
          start_date: selectedEpisode.start_date,
          end_date: selectedEpisode.end_date || null,
          severity: selectedEpisode.severity,
          medications: selectedEpisode.medications || null,
          possible_cause: selectedEpisode.possible_cause || null,
          notes: selectedEpisode.notes || null,
        })
        .eq("id", selectedEpisode.id)

      if (error) throw error

      toast({
        title: "Episode updated",
        description: "Health episode has been updated successfully",
      })

      setIsEditing(false)
      await loadEpisodes()
      setSelectedEpisode(null)
    } catch (error) {
      console.error("[v0] Error updating episode:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to update health episode",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedEpisode) return

    try {
      const { error } = await supabase.from("disease_episodes").delete().eq("id", selectedEpisode.id)

      if (error) throw error

      toast({
        title: "Episode deleted",
        description: "Health episode has been deleted successfully",
      })

      setSelectedEpisode(null)
      setShowDeleteDialog(false)
      await loadEpisodes()
    } catch (error) {
      console.error("[v0] Error deleting episode:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to delete health episode",
      })
    }
  }

  const getSeverityColor = (severity: number) => {
    if (severity >= 8) return "destructive"
    if (severity >= 5) return "secondary"
    return "outline"
  }

  const formatDateDisplay = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "Asia/Kolkata",
    })
  }

  const formatDateShort = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    })
  }

  // Calculate active days for an episode
  const calculateActiveDays = (episode: DiseaseEpisode): number => {
    const startDate = new Date(episode.start_date + "T00:00:00")
    const endDate = episode.end_date ? new Date(episode.end_date + "T00:00:00") : new Date()
    
    // Calculate difference in milliseconds, then convert to days
    const diffTime = Math.abs(endDate.getTime() - startDate.getTime())
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    
    // Add 1 to include both start and end dates (inclusive)
    return diffDays + 1
  }

  // Format active days for display
  const formatActiveDays = (episode: DiseaseEpisode): string => {
    const days = calculateActiveDays(episode)
    if (days === 1) {
      return "Within 1 day"
    }
    return `${days} Days`
  }

  // Calculate all the filtered episodes
  const activeEpisodes = allEpisodes.filter((e) => !e.end_date)
  const selectedDateEpisodes = allEpisodes.filter((e) => isEpisodeActiveOnDate(e, selectedDate))
  const latestEpisode = allEpisodes.length > 0 ? allEpisodes[0] : null // Already sorted by start_date DESC
  const pastEpisodes = allEpisodes.filter((e) => e.end_date)

  // Filter history episodes by date range, severity, and duration - relative to selected date, not today
  const getHistoryEpisodes = () => {
    let filtered = pastEpisodes

    // Apply date range filter
    if (dateRange === "week") {
      const startDate = format(subDays(new Date(selectedDate), 7), "yyyy-MM-dd")
      filtered = filtered.filter(
        (e) => e.end_date && e.end_date >= startDate && e.end_date <= selectedDate,
      )
    } else if (dateRange === "month") {
      const startDate = format(subDays(new Date(selectedDate), 30), "yyyy-MM-dd")
      filtered = filtered.filter(
        (e) => e.end_date && e.end_date >= startDate && e.end_date <= selectedDate,
      )
    } else if (dateRange === "custom" && customStartDate && customEndDate) {
      filtered = filtered.filter(
        (e) => e.end_date && e.end_date >= customStartDate && e.end_date <= customEndDate,
      )
    }
    // "all" shows all past episodes

    // Apply severity filter
    if (severityFilter !== "all") {
      const severity = parseInt(severityFilter)
      filtered = filtered.filter((e) => e.severity === severity)
    }

    // Apply duration filter
    if (durationFilter !== "all") {
      filtered = filtered.filter((episode) => {
        const days = calculateActiveDays(episode)
        if (durationFilter === "1") return days === 1
        if (durationFilter === "2") return days === 2
        if (durationFilter === "3") return days === 3
        if (durationFilter === "week") return days === 7
        if (durationFilter === "month") return days >= 28 && days <= 31
        if (durationFilter === "custom" && customDurationDays) {
          const customDays = parseInt(customDurationDays)
          if (isNaN(customDays)) return true
          return days === customDays
        }
        return true
      })
    }

    // Filter out selected date episodes and latest episode from history
    return filtered.filter(
      (episode) =>
        !selectedDateEpisodes.some((e) => e.id === episode.id) &&
        (!latestEpisode || latestEpisode.id !== episode.id),
    )
  }

  const historyEpisodes = getHistoryEpisodes()

  return (
    <div className="container mx-auto max-w-4xl p-4 md:p-6 space-y-6">
      {/* Header with Date Selection */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Health Tracking</h1>
          <p className="text-muted-foreground">Track disease episodes and medical history</p>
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

      {/* Active Episodes Section - Always show at top if any exist */}
      {!isLoading && activeEpisodes.length > 0 && (
        <Card className="border-destructive/50">
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-destructive" />
              <CardTitle>Active Episodes</CardTitle>
            </div>
            <CardDescription>Currently ongoing health issues</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {activeEpisodes.map((episode) => (
                <div
                  key={episode.id}
                  className="cursor-pointer p-4 rounded-lg border border-destructive/50 hover:bg-muted/50 transition-colors"
                  onClick={() => setSelectedEpisode(episode)}
                >
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <p className="font-medium">{episode.name}</p>
                      <p className="text-sm text-muted-foreground">
                        Started {formatDateShort(episode.start_date)}
                      </p>
                      <Badge variant="outline" className="mt-1">
                        {formatActiveDays(episode)}
                      </Badge>
                    </div>
                    <Badge variant={getSeverityColor(episode.severity)}>Severity: {episode.severity}/10</Badge>
                  </div>
                  {episode.medications && (
                    <p className="text-sm text-muted-foreground mt-2">
                      <span className="font-medium">Medications:</span> {episode.medications}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Selected Date Episodes Section */}
      <Card>
        <CardHeader>
          <CardTitle>Episodes Active on {formatDateShort(selectedDate)}</CardTitle>
          <CardDescription>Health episodes that were active on the selected date</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : selectedDateEpisodes.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8">
              <Heart className="mb-4 h-12 w-12 text-muted-foreground" />
              <p className="mb-2 text-center text-muted-foreground">
                No health episodes were active on {formatDateShort(selectedDate)}
              </p>
              <Link href={`/health/new?start_date=${selectedDate}`}>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Create One
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {selectedDateEpisodes.map((episode) => (
                <div
                  key={episode.id}
                  className="cursor-pointer p-4 rounded-lg border border-border hover:bg-muted/50 transition-colors"
                  onClick={() => setSelectedEpisode(episode)}
                >
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <p className="font-medium">{episode.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {episode.end_date
                          ? `${formatDateShort(episode.start_date)} - ${formatDateShort(episode.end_date)}`
                          : `Started ${formatDateShort(episode.start_date)} (Active)`}
                      </p>
                      <Badge variant="outline" className="mt-1">
                        {formatActiveDays(episode)}
                      </Badge>
                    </div>
                    <Badge variant={getSeverityColor(episode.severity)}>Severity: {episode.severity}/10</Badge>
                  </div>
                  {episode.medications && (
                    <p className="text-sm text-muted-foreground mt-2">
                      <span className="font-medium">Medications:</span> {episode.medications}
                    </p>
                  )}
                  <Button variant="outline" size="sm" className="mt-2 w-full">
                    <Edit className="mr-2 h-4 w-4" />
                    View & Edit
                  </Button>
                </div>
              ))}
              <Link href={`/health/new?start_date=${selectedDate}`}>
                <Button variant="outline" className="w-full">
                  <Plus className="mr-2 h-4 w-4" />
                  Add Another Episode
                </Button>
              </Link>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Latest Episode Section - Only show if different from selected date */}
      {!isLoading &&
        latestEpisode &&
        !selectedDateEpisodes.some((e) => e.id === latestEpisode.id) && (
        <Card>
          <CardHeader>
            <CardTitle>Latest Episode</CardTitle>
            <CardDescription>Your most recent health episode</CardDescription>
          </CardHeader>
          <CardContent>
            <div
              className="cursor-pointer p-4 rounded-lg border border-border hover:bg-muted/50 transition-colors"
              onClick={() => setSelectedEpisode(latestEpisode)}
            >
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <p className="font-medium">{latestEpisode.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {latestEpisode.end_date
                      ? `${formatDateShort(latestEpisode.start_date)} - ${formatDateShort(latestEpisode.end_date)}`
                      : `Started ${formatDateShort(latestEpisode.start_date)} (Active)`}
                  </p>
                  <Badge variant="outline" className="mt-1">
                    {formatActiveDays(latestEpisode)}
                  </Badge>
                </div>
                <Badge variant={getSeverityColor(latestEpisode.severity)}>Severity: {latestEpisode.severity}/10</Badge>
              </div>
              {latestEpisode.medications && (
                <p className="text-sm text-muted-foreground mt-2">
                  <span className="font-medium">Medications:</span> {latestEpisode.medications}
                </p>
              )}
              <Button variant="outline" size="sm" className="mt-2 w-full">
                <Edit className="mr-2 h-4 w-4" />
                View & Edit
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Episodes History Section */}
      <Card ref={historySectionRef}>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Past Episodes</CardTitle>
              <CardDescription>Browse your past health episodes</CardDescription>
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-2 items-center">
                <Select value={dateRange} onValueChange={(value: DateRange) => setDateRange(value)}>
                  <SelectTrigger className="w-[160px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="week">Past Week</SelectItem>
                    <SelectItem value="month">Past Month</SelectItem>
                    <SelectItem value="all">All Time</SelectItem>
                    <SelectItem value="custom">Custom Range</SelectItem>
                  </SelectContent>
                </Select>
                {dateRange === "custom" && (
                  <div className="flex gap-2">
                    <Input
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      placeholder="Start date"
                      className="w-[140px] text-sm"
                    />
                    <Input
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      placeholder="End date"
                      className="w-[140px] text-sm"
                    />
                  </div>
                )}
                <Select value={severityFilter} onValueChange={setSeverityFilter}>
                  <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="All Severity" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Severity</SelectItem>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((severity) => (
                      <SelectItem key={severity} value={severity.toString()}>
                        Severity {severity}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={durationFilter} onValueChange={setDurationFilter}>
                  <SelectTrigger className="w-[160px]">
                    <SelectValue placeholder="All Duration" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Duration</SelectItem>
                    <SelectItem value="1">Within 1 day</SelectItem>
                    <SelectItem value="2">2 Days</SelectItem>
                    <SelectItem value="3">3 Days</SelectItem>
                    <SelectItem value="week">Week (7 days)</SelectItem>
                    <SelectItem value="month">Month (28-31 days)</SelectItem>
                    <SelectItem value="custom">Custom Days</SelectItem>
                  </SelectContent>
                </Select>
                {durationFilter === "custom" && (
                  <Input
                    type="number"
                    min="1"
                    value={customDurationDays}
                    onChange={(e) => setCustomDurationDays(e.target.value)}
                    placeholder="Days"
                    className="w-[100px] text-sm"
                  />
                )}
                {(dateRange !== "week" || severityFilter !== "all" || durationFilter !== "all" || customStartDate || customEndDate || customDurationDays) && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setDateRange("week")
                      setSeverityFilter("all")
                      setDurationFilter("all")
                      setCustomStartDate("")
                      setCustomEndDate("")
                      setCustomDurationDays("")
                    }}
                    className="h-9"
                  >
                    <FilterX className="h-4 w-4 mr-1.5" />
                    Clear All Filters
                  </Button>
                )}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          ) : historyEpisodes.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8">
              <Heart className="mb-4 h-12 w-12 text-muted-foreground" />
              <p className="mb-2 text-center text-muted-foreground">No past episodes found for the selected period</p>
            </div>
          ) : (
            <div className="space-y-3">
              {historyEpisodes.map((episode) => (
                <div
                  key={episode.id}
                  className="cursor-pointer p-4 rounded-lg border border-border hover:bg-muted/50 transition-colors"
                  onClick={() => setSelectedEpisode(episode)}
                >
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <p className="font-medium">{episode.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatDateShort(episode.start_date)} - {formatDateShort(episode.end_date!)}
                      </p>
                      <Badge variant="outline" className="mt-1">
                        {formatActiveDays(episode)}
                      </Badge>
                    </div>
                    <Badge variant={getSeverityColor(episode.severity)}>Severity: {episode.severity}/10</Badge>
                  </div>
                  {episode.medications && (
                    <p className="text-sm text-muted-foreground mt-2">
                      <span className="font-medium">Medications:</span> {episode.medications}
                    </p>
                  )}
                  <Button variant="outline" size="sm" className="mt-2 w-full">
                    <Edit className="mr-2 h-4 w-4" />
                    View & Edit
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Empty State - Only show if no episodes at all */}
      {!isLoading && allEpisodes.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Heart className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold">No health episodes recorded</h3>
            <p className="mb-4 text-center text-sm text-muted-foreground">
              Start tracking your health by recording your first episode
            </p>
            <Link href="/health/new">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Record First Episode
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Edit/View Dialog */}
      <Dialog open={!!selectedEpisode} onOpenChange={(open) => {
        if (!open) {
          setSelectedEpisode(null)
          setIsEditing(false)
          updateURL({ episode: null, mode: null })
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedEpisode?.name}</DialogTitle>
            <DialogDescription>
              {selectedEpisode?.end_date ? "Past episode" : "Active episode"}
            </DialogDescription>
          </DialogHeader>

          {selectedEpisode && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="edit-name">Episode Name</Label>
                  <Input
                    id="edit-name"
                    value={selectedEpisode.name}
                    onChange={(e) => setSelectedEpisode({ ...selectedEpisode, name: e.target.value })}
                    disabled={!isEditing}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-severity">Severity (1-10)</Label>
                  <div className="flex items-center gap-4">
                    <Input
                      id="edit-severity"
                      type="range"
                      min="1"
                      max="10"
                      value={selectedEpisode.severity}
                      onChange={(e) =>
                        setSelectedEpisode({ ...selectedEpisode, severity: Number.parseInt(e.target.value) })
                      }
                      disabled={!isEditing}
                      className="flex-1"
                    />
                    <Badge variant="secondary" className="min-w-12 justify-center">
                      {selectedEpisode.severity}/10
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="edit-start">Start Date</Label>
                  <Input
                    id="edit-start"
                    type="date"
                    value={selectedEpisode.start_date}
                    onChange={(e) => setSelectedEpisode({ ...selectedEpisode, start_date: e.target.value })}
                    disabled={!isEditing}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-end">End Date</Label>
                  <Input
                    id="edit-end"
                    type="date"
                    value={selectedEpisode.end_date || ""}
                    onChange={(e) => setSelectedEpisode({ ...selectedEpisode, end_date: e.target.value || null })}
                    disabled={!isEditing}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-medications">Medications</Label>
                <Textarea
                  id="edit-medications"
                  value={selectedEpisode.medications || ""}
                  onChange={(e) => setSelectedEpisode({ ...selectedEpisode, medications: e.target.value })}
                  disabled={!isEditing}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-cause">Possible Cause</Label>
                <Textarea
                  id="edit-cause"
                  value={selectedEpisode.possible_cause || ""}
                  onChange={(e) => setSelectedEpisode({ ...selectedEpisode, possible_cause: e.target.value })}
                  disabled={!isEditing}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-notes">Notes</Label>
                <Textarea
                  id="edit-notes"
                  value={selectedEpisode.notes || ""}
                  onChange={(e) => setSelectedEpisode({ ...selectedEpisode, notes: e.target.value })}
                  disabled={!isEditing}
                  rows={4}
                />
              </div>

              <div className="flex gap-2">
                {isEditing ? (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => setIsEditing(false)}
                      disabled={isSaving}
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                    <Button onClick={handleSave} disabled={isSaving} className="flex-1">
                      {isSaving ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        "Save Changes"
                      )}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button variant="outline" onClick={() => setSelectedEpisode(null)} className="flex-1">
                      Close
                    </Button>
                    <Button variant="outline" onClick={() => setIsEditing(true)} className="flex-1">
                      Edit
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => setShowDeleteDialog(true)}
                      className="aspect-square p-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete health episode?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete this health episode from your records.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
