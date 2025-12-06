"use client"

import { useEffect, useState, useRef, useCallback, type React } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { useRouter, useSearchParams } from "next/navigation"
import { formatDateToUrl, parseDateFromUrl } from "@/lib/url-date-utils"
import {
  getStringParam,
  getValidatedStringParam,
  getNumberParam,
  buildSearchParams,
  isValidUUID,
} from "@/lib/url-params"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Plus, Calendar, Clock, Tag, Repeat, CheckCircle2, Circle, AlertCircle, Filter, Loader2, Trash2, XCircle, Edit, FilterX } from "lucide-react"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { useToast } from "@/hooks/use-toast"
import { format, subDays } from "date-fns"
import { TASK_TAGS, TAG_COLORS } from "@/lib/task-config"
import { getTodayDate } from "@/lib/missing-data-checker"
import { CardDescription } from "@/components/ui/card"

type Todo = {
  id: string
  title: string
  description: string | null
  tag: string
  priority: string
  due_date: string
  due_time: string | null
  estimated_minutes: number | null
  status: string
  recurring_rule_id: string | null
  created_at: string
}

type RecurringRule = {
  id: string
  title: string
  description: string | null
  tag: string
  priority: string
  estimated_minutes: number | null
  recurrence_pattern: string
  is_active: boolean
}


const PRIORITY_COLORS = {
  low: "border-l-4 border-l-gray-300 dark:border-l-gray-600 bg-gray-50/50 dark:bg-gray-900/30",
  medium: "border-l-4 border-l-yellow-400 bg-yellow-50/30 dark:bg-yellow-900/10",
  high: "border-l-4 border-l-red-500 bg-red-50/30 dark:bg-red-900/10",
}

const STATUS_ICONS = {
  pending: Circle,
  done: CheckCircle2,
  skipped: XCircle,
}

const STATUS_COLORS = {
  pending: "text-muted-foreground",
  done: "text-green-600 dark:text-green-400",
  skipped: "text-orange-600 dark:text-orange-400",
}

type DateRange = "week" | "month" | "all" | "custom"
type Tab = "tasks" | "recurring"
type Section = "selected-date" | "history"

const VALID_TABS: readonly Tab[] = ["tasks", "recurring"] as const
const VALID_SECTIONS: readonly Section[] = ["selected-date", "history"] as const
const VALID_DATE_RANGES: readonly DateRange[] = ["week", "month", "all", "custom"] as const
const VALID_PRIORITIES = ["all", "high", "medium", "low"] as const
const VALID_SORT_BY = ["high-to-low", "low-to-high", "latest-created", "earliest-created"] as const
const VALID_TASK_TYPES = ["all", "tasks", "recurring"] as const
const VALID_STATUSES = ["all", "pending", "done", "skipped"] as const
const VALID_MODES = ["view", "edit"] as const
const VALID_ENTRY_TYPES = ["todo", "recurring"] as const

export default function TodosPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDate())
  const [activeTab, setActiveTab] = useState<Tab>("tasks")
  const [section, setSection] = useState<Section>("selected-date")
  const [selectedDateTodos, setSelectedDateTodos] = useState<Todo[]>([])
  const [historyTodos, setHistoryTodos] = useState<Todo[]>([])
  const [recurringRules, setRecurringRules] = useState<RecurringRule[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [dateRange, setDateRange] = useState<DateRange>("week")
  const [historyStatusFilter, setHistoryStatusFilter] = useState<string>("all")
  const [historyPriorityFilter, setHistoryPriorityFilter] = useState<string>("all")
  const [selectedDatePriorityFilter, setSelectedDatePriorityFilter] = useState<string>("all")
  const [selectedDateSortBy, setSelectedDateSortBy] = useState<string>("high-to-low")
  const [selectedDateTaskTypeFilter, setSelectedDateTaskTypeFilter] = useState<string>("all")
  const [historySortBy, setHistorySortBy] = useState<string>("high-to-low")
  const [historyTaskTypeFilter, setHistoryTaskTypeFilter] = useState<string>("all")
  const [customStartDate, setCustomStartDate] = useState<string>("")
  const [customEndDate, setCustomEndDate] = useState<string>("")
  const [newTodoOpen, setNewTodoOpen] = useState(false)
  const [newRecurringOpen, setNewRecurringOpen] = useState(false)
  const [editingTodo, setEditingTodo] = useState<Todo | null>(null)
  const [editingRecurringRule, setEditingRecurringRule] = useState<RecurringRule | null>(null)
  const { toast } = useToast()
  const supabase = createBrowserClient()
  const urlUpdateTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const isInitialMountRef = useRef(true)
  const historySectionRef = useRef<HTMLDivElement | null>(null)

  // Update URL based on current state (debounced)
  const updateURL = useCallback(
    (updates?: Partial<{
      date: string
      tab: Tab
      section: Section
      priority: string
      sortBy: string
      taskType: string
      dayFilter: DateRange
      startDate: string
      endDate: string
      status: string
      entry: string | null
      mode: string | null
      entryType: string | null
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

        const urlTab = updates?.tab !== undefined ? updates.tab : activeTab
        if (urlTab !== "tasks") {
          params.tab = urlTab
        }

        const urlSection = updates?.section !== undefined ? updates.section : section
        if (urlSection !== "selected-date") {
          params.section = urlSection
        }

        // Selected date section params
        if (urlSection === "selected-date" || section === "selected-date") {
          const urlPriority = updates?.priority !== undefined ? updates.priority : selectedDatePriorityFilter
          if (urlPriority !== "all") {
            params.priority = urlPriority
          }

          const urlSortBy = updates?.sortBy !== undefined ? updates.sortBy : selectedDateSortBy
          if (urlSortBy !== "high-to-low") {
            params["sort-by"] = urlSortBy
          }

          const urlTaskType = updates?.taskType !== undefined ? updates.taskType : selectedDateTaskTypeFilter
          if (urlTaskType !== "all") {
            params["task-type"] = urlTaskType
          }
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

          const urlStatus = updates?.status !== undefined ? updates.status : historyStatusFilter
          if (urlStatus !== "all") {
            params.status = urlStatus
          }

          const urlPriority = updates?.priority !== undefined ? updates.priority : historyPriorityFilter
          if (urlPriority !== "all") {
            params.priority = urlPriority
          }

          const urlSortBy = updates?.sortBy !== undefined ? updates.sortBy : historySortBy
          if (urlSortBy !== "high-to-low") {
            params["sort-by"] = urlSortBy
          }

          const urlTaskType = updates?.taskType !== undefined ? updates.taskType : historyTaskTypeFilter
          if (urlTaskType !== "all") {
            params["task-type"] = urlTaskType
          }
        }

        // Entry viewing/editing
        const urlEntry = updates?.entry !== undefined ? updates.entry : (editingTodo?.id || editingRecurringRule?.id || null)
        const urlMode = updates?.mode !== undefined ? updates.mode : null
        const urlEntryType = updates?.entryType !== undefined ? updates.entryType : (editingRecurringRule ? "recurring" : null)
        
        if (urlEntry) {
          params.entry = urlEntry
          if (urlMode && urlMode !== "view") {
            params.mode = urlMode
          }
          if (urlEntryType) {
            params.type = urlEntryType
          }
        }

        const searchParams = buildSearchParams(params)
        const newURL = searchParams.toString() ? `?${searchParams.toString()}` : ""
        router.replace(`/todos${newURL}`, { scroll: false })
      }, 200)
    },
    [
      selectedDate,
      activeTab,
      section,
      selectedDatePriorityFilter,
      selectedDateSortBy,
      selectedDateTaskTypeFilter,
      dateRange,
      customStartDate,
      customEndDate,
      historyStatusFilter,
      historyPriorityFilter,
      historySortBy,
      historyTaskTypeFilter,
      editingTodo,
      editingRecurringRule,
      router,
    ]
  )

  // Load entry by ID (task or recurring rule)
  const loadEntryFromId = async (entryId: string, entryType: string, openInEditMode: boolean = false) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      if (entryType === "recurring") {
        const { data, error } = await supabase
          .from("recurring_rules")
          .select("*")
          .eq("user_id", user.id)
          .eq("id", entryId)
          .maybeSingle()

        if (error) throw error

        if (data) {
          setEditingRecurringRule(data)
          if (openInEditMode) {
            // Edit mode for recurring rules is handled by the form component
          }
        } else {
          toast({
            variant: "destructive",
            title: "Entry Not Found",
            description: "The requested recurring rule could not be found",
          })
          updateURL({ entry: null, mode: null, entryType: null })
        }
      } else {
        const { data, error } = await supabase
          .from("todos")
          .select("*")
          .eq("user_id", user.id)
          .eq("id", entryId)
          .maybeSingle()

        if (error) throw error

        if (data) {
          setEditingTodo(data)
          if (openInEditMode) {
            // Edit mode is handled by the form component
          }
        } else {
          toast({
            variant: "destructive",
            title: "Entry Not Found",
            description: "The requested task could not be found",
          })
          updateURL({ entry: null, mode: null, entryType: null })
        }
      }
    } catch (error) {
      console.error("[v0] Error loading entry:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load entry",
      })
      updateURL({ entry: null, mode: null, entryType: null })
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

    // Parse tab
    const tabResult = getValidatedStringParam(searchParams, "tab", VALID_TABS, "tasks")
    if (!tabResult.isValid && searchParams.get("tab")) {
      errors.push(`Invalid tab, using default`)
    }
    if (tabResult.value !== activeTab) {
      setActiveTab(tabResult.value as Tab)
    }

    // Parse section
    const sectionResult = getValidatedStringParam(searchParams, "section", VALID_SECTIONS, "selected-date")
    if (!sectionResult.isValid && searchParams.get("section")) {
      errors.push(`Invalid section, using default`)
    }
    if (sectionResult.value !== section) {
      setSection(sectionResult.value as Section)
    }

    // Parse selected date section params
    if (sectionResult.value === "selected-date" || searchParams.get("section") === "selected-date" || !searchParams.get("section")) {
      const priorityResult = getValidatedStringParam(searchParams, "priority", VALID_PRIORITIES, "all")
      if (!priorityResult.isValid && searchParams.get("priority")) {
        errors.push(`Invalid priority filter, using all`)
      }
      if (priorityResult.value !== selectedDatePriorityFilter) {
        setSelectedDatePriorityFilter(priorityResult.value)
      }

      const sortByResult = getValidatedStringParam(searchParams, "sort-by", VALID_SORT_BY, "high-to-low")
      if (!sortByResult.isValid && searchParams.get("sort-by")) {
        errors.push(`Invalid sort-by, using default`)
      }
      if (sortByResult.value !== selectedDateSortBy) {
        setSelectedDateSortBy(sortByResult.value)
      }

      const taskTypeResult = getValidatedStringParam(searchParams, "task-type", VALID_TASK_TYPES, "all")
      if (!taskTypeResult.isValid && searchParams.get("task-type")) {
        errors.push(`Invalid task-type, using all`)
      }
      if (taskTypeResult.value !== selectedDateTaskTypeFilter) {
        setSelectedDateTaskTypeFilter(taskTypeResult.value)
      }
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

      // Status filter
      const statusResult = getValidatedStringParam(searchParams, "status", VALID_STATUSES, "all")
      if (!statusResult.isValid && searchParams.get("status")) {
        errors.push(`Invalid status filter, using all`)
      }
      if (statusResult.value !== historyStatusFilter) {
        setHistoryStatusFilter(statusResult.value)
      }

      // Priority filter (history section)
      const priorityResult = getValidatedStringParam(searchParams, "priority", VALID_PRIORITIES, "all")
      if (!priorityResult.isValid && searchParams.get("priority")) {
        errors.push(`Invalid priority filter, using all`)
      }
      if (priorityResult.value !== historyPriorityFilter) {
        setHistoryPriorityFilter(priorityResult.value)
      }

      // Sort by (history section)
      const sortByResult = getValidatedStringParam(searchParams, "sort-by", VALID_SORT_BY, "high-to-low")
      if (!sortByResult.isValid && searchParams.get("sort-by")) {
        errors.push(`Invalid sort-by, using default`)
      }
      if (sortByResult.value !== historySortBy) {
        setHistorySortBy(sortByResult.value)
      }

      // Task type filter (history section)
      const taskTypeResult = getValidatedStringParam(searchParams, "task-type", VALID_TASK_TYPES, "all")
      if (!taskTypeResult.isValid && searchParams.get("task-type")) {
        errors.push(`Invalid task-type, using all`)
      }
      if (taskTypeResult.value !== historyTaskTypeFilter) {
        setHistoryTaskTypeFilter(taskTypeResult.value)
      }
    }

    // Parse entry and mode
    const entryId = getStringParam(searchParams, "entry")
    const mode = getValidatedStringParam(searchParams, "mode", VALID_MODES, "view").value
    const entryType = getValidatedStringParam(searchParams, "type", VALID_ENTRY_TYPES, "todo").value

    if (entryId) {
      if (!isValidUUID(entryId)) {
        errors.push("Invalid entry ID format")
        updateURL({ entry: null, mode: null, entryType: null })
      } else {
        // Load entry if different from current editing entry
        const currentEntryId = editingTodo?.id || editingRecurringRule?.id
        const currentEntryType = editingRecurringRule ? "recurring" : "todo"
        if (!currentEntryId || currentEntryId !== entryId || currentEntryType !== entryType) {
          loadEntryFromId(entryId, entryType, mode === "edit")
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
  }, [selectedDate, activeTab, section, selectedDatePriorityFilter, selectedDateSortBy, selectedDateTaskTypeFilter, dateRange, customStartDate, customEndDate, historyStatusFilter, historyPriorityFilter, historySortBy, historyTaskTypeFilter])

  // Sync editingTodo and editingRecurringRule changes to URL
  useEffect(() => {
    if (isInitialMountRef.current) return
    if (editingTodo) {
      updateURL({ entry: editingTodo.id, entryType: "todo" })
    } else if (editingRecurringRule) {
      updateURL({ entry: editingRecurringRule.id, entryType: "recurring" })
    } else {
      updateURL({ entry: null, mode: null, entryType: null })
    }
  }, [editingTodo, editingRecurringRule])

  useEffect(() => {
    const today = getTodayDate()
    const initializeData = async () => {
      if (selectedDate === today) {
        await instantiateRecurringTasks()
      }
      await loadSelectedDateTodos()
      await loadHistoryTodos()
      await fetchRecurringRules()
    }
    initializeData()
  }, [])

  useEffect(() => {
    const today = getTodayDate()
    const loadData = async () => {
      if (selectedDate === today) {
        await instantiateRecurringTasks()
      }
      await loadSelectedDateTodos()
    }
    loadData()
  }, [selectedDate])

  useEffect(() => {
    loadHistoryTodos()
  }, [dateRange, historyStatusFilter, customStartDate, customEndDate])

  // Auto-adjust sort when priority filter changes in selected date section
  useEffect(() => {
    if (selectedDatePriorityFilter !== "all" && (selectedDateSortBy === "high-to-low" || selectedDateSortBy === "low-to-high")) {
      setSelectedDateSortBy("latest-created")
    }
  }, [selectedDatePriorityFilter])

  // Auto-adjust sort when priority filter changes in history section
  useEffect(() => {
    if (historyPriorityFilter !== "all" && (historySortBy === "high-to-low" || historySortBy === "low-to-high")) {
      setHistorySortBy("latest-created")
    }
  }, [historyPriorityFilter])

  async function instantiateRecurringTasks() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const today = getTodayDate()
      const dayOfWeek = new Date().getDay() // 0 = Sunday, 1 = Monday, etc.

      // Fetch active recurring rules
      const { data: rules, error: rulesError } = await supabase
        .from("recurring_rules")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_active", true)

      if (rulesError) throw rulesError
      if (!rules || rules.length === 0) return

      // Check if tasks already exist for today from these rules - get distinct rule IDs
      const { data: existingTasks, error: existingError } = await supabase
        .from("todos")
        .select("recurring_rule_id")
        .eq("user_id", user.id)
        .eq("due_date", today)
        .not("recurring_rule_id", "is", null)

      if (existingError) {
        console.error("[v0] Error checking existing tasks:", existingError)
        return
      }

      // Create a Set of existing rule IDs (using Set to ensure uniqueness)
      const existingRuleIds = new Set<string>()
      existingTasks?.forEach((task) => {
        if (task.recurring_rule_id) {
          existingRuleIds.add(task.recurring_rule_id)
        }
      })

      // Filter rules that should run today and don't have tasks yet
      const tasksToCreate = rules
        .filter((rule) => {
          // Skip if a task already exists for this rule on this date
          if (existingRuleIds.has(rule.id)) return false
          // Check if rule should run today based on recurrence pattern
          return shouldRunToday(rule.recurrence_pattern, dayOfWeek)
        })
        .map((rule) => ({
          user_id: user.id,
          recurring_rule_id: rule.id,
          title: rule.title,
          description: rule.description,
          tag: rule.tag,
          priority: rule.priority,
          due_date: today,
          estimated_minutes: rule.estimated_minutes,
          status: "pending",
        }))

      if (tasksToCreate.length > 0) {
        const { error: insertError } = await supabase.from("todos").insert(tasksToCreate)
        if (insertError) throw insertError
        console.log(`[v0] Created ${tasksToCreate.length} recurring tasks for today`)
      }
    } catch (error: any) {
      console.error("[v0] Error instantiating recurring tasks:", error)
    }
  }

  function shouldRunToday(pattern: string, dayOfWeek: number): boolean {
    switch (pattern) {
      case "daily":
        return true
      case "weekdays":
        return dayOfWeek >= 1 && dayOfWeek <= 5 // Monday-Friday
      case "weekly_monday":
        return dayOfWeek === 1
      case "weekly_tuesday":
        return dayOfWeek === 2
      case "weekly_wednesday":
        return dayOfWeek === 3
      case "weekly_thursday":
        return dayOfWeek === 4
      case "weekly_friday":
        return dayOfWeek === 5
      case "weekly_saturday":
        return dayOfWeek === 6
      case "weekly_sunday":
        return dayOfWeek === 0
      default:
        return false
    }
  }

  async function loadSelectedDateTodos() {
    try {
      setLoading(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from("todos")
        .select("*")
        .eq("user_id", user.id)
        .eq("due_date", selectedDate)
        .order("priority", { ascending: false })
        .order("created_at", { ascending: true, nullsLast: true })

      if (error) throw error
      setSelectedDateTodos(data || [])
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

  async function loadHistoryTodos() {
    try {
      setLoadingHistory(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      let query = supabase
        .from("todos")
        .select("*")
        .eq("user_id", user.id)
        .neq("due_date", selectedDate) // Exclude selected date tasks
        .order("due_date", { ascending: false })
        .order("priority", { ascending: false })

      // Apply date range filter
      if (dateRange === "week") {
        const startDate = format(subDays(new Date(selectedDate), 7), "yyyy-MM-dd")
        query = query.gte("due_date", startDate).lte("due_date", selectedDate)
      } else if (dateRange === "month") {
        const startDate = format(subDays(new Date(selectedDate), 30), "yyyy-MM-dd")
        query = query.gte("due_date", startDate).lte("due_date", selectedDate)
      } else if (dateRange === "custom" && customStartDate && customEndDate) {
        query = query.gte("due_date", customStartDate).lte("due_date", customEndDate)
      }
      // "all" doesn't need date filter

      // Apply status filter
      if (historyStatusFilter !== "all") {
        query = query.eq("status", historyStatusFilter)
      }

      // Note: Priority filter is now applied client-side in getFilteredAndSortedHistoryTasks

      const { data, error } = await query

      if (error) throw error
      setHistoryTodos(data || [])
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    } finally {
      setLoadingHistory(false)
    }
  }

  async function fetchRecurringRules() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from("recurring_rules")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })

      if (error) throw error
      setRecurringRules(data || [])
    } catch (error: any) {
      console.error("Error fetching recurring rules:", error)
    }
  }

  async function handleStatusChange(todoId: string, newStatus: string) {
    try {
      const { error } = await supabase
        .from("todos")
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq("id", todoId)

      if (error) throw error

      toast({
        title: "Success",
        description: `Task marked as ${newStatus}`,
      })
      loadSelectedDateTodos()
      loadHistoryTodos()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    }
  }

  async function handleDelete(todoId: string) {
    if (!confirm("Are you sure you want to delete this task?")) return

    try {
      const { error } = await supabase.from("todos").delete().eq("id", todoId)

      if (error) throw error

      toast({
        title: "Success",
        description: "Task deleted",
      })
      loadSelectedDateTodos()
      loadHistoryTodos()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    }
  }

  const formatDateShort = (dateStr: string) => {
    return new Date(dateStr + "T00:00:00").toLocaleDateString("en-IN", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    })
  }

  const formatTimeIST = (timeStr: string | null) => {
    if (!timeStr) return ""
    // Time is stored as HH:mm, format it in IST
    return timeStr
  }

  const formatDateTimeIST = (dateStr: string) => {
    return new Date(dateStr).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  // Filter and sort selected date tasks by priority, sort order, and task type
  const getFilteredAndSortedTasks = (tasks: Todo[]) => {
    let filtered = tasks
    
    // Apply priority filter
    if (selectedDatePriorityFilter !== "all") {
      filtered = filtered.filter((t) => t.priority === selectedDatePriorityFilter)
    }
    
    // Apply task type filter (normal task vs recurring task)
    if (selectedDateTaskTypeFilter === "tasks") {
      filtered = filtered.filter((t) => !t.recurring_rule_id)
    } else if (selectedDateTaskTypeFilter === "recurring") {
      filtered = filtered.filter((t) => t.recurring_rule_id !== null)
    }
    
    // Sort based on selected sort option
    const priorityOrder = { high: 3, medium: 2, low: 1 }
    return filtered.sort((a, b) => {
      if (selectedDateSortBy === "high-to-low") {
        const priorityDiff = (priorityOrder[b.priority as keyof typeof priorityOrder] || 0) - 
                             (priorityOrder[a.priority as keyof typeof priorityOrder] || 0)
        if (priorityDiff !== 0) return priorityDiff
        return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
      } else if (selectedDateSortBy === "low-to-high") {
        const priorityDiff = (priorityOrder[a.priority as keyof typeof priorityOrder] || 0) - 
                             (priorityOrder[b.priority as keyof typeof priorityOrder] || 0)
        if (priorityDiff !== 0) return priorityDiff
        return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
      } else if (selectedDateSortBy === "latest-created") {
        return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
      } else if (selectedDateSortBy === "earliest-created") {
        return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
      }
      return 0
    })
  }
  
  // Filter and sort history tasks
  const getFilteredAndSortedHistoryTasks = (tasks: Todo[]) => {
    let filtered = tasks
    
    // Apply priority filter
    if (historyPriorityFilter !== "all") {
      filtered = filtered.filter((t) => t.priority === historyPriorityFilter)
    }
    
    // Apply task type filter (normal task vs recurring task)
    if (historyTaskTypeFilter === "tasks") {
      filtered = filtered.filter((t) => !t.recurring_rule_id)
    } else if (historyTaskTypeFilter === "recurring") {
      filtered = filtered.filter((t) => t.recurring_rule_id !== null)
    }
    
    // Sort based on selected sort option
    const priorityOrder = { high: 3, medium: 2, low: 1 }
    return filtered.sort((a, b) => {
      if (historySortBy === "high-to-low") {
        const priorityDiff = (priorityOrder[b.priority as keyof typeof priorityOrder] || 0) - 
                             (priorityOrder[a.priority as keyof typeof priorityOrder] || 0)
        if (priorityDiff !== 0) return priorityDiff
        return new Date(b.due_date).getTime() - new Date(a.due_date).getTime()
      } else if (historySortBy === "low-to-high") {
        const priorityDiff = (priorityOrder[a.priority as keyof typeof priorityOrder] || 0) - 
                             (priorityOrder[b.priority as keyof typeof priorityOrder] || 0)
        if (priorityDiff !== 0) return priorityDiff
        return new Date(b.due_date).getTime() - new Date(a.due_date).getTime()
      } else if (historySortBy === "latest-created") {
        return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
      } else if (historySortBy === "earliest-created") {
        return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
      }
      return new Date(b.due_date).getTime() - new Date(a.due_date).getTime()
    })
  }

  const pendingTasks = getFilteredAndSortedTasks(selectedDateTodos.filter((t) => t.status === "pending"))
  const doneTasks = getFilteredAndSortedTasks(selectedDateTodos.filter((t) => t.status === "done"))
  const skippedTasks = getFilteredAndSortedTasks(selectedDateTodos.filter((t) => t.status === "skipped"))
  
  const filteredHistoryTodos = getFilteredAndSortedHistoryTasks(historyTodos)

  const renderTaskCard = (todo: Todo) => {
    const StatusIcon = STATUS_ICONS[todo.status as keyof typeof STATUS_ICONS] || Circle
    return (
      <Card
        key={todo.id}
        className={`${PRIORITY_COLORS[todo.priority as keyof typeof PRIORITY_COLORS]} transition-all hover:shadow-md`}
      >
        <CardContent className="pt-4">
          <div className="flex items-start gap-3">
            <button
              onClick={() => {
                handleStatusChange(todo.id, todo.status === "done" ? "pending" : "done")
              }}
              className="mt-0.5 transition-all hover:scale-110"
            >
              <StatusIcon
                className={`h-5 w-5 ${STATUS_COLORS[todo.status as keyof typeof STATUS_COLORS]} ${
                  todo.status === "done" ? "fill-current" : ""
                }`}
              />
            </button>
            <div className="flex-1 space-y-2 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <h3
                  className={`font-semibold text-sm ${
                    todo.status === "done" ? "line-through text-muted-foreground" : ""
                  }`}
                >
                  {todo.title}
                </h3>
                {todo.recurring_rule_id && (
                  <Badge variant="outline" className="shrink-0 bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800">
                    <Repeat className="h-3 w-3 mr-1" />
                    Recurring
                  </Badge>
                )}
              </div>
              {todo.description && (
                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{todo.description}</p>
              )}
              <div className="flex flex-wrap gap-1.5">
                <Badge className={`${TAG_COLORS[todo.tag as keyof typeof TAG_COLORS]} capitalize text-xs`}>
                  <Tag className="h-2.5 w-2.5 mr-1" />
                  {todo.tag}
                </Badge>
                {todo.due_time && (
                  <Badge variant="outline" className="bg-background text-xs">
                    <Clock className="h-2.5 w-2.5 mr-1" />
                    {formatTimeIST(todo.due_time)}
                  </Badge>
                )}
                {todo.estimated_minutes && (
                  <Badge variant="outline" className="bg-background text-xs">
                    {todo.estimated_minutes} min
                  </Badge>
                )}
                <Badge
                  variant={todo.priority === "high" ? "destructive" : todo.priority === "medium" ? "default" : "secondary"}
                  className="capitalize text-xs"
                >
                  {todo.priority}
                </Badge>
              </div>
              <div className="flex gap-1.5 pt-1">
                {todo.status === "pending" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleStatusChange(todo.id, "skipped")}
                    className="h-7 text-xs"
                  >
                    <XCircle className="h-3 w-3 mr-1" />
                    Skip
                  </Button>
                )}
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => setEditingTodo(todo)} 
                  className="h-7 text-xs"
                >
                  <Edit className="h-3 w-3 mr-1" />
                  Edit
                </Button>
                <Button size="sm" variant="ghost" onClick={() => handleDelete(todo.id)} className="h-7 text-xs text-destructive hover:text-destructive hover:bg-destructive/10">
                  <Trash2 className="h-3 w-3 mr-1" />
                  Delete
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="container mx-auto max-w-7xl p-4 md:p-6 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tasks</h1>
          <p className="text-muted-foreground">Manage your tasks and recurring to-dos</p>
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

      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as Tab)} className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <TabsList className="grid w-full grid-cols-2 lg:w-[400px]">
            <TabsTrigger value="tasks" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              Tasks
            </TabsTrigger>
            <TabsTrigger value="recurring" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              Recurring Rules
            </TabsTrigger>
          </TabsList>
          <Dialog open={newTodoOpen} onOpenChange={setNewTodoOpen}>
            <DialogTrigger asChild>
              <Button size="lg" className="w-full sm:w-auto">
                <Plus className="h-4 w-4 mr-2" />
                Add Task
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="text-2xl">Create New Task</DialogTitle>
                <DialogDescription>Add a new task to your to-do list</DialogDescription>
              </DialogHeader>
              <Separator className="my-4" />
                  <NewTodoForm
                    defaultDate={selectedDate}
                    onSuccess={async () => {
                      setNewTodoOpen(false)
                      await loadSelectedDateTodos()
                      await loadHistoryTodos()
                    }}
                  />
            </DialogContent>
          </Dialog>
        </div>

        <TabsContent value="tasks" className="space-y-6">
          {/* Tasks for Selected Date - 3 Column Layout */}
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Tasks for {formatDateShort(selectedDate)}</CardTitle>
                  <CardDescription>View tasks by status for the selected date</CardDescription>
                </div>
                <div className="flex gap-2">
                  <Select value={selectedDatePriorityFilter} onValueChange={setSelectedDatePriorityFilter}>
                    <SelectTrigger className="w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Priorities</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={selectedDateSortBy} onValueChange={setSelectedDateSortBy}>
                    <SelectTrigger className="w-[160px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="high-to-low" disabled={selectedDatePriorityFilter !== "all"}>High to Low</SelectItem>
                      <SelectItem value="low-to-high" disabled={selectedDatePriorityFilter !== "all"}>Low to High</SelectItem>
                      <SelectItem value="latest-created">Latest Created</SelectItem>
                      <SelectItem value="earliest-created">Earliest Created</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={selectedDateTaskTypeFilter} onValueChange={setSelectedDateTaskTypeFilter}>
                    <SelectTrigger className="w-[150px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Tasks</SelectItem>
                      <SelectItem value="tasks">Tasks</SelectItem>
                      <SelectItem value="recurring">Recurring Tasks</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="space-y-3">
                      <Skeleton className="h-6 w-24" />
                      <Skeleton className="h-32 w-full" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Pending Column */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Circle className="h-5 w-5 text-muted-foreground" />
                      <h3 className="font-semibold">Pending</h3>
                      <Badge variant="secondary" className="ml-auto">
                        {pendingTasks.length}
                      </Badge>
                    </div>
                    <div className="space-y-2 min-h-[200px]">
                      {pendingTasks.length === 0 ? (
                        <div className="text-center text-sm text-muted-foreground py-8 border-2 border-dashed rounded-lg">
                          No pending tasks
                        </div>
                      ) : (
                        pendingTasks.map(renderTaskCard)
                      )}
                    </div>
                  </div>

                  {/* Done Column */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                      <h3 className="font-semibold">Done</h3>
                      <Badge variant="secondary" className="ml-auto">
                        {doneTasks.length}
                      </Badge>
                    </div>
                    <div className="space-y-2 min-h-[200px]">
                      {doneTasks.length === 0 ? (
                        <div className="text-center text-sm text-muted-foreground py-8 border-2 border-dashed rounded-lg">
                          No completed tasks
                        </div>
                      ) : (
                        doneTasks.map(renderTaskCard)
                      )}
                    </div>
                  </div>

                  {/* Skipped Column */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <XCircle className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                      <h3 className="font-semibold">Skipped</h3>
                      <Badge variant="secondary" className="ml-auto">
                        {skippedTasks.length}
                      </Badge>
                    </div>
                    <div className="space-y-2 min-h-[200px]">
                      {skippedTasks.length === 0 ? (
                        <div className="text-center text-sm text-muted-foreground py-8 border-2 border-dashed rounded-lg">
                          No skipped tasks
                        </div>
                      ) : (
                        skippedTasks.map(renderTaskCard)
                      )}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Tasks History Section */}
          <Card ref={historySectionRef}>
            <CardHeader>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Tasks History</CardTitle>
                  <CardDescription>Browse your past tasks</CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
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
                  <Select value={historyStatusFilter} onValueChange={setHistoryStatusFilter}>
                    <SelectTrigger className="w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Tasks</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="done">Done</SelectItem>
                      <SelectItem value="skipped">Skipped</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={historyPriorityFilter} onValueChange={setHistoryPriorityFilter}>
                    <SelectTrigger className="w-[140px]">
                      <SelectValue placeholder="All Priority" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Priority</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={historySortBy} onValueChange={setHistorySortBy}>
                    <SelectTrigger className="w-[160px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="high-to-low" disabled={historyPriorityFilter !== "all"}>High to Low</SelectItem>
                      <SelectItem value="low-to-high" disabled={historyPriorityFilter !== "all"}>Low to High</SelectItem>
                      <SelectItem value="latest-created">Latest Created</SelectItem>
                      <SelectItem value="earliest-created">Earliest Created</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={historyTaskTypeFilter} onValueChange={setHistoryTaskTypeFilter}>
                    <SelectTrigger className="w-[150px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Tasks</SelectItem>
                      <SelectItem value="tasks">Tasks</SelectItem>
                      <SelectItem value="recurring">Recurring Tasks</SelectItem>
                    </SelectContent>
                  </Select>
                  {(dateRange !== "week" || historyStatusFilter !== "all" || historyPriorityFilter !== "all" || historySortBy !== "high-to-low" || historyTaskTypeFilter !== "all" || customStartDate || customEndDate) && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setDateRange("week")
                        setHistoryStatusFilter("all")
                        setHistoryPriorityFilter("all")
                        setHistorySortBy("high-to-low")
                        setHistoryTaskTypeFilter("all")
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
              </div>
            </CardHeader>
            <CardContent>
              {loadingHistory ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-24 w-full" />
                  ))}
                </div>
              ) : filteredHistoryTodos.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8">
                  <CheckCircle2 className="mb-4 h-12 w-12 text-muted-foreground" />
                  <p className="text-center text-muted-foreground">No tasks found for the selected period</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredHistoryTodos.map((todo) => {
                    const StatusIcon = STATUS_ICONS[todo.status as keyof typeof STATUS_ICONS] || Circle
                    return (
                      <Card
                        key={todo.id}
                        className={`${PRIORITY_COLORS[todo.priority as keyof typeof PRIORITY_COLORS]} transition-all hover:shadow-md`}
                      >
                        <CardContent className="pt-4">
                          <div className="flex items-start gap-3">
                            <StatusIcon
                              className={`h-5 w-5 ${STATUS_COLORS[todo.status as keyof typeof STATUS_COLORS]} ${
                                todo.status === "done" ? "fill-current" : ""
                              }`}
                            />
                            <div className="flex-1 space-y-2">
                              <div className="flex items-start justify-between gap-4">
                                <div className="flex-1">
                                  <h3
                                    className={`font-semibold text-sm ${
                                      todo.status === "done" ? "line-through text-muted-foreground" : ""
                                    }`}
                                  >
                                    {todo.title}
                                  </h3>
                                  {todo.description && (
                                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed line-clamp-2">
                                      {todo.description}
                                    </p>
                                  )}
                                </div>
                                {todo.recurring_rule_id && (
                                  <Badge variant="outline" className="shrink-0 bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800">
                                    <Repeat className="h-3 w-3 mr-1" />
                                    Recurring
                                  </Badge>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-2 items-center">
                                <Badge variant="outline" className="bg-background text-xs">
                                  <Calendar className="h-3 w-3 mr-1" />
                                  {formatDateShort(todo.due_date)}
                                </Badge>
                                <Badge className={`${TAG_COLORS[todo.tag as keyof typeof TAG_COLORS]} capitalize text-xs`}>
                                  <Tag className="h-2.5 w-2.5 mr-1" />
                                  {todo.tag}
                                </Badge>
                                {todo.due_time && (
                                  <Badge variant="outline" className="bg-background text-xs">
                                    <Clock className="h-2.5 w-2.5 mr-1" />
                                    {formatTimeIST(todo.due_time)}
                                  </Badge>
                                )}
                                {todo.estimated_minutes && (
                                  <Badge variant="outline" className="bg-background text-xs">
                                    {todo.estimated_minutes} min
                                  </Badge>
                                )}
                                <Badge
                                  variant={todo.priority === "high" ? "destructive" : todo.priority === "medium" ? "default" : "secondary"}
                                  className="capitalize text-xs"
                                >
                                  {todo.priority}
                                </Badge>
                              </div>
                              <div className="flex gap-2 pt-1">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleStatusChange(todo.id, todo.status === "pending" ? "done" : "pending")}
                                  className="h-7 text-xs"
                                >
                                  {todo.status === "pending" ? (
                                    <>
                                      <CheckCircle2 className="h-3 w-3 mr-1" />
                                      Mark Done
                                    </>
                                  ) : (
                                    <>
                                      <Circle className="h-3 w-3 mr-1" />
                                      Mark Pending
                                    </>
                                  )}
                                </Button>
                                {todo.status === "pending" && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleStatusChange(todo.id, "skipped")}
                                    className="h-7 text-xs"
                                  >
                                    <XCircle className="h-3 w-3 mr-1" />
                                    Skip
                                  </Button>
                                )}
                                <Button 
                                  size="sm" 
                                  variant="outline" 
                                  onClick={() => setEditingTodo(todo)} 
                                  className="h-7 text-xs"
                                >
                                  <Edit className="h-3 w-3 mr-1" />
                                  Edit
                                </Button>
                                <Button size="sm" variant="ghost" onClick={() => handleDelete(todo.id)} className="h-7 text-xs text-destructive hover:text-destructive hover:bg-destructive/10">
                                  <Trash2 className="h-3 w-3 mr-1" />
                                  Delete
                                </Button>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="recurring" className="space-y-6">
          <div className="flex justify-end">
            <Dialog open={newRecurringOpen} onOpenChange={setNewRecurringOpen}>
              <DialogTrigger asChild>
                <Button size="lg">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Recurring Rule
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle className="text-2xl">Create Recurring Rule</DialogTitle>
                  <DialogDescription>Set up a task that repeats automatically</DialogDescription>
                </DialogHeader>
                <Separator className="my-4" />
                <NewRecurringForm
                  onSuccess={async () => {
                    setNewRecurringOpen(false)
                    await fetchRecurringRules()
                    // If the new rule should run today and selected date is today, instantiate it
                    const today = getTodayDate()
                    if (selectedDate === today) {
                      await instantiateRecurringTasks()
                      await loadSelectedDateTodos()
                    }
                  }}
                />
              </DialogContent>
            </Dialog>
          </div>

          {recurringRules.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="pt-12 pb-12">
                <div className="flex flex-col items-center justify-center text-center space-y-4">
                  <div className="rounded-full bg-muted p-4">
                    <Repeat className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold">No recurring rules found</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      Create recurring rules to automatically generate tasks on a schedule
                    </p>
                  </div>
                  <Dialog open={newRecurringOpen} onOpenChange={setNewRecurringOpen}>
                    <DialogTrigger asChild>
                      <Button variant="outline">
                        <Plus className="h-4 w-4 mr-2" />
                        Create Recurring Rule
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle className="text-2xl">Create Recurring Rule</DialogTitle>
                        <DialogDescription>Set up a task that repeats automatically</DialogDescription>
                      </DialogHeader>
                      <Separator className="my-4" />
                      <NewRecurringForm
                        onSuccess={async () => {
                          setNewRecurringOpen(false)
                          await fetchRecurringRules()
                          // If the new rule should run today and selected date is today, instantiate it
                          const today = getTodayDate()
                          if (selectedDate === today) {
                            await instantiateRecurringTasks()
                            await loadSelectedDateTodos()
                          }
                        }}
                      />
                    </DialogContent>
                  </Dialog>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {recurringRules.map((rule) => (
                <Card key={rule.id} className="transition-all hover:shadow-md">
                  <CardContent className="pt-6">
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1.5">
                            <h3 className="font-semibold text-base">{rule.title}</h3>
                            <Badge variant={rule.is_active ? "default" : "secondary"} className="capitalize">
                              {rule.is_active ? "Active" : "Inactive"}
                            </Badge>
                          </div>
                          {rule.description && (
                            <p className="text-sm text-muted-foreground leading-relaxed">{rule.description}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge className={`${TAG_COLORS[rule.tag as keyof typeof TAG_COLORS]} capitalize`}>
                          <Tag className="h-3 w-3 mr-1" />
                          {rule.tag}
                        </Badge>
                        <Badge variant="outline" className="bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800">
                          <Repeat className="h-3 w-3 mr-1" />
                          {rule.recurrence_pattern.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
                        </Badge>
                        {rule.estimated_minutes && (
                          <Badge variant="outline" className="bg-background">
                            {rule.estimated_minutes} min
                          </Badge>
                        )}
                        <Badge
                          variant={rule.priority === "high" ? "destructive" : rule.priority === "medium" ? "default" : "secondary"}
                          className="capitalize"
                        >
                          {rule.priority}
                        </Badge>
                      </div>
                      <Separator />
                      <RecurringRuleActions rule={rule} onUpdate={fetchRecurringRules} onEdit={() => setEditingRecurringRule(rule)} />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Edit Task Dialog */}
      <Dialog open={!!editingTodo} onOpenChange={(open) => {
        if (!open) {
          setEditingTodo(null)
          updateURL({ entry: null, mode: null, entryType: null })
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl">Edit Task</DialogTitle>
            <DialogDescription>Update task details</DialogDescription>
          </DialogHeader>
          <Separator className="my-4" />
          {editingTodo && (
            <EditTodoForm
              todo={editingTodo}
              onSuccess={() => {
                setEditingTodo(null)
                loadSelectedDateTodos()
                loadHistoryTodos()
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Recurring Rule Dialog */}
      <Dialog open={!!editingRecurringRule} onOpenChange={(open) => {
        if (!open) {
          setEditingRecurringRule(null)
          updateURL({ entry: null, mode: null, entryType: null })
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl">Edit Recurring Rule</DialogTitle>
            <DialogDescription>Update recurring rule details</DialogDescription>
          </DialogHeader>
          <Separator className="my-4" />
          {editingRecurringRule && (
            <EditRecurringForm
              rule={editingRecurringRule}
              onSuccess={() => {
                setEditingRecurringRule(null)
                fetchRecurringRules()
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function NewTodoForm({ defaultDate, onSuccess }: { defaultDate: string; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()
  const supabase = createBrowserClient()

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    tag: "personal",
    priority: "medium",
    due_date: defaultDate,
    due_time: "",
    estimated_minutes: "",
  })

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!formData.title.trim()) {
      toast({
        title: "Error",
        description: "Title is required",
        variant: "destructive",
      })
      return
    }

    try {
      setLoading(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const { error } = await supabase.from("todos").insert({
        user_id: user.id,
        title: formData.title,
        description: formData.description || null,
        tag: formData.tag,
        priority: formData.priority,
        due_date: formData.due_date,
        due_time: formData.due_time || null,
        estimated_minutes: formData.estimated_minutes ? Number.parseInt(formData.estimated_minutes) : null,
        status: "pending",
      })

      if (error) throw error

      toast({
        title: "Success",
        description: "Task created successfully",
      })
      onSuccess()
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

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="title" className="text-sm font-medium">Title *</Label>
        <Input
          id="title"
          value={formData.title}
          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
          placeholder="Enter task title"
          className="h-10"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description" className="text-sm font-medium">Description</Label>
        <Textarea
          id="description"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="Optional description"
          rows={3}
          className="resize-none"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="tag" className="text-sm font-medium">Tag *</Label>
          <Select value={formData.tag} onValueChange={(value) => setFormData({ ...formData, tag: value })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TASK_TAGS.map((tag) => (
                <SelectItem key={tag} value={tag} className="capitalize">
                  {tag}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="priority" className="text-sm font-medium">Priority *</Label>
          <Select value={formData.priority} onValueChange={(value) => setFormData({ ...formData, priority: value })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="low">Low</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="high">High</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="due_date" className="text-sm font-medium">Due Date *</Label>
          <Input
            id="due_date"
            type="date"
            value={formData.due_date}
            onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
            className="h-10"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="due_time" className="text-sm font-medium">Due Time</Label>
          <Input
            id="due_time"
            type="time"
            value={formData.due_time}
            onChange={(e) => setFormData({ ...formData, due_time: e.target.value })}
            className="h-10"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="estimated_minutes" className="text-sm font-medium">Estimated Minutes</Label>
          <Input
            id="estimated_minutes"
            type="number"
            min="1"
            value={formData.estimated_minutes}
            onChange={(e) => setFormData({ ...formData, estimated_minutes: e.target.value })}
            placeholder="e.g. 30"
            className="h-10"
          />
        </div>
      </div>

      <Separator />

      <Button type="submit" disabled={loading} className="w-full" size="lg">
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Creating...
          </>
        ) : (
          <>
            <Plus className="mr-2 h-4 w-4" />
            Create Task
          </>
        )}
      </Button>
    </form>
  )
}

function NewRecurringForm({ onSuccess }: { onSuccess: () => Promise<void> }) {
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    tag: "personal",
    priority: "medium",
    estimated_minutes: "",
    recurrence_pattern: "daily",
  })
  const { toast } = useToast()
  const supabase = createBrowserClient()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!formData.title.trim()) {
      toast({
        title: "Error",
        description: "Title is required",
        variant: "destructive",
      })
      return
    }

    try {
      setLoading(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const { error } = await supabase.from("recurring_rules").insert({
        user_id: user.id,
        title: formData.title,
        description: formData.description || null,
        tag: formData.tag,
        priority: formData.priority,
        estimated_minutes: formData.estimated_minutes ? Number.parseInt(formData.estimated_minutes) : null,
        recurrence_pattern: formData.recurrence_pattern,
        is_active: true,
      })

      if (error) throw error

      toast({
        title: "Success",
        description: "Recurring rule created successfully",
      })
      await onSuccess()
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

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="r-title" className="text-sm font-medium">Title *</Label>
        <Input
          id="r-title"
          value={formData.title}
          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
          placeholder="Enter recurring task title"
          className="h-10"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="r-description" className="text-sm font-medium">Description</Label>
        <Textarea
          id="r-description"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="Optional description"
          rows={3}
          className="resize-none"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="r-tag" className="text-sm font-medium">Tag *</Label>
          <Select value={formData.tag} onValueChange={(value) => setFormData({ ...formData, tag: value })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TASK_TAGS.map((tag) => (
                <SelectItem key={tag} value={tag} className="capitalize">
                  {tag}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="r-priority" className="text-sm font-medium">Priority *</Label>
          <Select value={formData.priority} onValueChange={(value) => setFormData({ ...formData, priority: value })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="low">Low</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="high">High</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="r-recurrence" className="text-sm font-medium">Recurrence Pattern *</Label>
          <Select
            value={formData.recurrence_pattern}
            onValueChange={(value) => setFormData({ ...formData, recurrence_pattern: value })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="daily">Daily</SelectItem>
              <SelectItem value="weekdays">Weekdays (Mon-Fri)</SelectItem>
              <SelectItem value="weekly_monday">Every Monday</SelectItem>
              <SelectItem value="weekly_tuesday">Every Tuesday</SelectItem>
              <SelectItem value="weekly_wednesday">Every Wednesday</SelectItem>
              <SelectItem value="weekly_thursday">Every Thursday</SelectItem>
              <SelectItem value="weekly_friday">Every Friday</SelectItem>
              <SelectItem value="weekly_saturday">Every Saturday</SelectItem>
              <SelectItem value="weekly_sunday">Every Sunday</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="r-estimated_minutes" className="text-sm font-medium">Estimated Minutes</Label>
          <Input
            id="r-estimated_minutes"
            type="number"
            min="1"
            value={formData.estimated_minutes}
            onChange={(e) => setFormData({ ...formData, estimated_minutes: e.target.value })}
            placeholder="e.g. 30"
            className="h-10"
          />
        </div>
      </div>

      <Separator />

      <Button type="submit" disabled={loading} className="w-full" size="lg">
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Creating...
          </>
        ) : (
          <>
            <Repeat className="mr-2 h-4 w-4" />
            Create Recurring Rule
          </>
        )}
      </Button>
    </form>
  )
}

function EditTodoForm({ todo, onSuccess }: { todo: Todo; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()
  const supabase = createBrowserClient()

  const [formData, setFormData] = useState({
    title: todo.title,
    description: todo.description || "",
    tag: todo.tag,
    priority: todo.priority,
    due_date: todo.due_date,
    due_time: todo.due_time || "",
    estimated_minutes: todo.estimated_minutes?.toString() || "",
  })

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!formData.title.trim()) {
      toast({
        title: "Error",
        description: "Title is required",
        variant: "destructive",
      })
      return
    }

    try {
      setLoading(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const { error } = await supabase
        .from("todos")
        .update({
          title: formData.title,
          description: formData.description || null,
          tag: formData.tag,
          priority: formData.priority,
          due_date: formData.due_date,
          due_time: formData.due_time || null,
          estimated_minutes: formData.estimated_minutes ? Number.parseInt(formData.estimated_minutes) : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", todo.id)
        .eq("user_id", user.id)

      if (error) throw error

      toast({
        title: "Success",
        description: "Task updated successfully",
      })
      onSuccess()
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

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="edit-title" className="text-sm font-medium">Title *</Label>
        <Input
          id="edit-title"
          value={formData.title}
          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
          placeholder="Enter task title"
          className="h-10"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="edit-description" className="text-sm font-medium">Description</Label>
        <Textarea
          id="edit-description"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="Optional description"
          rows={3}
          className="resize-none"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="edit-tag" className="text-sm font-medium">Tag *</Label>
          <Select value={formData.tag} onValueChange={(value) => setFormData({ ...formData, tag: value })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TASK_TAGS.map((tag) => (
                <SelectItem key={tag} value={tag} className="capitalize">
                  {tag}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="edit-priority" className="text-sm font-medium">Priority *</Label>
          <Select value={formData.priority} onValueChange={(value) => setFormData({ ...formData, priority: value })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="low">Low</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="high">High</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="edit-due_date" className="text-sm font-medium">Due Date *</Label>
          <Input
            id="edit-due_date"
            type="date"
            value={formData.due_date}
            onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
            className="h-10"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="edit-due_time" className="text-sm font-medium">Due Time</Label>
          <Input
            id="edit-due_time"
            type="time"
            value={formData.due_time}
            onChange={(e) => setFormData({ ...formData, due_time: e.target.value })}
            className="h-10"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="edit-estimated_minutes" className="text-sm font-medium">Estimated Minutes</Label>
          <Input
            id="edit-estimated_minutes"
            type="number"
            min="1"
            value={formData.estimated_minutes}
            onChange={(e) => setFormData({ ...formData, estimated_minutes: e.target.value })}
            placeholder="e.g. 30"
            className="h-10"
          />
        </div>
      </div>

      <Separator />

      <Button type="submit" disabled={loading} className="w-full" size="lg">
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Updating...
          </>
        ) : (
          <>
            <Edit className="mr-2 h-4 w-4" />
            Update Task
          </>
        )}
      </Button>
    </form>
  )
}

function EditRecurringForm({ rule, onSuccess }: { rule: RecurringRule; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    title: rule.title,
    description: rule.description || "",
    tag: rule.tag,
    priority: rule.priority,
    estimated_minutes: rule.estimated_minutes?.toString() || "",
    recurrence_pattern: rule.recurrence_pattern,
  })
  const { toast } = useToast()
  const supabase = createBrowserClient()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!formData.title.trim()) {
      toast({
        title: "Error",
        description: "Title is required",
        variant: "destructive",
      })
      return
    }

    try {
      setLoading(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const { error } = await supabase
        .from("recurring_rules")
        .update({
          title: formData.title,
          description: formData.description || null,
          tag: formData.tag,
          priority: formData.priority,
          estimated_minutes: formData.estimated_minutes ? Number.parseInt(formData.estimated_minutes) : null,
          recurrence_pattern: formData.recurrence_pattern,
          updated_at: new Date().toISOString(),
        })
        .eq("id", rule.id)
        .eq("user_id", user.id)

      if (error) throw error

      toast({
        title: "Success",
        description: "Recurring rule updated successfully",
      })
      onSuccess()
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

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="edit-r-title" className="text-sm font-medium">Title *</Label>
        <Input
          id="edit-r-title"
          value={formData.title}
          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
          placeholder="Enter recurring task title"
          className="h-10"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="edit-r-description" className="text-sm font-medium">Description</Label>
        <Textarea
          id="edit-r-description"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="Optional description"
          rows={3}
          className="resize-none"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="edit-r-tag" className="text-sm font-medium">Tag *</Label>
          <Select value={formData.tag} onValueChange={(value) => setFormData({ ...formData, tag: value })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TASK_TAGS.map((tag) => (
                <SelectItem key={tag} value={tag} className="capitalize">
                  {tag}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="edit-r-priority" className="text-sm font-medium">Priority *</Label>
          <Select value={formData.priority} onValueChange={(value) => setFormData({ ...formData, priority: value })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="low">Low</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="high">High</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="edit-r-recurrence" className="text-sm font-medium">Recurrence Pattern *</Label>
          <Select
            value={formData.recurrence_pattern}
            onValueChange={(value) => setFormData({ ...formData, recurrence_pattern: value })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="daily">Daily</SelectItem>
              <SelectItem value="weekdays">Weekdays (Mon-Fri)</SelectItem>
              <SelectItem value="weekly_monday">Every Monday</SelectItem>
              <SelectItem value="weekly_tuesday">Every Tuesday</SelectItem>
              <SelectItem value="weekly_wednesday">Every Wednesday</SelectItem>
              <SelectItem value="weekly_thursday">Every Thursday</SelectItem>
              <SelectItem value="weekly_friday">Every Friday</SelectItem>
              <SelectItem value="weekly_saturday">Every Saturday</SelectItem>
              <SelectItem value="weekly_sunday">Every Sunday</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="edit-r-estimated_minutes" className="text-sm font-medium">Estimated Minutes</Label>
          <Input
            id="edit-r-estimated_minutes"
            type="number"
            min="1"
            value={formData.estimated_minutes}
            onChange={(e) => setFormData({ ...formData, estimated_minutes: e.target.value })}
            placeholder="e.g. 30"
            className="h-10"
          />
        </div>
      </div>

      <Separator />

      <Button type="submit" disabled={loading} className="w-full" size="lg">
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Updating...
          </>
        ) : (
          <>
            <Edit className="mr-2 h-4 w-4" />
            Update Recurring Rule
          </>
        )}
      </Button>
    </form>
  )
}

function RecurringRuleActions({ rule, onUpdate, onEdit }: { rule: RecurringRule; onUpdate: () => void; onEdit: () => void }) {
  const { toast } = useToast()
  const supabase = createBrowserClient()

  async function toggleActive() {
    try {
      const { error } = await supabase
        .from("recurring_rules")
        .update({ is_active: !rule.is_active, updated_at: new Date().toISOString() })
        .eq("id", rule.id)

      if (error) throw error

      toast({
        title: "Success",
        description: `Rule ${rule.is_active ? "deactivated" : "activated"}`,
      })
      onUpdate()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    }
  }

  async function handleDelete() {
    if (!confirm("Are you sure you want to delete this recurring rule?")) return

    try {
      const { error } = await supabase.from("recurring_rules").delete().eq("id", rule.id)

      if (error) throw error

      toast({
        title: "Success",
        description: "Recurring rule deleted",
      })
      onUpdate()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    }
  }

  return (
    <div className="flex gap-2">
      <Button size="sm" variant="outline" onClick={onEdit} className="h-8">
        <Edit className="h-3 w-3 mr-1.5" />
        Edit
      </Button>
      <Button size="sm" variant="outline" onClick={toggleActive} className="h-8">
        {rule.is_active ? (
          <>
            <XCircle className="h-3 w-3 mr-1.5" />
            Deactivate
          </>
        ) : (
          <>
            <CheckCircle2 className="h-3 w-3 mr-1.5" />
            Activate
          </>
        )}
      </Button>
      <Button size="sm" variant="ghost" onClick={handleDelete} className="h-8 text-destructive hover:text-destructive hover:bg-destructive/10">
        <Trash2 className="h-3 w-3 mr-1.5" />
        Delete
      </Button>
    </div>
  )
}
