import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Activity, Calendar, TrendingUp, Heart, CheckCircle2, Clock, Dumbbell, Brain } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { format, startOfWeek, endOfWeek } from "date-fns"

export default async function DashboardPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null

  const today = new Date().toISOString().split("T")[0]
  const weekStart = format(startOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd")
  const weekEnd = format(endOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd")

  const { data: todayData } = await supabase
    .from("life_days")
    .select("*")
    .eq("user_id", user.id)
    .eq("date", today)
    .maybeSingle()

  const { data: weekData } = await supabase
    .from("life_days")
    .select("*")
    .eq("user_id", user.id)
    .gte("date", weekStart)
    .lte("date", weekEnd)
    .order("date", { ascending: true })

  const { data: recentScores } = await supabase
    .from("life_days")
    .select("date, life_score, physical_score, digital_score")
    .eq("user_id", user.id)
    .order("date", { ascending: false })
    .limit(7)

  const { data: todayTodos } = await supabase
    .from("todos")
    .select("*")
    .eq("user_id", user.id)
    .eq("due_date", today)
    .eq("status", "pending")
    .order("priority", { ascending: false })
    .limit(5)

  const { data: activeEpisodes } = await supabase
    .from("disease_episodes")
    .select("*")
    .eq("user_id", user.id)
    .is("end_date", null)

  const { data: recentJournal } = await supabase
    .from("journal_entries")
    .select("*, life_days(date, day_rating, mood_tag)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  const weekAvg = weekData?.length
    ? {
        life_score: (weekData.reduce((sum, d) => sum + (d.life_score || 0), 0) / weekData.length).toFixed(1),
        physical_score: (weekData.reduce((sum, d) => sum + (d.physical_score || 0), 0) / weekData.length).toFixed(1),
        digital_score: (weekData.reduce((sum, d) => sum + (d.digital_score || 0), 0) / weekData.length).toFixed(1),
        health_score: (weekData.reduce((sum, d) => sum + (d.health_score || 0), 0) / weekData.length).toFixed(1),
      }
    : null

  const todayCompletion = todayData
    ? Math.round(
        (((todayData.sleep_hours ? 1 : 0) +
          (todayData.brush_morning_done ? 1 : 0) +
          (todayData.brush_night_done ? 1 : 0) +
          (todayData.no_fap_success !== null ? 1 : 0) +
          (todayData.study_minutes ? 1 : 0)) /
          5) *
          100,
      )
    : 0

  return (
    <div className="container mx-auto p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">Welcome back! Here&apos;s your life overview.</p>
        </div>
        <Badge variant="outline" className="text-lg px-4 py-2">
          {format(new Date(), "EEE, MMM dd")}
        </Badge>
      </div>

      {/* Score Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Life Score</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{todayData?.life_score?.toFixed(0) || "—"}/100</div>
            <p className="text-xs text-muted-foreground">Week avg: {weekAvg?.life_score || "—"}</p>
            {todayData?.life_score && <Progress value={todayData.life_score} className="mt-2" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Physical Score</CardTitle>
            <Dumbbell className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{todayData?.physical_score?.toFixed(0) || "—"}/100</div>
            <p className="text-xs text-muted-foreground">Week avg: {weekAvg?.physical_score || "—"}</p>
            {todayData?.physical_score && <Progress value={todayData.physical_score} className="mt-2" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Digital Score</CardTitle>
            <Brain className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{todayData?.digital_score?.toFixed(0) || "—"}/100</div>
            <p className="text-xs text-muted-foreground">Week avg: {weekAvg?.digital_score || "—"}</p>
            {todayData?.digital_score && <Progress value={todayData.digital_score} className="mt-2" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Health Score</CardTitle>
            <Heart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{todayData?.health_score?.toFixed(0) || "—"}/100</div>
            <p className="text-xs text-muted-foreground">Week avg: {weekAvg?.health_score || "—"}</p>
            {todayData?.health_score && <Progress value={todayData.health_score} className="mt-2" />}
          </CardContent>
        </Card>
      </div>

      {/* Today's Summary & Alerts */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Today&apos;s Progress</CardTitle>
            <CardDescription>Your daily habit completion</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Overall Completion</span>
                <span className="text-sm text-muted-foreground">{todayCompletion}%</span>
              </div>
              <Progress value={todayCompletion} />
            </div>

            <div className="space-y-2">
              <HabitItem
                label="Sleep Logged"
                completed={!!todayData?.sleep_hours}
                value={todayData?.sleep_hours ? `${todayData.sleep_hours.toFixed(1)}h` : undefined}
              />
              <HabitItem
                label="Morning Brush"
                completed={!!todayData?.brush_morning_done}
                onTime={todayData?.brush_morning_on_time}
              />
              <HabitItem
                label="Night Brush"
                completed={!!todayData?.brush_night_done}
                onTime={todayData?.brush_night_on_time}
              />
              <HabitItem label="No-Fap Success" completed={todayData?.no_fap_success === true} />
              <HabitItem
                label="Study Time"
                completed={!!todayData?.study_minutes}
                value={todayData?.study_minutes ? `${todayData.study_minutes}min` : undefined}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pending Tasks</CardTitle>
            <CardDescription>Today&apos;s to-dos</CardDescription>
          </CardHeader>
          <CardContent>
            {!todayTodos || todayTodos.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground">
                <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-green-500" />
                <p>No pending tasks for today!</p>
              </div>
            ) : (
              <div className="space-y-2">
                {todayTodos.map((todo) => (
                  <div key={todo.id} className="flex items-center gap-2 p-2 rounded-lg border">
                    <div className="flex-1">
                      <p className="text-sm font-medium">{todo.title}</p>
                      {todo.due_time && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {todo.due_time}
                        </p>
                      )}
                    </div>
                    <Badge variant={todo.priority === "high" ? "destructive" : "secondary"}>{todo.priority}</Badge>
                  </div>
                ))}
                {todayTodos.length >= 5 && (
                  <a href="/todos" className="block text-sm text-center text-primary hover:underline">
                    View all tasks →
                  </a>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Health Alerts & Journal */}
      <div className="grid gap-4 md:grid-cols-2">
        {activeEpisodes && activeEpisodes.length > 0 && (
          <Card className="border-destructive">
            <CardHeader>
              <CardTitle className="text-destructive">Active Health Issues</CardTitle>
              <CardDescription>Current health episodes</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {activeEpisodes.map((episode) => (
                <div key={episode.id} className="p-2 rounded-lg bg-destructive/10">
                  <div className="flex items-center justify-between">
                    <p className="font-medium">{episode.name}</p>
                    <Badge variant="destructive">Severity: {episode.severity}/10</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Since {format(new Date(episode.start_date), "MMM dd, yyyy")}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {recentJournal && (
          <Card>
            <CardHeader>
              <CardTitle>Latest Journal Entry</CardTitle>
              <CardDescription>
                {recentJournal.life_days ? format(new Date(recentJournal.life_days.date), "MMM dd, yyyy") : "Recent"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2 mb-2">
                {recentJournal.life_days?.day_rating && <Badge>Rating: {recentJournal.life_days.day_rating}/10</Badge>}
                {recentJournal.life_days?.mood_tag && (
                  <Badge variant="outline">{recentJournal.life_days.mood_tag}</Badge>
                )}
              </div>
              {recentJournal.text && <p className="text-sm text-muted-foreground line-clamp-3">{recentJournal.text}</p>}
              <a href="/journal" className="block mt-2 text-sm text-primary hover:underline">
                View all entries →
              </a>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Get started with logging your day</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
          <a
            href="/day"
            className="flex flex-col items-center justify-center rounded-lg border border-border p-4 text-center transition-colors hover:bg-muted"
          >
            <Calendar className="mb-2 h-8 w-8 text-primary" />
            <span className="text-sm font-medium">Log Today</span>
          </a>
          <a
            href="/journal"
            className="flex flex-col items-center justify-center rounded-lg border border-border p-4 text-center transition-colors hover:bg-muted"
          >
            <Activity className="mb-2 h-8 w-8 text-primary" />
            <span className="text-sm font-medium">Write Journal</span>
          </a>
          <a
            href="/todos"
            className="flex flex-col items-center justify-center rounded-lg border border-border p-4 text-center transition-colors hover:bg-muted"
          >
            <CheckCircle2 className="mb-2 h-8 w-8 text-primary" />
            <span className="text-sm font-medium">Manage Tasks</span>
          </a>
          <a
            href="/import"
            className="flex flex-col items-center justify-center rounded-lg border border-border p-4 text-center transition-colors hover:bg-muted"
          >
            <TrendingUp className="mb-2 h-8 w-8 text-primary" />
            <span className="text-sm font-medium">Import Data</span>
          </a>
        </CardContent>
      </Card>
    </div>
  )
}

function HabitItem({
  label,
  completed,
  onTime,
  value,
}: {
  label: string
  completed: boolean
  onTime?: boolean | null
  value?: string
}) {
  return (
    <div className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
      <span className="text-sm">{label}</span>
      <div className="flex items-center gap-2">
        {value && <span className="text-xs text-muted-foreground">{value}</span>}
        {completed ? (
          <Badge variant={onTime === false ? "secondary" : "default"} className="text-xs">
            {onTime === false ? "Late" : "Done"}
          </Badge>
        ) : (
          <Badge variant="outline" className="text-xs">
            Pending
          </Badge>
        )}
      </div>
    </div>
  )
}
