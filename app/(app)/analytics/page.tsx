"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Line, LineChart, Bar, BarChart, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Legend } from "recharts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { format, subDays } from "date-fns"
import { Activity, Dumbbell, Brain, Heart } from "lucide-react"

type AnalyticsPeriod = "7days" | "30days" | "90days"

type DayScore = {
  date: string
  life_score: number
  physical_score: number
  digital_score: number
  health_score: number
}

type JournalData = {
  date: string
  rating: number
  mood: string
}

type DigitalData = {
  date: string
  android_total: number
  pc_total: number
  total: number
}

export default function AnalyticsPage() {
  const [period, setPeriod] = useState<AnalyticsPeriod>("30days")
  const [loading, setLoading] = useState(true)
  const [scores, setScores] = useState<DayScore[]>([])
  const [journalData, setJournalData] = useState<JournalData[]>([])
  const [digitalData, setDigitalData] = useState<DigitalData[]>([])
  const [averages, setAverages] = useState({
    life_score: 0,
    physical_score: 0,
    digital_score: 0,
    health_score: 0,
  })
  const supabase = createBrowserClient()

  useEffect(() => {
    fetchAnalytics()
  }, [period])

  async function fetchAnalytics() {
    try {
      setLoading(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const days = Number.parseInt(period.replace("days", ""))
      const startDate = format(subDays(new Date(), days), "yyyy-MM-dd")

      console.log("[v0] Fetching analytics from:", startDate, "to today")

      // Fetch life days with scores
      const { data: lifeDays, error: lifeDaysError } = await supabase
        .from("life_days")
        .select("*")
        .eq("user_id", user.id)
        .gte("date", startDate)
        .order("date", { ascending: true })

      if (lifeDaysError) {
        console.error("[v0] Life days error:", lifeDaysError)
        throw lifeDaysError
      }

      console.log("[v0] Life days fetched:", lifeDays?.length || 0)

      // Process scores
      const scoresData: DayScore[] = (lifeDays || []).map((day) => ({
        date: format(new Date(day.date), "MMM dd"),
        life_score: day.life_score || 0,
        physical_score: day.physical_score || 0,
        digital_score: day.digital_score || 0,
        health_score: day.health_score || 0,
      }))
      setScores(scoresData)

      // Calculate averages
      if (scoresData.length > 0) {
        const avg = {
          life_score: Math.round(scoresData.reduce((sum, d) => sum + d.life_score, 0) / scoresData.length),
          physical_score: Math.round(scoresData.reduce((sum, d) => sum + d.physical_score, 0) / scoresData.length),
          digital_score: Math.round(scoresData.reduce((sum, d) => sum + d.digital_score, 0) / scoresData.length),
          health_score: Math.round(scoresData.reduce((sum, d) => sum + d.health_score, 0) / scoresData.length),
        }
        setAverages(avg)
      }

      // Fetch journal entries
      const { data: lifeDaysWithJournal, error: journalsError } = await supabase
        .from("life_days")
        .select("date, day_rating, mood_tag, journal_entries!inner(id)")
        .eq("user_id", user.id)
        .gte("date", startDate)
        .not("day_rating", "is", null)
        .order("date", { ascending: true })

      if (journalsError) {
        console.error("[v0] Journal query error:", journalsError)
        throw journalsError
      }

      console.log("[v0] Journal entries fetched:", lifeDaysWithJournal?.length || 0)

      // Filter to only days that have journal entries and have a rating
      const journalsData: JournalData[] = (lifeDaysWithJournal || [])
        .filter((day: any) => day.day_rating != null)
        .map((day: any) => ({
          date: format(new Date(day.date), "MMM dd"),
          rating: day.day_rating,
          mood: day.mood_tag || "N/A",
        }))
      setJournalData(journalsData)

      // Fetch digital usage data
      const { data: androidData, error: androidError } = await supabase
        .from("android_daily_totals")
        .select("life_day_id, raw_screen_minutes, life_days!inner(date)")
        .eq("user_id", user.id)
        .gte("life_days.date", startDate)

      if (androidError) {
        console.error("[v0] Android data error:", {
          message: androidError.message,
          code: androidError.code,
          details: androidError.details,
        })
      }

      // Fetch PC sessions and join with life_days for dates
      const { data: pcData, error: pcError } = await supabase
        .from("pc_sessions")
        .select("life_day_id, duration_minutes, life_days!inner(date)")
        .eq("user_id", user.id)
        .gte("life_days.date", startDate)

      if (pcError) {
        console.error("[v0] PC data error:", {
          message: pcError.message,
          code: pcError.code,
          details: pcError.details,
        })
      }

      // Aggregate digital data by date
      const digitalMap = new Map<string, { android: number; pc: number }>()

      // Group Android data by date
      if (androidData) {
        const androidByDate = new Map<string, number>()
        androidData.forEach((item: any) => {
          const date = item.life_days.date
          const existing = androidByDate.get(date) || 0
          androidByDate.set(date, existing + (item.raw_screen_minutes || 0))
        })
        androidByDate.forEach((minutes, date) => {
          const dateKey = format(new Date(date), "MMM dd")
          digitalMap.set(dateKey, { android: minutes, pc: 0 })
        })
      }

      // Add PC data to the same map
      if (pcData) {
        pcData.forEach((item: any) => {
          const dateKey = format(new Date(item.life_days.date), "MMM dd")
          const existing = digitalMap.get(dateKey) || { android: 0, pc: 0 }
          existing.pc += item.duration_minutes || 0
          digitalMap.set(dateKey, existing)
        })
      }

      const digitalArr: DigitalData[] = Array.from(digitalMap.entries()).map(([date, data]) => ({
        date,
        android_total: Math.round(data.android),
        pc_total: Math.round(data.pc),
        total: Math.round(data.android + data.pc),
      }))
      setDigitalData(digitalArr)

      console.log("[v0] Analytics fetch completed successfully")
    } catch (error: any) {
      console.error("[v0] Error fetching analytics:", {
        message: error?.message,
        details: error?.details,
        hint: error?.hint,
        code: error?.code,
        full: error,
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container mx-auto p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="text-muted-foreground">Visualize your life data with charts and insights</p>
        </div>
        <div className="w-[180px]">
          <Select value={period} onValueChange={(value) => setPeriod(value as AnalyticsPeriod)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7days">Last 7 Days</SelectItem>
              <SelectItem value="30days">Last 30 Days</SelectItem>
              <SelectItem value="90days">Last 90 Days</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading ? (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center text-muted-foreground">Loading analytics...</div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Score Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <ScoreCard
              title="Life Score"
              value={averages.life_score}
              icon={<Activity className="h-5 w-5" />}
              color="text-primary"
            />
            <ScoreCard
              title="Physical Score"
              value={averages.physical_score}
              icon={<Dumbbell className="h-5 w-5" />}
              color="text-green-600 dark:text-green-400"
            />
            <ScoreCard
              title="Digital Score"
              value={averages.digital_score}
              icon={<Brain className="h-5 w-5" />}
              color="text-blue-600 dark:text-blue-400"
            />
            <ScoreCard
              title="Health Score"
              value={averages.health_score}
              icon={<Heart className="h-5 w-5" />}
              color="text-red-600 dark:text-red-400"
            />
          </div>

          {/* Charts */}
          <Tabs defaultValue="scores" className="space-y-4">
            <TabsList>
              <TabsTrigger value="scores">Life Scores</TabsTrigger>
              <TabsTrigger value="journal">Journal</TabsTrigger>
              <TabsTrigger value="digital">Digital Usage</TabsTrigger>
            </TabsList>

            <TabsContent value="scores" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Life Score Trends</CardTitle>
                  <CardDescription>Track your overall life performance over time</CardDescription>
                </CardHeader>
                <CardContent>
                  {scores.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No score data available for this period
                    </div>
                  ) : (
                    <ChartContainer
                      config={{
                        life_score: {
                          label: "Life Score",
                          color: "hsl(var(--primary))",
                        },
                        physical_score: {
                          label: "Physical",
                          color: "hsl(142, 76%, 36%)",
                        },
                        digital_score: {
                          label: "Digital",
                          color: "hsl(221, 83%, 53%)",
                        },
                        health_score: {
                          label: "Health",
                          color: "hsl(0, 84%, 60%)",
                        },
                      }}
                      className="h-[350px]"
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={scores}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" />
                          <YAxis domain={[0, 100]} />
                          <ChartTooltip content={<ChartTooltipContent />} />
                          <Legend />
                          <Line type="monotone" dataKey="life_score" stroke="var(--color-life_score)" strokeWidth={2} />
                          <Line
                            type="monotone"
                            dataKey="physical_score"
                            stroke="var(--color-physical_score)"
                            strokeWidth={2}
                          />
                          <Line
                            type="monotone"
                            dataKey="digital_score"
                            stroke="var(--color-digital_score)"
                            strokeWidth={2}
                          />
                          <Line
                            type="monotone"
                            dataKey="health_score"
                            stroke="var(--color-health_score)"
                            strokeWidth={2}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </ChartContainer>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="journal" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Journal Ratings</CardTitle>
                  <CardDescription>Your daily mood and ratings over time</CardDescription>
                </CardHeader>
                <CardContent>
                  {journalData.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No journal data available for this period
                    </div>
                  ) : (
                    <ChartContainer
                      config={{
                        rating: {
                          label: "Rating",
                          color: "hsl(var(--primary))",
                        },
                      }}
                      className="h-[350px]"
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={journalData}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" />
                          <YAxis domain={[0, 10]} />
                          <ChartTooltip content={<ChartTooltipContent />} />
                          <Legend />
                          <Bar dataKey="rating" fill="var(--color-rating)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </ChartContainer>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="digital" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Digital Usage</CardTitle>
                  <CardDescription>Android and PC screen time</CardDescription>
                </CardHeader>
                <CardContent>
                  {digitalData.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No digital usage data available for this period
                    </div>
                  ) : (
                    <ChartContainer
                      config={{
                        android_total: {
                          label: "Android (min)",
                          color: "hsl(142, 76%, 36%)",
                        },
                        pc_total: {
                          label: "PC (min)",
                          color: "hsl(221, 83%, 53%)",
                        },
                      }}
                      className="h-[350px]"
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={digitalData}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" />
                          <YAxis />
                          <ChartTooltip content={<ChartTooltipContent />} />
                          <Legend />
                          <Bar dataKey="android_total" fill="var(--color-android_total)" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="pc_total" fill="var(--color-pc_total)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </ChartContainer>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  )
}

function ScoreCard({
  title,
  value,
  icon,
  color,
}: { title: string; value: number; icon: React.ReactNode; color: string }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <div className={color}>{icon}</div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}/100</div>
        <p className="text-xs text-muted-foreground mt-1">
          {value >= 70 ? "Great performance" : value >= 50 ? "Good progress" : "Needs improvement"}
        </p>
      </CardContent>
    </Card>
  )
}
