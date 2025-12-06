"use client"

import { useEffect, useState, useRef, useCallback, type React } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"
import { useRouter, useSearchParams } from "next/navigation"
import { formatDateToUrl, parseDateFromUrl } from "@/lib/url-date-utils"
import {
  getStringParam,
  getValidatedStringParam,
  getValidatedArrayParam,
  buildSearchParams,
  isValidUUID,
} from "@/lib/url-params"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Plus, BookOpen, Calendar, Heart, Tag, Edit, Trash2, Loader2, X, Upload, FilterX } from "lucide-react"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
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
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { MOOD_OPTIONS, DAY_TAG_OPTIONS } from "@/lib/journal-config"
import { Separator } from "@/components/ui/separator"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import Image from "next/image"
import { format, subDays } from "date-fns"
import { getTodayDate } from "@/lib/missing-data-checker"

type JournalEntry = {
  id: string
  life_day_id: string
  text: string | null
  created_at: string
  life_day: {
    date: string
    day_rating: number | null
    mood_tag: string | null
    day_tags: string[] | null
  }
  journal_photos: { id: string; storage_path: string }[]
}

type DateRange = "week" | "month" | "all" | "custom"
type Section = "journal" | "history"

const VALID_SECTIONS: readonly Section[] = ["journal", "history"] as const
const VALID_DATE_RANGES: readonly DateRange[] = ["week", "month", "all", "custom"] as const
const VALID_MODES = ["view", "edit"] as const

export default function JournalPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDate())
  const [section, setSection] = useState<Section>("journal")
  const [dateRange, setDateRange] = useState<DateRange>("week")
  const [customStartDate, setCustomStartDate] = useState<string>("")
  const [customEndDate, setCustomEndDate] = useState<string>("")
  const [moodFilter, setMoodFilter] = useState<string>("all")
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [selectedDateEntry, setSelectedDateEntry] = useState<JournalEntry | null>(null)
  const [latestEntry, setLatestEntry] = useState<JournalEntry | null>(null)
  const [historyEntries, setHistoryEntries] = useState<JournalEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingSelected, setIsLoadingSelected] = useState(false)
  const [viewingEntry, setViewingEntry] = useState<JournalEntry | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [editedRating, setEditedRating] = useState<number>(5)
  const [editedMood, setEditedMood] = useState<string>("")
  const [editedTags, setEditedTags] = useState<string[]>([])
  const [editedText, setEditedText] = useState<string>("")
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [photoUrls, setPhotoUrls] = useState<{ id: string; url: string }[]>([])
  const [newPhotos, setNewPhotos] = useState<File[]>([])
  const [photosToDelete, setPhotosToDelete] = useState<string[]>([])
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
      mood: string
      tag: string[]
      entry: string | null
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
        if (urlSection !== "journal") {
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

          const urlMood = updates?.mood !== undefined ? updates.mood : moodFilter
          if (urlMood !== "all") {
            params.mood = urlMood
          }

          const urlTags = updates?.tag !== undefined ? updates.tag : selectedTags
          if (urlTags.length > 0) {
            params.tag = urlTags
          }
        }

        // Entry viewing/editing
        const urlEntry = updates?.entry !== undefined ? updates.entry : viewingEntry?.id || null
        const urlMode = updates?.mode !== undefined ? updates.mode : (isEditing ? "edit" : null)
        if (urlEntry) {
          params.entry = urlEntry
          if (urlMode && urlMode !== "view") {
            params.mode = urlMode
          }
        }

        const searchParams = buildSearchParams(params)
        const newURL = searchParams.toString() ? `?${searchParams.toString()}` : ""
        router.replace(`/journal${newURL}`, { scroll: false })
      }, 200)
    },
    [selectedDate, section, dateRange, customStartDate, customEndDate, moodFilter, selectedTags, viewingEntry, isEditing, router]
  )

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
    const sectionResult = getValidatedStringParam(searchParams, "section", VALID_SECTIONS, "journal")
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

      // Mood filter
      const moodResult = getValidatedStringParam(
        searchParams,
        "mood",
        ["all", ...MOOD_OPTIONS] as readonly string[],
        "all"
      )
      if (!moodResult.isValid && searchParams.get("mood")) {
        errors.push(`Invalid mood filter, using all`)
      }
      if (moodResult.value !== moodFilter) {
        setMoodFilter(moodResult.value)
      }

      // Tags
      const tagsResult = getValidatedArrayParam(searchParams, "tag", DAY_TAG_OPTIONS, [])
      if (tagsResult.invalidItems.length > 0) {
        errors.push(`Invalid tags: ${tagsResult.invalidItems.join(", ")}`)
      }
      if (JSON.stringify(tagsResult.value) !== JSON.stringify(selectedTags)) {
        setSelectedTags(tagsResult.value)
      }
    }

    // Parse entry and mode
    const entryId = getStringParam(searchParams, "entry")
    const mode = getValidatedStringParam(searchParams, "mode", VALID_MODES, "view").value

    if (entryId) {
      if (!isValidUUID(entryId)) {
        errors.push("Invalid entry ID format")
        updateURL({ entry: null, mode: null })
      } else {
        // Load entry if different from current viewingEntry
        if (!viewingEntry || viewingEntry.id !== entryId) {
          loadEntryFromId(entryId, mode === "edit")
        } else if (mode === "edit" && !isEditing) {
          startEditing()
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

  // Load entry by ID
  const loadEntryFromId = async (entryId: string, openInEditMode: boolean = false) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from("journal_entries")
        .select(`
          id,
          life_day_id,
          text,
          created_at,
          life_day:life_days (
            date,
            day_rating,
            mood_tag,
            day_tags
          ),
          journal_photos (
            id,
            storage_path
          )
        `)
        .eq("user_id", user.id)
        .eq("id", entryId)
        .maybeSingle()

      if (error) throw error

      if (data) {
        setViewingEntry(data)
        if (openInEditMode) {
          setTimeout(() => {
            startEditing()
          }, 100)
        }
      } else {
        toast({
          variant: "destructive",
          title: "Entry Not Found",
          description: "The requested journal entry could not be found",
        })
        updateURL({ entry: null, mode: null })
      }
    } catch (error) {
      console.error("[v0] Error loading entry:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load journal entry",
      })
      updateURL({ entry: null, mode: null })
    }
  }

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
  }, [selectedDate, section, dateRange, customStartDate, customEndDate, moodFilter, selectedTags])

  // Sync viewingEntry and isEditing changes to URL
  useEffect(() => {
    if (isInitialMountRef.current) return
    if (viewingEntry) {
      updateURL({ entry: viewingEntry.id, mode: isEditing ? "edit" : "view" })
    } else {
      updateURL({ entry: null, mode: null })
    }
  }, [viewingEntry, isEditing])

  // Load selected date entry when date changes
  useEffect(() => {
    loadSelectedDateEntry()
  }, [selectedDate])

  // Load latest entry when component mounts
  useEffect(() => {
    loadLatestEntry()
  }, [])

  // Load history when date range, selected date, custom dates, or filters change
  useEffect(() => {
    loadHistoryEntries()
  }, [selectedDate, dateRange, customStartDate, customEndDate, moodFilter, selectedTags])

  useEffect(() => {
    const loadPhotoUrls = async () => {
      if (viewingEntry && viewingEntry.journal_photos.length > 0) {
        const urlPromises = viewingEntry.journal_photos.map(async (photo) => {
          // Use signed URL for private bucket (expires in 1 hour)
          const { data, error } = await supabase.storage
            .from("journal-photos")
            .createSignedUrl(photo.storage_path, 3600)
          
          if (error) {
            console.error("[v0] Error creating signed URL:", error)
            // Fallback to public URL if signed URL fails
            const { data: publicData } = supabase.storage.from("journal-photos").getPublicUrl(photo.storage_path)
            return { id: photo.id, url: publicData.publicUrl }
          }
          
          return { id: photo.id, url: data.signedUrl }
        })
        
        const urls = await Promise.all(urlPromises)
        setPhotoUrls(urls)
      } else {
        setPhotoUrls([])
      }
    }
    
    loadPhotoUrls()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewingEntry])

  const loadSelectedDateEntry = async () => {
    setIsLoadingSelected(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      // First, get the life_day for this date
      const { data: lifeDay } = await supabase
        .from("life_days")
        .select("id")
        .eq("user_id", user.id)
        .eq("date", selectedDate)
        .maybeSingle()

      if (!lifeDay) {
        setSelectedDateEntry(null)
        return
      }

      // Then get journal entry for this life_day
      const { data, error } = await supabase
        .from("journal_entries")
        .select(`
          id,
          life_day_id,
          text,
          created_at,
          life_day:life_days (
            date,
            day_rating,
            mood_tag,
            day_tags
          ),
          journal_photos (
            id,
            storage_path
          )
        `)
        .eq("user_id", user.id)
        .eq("life_day_id", lifeDay.id)
        .maybeSingle()

      if (error && error.code !== "PGRST116") throw error
      setSelectedDateEntry(data || null)
    } catch (error) {
      console.error("[v0] Error loading selected date entry:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load journal entry",
      })
    } finally {
      setIsLoadingSelected(false)
    }
  }

  const loadLatestEntry = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from("journal_entries")
        .select(`
          id,
          life_day_id,
          text,
          created_at,
          life_day:life_days (
            date,
            day_rating,
            mood_tag,
            day_tags
          ),
          journal_photos (
            id,
            storage_path
          )
        `)
        .eq("user_id", user.id)

      if (error && error.code !== "PGRST116") throw error

      // Filter out entries with null life_day.date and sort by journal entry date (life_day.date) in descending order to get the latest date
      if (data && data.length > 0) {
        const validEntries = data.filter((entry) => entry.life_day && entry.life_day.date)
        const sorted = validEntries.sort((a, b) => {
          const dateA = new Date(a.life_day.date).getTime()
          const dateB = new Date(b.life_day.date).getTime()
          return dateB - dateA // Descending order (newest date first)
        })
        setLatestEntry(sorted[0] || null)
      } else {
        setLatestEntry(null)
      }
    } catch (error) {
      console.error("[v0] Error loading latest entry:", error)
    }
  }

  const loadHistoryEntries = async () => {
    setIsLoading(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from("journal_entries")
        .select(`
          id,
          life_day_id,
          text,
          created_at,
          life_day:life_days (
            date,
            day_rating,
            mood_tag,
            day_tags
          ),
          journal_photos (
            id,
            storage_path
          )
        `)
        .eq("user_id", user.id)

      if (error) throw error

      // Filter out entries with null life_day.date
      let validEntries = (data || []).filter((entry) => entry.life_day && entry.life_day.date)

      // Apply date range filter - relative to selected date, not today (client-side filtering)
      if (dateRange === "week") {
        const startDate = format(subDays(new Date(selectedDate), 7), "yyyy-MM-dd")
        validEntries = validEntries.filter(
          (entry) => entry.life_day.date >= startDate && entry.life_day.date <= selectedDate
        )
      } else if (dateRange === "month") {
        const startDate = format(subDays(new Date(selectedDate), 30), "yyyy-MM-dd")
        validEntries = validEntries.filter(
          (entry) => entry.life_day.date >= startDate && entry.life_day.date <= selectedDate
        )
      } else if (dateRange === "custom" && customStartDate && customEndDate) {
        validEntries = validEntries.filter(
          (entry) => entry.life_day.date >= customStartDate && entry.life_day.date <= customEndDate
        )
      }
      // "all" doesn't need date filter - use all validEntries
      
      // Apply mood filter
      if (moodFilter !== "all") {
        validEntries = validEntries.filter(
          (entry) => entry.life_day.mood_tag === moodFilter
        )
      }
      
      // Apply tag filter (entries must have at least one of the selected tags)
      if (selectedTags.length > 0) {
        validEntries = validEntries.filter((entry) => {
          const entryTags = entry.life_day.day_tags || []
          return selectedTags.some((tag) => entryTags.includes(tag))
        })
      }
      
      // Sort by journal entry date (life_day.date) in descending order (newest date first)
      const sortedEntries = validEntries.sort((a, b) => {
        const dateA = new Date(a.life_day.date).getTime()
        const dateB = new Date(b.life_day.date).getTime()
        return dateB - dateA // Descending order (newest date first)
      })
      setHistoryEntries(sortedEntries)
    } catch (error) {
      console.error("[v0] Error loading history entries:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load journal history",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const refreshAll = async () => {
    await Promise.all([loadSelectedDateEntry(), loadLatestEntry(), loadHistoryEntries()])
  }

  const startEditing = () => {
    if (viewingEntry) {
      setEditedRating(viewingEntry.life_day.day_rating || 5)
      setEditedMood(viewingEntry.life_day.mood_tag || "")
      setEditedTags(viewingEntry.life_day.day_tags || [])
      setEditedText(viewingEntry.text || "")
      setNewPhotos([])
      setPhotosToDelete([])
      setIsEditing(true)
    }
  }

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setNewPhotos((prev) => [...prev, ...Array.from(e.target.files!)])
    }
  }

  const removeNewPhoto = (index: number) => {
    setNewPhotos((prev) => prev.filter((_, i) => i !== index))
  }

  const markPhotoForDeletion = (photoId: string) => {
    setPhotosToDelete((prev) => [...prev, photoId])
  }

  const unmarkPhotoForDeletion = (photoId: string) => {
    setPhotosToDelete((prev) => prev.filter((id) => id !== photoId))
  }

  const saveEdit = async () => {
    if (!viewingEntry) return

    setIsSaving(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const { error: lifeDayError } = await supabase
        .from("life_days")
        .update({
          day_rating: editedRating,
          mood_tag: editedMood || null,
          day_tags: editedTags.length > 0 ? editedTags : null,
        })
        .eq("id", viewingEntry.life_day_id)
        .eq("user_id", user.id)

      if (lifeDayError) throw lifeDayError

      const { error: entryError } = await supabase
        .from("journal_entries")
        .update({
          text: editedText || null,
        })
        .eq("id", viewingEntry.id)
        .eq("user_id", user.id)

      if (entryError) throw entryError

      // Delete photos marked for deletion
      if (photosToDelete.length > 0) {
        const photosToRemove = viewingEntry.journal_photos.filter((photo) => photosToDelete.includes(photo.id))
        const paths = photosToRemove.map((photo) => photo.storage_path)
        
        // Delete from storage
        const { error: storageError } = await supabase.storage.from("journal-photos").remove(paths)
        if (storageError) {
          console.error("[v0] Error deleting photos from storage:", storageError)
        }
        
        // Delete from database
        for (const photoId of photosToDelete) {
          await supabase.from("journal_photos").delete().eq("id", photoId)
        }
      }

      // Upload new photos
      if (newPhotos.length > 0) {
        for (const photo of newPhotos) {
          const fileExt = photo.name.split(".").pop()
          const fileName = `${user.id}/${viewingEntry.life_day_id}/${Date.now()}.${fileExt}`

          const { error: uploadError } = await supabase.storage.from("journal-photos").upload(fileName, photo)

          if (uploadError) {
            console.error("[v0] Upload error:", uploadError)
            continue
          }

          await supabase.from("journal_photos").insert({
            user_id: user.id,
            journal_entry_id: viewingEntry.id,
            storage_path: fileName,
          })
        }
      }

      toast({
        title: "Success",
        description: "Journal entry updated successfully",
      })

      setIsEditing(false)
      setNewPhotos([])
      setPhotosToDelete([])
      await refreshAll()
      setViewingEntry(null)
    } catch (error) {
      console.error("[v0] Error saving journal entry:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to save journal entry",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const toggleTag = (tag: string) => {
    setEditedTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]))
  }

  const handleDelete = async () => {
    if (!viewingEntry) return

    setIsDeleting(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      // Delete journal entry
      const { error: entryError } = await supabase.from("journal_entries").delete().eq("id", viewingEntry.id).eq("user_id", user.id)

      if (entryError) throw entryError

      // Delete journal photos from storage
      if (viewingEntry.journal_photos.length > 0) {
        const paths = viewingEntry.journal_photos.map((photo) => photo.storage_path)
        const { error: storageError } = await supabase.storage.from("journal-photos").remove(paths)
        if (storageError) {
          console.error("[v0] Error deleting photos from storage:", storageError)
          // Continue even if storage deletion fails
        }
      }

      toast({
        title: "Success",
        description: "Journal entry deleted successfully",
      })

      setShowDeleteDialog(false)
      setViewingEntry(null)
      setIsEditing(false)
      await refreshAll()
    } catch (error) {
      console.error("[v0] Error deleting journal entry:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to delete journal entry",
      })
    } finally {
      setIsDeleting(false)
    }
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

  const formatDateTimeIST = (dateStr: string) => {
    return new Date(dateStr).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
  }

  const formatTimeIST = (dateStr: string) => {
    return new Date(dateStr).toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  return (
    <div className="container mx-auto max-w-4xl p-4 md:p-6 space-y-6">
      {/* Header with Date Selection */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Journal</h1>
          <p className="text-muted-foreground">Reflect on your day with text and photos</p>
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

      {/* Selected Date Journal Section */}
      <Card>
        <CardHeader>
          <CardTitle>Journal for {formatDateShort(selectedDate)}</CardTitle>
          <CardDescription>View or create journal entry for the selected date</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingSelected ? (
            <Skeleton className="h-48 w-full" />
          ) : selectedDateEntry ? (
            <div className="space-y-4">
              <div
                className="space-y-4 cursor-pointer p-4 rounded-lg border border-border hover:bg-muted/50 transition-colors"
                onClick={() => setViewingEntry(selectedDateEntry)}
              >
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <p className="font-medium">{formatDateDisplay(selectedDateEntry.life_day.date)}</p>
                    <p className="text-sm text-muted-foreground">
                      Created {formatTimeIST(selectedDateEntry.created_at)}
                    </p>
                  </div>
                  {selectedDateEntry.life_day.day_rating && (
                    <Badge variant="secondary">{selectedDateEntry.life_day.day_rating}/10</Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {selectedDateEntry.life_day.mood_tag && (
                    <Badge variant="outline" className="capitalize">
                      {selectedDateEntry.life_day.mood_tag}
                    </Badge>
                  )}
                  {selectedDateEntry.life_day.day_tags?.map((tag) => (
                    <Badge key={tag} variant="outline" className="capitalize">
                      {tag}
                    </Badge>
                  ))}
                </div>
                {selectedDateEntry.text && (
                  <p className="line-clamp-3 text-sm text-muted-foreground">{selectedDateEntry.text}</p>
                )}
                {selectedDateEntry.journal_photos.length > 0 && (
                  <p className="text-xs text-muted-foreground">{selectedDateEntry.journal_photos.length} photo(s)</p>
                )}
                <Button variant="outline" size="sm" className="w-full">
                  <Edit className="mr-2 h-4 w-4" />
                  View & Edit
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8">
              <BookOpen className="mb-4 h-12 w-12 text-muted-foreground" />
              <p className="mb-2 text-center text-muted-foreground">
                No journal was created for {formatDateShort(selectedDate)}
              </p>
              <Link href={`/journal/new?date=${selectedDate}`}>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Create One
                </Button>
              </Link>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Latest Journal Section - Only show if different from selected date */}
      {latestEntry && latestEntry.id !== selectedDateEntry?.id && (
        <Card>
          <CardHeader>
            <CardTitle>Latest Journal Entry</CardTitle>
            <CardDescription>Your most recent journal entry</CardDescription>
          </CardHeader>
          <CardContent>
            <div
              className="space-y-4 cursor-pointer p-4 rounded-lg border border-border hover:bg-muted/50 transition-colors"
              onClick={() => setViewingEntry(latestEntry)}
            >
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <p className="font-medium">{formatDateDisplay(latestEntry.life_day.date)}</p>
                  <p className="text-sm text-muted-foreground">
                    Created {formatTimeIST(latestEntry.created_at)}
                  </p>
                </div>
                {latestEntry.life_day.day_rating && (
                  <Badge variant="secondary">{latestEntry.life_day.day_rating}/10</Badge>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {latestEntry.life_day.mood_tag && (
                  <Badge variant="outline" className="capitalize">
                    {latestEntry.life_day.mood_tag}
                  </Badge>
                )}
                {latestEntry.life_day.day_tags?.map((tag) => (
                  <Badge key={tag} variant="outline" className="capitalize">
                    {tag}
                  </Badge>
                ))}
              </div>
              {latestEntry.text && <p className="line-clamp-3 text-sm text-muted-foreground">{latestEntry.text}</p>}
              {latestEntry.journal_photos.length > 0 && (
                <p className="text-xs text-muted-foreground">{latestEntry.journal_photos.length} photo(s)</p>
              )}
              <Button variant="outline" size="sm" className="w-full">
                <Edit className="mr-2 h-4 w-4" />
                View & Edit
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Journal History Section */}
      <Card ref={historySectionRef}>
        <CardHeader>
          <div>
            <CardTitle>Journal History</CardTitle>
            <CardDescription>Browse your past journal entries</CardDescription>
          </div>
          <div className="mt-4 space-y-3">
            {/* Dropdown Filters Row */}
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
              <Select value={moodFilter} onValueChange={setMoodFilter}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="All Moods" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Moods</SelectItem>
                  {MOOD_OPTIONS.map((mood) => (
                    <SelectItem key={mood} value={mood} className="capitalize">
                      {mood}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {(dateRange !== "week" || moodFilter !== "all" || selectedTags.length > 0 || customStartDate || customEndDate) && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setDateRange("week")
                    setMoodFilter("all")
                    setSelectedTags([])
                    setCustomStartDate("")
                    setCustomEndDate("")
                  }}
                  className="h-9"
                >
                  <FilterX className="h-4 w-4 mr-1.5" />
                  Clear All Filters
                </Button>
              )}
            </div>
            {/* Tags Filter Row */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Filter by Tags</Label>
                {selectedTags.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedTags([])}
                    className="h-7 text-xs"
                  >
                    Clear ({selectedTags.length})
                  </Button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DAY_TAG_OPTIONS.map((tag) => {
                  const isSelected = selectedTags.includes(tag)
                  return (
                    <Badge
                      key={tag}
                      variant={isSelected ? "default" : "outline"}
                      className="cursor-pointer capitalize"
                      onClick={() => {
                        if (isSelected) {
                          setSelectedTags(selectedTags.filter((t) => t !== tag))
                        } else {
                          setSelectedTags([...selectedTags, tag])
                        }
                      }}
                    >
                      {tag}
                    </Badge>
                  )
                })}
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
          ) : (() => {
            // Filter out selected date entry and latest entry from history
            const filteredEntries = historyEntries.filter(
              (entry) =>
                entry.id !== selectedDateEntry?.id &&
                entry.id !== latestEntry?.id &&
                // Also exclude if it's the same date as selected date
                entry.life_day.date !== selectedDate &&
                // Also exclude if it's the latest entry's date
                (!latestEntry || entry.life_day.date !== latestEntry.life_day.date),
            )
            return filteredEntries.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8">
                <BookOpen className="mb-4 h-12 w-12 text-muted-foreground" />
                <p className="mb-2 text-center text-muted-foreground">No journal entries found for the selected period</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="cursor-pointer p-4 rounded-lg border border-border hover:bg-muted/50 transition-colors"
                  onClick={() => setViewingEntry(entry)}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="space-y-1">
                      <p className="font-medium">{formatDateDisplay(entry.life_day.date)}</p>
                      <p className="text-sm text-muted-foreground">
                        Created {formatTimeIST(entry.created_at)}
                      </p>
                    </div>
                    {entry.life_day.day_rating && <Badge variant="secondary">{entry.life_day.day_rating}/10</Badge>}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    {entry.life_day.mood_tag && (
                      <Badge variant="outline" className="capitalize">
                        {entry.life_day.mood_tag}
                      </Badge>
                    )}
                    {entry.life_day.day_tags?.map((tag) => (
                      <Badge key={tag} variant="outline" className="capitalize">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                  {entry.text && <p className="line-clamp-2 text-sm text-muted-foreground mb-2">{entry.text}</p>}
                  {entry.journal_photos.length > 0 && (
                    <p className="text-xs text-muted-foreground">{entry.journal_photos.length} photo(s)</p>
                  )}
                  <Button variant="outline" size="sm" className="mt-2 w-full">
                    <Edit className="mr-2 h-4 w-4" />
                    View & Edit
                  </Button>
                </div>
              ))}
            </div>
            )
          })()}
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog
        open={!!viewingEntry}
        onOpenChange={(open) => {
          if (!open) {
            setViewingEntry(null)
            setIsEditing(false)
            setNewPhotos([])
            setPhotosToDelete([])
            updateURL({ entry: null, mode: null })
          }
        }}
      >
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-muted-foreground" />
                  {viewingEntry?.life_day.date ? formatDateDisplay(viewingEntry.life_day.date) : "Journal Entry"}
                </DialogTitle>
                {viewingEntry && (
                  <DialogDescription className="mt-1">
                    Created on {formatDateTimeIST(viewingEntry.created_at)}
                  </DialogDescription>
                )}
              </div>
            </div>
          </DialogHeader>

          {viewingEntry && (
            <div className="space-y-6">
              {isEditing ? (
                <div className="space-y-6">
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Day Rating</Label>
                      <div className="flex items-center gap-4">
                        <input
                          type="range"
                          min="1"
                          max="10"
                          value={editedRating}
                          onChange={(e) => setEditedRating(Number(e.target.value))}
                          className="flex-1"
                        />
                        <Badge variant="secondary" className="min-w-12 justify-center text-lg">
                          {editedRating}/10
                        </Badge>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label>Mood</Label>
                      <div className="flex items-center gap-2">
                        <Select value={editedMood || undefined} onValueChange={setEditedMood}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select mood" />
                          </SelectTrigger>
                          <SelectContent>
                            {MOOD_OPTIONS.map((mood) => (
                              <SelectItem key={mood} value={mood} className="capitalize">
                                {mood}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {editedMood && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditedMood("")}
                            className="h-9 px-2"
                          >
                            Clear
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Tags</Label>
                    <div className="flex flex-wrap gap-2 p-3 border rounded-md min-h-[60px]">
                      {DAY_TAG_OPTIONS.map((tag) => (
                        <Badge
                          key={tag}
                          variant={editedTags.includes(tag) ? "default" : "outline"}
                          className="cursor-pointer capitalize"
                          onClick={() => toggleTag(tag)}
                        >
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="entry-text">Entry Text</Label>
                    <Textarea
                      id="entry-text"
                      value={editedText}
                      onChange={(e) => setEditedText(e.target.value)}
                      rows={12}
                      placeholder="Write about your day..."
                      className="resize-none"
                    />
                  </div>

                  <Separator />

                  <div className="space-y-3">
                    <Label className="text-sm font-medium">Photos</Label>
                    
                    {/* Existing Photos */}
                    {photoUrls.length > 0 && (
                      <div className="space-y-3">
                        <p className="text-sm text-muted-foreground">Existing Photos</p>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                          {photoUrls.map((photo) => {
                            const isMarkedForDeletion = photosToDelete.includes(photo.id)
                            return (
                              <div
                                key={photo.id}
                                className={`relative aspect-video rounded-lg overflow-hidden border-2 ${
                                  isMarkedForDeletion ? "border-destructive opacity-50" : "border-border"
                                }`}
                              >
                                <Image
                                  src={photo.url || "/placeholder.svg"}
                                  alt="Journal photo"
                                  fill
                                  className="object-cover"
                                />
                                <Button
                                  variant="destructive"
                                  size="icon"
                                  className="absolute right-2 top-2 h-8 w-8"
                                  onClick={() =>
                                    isMarkedForDeletion
                                      ? unmarkPhotoForDeletion(photo.id)
                                      : markPhotoForDeletion(photo.id)
                                  }
                                >
                                  {isMarkedForDeletion ? (
                                    <X className="h-4 w-4" />
                                  ) : (
                                    <Trash2 className="h-4 w-4" />
                                  )}
                                </Button>
                                {isMarkedForDeletion && (
                                  <div className="absolute inset-0 bg-destructive/20 flex items-center justify-center">
                                    <span className="text-xs font-medium text-destructive">Marked for deletion</span>
                                  </div>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {/* New Photos Preview */}
                    {newPhotos.length > 0 && (
                      <div className="space-y-3">
                        <p className="text-sm text-muted-foreground">New Photos</p>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                          {newPhotos.map((photo, index) => (
                            <div key={index} className="relative aspect-video rounded-lg overflow-hidden border border-border">
                              <img
                                src={URL.createObjectURL(photo) || "/placeholder.svg"}
                                alt={`Preview ${index + 1}`}
                                className="h-full w-full object-cover"
                              />
                              <Button
                                variant="destructive"
                                size="icon"
                                className="absolute right-2 top-2 h-8 w-8"
                                onClick={() => removeNewPhoto(index)}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Upload New Photos */}
                    <div>
                      <Input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handlePhotoChange}
                        className="hidden"
                        id="edit-photo-upload"
                      />
                      <Label htmlFor="edit-photo-upload">
                        <div className="flex cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-border p-6 transition-colors hover:border-primary">
                          <div className="text-center">
                            <Upload className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                            <p className="text-sm font-medium">Click to upload photos</p>
                            <p className="text-xs text-muted-foreground">PNG, JPG, WEBP up to 10MB</p>
                          </div>
                        </div>
                      </Label>
                    </div>
                  </div>

                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsEditing(false)} disabled={isSaving}>
                      Cancel
                    </Button>
                    <Button onClick={saveEdit} disabled={isSaving}>
                      {isSaving ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        "Save Changes"
                      )}
                    </Button>
                  </DialogFooter>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-4 flex-wrap">
                    {viewingEntry.life_day.day_rating && (
                      <Badge variant="secondary" className="text-base px-3 py-1">
                        <Heart className="h-4 w-4 mr-1" />
                        {viewingEntry.life_day.day_rating}/10
                      </Badge>
                    )}
                    {viewingEntry.life_day.mood_tag && (
                      <Badge variant="secondary" className="capitalize text-base px-3 py-1">
                        {viewingEntry.life_day.mood_tag}
                      </Badge>
                    )}
                  </div>

                  {viewingEntry.life_day.day_tags && viewingEntry.life_day.day_tags.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Tag className="h-4 w-4 text-muted-foreground" />
                        <Label className="text-sm font-medium">Tags</Label>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {viewingEntry.life_day.day_tags.map((tag) => (
                          <Badge key={tag} variant="outline" className="capitalize">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {viewingEntry.text && (
                    <>
                      <Separator />
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Entry</Label>
                        <div className="p-4 bg-muted/50 rounded-lg">
                          <p className="whitespace-pre-wrap text-foreground leading-relaxed">{viewingEntry.text}</p>
                        </div>
                      </div>
                    </>
                  )}

                  {photoUrls.length > 0 && (
                    <>
                      <Separator />
                      <div className="space-y-3">
                        <Label className="text-sm font-medium">Photos ({photoUrls.length})</Label>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {photoUrls.map((photo) => (
                            <div key={photo.id} className="relative aspect-video rounded-lg overflow-hidden border">
                              <Image
                                src={photo.url || "/placeholder.svg"}
                                alt="Journal photo"
                                fill
                                className="object-cover"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  <Separator />
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setViewingEntry(null)}>
                      Close
                    </Button>
                    <Button variant="destructive" onClick={() => setShowDeleteDialog(true)}>
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </Button>
                    <Button onClick={startEditing}>
                      <Edit className="mr-2 h-4 w-4" />
                      Edit
                    </Button>
                  </DialogFooter>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Journal Entry?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete this journal entry and all associated photos from
              your records.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
