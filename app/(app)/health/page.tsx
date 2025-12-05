"use client"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import { Plus, Heart, AlertCircle, Loader2, Trash2 } from "lucide-react"
import Link from "next/link"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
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

export default function HealthPage() {
  const [episodes, setEpisodes] = useState<DiseaseEpisode[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [selectedEpisode, setSelectedEpisode] = useState<DiseaseEpisode | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const { toast } = useToast()
  const supabase = createBrowserClient()

  useEffect(() => {
    loadEpisodes()
  }, [])

  const loadEpisodes = async () => {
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
      setEpisodes(data || [])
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

  const activeEpisodes = episodes.filter((e) => !e.end_date)
  const pastEpisodes = episodes.filter((e) => e.end_date)

  const getSeverityColor = (severity: number) => {
    if (severity >= 8) return "destructive"
    if (severity >= 5) return "secondary"
    return "outline"
  }

  return (
    <div className="container mx-auto max-w-4xl p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Health Tracking</h1>
          <p className="text-muted-foreground">Track disease episodes and medical history</p>
        </div>
        <Link href="/health/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            New Episode
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : (
        <>
          {activeEpisodes.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-destructive" />
                <h2 className="text-xl font-semibold">Active Episodes</h2>
              </div>
              {activeEpisodes.map((episode) => (
                <Card
                  key={episode.id}
                  className="border-destructive/50 transition-colors hover:bg-muted/50 cursor-pointer"
                  onClick={() => setSelectedEpisode(episode)}
                >
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <CardTitle className="text-lg">{episode.name}</CardTitle>
                        <CardDescription>Started {new Date(episode.start_date).toLocaleDateString()}</CardDescription>
                      </div>
                      <Badge variant={getSeverityColor(episode.severity)}>Severity: {episode.severity}/10</Badge>
                    </div>
                  </CardHeader>
                  {episode.medications && (
                    <CardContent>
                      <p className="text-sm text-muted-foreground">
                        <span className="font-medium">Medications:</span> {episode.medications}
                      </p>
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )}

          {pastEpisodes.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Heart className="h-5 w-5 text-primary" />
                <h2 className="text-xl font-semibold">Past Episodes</h2>
              </div>
              {pastEpisodes.map((episode) => (
                <Card
                  key={episode.id}
                  className="transition-colors hover:bg-muted/50 cursor-pointer"
                  onClick={() => setSelectedEpisode(episode)}
                >
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <CardTitle className="text-lg">{episode.name}</CardTitle>
                        <CardDescription>
                          {new Date(episode.start_date).toLocaleDateString()} -{" "}
                          {new Date(episode.end_date!).toLocaleDateString()}
                        </CardDescription>
                      </div>
                      <Badge variant={getSeverityColor(episode.severity)}>Severity: {episode.severity}/10</Badge>
                    </div>
                  </CardHeader>
                  {episode.medications && (
                    <CardContent>
                      <p className="text-sm text-muted-foreground">
                        <span className="font-medium">Medications:</span> {episode.medications}
                      </p>
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )}

          {episodes.length === 0 && (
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
        </>
      )}

      <Dialog open={!!selectedEpisode} onOpenChange={(open) => !open && setSelectedEpisode(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedEpisode?.name}</DialogTitle>
            <DialogDescription>{selectedEpisode?.end_date ? "Past episode" : "Active episode"}</DialogDescription>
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
