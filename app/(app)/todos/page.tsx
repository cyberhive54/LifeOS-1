"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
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
import { Plus, Calendar, Clock, Tag, Repeat } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { format } from "date-fns"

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

const TAG_COLORS = {
  health: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  work: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  study: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  personal: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  grocery: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  food: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  casual: "bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400",
}

const PRIORITY_COLORS = {
  low: "border-l-4 border-l-gray-300 dark:border-l-gray-600",
  medium: "border-l-4 border-l-yellow-400",
  high: "border-l-4 border-l-red-500",
}

export default function TodosPage() {
  const [todos, setTodos] = useState<Todo[]>([])
  const [recurringRules, setRecurringRules] = useState<RecurringRule[]>([])
  const [loading, setLoading] = useState(true)
  const [filterTag, setFilterTag] = useState<string>("all")
  const [filterStatus, setFilterStatus] = useState<string>("pending")
  const [newTodoOpen, setNewTodoOpen] = useState(false)
  const [newRecurringOpen, setNewRecurringOpen] = useState(false)
  const { toast } = useToast()
  const supabase = createBrowserClient()

  useEffect(() => {
    instantiateRecurringTasks().then(() => {
      fetchTodos()
    })
    fetchRecurringRules()
  }, [filterTag, filterStatus])

  async function instantiateRecurringTasks() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const today = format(new Date(), "yyyy-MM-dd")
      const dayOfWeek = new Date().getDay() // 0 = Sunday, 1 = Monday, etc.

      // Fetch active recurring rules
      const { data: rules, error: rulesError } = await supabase
        .from("recurring_rules")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_active", true)

      if (rulesError) throw rulesError
      if (!rules || rules.length === 0) return

      // Check if tasks already exist for today from these rules
      const { data: existingTasks } = await supabase
        .from("todos")
        .select("recurring_rule_id")
        .eq("user_id", user.id)
        .eq("due_date", today)
        .not("recurring_rule_id", "is", null)

      const existingRuleIds = new Set(existingTasks?.map((t) => t.recurring_rule_id) || [])

      // Filter rules that should run today and don't have tasks yet
      const tasksToCreate = rules
        .filter((rule) => {
          if (existingRuleIds.has(rule.id)) return false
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

  async function fetchTodos() {
    try {
      setLoading(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      let query = supabase
        .from("todos")
        .select("*")
        .eq("user_id", user.id)
        .order("due_date", { ascending: true })
        .order("priority", { ascending: false })

      if (filterStatus !== "all") {
        query = query.eq("status", filterStatus)
      }

      if (filterTag !== "all") {
        query = query.eq("tag", filterTag)
      }

      const { data, error } = await query

      if (error) throw error
      setTodos(data || [])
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
      fetchTodos()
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
      fetchTodos()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    }
  }

  return (
    <div className="container mx-auto p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">To-Dos</h1>
          <p className="text-muted-foreground">Manage your tasks and recurring to-dos</p>
        </div>
        <Dialog open={newTodoOpen} onOpenChange={setNewTodoOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Task
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create New Task</DialogTitle>
              <DialogDescription>Add a new task to your to-do list</DialogDescription>
            </DialogHeader>
            <NewTodoForm
              onSuccess={() => {
                setNewTodoOpen(false)
                fetchTodos()
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="tasks" className="space-y-4">
        <TabsList>
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
          <TabsTrigger value="recurring">Recurring Rules</TabsTrigger>
        </TabsList>

        <TabsContent value="tasks" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Filters</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-4">
              <div className="flex-1 min-w-[200px]">
                <Label>Status</Label>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="done">Done</SelectItem>
                    <SelectItem value="skipped">Skipped</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1 min-w-[200px]">
                <Label>Tag</Label>
                <Select value={filterTag} onValueChange={setFilterTag}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="health">Health</SelectItem>
                    <SelectItem value="work">Work</SelectItem>
                    <SelectItem value="study">Study</SelectItem>
                    <SelectItem value="personal">Personal</SelectItem>
                    <SelectItem value="grocery">Grocery</SelectItem>
                    <SelectItem value="food">Food</SelectItem>
                    <SelectItem value="casual">Casual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {loading ? (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center text-muted-foreground">Loading tasks...</div>
              </CardContent>
            </Card>
          ) : todos.length === 0 ? (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center text-muted-foreground">No tasks found</div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {todos.map((todo) => (
                <Card key={todo.id} className={`${PRIORITY_COLORS[todo.priority as keyof typeof PRIORITY_COLORS]}`}>
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <Checkbox
                        checked={todo.status === "done"}
                        onCheckedChange={(checked) => {
                          handleStatusChange(todo.id, checked ? "done" : "pending")
                        }}
                      />
                      <div className="flex-1 space-y-2">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <h3
                              className={`font-medium ${todo.status === "done" ? "line-through text-muted-foreground" : ""}`}
                            >
                              {todo.title}
                            </h3>
                            {todo.description && (
                              <p className="text-sm text-muted-foreground mt-1">{todo.description}</p>
                            )}
                          </div>
                          {todo.recurring_rule_id && (
                            <Badge variant="outline" className="shrink-0">
                              <Repeat className="h-3 w-3 mr-1" />
                              Recurring
                            </Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2 text-sm">
                          <Badge className={TAG_COLORS[todo.tag as keyof typeof TAG_COLORS]}>
                            <Tag className="h-3 w-3 mr-1" />
                            {todo.tag}
                          </Badge>
                          <Badge variant="outline">
                            <Calendar className="h-3 w-3 mr-1" />
                            {format(new Date(todo.due_date), "MMM dd, yyyy")}
                          </Badge>
                          {todo.due_time && (
                            <Badge variant="outline">
                              <Clock className="h-3 w-3 mr-1" />
                              {todo.due_time}
                            </Badge>
                          )}
                          {todo.estimated_minutes && <Badge variant="outline">{todo.estimated_minutes} min</Badge>}
                          <Badge variant={todo.priority === "high" ? "destructive" : "secondary"}>
                            {todo.priority}
                          </Badge>
                        </div>
                        <div className="flex gap-2">
                          {todo.status === "pending" && (
                            <Button size="sm" variant="outline" onClick={() => handleStatusChange(todo.id, "skipped")}>
                              Skip
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" onClick={() => handleDelete(todo.id)}>
                            Delete
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="recurring" className="space-y-4">
          <div className="flex justify-end">
            <Dialog open={newRecurringOpen} onOpenChange={setNewRecurringOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Recurring Rule
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Create Recurring Rule</DialogTitle>
                  <DialogDescription>Set up a task that repeats automatically</DialogDescription>
                </DialogHeader>
                <NewRecurringForm
                  onSuccess={() => {
                    setNewRecurringOpen(false)
                    fetchRecurringRules()
                  }}
                />
              </DialogContent>
            </Dialog>
          </div>

          {recurringRules.length === 0 ? (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center text-muted-foreground">No recurring rules found</div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {recurringRules.map((rule) => (
                <Card key={rule.id}>
                  <CardContent className="pt-6">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-medium">{rule.title}</h3>
                          {rule.description && <p className="text-sm text-muted-foreground mt-1">{rule.description}</p>}
                        </div>
                        <Badge variant={rule.is_active ? "default" : "secondary"}>
                          {rule.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap gap-2 text-sm">
                        <Badge className={TAG_COLORS[rule.tag as keyof typeof TAG_COLORS]}>{rule.tag}</Badge>
                        <Badge variant="outline">
                          <Repeat className="h-3 w-3 mr-1" />
                          {rule.recurrence_pattern.replace(/_/g, " ")}
                        </Badge>
                        {rule.estimated_minutes && <Badge variant="outline">{rule.estimated_minutes} min</Badge>}
                        <Badge variant={rule.priority === "high" ? "destructive" : "secondary"}>{rule.priority}</Badge>
                      </div>
                      <RecurringRuleActions rule={rule} onUpdate={fetchRecurringRules} />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

function NewTodoForm({ onSuccess }: { onSuccess: () => void }) {
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    tag: "personal",
    priority: "medium",
    due_date: format(new Date(), "yyyy-MM-dd"),
    due_time: "",
    estimated_minutes: "",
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
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="title">Title *</Label>
        <Input
          id="title"
          value={formData.title}
          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
          placeholder="Enter task title"
        />
      </div>

      <div>
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="Optional description"
          rows={3}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="tag">Tag *</Label>
          <Select value={formData.tag} onValueChange={(value) => setFormData({ ...formData, tag: value })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="health">Health</SelectItem>
              <SelectItem value="work">Work</SelectItem>
              <SelectItem value="study">Study</SelectItem>
              <SelectItem value="personal">Personal</SelectItem>
              <SelectItem value="grocery">Grocery</SelectItem>
              <SelectItem value="food">Food</SelectItem>
              <SelectItem value="casual">Casual</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="priority">Priority *</Label>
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

        <div>
          <Label htmlFor="due_date">Due Date *</Label>
          <Input
            id="due_date"
            type="date"
            value={formData.due_date}
            onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
          />
        </div>

        <div>
          <Label htmlFor="due_time">Due Time</Label>
          <Input
            id="due_time"
            type="time"
            value={formData.due_time}
            onChange={(e) => setFormData({ ...formData, due_time: e.target.value })}
          />
        </div>

        <div>
          <Label htmlFor="estimated_minutes">Estimated Minutes</Label>
          <Input
            id="estimated_minutes"
            type="number"
            min="1"
            value={formData.estimated_minutes}
            onChange={(e) => setFormData({ ...formData, estimated_minutes: e.target.value })}
            placeholder="e.g. 30"
          />
        </div>
      </div>

      <Button type="submit" disabled={loading} className="w-full">
        {loading ? "Creating..." : "Create Task"}
      </Button>
    </form>
  )
}

function NewRecurringForm({ onSuccess }: { onSuccess: () => void }) {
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
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="r-title">Title *</Label>
        <Input
          id="r-title"
          value={formData.title}
          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
          placeholder="Enter recurring task title"
        />
      </div>

      <div>
        <Label htmlFor="r-description">Description</Label>
        <Textarea
          id="r-description"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="Optional description"
          rows={3}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="r-tag">Tag *</Label>
          <Select value={formData.tag} onValueChange={(value) => setFormData({ ...formData, tag: value })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="health">Health</SelectItem>
              <SelectItem value="work">Work</SelectItem>
              <SelectItem value="study">Study</SelectItem>
              <SelectItem value="personal">Personal</SelectItem>
              <SelectItem value="grocery">Grocery</SelectItem>
              <SelectItem value="food">Food</SelectItem>
              <SelectItem value="casual">Casual</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="r-priority">Priority *</Label>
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

        <div>
          <Label htmlFor="r-recurrence">Recurrence Pattern *</Label>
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

        <div>
          <Label htmlFor="r-estimated_minutes">Estimated Minutes</Label>
          <Input
            id="r-estimated_minutes"
            type="number"
            min="1"
            value={formData.estimated_minutes}
            onChange={(e) => setFormData({ ...formData, estimated_minutes: e.target.value })}
            placeholder="e.g. 30"
          />
        </div>
      </div>

      <Button type="submit" disabled={loading} className="w-full">
        {loading ? "Creating..." : "Create Recurring Rule"}
      </Button>
    </form>
  )
}

function RecurringRuleActions({ rule, onUpdate }: { rule: RecurringRule; onUpdate: () => void }) {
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
      <Button size="sm" variant="outline" onClick={toggleActive}>
        {rule.is_active ? "Deactivate" : "Activate"}
      </Button>
      <Button size="sm" variant="ghost" onClick={handleDelete}>
        Delete
      </Button>
    </div>
  )
}
